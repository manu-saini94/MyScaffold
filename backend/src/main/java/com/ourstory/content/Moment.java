package com.ourstory.content;

import java.time.LocalDate;

/**
 * A photo placed in a world. {@code note} is the "back of the polaroid". {@code lat}/{@code lng} place it on the Map
 * Journey layout (decision D6): both or neither.
 */
public record Moment(String id, String worldId, String mediaId, String caption, String note,
        LocalDate happenedOn, String place, int sortOrder, boolean favourite, Double lat, Double lng) {

    /** A moment without coordinates. */
    public Moment(String id, String worldId, String mediaId, String caption, String note, LocalDate happenedOn,
            String place, int sortOrder, boolean favourite) {
        this(id, worldId, mediaId, caption, note, happenedOn, place, sortOrder, favourite, null, null);
    }
}
