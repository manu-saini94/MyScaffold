package com.ourstory.admin;

import com.ourstory.admin.SceneDefinitions.LayoutDefinition;
import com.ourstory.content.WorldLayout;
import com.ourstory.content.WorldRepository;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Keeps a chapter's legacy {@code layout} column in step with its scene layout. The viewer draws the scene layout
 * first, and the legacy column is what a chapter falls back to (and what older readers use), so when the scene
 * layout's preset has a legacy twin the column is set to it; otherwise the column is left as it was.
 */
@Component
public class ChapterLayouts {

    private final SceneRepository scenes;
    private final SceneJson json;
    private final WorldRepository worlds;

    public ChapterLayouts(SceneRepository scenes, SceneJson json, WorldRepository worlds) {
        this.scenes = scenes;
        this.json = json;
        this.worlds = worlds;
    }

    /** The legacy layout for a chapter with scene layout {@code layoutId} (may be null) and legacy {@code current}. */
    public WorldLayout legacyFor(String layoutId, WorldLayout current) {
        if (layoutId == null) {
            return current;
        }
        return scenes.findById(SceneKind.LAYOUT, layoutId).flatMap(this::twin).orElse(current);
    }

    /**
     * After layout {@code layoutId} was edited (its preset may have changed): the chapters on it take the new preset's
     * legacy twin; with no twin their legacy column is left as it was.
     */
    public void resync(String layoutId) {
        scenes.findById(SceneKind.LAYOUT, layoutId).flatMap(this::twin)
                .ifPresent(twin -> worlds.setLegacyLayout(layoutId, twin));
    }

    private Optional<WorldLayout> twin(SceneRow row) {
        try {
            return Optional.ofNullable(((LayoutDefinition) json.read(SceneKind.LAYOUT, row.definition())).layout()
                    .legacyTwin());
        } catch (IllegalStateException unreadable) {
            return Optional.empty();
        }
    }
}
