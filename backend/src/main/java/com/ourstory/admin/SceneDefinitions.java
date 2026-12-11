package com.ourstory.admin;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.ourstory.content.ContentDtos;
import com.ourstory.content.WorldLayout;
import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * The theme and layout schema: the owner's spec shapes (docs/our-world-plan.md, Parts B and C) with the plan's safety
 * rules. Theme values become CSS on the frontend, so every field is STRUCTURED, never free CSS text: colours are hex or
 * rgb() only, gradients are {kind, angle, stops} built into CSS by our code, a background image is a media id from our
 * own library (no video, decision D8), fonts, ambient layers, overlay effects, cursors and transitions are closed
 * vocabularies, audio is a same-origin bundled song and every {@code params} is a bounded map of numbers, booleans
 * and short plain strings. Every theme carries a light AND a dark look (decision D7). Mirrored by
 * frontend/src/features/scenes/{theme,layouts}/schema.ts; a frontend test parses every built-in JSON with the zod
 * schema so the two cannot drift.
 *
 * <p>Every enum constant serialises as its {@link JsonProperty} name; {@link #wire} gives that name for database
 * columns.
 */
public final class SceneDefinitions {

    public static final String SLUG = "^[a-z0-9]+(-[a-z0-9]+)*$";
    public static final int ID_MAX = 64;
    public static final int NAME_MAX = 80;
    static final String ULID = "^[0-7][0-9A-HJKMNP-TV-Z]{25}$";
    static final java.util.regex.Pattern MEDIA_ID = java.util.regex.Pattern.compile(ULID);
    private static final String BYTE = "(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])";
    private static final String ALPHA = "(?:0|1|0?\\.[0-9]{1,3}|1\\.0{1,3})";
    /** #rgb, #rrggbb, #rrggbbaa, rgb(r, g, b) or rgba(r, g, b, a); nothing else reaches CSS. */
    public static final String COLOR = "^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})"
            + "|rgba?\\( *" + BYTE + " *, *" + BYTE + " *, *" + BYTE + " *(?:, *" + ALPHA + " *)?\\))$";
    static final java.util.regex.Pattern COLOR_PATTERN = java.util.regex.Pattern.compile(COLOR);
    static final String COLOR_MESSAGE = "must be a hex colour (#rrggbb) or rgb(r, g, b)";
    public static final int TRANSITION_MS_MIN = 100;
    public static final int TRANSITION_MS_MAX = 6000;
    public static final int OVERLAYS_MAX = 6;
    public static final int PARAMS_MAX = 24;
    public static final int PARAM_STRING_MAX = 64;
    static final java.util.regex.Pattern PARAM_KEY = java.util.regex.Pattern.compile("^[a-z][a-zA-Z0-9]{0,31}$");
    /** Plain words, numbers and a few separators: no quotes, semicolons, braces, slashes, parentheses or url(). */
    static final java.util.regex.Pattern PARAM_STRING = java.util.regex.Pattern.compile("^[A-Za-z0-9 _.,:#%+-]*$");
    static final double PARAM_NUMBER_MAX = 1_000_000;

    private SceneDefinitions() {
    }

    /** The wire name of a scene vocabulary constant (its {@link JsonProperty} value). */
    public static String wire(Enum<?> value) {
        if (value == null) {
            return null;
        }
        try {
            return value.getDeclaringClass().getField(value.name()).getAnnotation(JsonProperty.class).value();
        } catch (NoSuchFieldException e) {
            throw new IllegalStateException("Enum constant without a field", e);
        }
    }

    /** The constant whose wire name is {@code wire}; null for null or an unknown name. */
    public static <E extends Enum<E>> E fromWire(Class<E> type, String wire) {
        if (wire == null) {
            return null;
        }
        for (E constant : type.getEnumConstants()) {
            if (wire(constant).equals(wire)) {
                return constant;
            }
        }
        return null;
    }

    // --- vocabularies --------------------------------------------------------------------------------

    /** Ambient layers: the ParticleField sprite kinds, the bespoke layers and the four Phase 1 layers. */
    public enum AmbientId {
        @JsonProperty("none") NONE,
        @JsonProperty("starfield") STARFIELD,
        @JsonProperty("petals") PETALS,
        @JsonProperty("fireflies") FIREFLIES,
        @JsonProperty("merged") MERGED,
        @JsonProperty("blossoms") BLOSSOMS,
        @JsonProperty("bokeh") BOKEH,
        @JsonProperty("snow") SNOW,
        @JsonProperty("rain") RAIN,
        @JsonProperty("dust") DUST,
        @JsonProperty("lanterns") LANTERNS,
        @JsonProperty("embers") EMBERS,
        @JsonProperty("hearts") HEARTS,
        @JsonProperty("aurora") AURORA,
        @JsonProperty("clouds") CLOUDS,
        @JsonProperty("nebula") NEBULA,
        @JsonProperty("waves") WAVES,
        @JsonProperty("isles") ISLES,
        @JsonProperty("rune-ring") RUNE_RING,
        @JsonProperty("glass-rain") GLASS_RAIN
    }

    /** The owner's six overlay effects plus {@code bloom} (a pre-blurred glow layer, Part B technique table). */
    public enum OverlayFx {
        @JsonProperty("grain") GRAIN,
        @JsonProperty("lightLeak") LIGHT_LEAK,
        @JsonProperty("vignette") VIGNETTE,
        @JsonProperty("bokeh") BOKEH,
        @JsonProperty("scanlines") SCANLINES,
        @JsonProperty("blur") BLUR,
        @JsonProperty("bloom") BLOOM
    }

    public enum CursorId {
        @JsonProperty("none") NONE,
        @JsonProperty("glow") GLOW,
        @JsonProperty("magnetic") MAGNETIC,
        @JsonProperty("trail-hearts") TRAIL_HEARTS,
        @JsonProperty("trail-sparkles") TRAIL_SPARKLES
    }

    /** Self-hosted faces (Fraunces, Inter, Great Vibes) and the system stacks. */
    public enum FontId {
        @JsonProperty("fraunces") FRAUNCES,
        @JsonProperty("inter") INTER,
        @JsonProperty("system-serif") SYSTEM_SERIF,
        @JsonProperty("system-sans") SYSTEM_SANS,
        @JsonProperty("system-mono") SYSTEM_MONO,
        @JsonProperty("great-vibes") GREAT_VIBES,
        @JsonProperty("alex-brush") ALEX_BRUSH
    }

    /** Every stage transition of the plan (Part D); the frontend falls back to crossfade for one it lacks. */
    public enum TransitionId {
        @JsonProperty("crossfade") CROSSFADE,
        @JsonProperty("color-morph") COLOR_MORPH,
        @JsonProperty("portal") PORTAL,
        @JsonProperty("typewriter") TYPEWRITER,
        @JsonProperty("match-cut") MATCH_CUT,
        @JsonProperty("letter-reveal") LETTER_REVEAL,
        @JsonProperty("zoom-through") ZOOM_THROUGH,
        @JsonProperty("shutter") SHUTTER,
        @JsonProperty("liquid-wipe") LIQUID_WIPE,
        @JsonProperty("bloom") BLOOM,
        @JsonProperty("film-burn") FILM_BURN,
        @JsonProperty("particle-dissolve") PARTICLE_DISSOLVE,
        @JsonProperty("camera-parallax") CAMERA_PARALLAX,
        @JsonProperty("svg-morph") SVG_MORPH,
        @JsonProperty("page-turn") PAGE_TURN,
        @JsonProperty("magnetic-cursor") MAGNETIC_CURSOR
    }

    /** Named easings for a chapter's transition; the frontend owns the cubic-bezier for each. */
    public enum EasingId {
        @JsonProperty("linear") LINEAR,
        @JsonProperty("ease") EASE,
        @JsonProperty("ease-in") EASE_IN,
        @JsonProperty("ease-out") EASE_OUT,
        @JsonProperty("ease-in-out") EASE_IN_OUT,
        @JsonProperty("ease-out-expo") EASE_OUT_EXPO,
        @JsonProperty("ease-in-out-cubic") EASE_IN_OUT_CUBIC,
        @JsonProperty("back-out") BACK_OUT
    }

    public enum MotionLevel {
        @JsonProperty("low") LOW,
        @JsonProperty("medium") MEDIUM,
        @JsonProperty("high") HIGH
    }

    /** {@code live}: a {@link WallpaperRef} per mode, one of the app's own {@link WallpaperId}s or an uploaded video. */
    public enum BackgroundType {
        @JsonProperty("gradient") GRADIENT,
        @JsonProperty("image") IMAGE,
        @JsonProperty("solid") SOLID,
        @JsonProperty("live") LIVE
    }

    /**
     * The live wallpapers (frontend features/scenes/wallpapers/catalog.ts): a closed list the app draws itself. Each
     * carries its wash, top, centre and bottom per mode, which a contrast check counts as background tones (the frame
     * hugs the edges, so text never sits on it). Pinned to the catalogue by SceneVocabularyParityTest.
     */
    public enum WallpaperId {
        @JsonProperty("rose-garden") ROSE_GARDEN(List.of("#fbf2ee", "#fdf8f4", "#f7e8e5"), List.of("#1e0f16", "#170b12", "#220f19")),
        @JsonProperty("blush-peony") BLUSH_PEONY(List.of("#fdf1f1", "#fef8f6", "#f8e5e9"), List.of("#221319", "#1a0f15", "#28161f")),
        @JsonProperty("sakura-spring") SAKURA_SPRING(List.of("#f9f2f6", "#fdf9fb", "#f3e7ef"), List.of("#1b1220", "#150e19", "#21142a")),
        @JsonProperty("lavender-field") LAVENDER_FIELD(List.of("#f5f1fa", "#faf8fd", "#ece6f5"), List.of("#17132a", "#110e20", "#1c1732")),
        @JsonProperty("golden-marigold") GOLDEN_MARIGOLD(List.of("#fdf5e8", "#fffaf1", "#f9ebd6"), List.of("#22160b", "#1a1209", "#281a0c")),
        @JsonProperty("jasmine-night") JASMINE_NIGHT(List.of("#eef2ec", "#f5f8f3", "#e6ece4"), List.of("#0f1a17", "#0b1412", "#12201b")),
        @JsonProperty("autumn-maple") AUTUMN_MAPLE(List.of("#fbf2e9", "#fef8f2", "#f5e5d5"), List.of("#1f130c", "#180f0a", "#25160e")),
        @JsonProperty("winter-rose") WINTER_ROSE(List.of("#f1f5f9", "#f8fbfd", "#e7eef5"), List.of("#0f1622", "#0b111b", "#131c2a")),
        @JsonProperty("starry-vines") STARRY_VINES(List.of("#f0f2f6", "#f7f8fb", "#e6e9f0"), List.of("#0c1020", "#080b18", "#10152f")),
        @JsonProperty("lantern-festival") LANTERN_FESTIVAL(List.of("#fdf2e9", "#fff8f1", "#f8e7dc"), List.of("#1a0e14", "#140a10", "#200f18")),
        @JsonProperty("ocean-bloom") OCEAN_BLOOM(List.of("#edf6f7", "#f5fafb", "#e1eff0"), List.of("#0a1a20", "#07141a", "#0c2027")),
        @JsonProperty("love-letters") LOVE_LETTERS(List.of("#fbf3ed", "#fefaf6", "#f6e8e0"), List.of("#1f1218", "#180d13", "#25151f")),
        @JsonProperty("sunflower-meadow") SUNFLOWER_MEADOW(List.of("#fdf7e7", "#fffcf1", "#f7eed2"), List.of("#1c170a", "#151107", "#211b0b")),
        @JsonProperty("lotus-pond") LOTUS_POND(List.of("#eff6f1", "#f7fbf8", "#e3eee7"), List.of("#0c1a16", "#081411", "#0f201a")),
        @JsonProperty("moonlit-lilies") MOONLIT_LILIES(List.of("#f0f1f7", "#f8f9fc", "#e6e8f2"), List.of("#0d1020", "#090c18", "#12152b"));

        private final List<String> light;
        private final List<String> dark;

        WallpaperId(List<String> light, List<String> dark) {
            this.light = light;
            this.dark = dark;
        }

        /**
         * Read from JSON by its exact wire name only: no ordinal (0, "14"), no constant name (ROSE_GARDEN), no padding
         * or stray characters. Jackson's default enum reading would accept the first two.
         */
        @com.fasterxml.jackson.annotation.JsonCreator
        public static WallpaperId fromJson(String wire) {
            WallpaperId id = fromWire(WallpaperId.class, wire);
            if (id == null) {
                throw new IllegalArgumentException("must be one of the wallpaper ids");
            }
            return id;
        }

        /** The wash stops of {@code mode} ("light" or "dark"), each once, in order. */
        public List<String> tones(String mode) {
            return List.copyOf(new java.util.LinkedHashSet<>("light".equals(mode) ? light : dark));
        }
    }

    public enum GradientKind {
        @JsonProperty("linear") LINEAR,
        @JsonProperty("radial") RADIAL,
        @JsonProperty("conic") CONIC
    }

    /** The 31 layout presets (Part C, the wallpapers plan and UX round 3); a custom layout is a copy of one of them with other params. */
    public enum LayoutKind {
        @JsonProperty("netflix-rows") NETFLIX_ROWS,
        @JsonProperty("ken-burns") KEN_BURNS,
        @JsonProperty("masonry") MASONRY,
        @JsonProperty("polaroid-scatter") POLAROID_SCATTER,
        @JsonProperty("film-strip") FILM_STRIP,
        @JsonProperty("timeline") TIMELINE,
        @JsonProperty("scrapbook") SCRAPBOOK,
        @JsonProperty("coverflow") COVERFLOW,
        @JsonProperty("split-story") SPLIT_STORY,
        @JsonProperty("card-stack") CARD_STACK,
        @JsonProperty("bento") BENTO,
        @JsonProperty("heart-mosaic") HEART_MOSAIC,
        @JsonProperty("constellation") CONSTELLATION,
        @JsonProperty("parallax-scroll") PARALLAX_SCROLL,
        @JsonProperty("magazine") MAGAZINE,
        @JsonProperty("gallery-wall") GALLERY_WALL,
        @JsonProperty("map-journey") MAP_JOURNEY,
        @JsonProperty("orbit") ORBIT,
        @JsonProperty("envelopes") ENVELOPES,
        @JsonProperty("letterbox") LETTERBOX,
        @JsonProperty("postcards") POSTCARDS,
        @JsonProperty("photo-booth") PHOTO_BOOTH,
        @JsonProperty("clothesline") CLOTHESLINE,
        @JsonProperty("calendar") CALENDAR,
        @JsonProperty("filmstrip-reel") FILMSTRIP_REEL,
        @JsonProperty("hero-spotlight") HERO_SPOTLIGHT,
        @JsonProperty("justified-rows") JUSTIFIED_ROWS,
        @JsonProperty("mosaic-quilt") MOSAIC_QUILT,
        @JsonProperty("flower-bloom") FLOWER_BLOOM,
        @JsonProperty("wave-ribbon") WAVE_RIBBON,
        @JsonProperty("diary-pages") DIARY_PAGES;

        /**
         * The world.layout value this preset draws for, for chapters that predate scene layouts (the frontend
         * registry's legacy twin); null for the presets that have none.
         */
        public WorldLayout legacyTwin() {
            return switch (this) {
                case POLAROID_SCATTER -> WorldLayout.POLAROID_TABLE;
                case FILM_STRIP -> WorldLayout.FILM_STRIP;
                case GALLERY_WALL -> WorldLayout.MEMORY_WALL;
                case ENVELOPES -> WorldLayout.ENVELOPE;
                case CONSTELLATION -> WorldLayout.CONSTELLATION;
                case POSTCARDS -> WorldLayout.POSTCARDS;
                default -> null;
            };
        }
    }

    // --- theme ---------------------------------------------------------------------------------------

    /**
     * {@code defaultTransition} is the id a chapter uses when it sets none; duration and easing belong to the chapter
     * (world.transition_ms / transition_easing), with {@code defaultTransitionMs} as the theme's optional default.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ThemeDefinition(
            @NotNull @Valid PaletteModes palette,
            @NotNull @Valid Background background,
            @NotNull @Valid Ambient ambient,
            @NotNull @Size(max = OVERLAYS_MAX) List<@NotNull @Valid Overlay> overlays,
            @Valid Typography typography,
            CursorId cursor,
            @Valid Audio audio,
            @NotNull TransitionId defaultTransition,
            @Min(TRANSITION_MS_MIN) @Max(TRANSITION_MS_MAX) Integer defaultTransitionMs,
            @NotNull MotionLevel motion,
            // the 4-edge frame over the background: a drawn wallpaper's border; a chapter's own frame overrides it
            WallpaperId frame,
            // particles fall over a video wallpaper; absent is off, and a chapter's own setting overrides it
            Boolean videoParticles) {

        @JsonIgnore
        @AssertTrue(message = "must not list the same effect twice")
        public boolean isOverlaysDistinct() {
            if (overlays == null) {
                return true;
            }
            Set<OverlayFx> seen = new HashSet<>();
            return overlays.stream().filter(Objects::nonNull).allMatch(o -> o.fx() == null || seen.add(o.fx()));
        }
    }

    /** Both looks are required: the global light/dark toggle picks one (decision D7). */
    public record PaletteModes(@NotNull @Valid Palette light, @NotNull @Valid Palette dark) {
    }

    /** Muted text is derived from {@code text} at render time, so it is not stored. */
    public record Palette(
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String bg,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String bgAlt,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String surface,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String accent,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String accent2,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String text,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String glow) {
    }

    /**
     * {@code value} holds a light and a dark side (D7), each shaped by {@code type}: {@code solid} a colour,
     * {@code gradient} a {@link Gradient} object, {@code image} a media id from our own library. The sides are
     * checked against the type by {@link SceneJson} (they cannot be typed statically). Never a URL, never a video.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Background(
            @NotNull BackgroundType type,
            @NotNull @Valid BackgroundValue value,
            Boolean animateGradient) {

        @JsonIgnore
        @AssertTrue(message = "only a gradient background can animate")
        public boolean isAnimationForGradient() {
            return !Boolean.TRUE.equals(animateGradient) || type == BackgroundType.GRADIENT;
        }
    }

    public record BackgroundValue(@NotNull Object light, @NotNull Object dark) {
    }

    public record Gradient(
            @NotNull GradientKind kind,
            @NotNull @Min(0) @Max(360) Integer angle,
            @NotNull @Size(min = 2, max = 8) List<@NotNull @Valid GradientStop> stops) {
    }

    public record GradientStop(
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String color,
            @NotNull @Min(0) @Max(100) Integer at) {
    }

    public record ColorModes(
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String light,
            @NotNull @Pattern(regexp = COLOR, message = COLOR_MESSAGE) String dark) {
    }

    /**
     * {@code density} and {@code speed} are relative (1 is the layer's normal). {@code color} overrides the palette
     * glow, both looks or none. Layer-specific knobs ({@code wind}, ...) go in {@code params}.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Ambient(
            @NotNull AmbientId layer,
            @NotNull @DecimalMin("0") @DecimalMax("1") Double density,
            @NotNull @DecimalMin("0") @DecimalMax("3") Double speed,
            @Valid ColorModes color,
            @SceneParams Map<String, Object> params) {
    }

    public record Overlay(
            @NotNull OverlayFx fx,
            @NotNull @DecimalMin("0") @DecimalMax("1") Double intensity) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Typography(FontId accentFont, @Min(100) @Max(900) Integer headingWeight) {
    }

    /**
     * A song bundled with the app ({@code /assets/music/<name>.mp3}), same-origin only: unlike a chapter's music, a
     * theme may not name an external URL, because no viewer request may go to a third party (privacy rule).
     */
    public record Audio(
            @NotBlank @Size(max = 500) @Pattern(regexp = ContentDtos.SONG_PATH,
                    message = "must be a bundled song like /assets/music/your-song.mp3") String src,
            @NotNull @DecimalMin("0") @DecimalMax("1") Double volume,
            @NotNull Boolean loop) {
    }

    // --- layout --------------------------------------------------------------------------------------

    /** {@code mobileFallback}: the preset used on small screens instead (null keeps the layout). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LayoutDefinition(
            @NotNull LayoutKind layout,
            LayoutKind mobileFallback,
            @LayoutParams Map<String, Object> params) {
    }

    // --- params --------------------------------------------------------------------------------------

    /**
     * At most {@value #PARAMS_MAX} entries; camelCase keys up to 32 characters; each value a finite number up to a
     * million in size, a boolean, or a plain string of up to {@value #PARAM_STRING_MAX} characters. Null is allowed
     * for the map itself (no params). Messages are fixed text: a submitted key never enters a message template.
     */
    @Documented
    @Constraint(validatedBy = ParamsValidator.class)
    @Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
    @Retention(RetentionPolicy.RUNTIME)
    public @interface SceneParams {
        String message() default "must be at most 24 entries of camelCase keys with number, boolean or short "
                + "plain-text values";

        Class<?>[] groups() default {};

        Class<? extends Payload>[] payload() default {};
    }

    /** {@link SceneParams} plus the owner's typed layout keys (columns, gap, aspectRatio, ...). */
    @Documented
    @Constraint(validatedBy = LayoutParamsValidator.class)
    @Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
    @Retention(RetentionPolicy.RUNTIME)
    public @interface LayoutParams {
        String message() default "invalid layout params";

        Class<?>[] groups() default {};

        Class<? extends Payload>[] payload() default {};
    }

    public static final class ParamsValidator implements ConstraintValidator<SceneParams, Map<String, Object>> {

        @Override
        public boolean isValid(Map<String, Object> params, ConstraintValidatorContext context) {
            String problem = problem(params, Set.of());
            return problem == null || fail(context, problem);
        }

        /** The first rule {@code params} breaks, as fixed text, or null; {@code typed} keys have their own rule. */
        static String problem(Map<String, Object> params, Set<String> typed) {
            if (params == null) {
                return null;
            }
            if (params.size() > PARAMS_MAX) {
                return "must have at most " + PARAMS_MAX + " entries";
            }
            for (Map.Entry<String, Object> e : params.entrySet()) {
                if (e.getKey() == null || !PARAM_KEY.matcher(e.getKey()).matches()) {
                    return "keys must be camelCase letters and digits, at most 32 characters";
                }
                if (!typed.contains(e.getKey()) && !isParamValue(e.getValue())) {
                    return "values must be a number (at most 1000000 in size), a boolean or plain text of at most "
                            + PARAM_STRING_MAX + " characters";
                }
            }
            return null;
        }

        static boolean isParamValue(Object value) {
            if (value instanceof Boolean) {
                return true;
            }
            if (value instanceof String s) {
                return s.length() <= PARAM_STRING_MAX && PARAM_STRING.matcher(s).matches();
            }
            if (value instanceof BigInteger || value instanceof BigDecimal) {
                return new BigDecimal(value.toString()).abs().compareTo(BigDecimal.valueOf(PARAM_NUMBER_MAX)) <= 0;
            }
            if (value instanceof Number n) {
                double d = n.doubleValue();
                return Double.isFinite(d) && Math.abs(d) <= PARAM_NUMBER_MAX;
            }
            return false;
        }

        static boolean fail(ConstraintValidatorContext context, String message) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(message).addConstraintViolation();
            return false;
        }
    }

    /** One typed layout key: its rule as fixed text and the check. */
    private record KnownParam(String rule, java.util.function.Predicate<Object> check) {
    }

    private static KnownParam integer(int min, int max) {
        return new KnownParam("must be a whole number from " + min + " to " + max, v -> v instanceof Number n
                && n.doubleValue() == Math.rint(n.doubleValue()) && n.doubleValue() >= min && n.doubleValue() <= max);
    }

    private static KnownParam number(int min, int max) {
        return new KnownParam("must be a number from " + min + " to " + max,
                v -> v instanceof Number n && n.doubleValue() >= min && n.doubleValue() <= max);
    }

    private static KnownParam oneOf(String key) {
        List<String> values = LAYOUT_PARAM_CHOICES.get(key);
        return new KnownParam("must be one of " + String.join(", ", values),
                v -> v instanceof String s && values.contains(s));
    }

    /** The closed choices of the typed layout params (also checked against the zod schema by a parity test). */
    static final Map<String, List<String>> LAYOUT_PARAM_CHOICES = Map.of(
            "shadow", List.of("none", "soft", "glow"),
            "captionPosition", List.of("overlay", "below", "side", "hidden"),
            "captionStyle", List.of("typewriter", "fade", "static"),
            "entranceAnimation", List.of("fade", "rise", "scale", "stagger", "none"),
            "hoverEffect", List.of("lift", "tilt", "zoom", "none"));

    /** The owner's typed layout params; any other key follows the general {@link SceneParams} rules. */
    static final Map<String, KnownParam> LAYOUT_PARAMS = Map.ofEntries(
            Map.entry("columns", integer(1, 12)),
            Map.entry("gap", number(0, 200)),
            Map.entry("aspectRatio", new KnownParam("must be a ratio like 4/5",
                    v -> v instanceof String s && s.matches("^[1-9][0-9]?/[1-9][0-9]?$"))),
            Map.entry("cardRadius", number(0, 100)),
            Map.entry("shadow", oneOf("shadow")),
            Map.entry("captionPosition", oneOf("captionPosition")),
            Map.entry("captionStyle", oneOf("captionStyle")),
            Map.entry("autoplay", new KnownParam("must be true or false", v -> v instanceof Boolean)),
            Map.entry("intervalMs", integer(500, 60000)),
            Map.entry("entranceAnimation", oneOf("entranceAnimation")),
            Map.entry("hoverEffect", oneOf("hoverEffect")));

    public static final class LayoutParamsValidator implements ConstraintValidator<LayoutParams, Map<String, Object>> {

        @Override
        public boolean isValid(Map<String, Object> params, ConstraintValidatorContext context) {
            String problem = ParamsValidator.problem(params, LAYOUT_PARAMS.keySet());
            if (problem != null) {
                return ParamsValidator.fail(context, problem);
            }
            if (params == null) {
                return true;
            }
            for (Map.Entry<String, KnownParam> known : LAYOUT_PARAMS.entrySet()) {
                // present-but-null fails the check too (every check needs a value of its type)
                if (params.containsKey(known.getKey())
                        && !known.getValue().check().test(params.get(known.getKey()))) {
                    // the key is one of OUR names above, never submitted text
                    return ParamsValidator.fail(context, known.getKey() + " " + known.getValue().rule());
                }
            }
            return true;
        }
    }

    /** A solid background side: a colour string. */
    static boolean isColor(Object side) {
        return side instanceof String s && COLOR_PATTERN.matcher(s).matches();
    }

    /** An image background side: a media id string. */
    static boolean isMediaId(Object side) {
        return side instanceof String s && MEDIA_ID.matcher(s).matches();
    }
}
