package com.ourstory.video;

import com.ourstory.video.ClipService.Capabilities;
import com.ourstory.video.ClipService.ClipView;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Video memories (ADMIN, CSRF-checked like the rest of /api/admin/**). The upload is the raw file as the body, read as
 * a stream (BodyLimitFilter allows this one route 500 MiB).
 */
@RestController
@RequestMapping("/api/admin")
class AdminClipController {

    private final ClipService service;

    AdminClipController(ClipService service) {
        this.service = service;
    }

    record CaptionRequest(String caption) {
    }

    record OrderRequest(List<String> orderedIds) {
    }

    @GetMapping("/clips/capabilities")
    Capabilities capabilities() {
        return service.capabilities();
    }

    @GetMapping("/worlds/{worldId}/videos")
    List<ClipView> list(@PathVariable String worldId) {
        return service.list(worldId);
    }

    @PostMapping(value = "/worlds/{worldId}/videos", consumes = {"video/*", "application/octet-stream"})
    @ResponseStatus(HttpStatus.CREATED)
    ClipView upload(@PathVariable String worldId, @RequestParam(required = false) String caption,
            HttpServletRequest request) throws IOException {
        return service.upload(worldId, caption, request.getInputStream());
    }

    @PutMapping("/worlds/{worldId}/videos/order")
    List<ClipView> reorder(@PathVariable String worldId, @RequestBody OrderRequest request) {
        return service.reorder(worldId, request.orderedIds());
    }

    @PatchMapping("/clips/{id}")
    ClipView caption(@PathVariable String id, @RequestBody CaptionRequest request) {
        return service.setCaption(id, request.caption());
    }

    @PutMapping("/clips/{id}/effects")
    ClipView effects(@PathVariable String id, @RequestBody ClipEffects effects) {
        return service.setEffects(id, effects);
    }

    @PostMapping(value = "/clips/{id}/poster", consumes = {"image/jpeg", "image/png"})
    ClipView poster(@PathVariable String id, @RequestBody byte[] body) throws IOException {
        return service.setPoster(id, body);
    }

    @DeleteMapping("/clips/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) throws IOException {
        service.delete(id);
    }
}
