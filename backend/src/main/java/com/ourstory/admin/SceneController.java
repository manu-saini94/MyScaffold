package com.ourstory.admin;

import com.ourstory.admin.SceneDtos.DuplicateRequest;
import com.ourstory.admin.SceneDtos.SceneResponse;
import com.ourstory.admin.SceneDtos.SceneUpdateRequest;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * The same admin REST surface for themes and layouts; the subclasses only fix the path and the {@link SceneKind}.
 * ADMIN only and CSRF-checked through the /api/admin/** rule of the security chain.
 */
abstract class SceneController {

    private final SceneService scenes;
    private final SceneKind kind;
    private final String basePath;

    SceneController(SceneService scenes, SceneKind kind, String basePath) {
        this.scenes = scenes;
        this.kind = kind;
        this.basePath = basePath;
    }

    @GetMapping
    List<SceneResponse> list() {
        return scenes.list(kind);
    }

    @GetMapping("/{id}")
    SceneResponse get(@PathVariable String id) {
        return scenes.get(kind, id);
    }

    @PostMapping("/{id}/duplicate")
    ResponseEntity<SceneResponse> duplicate(@PathVariable String id,
            @Valid @RequestBody(required = false) DuplicateRequest request) {
        SceneResponse copy = scenes.duplicate(kind, id, request);
        return ResponseEntity.created(URI.create(basePath + "/" + copy.id())).body(copy);
    }

    @PutMapping("/{id}")
    SceneResponse update(@PathVariable String id, @Valid @RequestBody SceneUpdateRequest request) {
        return scenes.update(kind, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) {
        scenes.delete(kind, id);
    }

    @PostMapping("/{id}/reset")
    SceneResponse reset(@PathVariable String id) {
        return scenes.reset(kind, id);
    }
}
