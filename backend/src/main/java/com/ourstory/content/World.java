package com.ourstory.content;

import java.time.Instant;

/** A themed collection of moments. {@code unlockAt} null means always open. {@code scene} is never null. */
public record World(String id, String slug, String title, String subtitle, String tagline, WorldLayout layout,
        String coverMediaId, String themeAccent, int sortOrder, Instant unlockAt, String introText,
        String outroText, String musicUrl, boolean published, Instant createdAt, Instant updatedAt,
        ChapterScene scene, WorldKind kind) {

    public World {
        scene = scene == null ? ChapterScene.NONE : scene;
        kind = kind == null ? WorldKind.PHOTO : kind;
    }

    /** A world without scene settings. */
    public World(String id, String slug, String title, String subtitle, String tagline, WorldLayout layout,
            String coverMediaId, String themeAccent, int sortOrder, Instant unlockAt, String introText,
            String outroText, String musicUrl, boolean published, Instant createdAt, Instant updatedAt) {
        this(id, slug, title, subtitle, tagline, layout, coverMediaId, themeAccent, sortOrder, unlockAt, introText,
                outroText, musicUrl, published, createdAt, updatedAt, ChapterScene.NONE,
                WorldKind.PHOTO);
    }
}
