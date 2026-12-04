package com.ourstory.admin;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/** Request and response bodies of /api/admin/themes and /api/admin/layouts, and the resolved viewer shape. */
public final class SceneDtos {

    private SceneDtos() {
    }

    /**
     * One theme or layout for the admin. {@code definition} is the validated record; {@code usedBy} lists the slugs
     * of the chapters that use it (a scene in use cannot be deleted). {@code contrastWarnings} (themes only, absent
     * for layouts): the text colours the engine nudges or replaces so they read (ThemeContrast).
     */
    public record SceneResponse(String id, String name, boolean builtIn, String basedOn, Object definition,
            List<String> usedBy, Instant createdAt, Instant updatedAt,
            @JsonInclude(JsonInclude.Include.NON_NULL) List<ThemeContrast.Warning> contrastWarnings) {
    }

    /**
     * Body of PUT (custom scenes only). {@code definition} is parsed strictly by {@link SceneJson}, so its errors
     * carry full paths.
     */
    public record SceneUpdateRequest(
            @NotBlank @Size(max = SceneDefinitions.NAME_MAX) String name,
            @NotNull JsonNode definition) {
    }

    /** Body of POST .../{id}/duplicate; both optional ("<id>-copy" and "<name> (copy)" by default). */
    public record DuplicateRequest(
            @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be kebab-case (a-z, 0-9, hyphens)") String id,
            @Size(max = SceneDefinitions.NAME_MAX) String name) {
    }

    /** What a viewer gets for a chapter's theme or layout: the resolved definition and nothing about its storage. */
    public record SceneView(String id, String name, Object definition) {
    }

    /** A locked chapter's theme: the look only, without id or name ({@link SceneService#teaser}). */
    public record LockedSceneView(Object definition) {
    }
}
