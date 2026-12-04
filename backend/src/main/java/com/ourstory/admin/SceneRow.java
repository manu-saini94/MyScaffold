package com.ourstory.admin;

import java.time.Instant;

/** One stored theme or layout. {@code definition} is the validated JSON text. */
public record SceneRow(String id, String name, boolean builtIn, String basedOn, String definition, Instant createdAt,
        Instant updatedAt) {
}
