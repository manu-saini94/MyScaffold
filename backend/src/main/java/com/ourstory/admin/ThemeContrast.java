package com.ourstory.admin;

import com.ourstory.admin.SceneDefinitions.Background;
import com.ourstory.admin.SceneDefinitions.BackgroundType;
import com.ourstory.admin.SceneDefinitions.Gradient;
import com.ourstory.admin.SceneDefinitions.GradientStop;
import com.ourstory.admin.SceneDefinitions.Palette;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.admin.SceneDefinitions.WallpaperId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The server's contrast check of a theme: a line-for-line mirror of the frontend's readableText.ts and
 * contrastReport.ts (the engine that paints the text), so the editor's report and the save response agree. For each
 * mode it derives the text, muted text, link, button text and both heading stops from the palette, against bg, bgAlt,
 * surface and the background's stops (translucent ones composited onto bg), and says whether the engine kept the
 * theme's colour, nudged it toward the text, or replaced it. Pinned to the TypeScript side by
 * src/test/resources/contrast-parity.json (ThemeContrastParityTest).
 */
public final class ThemeContrast {

    public static final double AA = 4.5;
    private static final int MUTED_START = 70;
    private static final String WHITE = "#ffffff";
    private static final String BLACK = "#000000";
    private static final Pattern RGB_FN = Pattern.compile("^rgba?\\( *(\\d{1,3}) *, *(\\d{1,3}) *, *(\\d{1,3})");
    private static final Pattern RGBA_ALPHA =
            Pattern.compile("^rgba\\( *\\d{1,3} *, *\\d{1,3} *, *\\d{1,3} *, *([0-9.]+) *\\)$");

    private ThemeContrast() {
    }

    public record Tone(String name, String colour) {
    }

    public record Against(String tone, String colour, double ratio) {
    }

    /** {@code change}: kept, nudged or replaced (as in contrastReport.ts). */
    public record RoleCheck(String role, String own, String used, String change, List<Against> against, double min,
            double ownMin) {
    }

    public record ModeReport(String mode, List<Tone> tones, List<RoleCheck> roles, boolean readable) {
    }

    /** A colour the engine had to adjust: what save responses carry as {@code contrastWarnings}. */
    public record Warning(String mode, String role, String change, String own, String used) {
    }

    public record Report(ModeReport light, ModeReport dark, List<Warning> warnings, boolean unreadable) {
    }

    /**
     * The colours sampled from an uploaded video wallpaper's first frame (top, centre, bottom), as #rrggbb; empty
     * for a video this server does not have (or has no poster for yet).
     */
    @FunctionalInterface
    public interface VideoTones {
        VideoTones NONE = id -> List.of();

        List<String> of(String videoId);
    }

    /**
     * How much of a video shows through the soft veil the viewer always lays behind the text (the page colour at the
     * rest): a video's tones count at this opacity over bg. Mirrors VIDEO_SHOW in the frontend's readableText.ts.
     */
    public static final double VIDEO_SHOW = 0.45;

    /** Drawn wallpapers only (a video wallpaper counts no tones): for tests of the palette maths. */
    static Report report(ThemeDefinition theme) {
        return report(theme, VideoTones.NONE);
    }

    public static Report report(ThemeDefinition theme, VideoTones videos) {
        ModeReport light = mode(theme, "light", videos);
        ModeReport dark = mode(theme, "dark", videos);
        List<Warning> warnings = new ArrayList<>();
        for (ModeReport m : List.of(light, dark)) {
            for (RoleCheck r : m.roles()) {
                if (!"kept".equals(r.change())) {
                    warnings.add(new Warning(m.mode(), r.role(), r.change(), r.own(), r.used()));
                }
            }
        }
        return new Report(light, dark, List.copyOf(warnings), !light.readable() || !dark.readable());
    }

    private static ModeReport mode(ThemeDefinition theme, String mode, VideoTones videos) {
        Palette p = "light".equals(mode) ? theme.palette().light() : theme.palette().dark();
        List<String> extra = backgroundTones(theme.background(), mode, videos);
        List<String> colours = textTones(p, extra);
        List<String> names = new ArrayList<>(List.of("bg", "bgAlt", "surface"));
        for (int i = 0; i < extra.size(); i++) {
            names.add(switch (theme.background().type()) {
                case GRADIENT -> "stop " + (i + 1);
                case LIVE -> "wallpaper " + (i + 1);
                default -> "background";
            });
        }
        List<Tone> tones = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            tones.add(new Tone(names.get(i), colours.get(i)));
        }

