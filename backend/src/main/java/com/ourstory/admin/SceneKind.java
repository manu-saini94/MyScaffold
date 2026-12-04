package com.ourstory.admin;

import com.ourstory.admin.SceneDefinitions.LayoutDefinition;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;

/**
 * The two stored scene types. They share one table shape, so one repository serves both; the table and world column
 * names come only from here (never from a request).
 */
public enum SceneKind {
    THEME("scene_theme", "theme_id", "themes", "Theme", ThemeDefinition.class),
    LAYOUT("scene_layout", "layout_id", "layouts", "Layout", LayoutDefinition.class);

    final String table;
    final String worldColumn;
    /** Classpath folder under scenes/ and the JSON member name in the config export. */
    final String folder;
    final String label;
    final Class<?> definitionType;

    SceneKind(String table, String worldColumn, String folder, String label, Class<?> definitionType) {
        this.table = table;
        this.worldColumn = worldColumn;
        this.folder = folder;
        this.label = label;
        this.definitionType = definitionType;
    }
}
