package com.ourstory.video;

import com.ourstory.content.ChapterClips;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** The chapter rules' view of clips. */
@Component
class ClipLibrary implements ChapterClips {

    private static final Logger log = LoggerFactory.getLogger(ClipLibrary.class);

    private final ClipRepository clips;
    private final ClipStorage storage;

    ClipLibrary(ClipRepository clips, ClipStorage storage) {
        this.clips = clips;
        this.storage = storage;
    }

    @Override
    public Map<String, Integer> countsByWorld() {
        return clips.countsByWorld();
    }

    @Override
    public List<String> idsIn(String worldId) {
        return clips.findByWorld(worldId).stream().map(Clip::id).toList();
    }

    @Override
    public void deleteFiles(List<String> clipIds) {
        for (String id : clipIds) {
            try {
                storage.delete(id);
            } catch (IOException e) {
                // On Windows a file being converted cannot be removed yet; the converter removes it when it ends.
                log.warn("Could not remove the files of clip {}", id);
            }
        }
    }
}
