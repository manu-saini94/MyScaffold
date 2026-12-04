package com.ourstory.video;

import com.ourstory.video.VideoService.VideoView;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The admin's video wallpapers (ADMIN, CSRF-checked like the rest of /api/admin/**). The upload is the raw MP4 as the
 * body, read as a stream (BodyLimitFilter allows this one route 50 MiB); the poster follows as a raw JPEG or PNG.
 */
@RestController
@RequestMapping("/api/admin/videos")
class AdminVideoController {

    private final VideoService service;

    AdminVideoController(VideoService service) {
        this.service = service;
    }

    record RenameRequest(String name) {
    }

    @GetMapping
    List<VideoView> list() {
        return service.list();
    }

    @PostMapping(consumes = "video/mp4")
    @ResponseStatus(HttpStatus.CREATED)
    VideoView upload(@RequestParam(required = false) String name, HttpServletRequest request) throws IOException {
        return service.upload(name, request.getInputStream());
    }

    @PostMapping(value = "/{id}/poster", consumes = {"image/jpeg", "image/png"})
    VideoView poster(@PathVariable String id, @RequestParam(required = false) String top,
            @RequestParam(required = false) String centre, @RequestParam(required = false) String bottom,
            @RequestBody byte[] body) throws IOException {
        return service.setPoster(id, body, top, centre, bottom);
    }

    @PatchMapping("/{id}")
    VideoView rename(@PathVariable String id, @RequestBody RenameRequest request) {
        return service.rename(id, request == null ? null : request.name());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) throws IOException {
        service.delete(id);
    }
}
