package com.ourstory.video;

import com.ourstory.common.ApiException;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * An uploaded video that is not kept: 422 with a sentence the editor shows as it is, and a {@code reason} it can branch
 * on (not-mp4, malformed, fragmented, hevc, codec, tracks, too-long, too-large, metadata).
 */
public final class VideoRejectedException extends ApiException {

    private final String reason;

    VideoRejectedException(String reason, String detail) {
        super(HttpStatus.UNPROCESSABLE_ENTITY, "unsupported-video", detail, Map.of("reason", reason));
        this.reason = reason;
    }

    public String reason() {
        return reason;
    }
}
