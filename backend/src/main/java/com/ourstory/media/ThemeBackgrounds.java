package com.ourstory.media;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The library photos a stored theme definition uses as its background: {@code background.type == "image"} and the
 * {@code value.light} / {@code value.dark} media ids. Read from the JSON tree so the media package does not depend on
 * the admin records (which already depend on media). Stored definitions were validated on write; one that still does
 * not parse grants nothing and blocks nothing (logged by theme id only, never its content), rather than failing the
 * request.
 */
final class ThemeBackgrounds {

    private static final Logger log = LoggerFactory.getLogger(ThemeBackgrounds.class);

    private ThemeBackgrounds() {
    }

    static Set<String> imageIds(ObjectMapper mapper, String themeId, String definition) {
        JsonNode background;
        try {
            background = mapper.readTree(definition).path("background");
        } catch (JsonProcessingException e) {
            log.warn("Stored definition of theme '{}' does not parse; treating it as having no background photo", themeId);
            return Set.of();
        }
        if (!"image".equals(background.path("type").asText())) {
            return Set.of();
        }
        Set<String> ids = new LinkedHashSet<>();
        for (String side : List.of("light", "dark")) {
            JsonNode id = background.path("value").path(side);
            if (id.isTextual()) {
                ids.add(id.asText());
            }
        }
        return Set.copyOf(ids);
    }
}
