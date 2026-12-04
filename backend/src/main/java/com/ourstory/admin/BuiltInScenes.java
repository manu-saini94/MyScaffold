package com.ourstory.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/**
 * The built-in themes and layouts: {@code classpath:scenes/themes/*.json} and {@code classpath:scenes/layouts/*.json},
 * the single source of truth. Read and validated once; a broken file stops the startup (it is a build bug, not data).
 * Each file is {@code {id, name, definition}} and its id must equal the file name.
 */
@Component
public class BuiltInScenes {

    /** One built-in: its definition is validated and ready to store. */
    public record Preset(String id, String name, Object definition) {
    }

    record SceneFile(
            @NotBlank @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG) String id,
            @NotBlank @Size(max = SceneDefinitions.NAME_MAX) String name,
            @NotNull JsonNode definition) {
    }

    private final Map<SceneKind, Map<String, Preset>> presets = new EnumMap<>(SceneKind.class);

    public BuiltInScenes(ObjectMapper mapper, SceneJson json) {
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        for (SceneKind kind : SceneKind.values()) {
            presets.put(kind, load(kind, resolver, mapper, json));
        }
    }

    /** Presets of the kind, ordered by id. */
    public Map<String, Preset> all(SceneKind kind) {
        return presets.get(kind);
    }

    public Optional<Preset> find(SceneKind kind, String id) {
        return Optional.ofNullable(presets.get(kind).get(id));
    }

    private static Map<String, Preset> load(SceneKind kind, PathMatchingResourcePatternResolver resolver,
            ObjectMapper mapper, SceneJson json) {
        Resource[] files;
        try {
            files = resolver.getResources("classpath:scenes/" + kind.folder + "/*.json");
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot list the built-in " + kind.folder, e);
        }
        Arrays.sort(files, Comparator.comparing(Resource::getFilename));
        Map<String, Preset> loaded = new LinkedHashMap<>();
        for (Resource file : files) {
            Preset preset = read(kind, file, mapper, json);
            loaded.put(preset.id(), preset);
        }
        return Collections.unmodifiableMap(loaded);
    }

    private static Preset read(SceneKind kind, Resource file, ObjectMapper mapper, SceneJson json) {
        String where = "scenes/" + kind.folder + "/" + file.getFilename();
        JsonNode tree;
        try (InputStream in = file.getInputStream()) {
            tree = mapper.readTree(in);
        } catch (IOException e) {
            throw new IllegalStateException("Built-in " + where + " is not JSON", e);
        }
        SceneJson.Parsed<SceneFile> parsed = json.parse(tree, SceneFile.class, "");
        if (!parsed.ok()) {
            throw new IllegalStateException("Built-in " + where + " is invalid: " + parsed.errors());
        }
        SceneFile scene = parsed.value();
        if (!(scene.id() + ".json").equals(file.getFilename())) {
            throw new IllegalStateException("Built-in " + where + " must have the id of its file name");
        }
        SceneJson.Parsed<?> definition = json.parse(kind, scene.definition(), "definition");
        if (!definition.ok()) {
            throw new IllegalStateException("Built-in " + where + " is invalid: " + definition.errors());
        }
        return new Preset(scene.id(), scene.name().strip(), definition.value());
    }
}