        String ownText = hexOf(rgbOf(p.text()));
        String text = readableText(p, colours);
        String designedMuted = mixHex(text, p.bg(), MUTED_START);
        String muted = mutedText(p, colours);
        String link = inkOf(p.accent(), p, colours);
        String heading2 = inkOf(p.accent2(), p, colours);
        String ownAccent = hexOf(rgbOf(p.accent()));
        String ownAccent2 = hexOf(rgbOf(p.accent2()));
        String page = hexOf(rgbOf(p.bg()));
        String ownButton = contrastRatio(page, link) >= contrastRatio(text, link) ? page : text;
        String button = onAccent(p, colours);
        List<Tone> fill = List.of(new Tone("button fill", link));

        List<RoleCheck> roles = List.of(
                check("text", ownText, text, text.equals(ownText) ? "kept" : "replaced", tones),
                check("muted", designedMuted, muted, muted.equals(designedMuted) ? "kept"
                        : muted.equals(text) ? "replaced" : "nudged", tones),
                check("link", ownAccent, link, inkChange(ownAccent, link, text), tones),
                check("button", ownButton, button, button.equals(ownButton) ? "kept" : "replaced", fill),
                check("heading1", ownAccent, link, inkChange(ownAccent, link, text), tones),
                check("heading2", ownAccent2, heading2, inkChange(ownAccent2, heading2, text), tones));
        return new ModeReport(mode, List.copyOf(tones), roles, roles.get(0).min() >= AA);
    }

    private static String inkChange(String own, String used, String text) {
        return used.equals(own) ? "kept" : used.equals(text) ? "replaced" : "nudged";
    }

    private static RoleCheck check(String role, String own, String used, String change, List<Tone> tones) {
        List<Against> against = new ArrayList<>();
        double min = Double.POSITIVE_INFINITY;
        double ownMin = Double.POSITIVE_INFINITY;
        for (Tone t : tones) {
            double ratio = contrastRatio(used, t.colour());
            against.add(new Against(t.name(), t.colour(), ratio));
            min = Math.min(min, ratio);
            ownMin = Math.min(ownMin, contrastRatio(own, t.colour()));
        }
        return new RoleCheck(role, own, used, change, List.copyOf(against), min, ownMin);
    }

    // --- readableText.ts -----------------------------------------------------------------------------

    /**
     * A gradient's stop colours, a solid colour, a drawn wallpaper's wash or a video's sampled tones seen through the
     * veil; nothing for a photo.
     */
    static List<String> backgroundTones(Background background, String mode, VideoTones videos) {
        Object side = "light".equals(mode) ? background.value().light() : background.value().dark();
        return switch (background.type()) {
            case SOLID -> List.of((String) side);
            case IMAGE -> List.of();
            case GRADIENT -> stopColours(side);
            case LIVE -> wallpaperTones(side, mode, videos);
        };
    }

    private static List<String> wallpaperTones(Object side, String mode, VideoTones videos) {
        Optional<String> video = WallpaperRef.videoIdOf(side);
        if (video.isPresent()) {
            return videos.of(video.get()).stream().map(ThemeContrast::throughVeil).toList();
        }
        WallpaperId id = side instanceof String s ? SceneDefinitions.fromWire(WallpaperId.class, s) : null;
        return id == null ? List.of() : id.tones(mode);
    }

    /** {@code hex} at {@link #VIDEO_SHOW} opacity: composited over bg by {@link #textTones}. */
    static String throughVeil(String hex) {
        double[] rgb = rgbOf(hex);
        return "rgba(" + Math.round(rgb[0]) + ", " + Math.round(rgb[1]) + ", " + Math.round(rgb[2]) + ", "
                + VIDEO_SHOW + ")";
    }

    private static List<String> stopColours(Object side) {
        if (side instanceof Gradient g) {
            return g.stops().stream().map(GradientStop::color).toList();
        }
        List<String> out = new ArrayList<>();
        if (side instanceof Map<?, ?> map && map.get("stops") instanceof List<?> stops) {
            for (Object stop : stops) {
                if (stop instanceof Map<?, ?> s && s.get("color") instanceof String c) {
                    out.add(c);
                }
            }
        }
        return out;
    }

    static List<String> textTones(Palette p, List<String> extra) {
        String page = hexOf(rgbOf(p.bg()));
        List<String> tones = new ArrayList<>(List.of(page));
        List<String> rest = new ArrayList<>(List.of(p.bgAlt(), p.surface()));
        rest.addAll(extra);
        for (String c : rest) {
            tones.add(over(c, page));
        }
        return tones;
    }

    private static boolean readsOn(String colour, List<String> tones) {
        return tones.stream().allMatch(t -> contrastRatio(colour, t) >= AA);
    }

    private static double weakest(String colour, List<String> tones) {
        return tones.stream().mapToDouble(t -> contrastRatio(colour, t)).min().orElse(Double.POSITIVE_INFINITY);
    }

    static String readableText(Palette p, List<String> tones) {
        String text = hexOf(rgbOf(p.text()));
        if (readsOn(text, tones)) {
            return text;
        }
        return weakest(BLACK, tones) >= weakest(WHITE, tones) ? BLACK : WHITE;
    }

    static String mutedText(Palette p, List<String> tones) {
        String text = readableText(p, tones);
        for (int percent = MUTED_START; percent < 100; percent += 2) {
            String muted = mixHex(text, p.bg(), percent);
            if (readsOn(muted, tones)) {
                return muted;
            }
        }
        return text;
    }

    static String inkOf(String colour, Palette p, List<String> tones) {
        String text = readableText(p, tones);
        for (int percent = 100; percent > 0; percent -= 4) {
            String ink = mixHex(colour, text, percent);
            if (readsOn(ink, tones)) {
                return ink;
            }
        }
        return text;
    }

    static String onAccent(Palette p, List<String> tones) {
        String fill = inkOf(p.accent(), p, tones);
        String page = hexOf(rgbOf(p.bg()));
        String text = readableText(p, tones);
        String best = contrastRatio(page, fill) >= contrastRatio(text, fill) ? page : text;
        if (contrastRatio(best, fill) >= AA) {
            return best;
        }
        return contrastRatio(WHITE, fill) >= contrastRatio(BLACK, fill) ? WHITE : BLACK;
    }

    // --- colour maths (readableText.ts and styles/contrast.ts) ----------------------------------------

    static double[] rgbOf(String colour) {
        Matcher fn = RGB_FN.matcher(colour);
        if (fn.find()) {
            return new double[] {Integer.parseInt(fn.group(1)), Integer.parseInt(fn.group(2)),
                Integer.parseInt(fn.group(3))};
        }
        String hex = colour.substring(1);
        String full;
        if (hex.length() == 3) {
            StringBuilder b = new StringBuilder();
            for (char c : hex.toCharArray()) {
                b.append(c).append(c);
            }
            full = b.toString();
        } else {
            full = hex.substring(0, 6);
        }
        return new double[] {Integer.parseInt(full.substring(0, 2), 16), Integer.parseInt(full.substring(2, 4), 16),
            Integer.parseInt(full.substring(4, 6), 16)};
    }

    static double alphaOf(String colour) {
        Matcher fn = RGBA_ALPHA.matcher(colour);
        if (fn.matches()) {
            return Double.parseDouble(fn.group(1));
        }
        return colour.length() == 9 ? Integer.parseInt(colour.substring(7, 9), 16) / 255.0 : 1;
    }

    static String hexOf(double[] rgb) {
        StringBuilder b = new StringBuilder("#");
        for (double c : rgb) {
            String h = Long.toHexString(Math.round(c));
            b.append(h.length() < 2 ? "0" + h : h);
        }
        return b.toString();
    }

    /** {@code a} weighted {@code percent}, {@code b} the rest, in sRGB. */
    static String mixHex(String a, String b, double percent) {
        double[] x = rgbOf(a);
        double[] y = rgbOf(b);
        double w = percent / 100;
        return hexOf(new double[] {x[0] * w + y[0] * (1 - w), x[1] * w + y[1] * (1 - w), x[2] * w + y[2] * (1 - w)});
    }

    static String over(String colour, String under) {
        return mixHex(colour, under, alphaOf(colour) * 100);
    }

    static double luminance(String hex) {
        double[] rgb = rgbOf(hex);
        double[] lin = new double[3];
        for (int i = 0; i < 3; i++) {
            double v = rgb[i] / 255;
            lin[i] = v <= 0.03928 ? v / 12.92 : StrictMath.pow((v + 0.055) / 1.055, 2.4);
        }
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }

    static double contrastRatio(String a, String b) {
        double la = luminance(a);
        double lb = luminance(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }
}
