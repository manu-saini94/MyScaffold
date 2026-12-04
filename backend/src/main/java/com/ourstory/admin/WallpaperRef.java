package com.ourstory.admin;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.ourstory.admin.SceneDefinitions.WallpaperId;
import com.ourstory.common.UlidGenerator;
import java.util.Optional;

/**
 * What a live wallpaper slot holds (a theme's {@code live} background, a chapter's own wallpaper): one of the app's
 * drawn {@link WallpaperId}s, or {@code video:<ULID>}, a video the admin uploaded (com.ourstory.video). One string on
 * the wire and in the database; read strictly (exact drawn names, an upper-case ULID, nothing else).
 */
public record WallpaperRef(String value) {

    public static final String VIDEO_PREFIX = "video:";

    public WallpaperRef {
        if (!isValid(value)) {
            throw new IllegalArgumentException("must be a wallpaper id or video:<id>");
        }
    }

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public static WallpaperRef fromJson(String wire) {
        return new WallpaperRef(wire);
    }

    /** A stored value, or null for null; a value the CHECK let through but this does not is read as null. */
    public static WallpaperRef ofStored(String stored) {
        return isValid(stored) ? new WallpaperRef(stored) : null;
    }

    public static WallpaperRef of(WallpaperId id) {
        return new WallpaperRef(SceneDefinitions.wire(id));
    }

    public static WallpaperRef video(String videoId) {
        return new WallpaperRef(VIDEO_PREFIX + videoId);
    }

    public static boolean isValid(Object value) {
        if (!(value instanceof String s)) {
            return false;
        }
        return s.startsWith(VIDEO_PREFIX) ? UlidGenerator.isValid(s.substring(VIDEO_PREFIX.length()))
                : SceneDefinitions.fromWire(WallpaperId.class, s) != null;
    }

    /** The video id of {@code side} when it is a valid video reference. */
    public static Optional<String> videoIdOf(Object side) {
        return isValid(side) && ((String) side).startsWith(VIDEO_PREFIX)
                ? Optional.of(((String) side).substring(VIDEO_PREFIX.length())) : Optional.empty();
    }

    @JsonValue
    @Override
    public String value() {
        return value;
    }

    public Optional<WallpaperId> drawn() {
        return Optional.ofNullable(SceneDefinitions.fromWire(WallpaperId.class, value));
    }

    public Optional<String> videoId() {
        return videoIdOf(value);
    }
}
