package com.ourstory.admin;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.fasterxml.jackson.databind.type.LogicalType;
import com.ourstory.admin.SceneDefinitions.Background;
import com.ourstory.admin.SceneDefinitions.Gradient;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.common.ApiException;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Turns untrusted JSON into a validated theme or layout definition, reporting every problem with its full path
 * ({@code definition.palette.dark.accent}). Stricter than the request mapper on purpose: unknown fields are an error
 * (so a typo is not silently dropped), and strings are never coerced to numbers or booleans (or back), matching the
 * frontend zod schemas. A theme background's light and dark sides are then checked against its type. Errors use
 * the one validation shape: 400 {@code validation-failed} with {@code errors: [{field, message}]}, never the
 * rejected value.
 */
@Component
public class SceneJson {

    private final ObjectMapper mapper;
    private final ObjectMapper strict;
    private final Validator validator;

    public SceneJson(ObjectMapper mapper, Validator validator) {
        this.mapper = mapper;
        this.validator = validator;
        this.strict = mapper.copy()
                .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .enable(DeserializationFeature.FAIL_ON_NUMBERS_FOR_ENUMS)
                .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT);
        for (LogicalType type : List.of(LogicalType.Integer, LogicalType.Float, LogicalType.Boolean)) {
            strict.coercionConfigFor(type).setCoercion(CoercionInputShape.String, CoercionAction.Fail)
                    .setCoercion(CoercionInputShape.EmptyString, CoercionAction.Fail);
        }
        strict.coercionConfigFor(LogicalType.Boolean).setCoercion(CoercionInputShape.Integer, CoercionAction.Fail);
        strict.coercionConfigFor(LogicalType.Textual).setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail);
    }

    /** A parsed value, or the problems that stopped it (each {field, message}). */
    public record Parsed<T>(T value, List<Map<String, String>> errors) {
        public boolean ok() {
            return errors.isEmpty();
        }
    }

    /** Parses and validates {@code node} as the definition of {@code kind}; {@code path} prefixes every field. */
    public Parsed<?> parse(SceneKind kind, JsonNode node, String path) {
        return parse(node, kind.definitionType, path);
    }

    public <T> Parsed<T> parse(JsonNode node, Class<T> type, String path) {
        if (node == null || node.isNull() || node.isMissingNode()) {
            return new Parsed<>(null, List.of(error(path, "must not be null")));
        }
        if (!node.isObject()) {
            return new Parsed<>(null, List.of(error(path, "must be an object")));
        }
        T value;
        try {
            value = strict.treeToValue(node, type);
        } catch (JsonMappingException bad) {
            String message = bad instanceof UnrecognizedPropertyException ? "is not a known field"
                    : "Invalid value or type";
            return new Parsed<>(null, List.of(error(join(path, jacksonPath(bad)), message)));
        } catch (JsonProcessingException bad) {
            return new Parsed<>(null, List.of(error(path, "Invalid value or type")));
        }
        List<Map<String, String>> errors = new ArrayList<>(violations(value, path));
        if (value instanceof ThemeDefinition theme) {
            errors.addAll(backgroundErrors(theme.background(), join(path, "background.value")));
        }
        return new Parsed<>(errors.isEmpty() ? value : null, List.copyOf(errors));
    }

    private <T> List<Map<String, String>> violations(T value, String path) {
        return validator.validate(value).stream()
                .sorted(Comparator.comparing((ConstraintViolation<T> v) -> v.getPropertyPath().toString())
                        .thenComparing(ConstraintViolation::getMessage))
                .map(v -> error(join(path, violationPath(v)), v.getMessage()))
                .toList();
    }

    /**
     * Each side of a background value must have the shape its type names: a colour (solid), a media id (image), a
     * gradient object (gradient, parsed and validated as strictly as the rest) or a wallpaper reference (live: a drawn
     * wallpaper id or {@code video:<id>}; whether that video exists is SceneService's check).
     */
    private List<Map<String, String>> backgroundErrors(Background background, String at) {
        if (background == null || background.type() == null || background.value() == null) {
            return List.of();
        }
        List<Map<String, String>> errors = new ArrayList<>();
        Map<String, Object> sides = new LinkedHashMap<>();
        sides.put("light", background.value().light());
        sides.put("dark", background.value().dark());
        sides.forEach((mode, side) -> {
            String field = at + "." + mode;
            if (side == null) {
                return; // reported by @NotNull
            }
            switch (background.type()) {
                case SOLID -> {
                    if (!SceneDefinitions.isColor(side)) {
                        errors.add(error(field, SceneDefinitions.COLOR_MESSAGE));
                    }
                }
                case IMAGE -> {
                    if (!SceneDefinitions.isMediaId(side)) {
                        errors.add(error(field, "must be a media id"));
                    }
                }
                case GRADIENT -> errors.addAll(gradientErrors(side, field));
                case LIVE -> {
                    if (!WallpaperRef.isValid(side)) {
                        errors.add(error(field, "must be a wallpaper id or video:<id>"));
                    }
                }
            }
        });
        return errors;
    }

    private List<Map<String, String>> gradientErrors(Object side, String field) {
        if (!(side instanceof Map<?, ?>)) {
            return List.of(error(field, "must be a gradient object"));
        }
        Gradient gradient;
        try {
            gradient = strict.convertValue(side, Gradient.class);
        } catch (IllegalArgumentException bad) {
            String message = bad.getCause() instanceof UnrecognizedPropertyException ? "is not a known field"
                    : "Invalid value or type";
            String where = bad.getCause() instanceof JsonMappingException m ? jacksonPath(m) : "";
            return List.of(error(join(field, where), message));
        }
        return violations(gradient, field);
    }

    /** Compact JSON of a validated definition, as stored. */
    public String write(Object definition) {
        try {
            return mapper.writeValueAsString(definition);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("A validated definition must serialise", e);
        }
    }

    /** A stored definition (written by {@link #write}, so trusted) back as its record. */
    public Object read(SceneKind kind, String stored) {
        try {
            return mapper.readValue(stored, kind.definitionType);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored " + kind.label + " definition does not parse", e);
        }
    }

    public JsonNode tree(Object value) {
        return mapper.valueToTree(value);
    }

    public static ApiException invalid(List<Map<String, String>> errors) {
        return new ApiException(HttpStatus.BAD_REQUEST, "validation-failed", "Validation failed",
                Map.of("errors", List.copyOf(errors)));
    }

    static Map<String, String> error(String field, String message) {
        return Map.of("field", field, "message", message == null ? "invalid" : message);
    }

    private static String jacksonPath(JsonMappingException bad) {
        return bad.getPath().stream()
                .map(r -> r.getFieldName() != null ? r.getFieldName() : "[" + r.getIndex() + "]")
                .collect(Collectors.joining(".")).replace(".[", "[");
    }

    /** Hibernate Validator writes container elements as {@code overlays[0].<list element>}: drop the marker. */
    private static String violationPath(ConstraintViolation<?> v) {
        return v.getPropertyPath().toString().replaceAll("\\.?<[^>]+>", "");
    }

    private static String join(String prefix, String path) {
        if (path.isEmpty()) {
            return prefix;
        }
        if (prefix.isEmpty()) {
            return path;
        }
        return path.startsWith("[") ? prefix + path : prefix + "." + path;
    }
}
