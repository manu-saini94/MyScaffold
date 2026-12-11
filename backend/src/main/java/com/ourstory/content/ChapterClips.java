package com.ourstory.content;

import java.util.List;
import java.util.Map;

/** What the chapter rules need to know about a chapter's videos (implemented by the video package). */
public interface ChapterClips {

    /** Videos per chapter id, whatever their state; chapters without any are absent. */
    Map<String, Integer> countsByWorld();

    List<String> idsIn(String worldId);

    /** Removes the files of videos whose rows are already gone. Never throws. */
    void deleteFiles(List<String> clipIds);
}
