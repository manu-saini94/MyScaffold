package com.ourstory.admin;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.ourstory.admin.SceneDefinitions.WallpaperId;

/**
 * What a chapter says about its frame: one of the drawn borders (a {@link WallpaperId}), or {@code none}, which takes
 * the theme's frame off. Saying nothing (null) keeps the theme's. One string on the wire and in the database; read
 * strictly.
 */
public record FrameChoice(String value) {

    public static final String NONE = "none";

    public FrameChoice {
        if (!isValid(value)) {
            throw new IllegalArgumentException("must be a wallpaper id or none");
        }
    }

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public static FrameChoice fromJson(String wire) {
        return new FrameChoice(wire);
    }

    /** A stored value, or null for null; a value the CHECK let through but this does not is read as null. */
    public static FrameChoice ofStored(String stored) {
        return isValid(stored) ? new FrameChoice(stored) : null;
    }

    private static boolean isValid(String value) {
        return NONE.equals(value) || SceneDefinitions.fromWire(WallpaperId.class, value) != null;
    }

    @JsonValue
    @Override
    public String value() {
        return value;
    }
}
