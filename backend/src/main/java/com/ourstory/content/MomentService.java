package com.ourstory.content;

import static com.ourstory.content.ContentSupport.blankToNull;
import static com.ourstory.content.ContentSupport.unprocessable;

import com.ourstory.common.ApiException;
import com.ourstory.common.UlidGenerator;
import com.ourstory.content.ContentDtos.MomentInput;
import com.ourstory.content.ContentDtos.MomentResponse;
import com.ourstory.content.ContentDtos.MomentsRequest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class MomentService {

    private final WorldRepository worlds;
    private final MomentRepository moments;
    private final UlidGenerator ulids;

    public MomentService(WorldRepository worlds, MomentRepository moments, UlidGenerator ulids) {
        this.worlds = worlds;
        this.moments = moments;
        this.ulids = ulids;
    }

    public List<MomentResponse> list(String worldId) {
        requireWorld(worldId);
        return moments.listByWorld(worldId).stream().map(MomentResponse::of).toList();
    }

    /** Replaces every moment of the world; array order is display order. Nothing changes on any error. */
    public List<MomentResponse> replace(String worldId, MomentsRequest req) {
        if (worlds.findById(worldId).orElseThrow(() -> ApiException.notFound("World")).kind() == WorldKind.VIDEO) {
            throw unprocessable("wrong-chapter-kind", "This chapter holds videos, not photos");
        }
        List<MomentInput> inputs = List.copyOf(req.moments());
        if (inputs.size() > ContentDtos.MAX_MOMENTS) {
            throw unprocessable("too-many-moments", "At most " + ContentDtos.MAX_MOMENTS + " moments per world");
        }
        requireNoDuplicates(inputs);
        requireCoordinatesValid(inputs);
        requireMediaExist(inputs);
        Map<String, MomentWithMedia> current = new HashMap<>();
        moments.listByWorld(worldId).forEach(m -> current.put(m.mediaId(), m));
        List<Moment> toStore = inputs.stream().map(i -> toMoment(worldId, i, current.get(i.mediaId()))).toList();
        try {
            moments.replaceAll(worldId, toStore);
        } catch (DataIntegrityViolationException raced) {
            // The world or a photo vanished (or a duplicate appeared) between the checks above and the write.
            throw new ApiException(HttpStatus.CONFLICT, "moments-conflict",
                    "The world or some photos changed while saving. Reload and try again.");
        }
        return list(worldId);
    }

    private void requireWorld(String worldId) {
        if (!worlds.existsById(worldId)) {
            throw ApiException.notFound("World");
        }
    }

    private static void requireNoDuplicates(List<MomentInput> inputs) {
        Set<String> seen = new HashSet<>();
        List<String> duplicates = inputs.stream().map(MomentInput::mediaId).filter(id -> !seen.add(id))
                .distinct().toList();
        if (!duplicates.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "duplicate-media",
                    "A photo can appear only once in a world", Map.of("duplicateMediaIds", duplicates));
        }
    }

    /** Latitude -90..90 and longitude -180..180 (finite), both or neither, as a 400 like bean validation. */
    private static void requireCoordinatesValid(List<MomentInput> inputs) {
        List<Map<String, String>> errors = new ArrayList<>();
        for (int i = 0; i < inputs.size(); i++) {
            MomentInput in = inputs.get(i);
            Double lat = Presence.orElse(in.lat(), null);
            Double lng = Presence.orElse(in.lng(), null);
            String at = "moments[" + i + "].";
            if (lat != null && !(lat >= -90 && lat <= 90)) {
                errors.add(Map.of("field", at + "lat", "message", "must be between -90 and 90"));
            }
            if (lng != null && !(lng >= -180 && lng <= 180)) {
                errors.add(Map.of("field", at + "lng", "message", "must be between -180 and 180"));
            }
            if ((in.lat() == null) != (in.lng() == null) || (lat == null) != (lng == null)) {
                errors.add(Map.of("field", at + "lat", "message", "lat and lng go together: send both or neither"));
            }
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "validation-failed", "Validation failed",
                    Map.of("errors", List.copyOf(errors)));
        }
    }

    private void requireMediaExist(List<MomentInput> inputs) {
        List<String> ids = inputs.stream().map(MomentInput::mediaId).distinct().toList();
        Set<String> existing = moments.existingMediaIds(ids);
        List<String> missing = ids.stream().filter(id -> !existing.contains(id)).toList();
        if (!missing.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unknown-media",
                    "Some photos do not exist: " + String.join(", ", missing), Map.of("missingMediaIds", missing));
        }
    }

    /**
     * @param previous the same photo's moment in this world before the save (its coordinates are kept when the input
     *                 omits them), or null
     */
    private Moment toMoment(String worldId, MomentInput i, MomentWithMedia previous) {
        Double lat = Presence.orElse(i.lat(), previous == null ? null : previous.lat());
        Double lng = Presence.orElse(i.lng(), previous == null ? null : previous.lng());
        return new Moment(ulids.next(), worldId, i.mediaId(), blankToNull(i.caption()), blankToNull(i.note()),
                i.happenedOn(), blankToNull(i.place()), 0, i.favourite(), lat, lng);
    }
}
