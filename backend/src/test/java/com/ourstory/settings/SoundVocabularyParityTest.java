package com.ourstory.settings;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** sound-vocabulary.json pins the sound presets here and in the frontend (soundEngine.test.ts reads the same file). */
class SoundVocabularyParityTest {

    @Test
    void theServerAllowsExactlyTheListedSounds() throws IOException {
        List<String> listed = new ArrayList<>();
        try (InputStream in = getClass().getResourceAsStream("/sound-vocabulary.json")) {
            JsonNode root = new ObjectMapper().readTree(in);
            root.get("sounds").forEach(n -> listed.add(n.asText()));
        }
        assertThat(SettingsValidator.SOUNDS).containsExactlyElementsOf(listed);
    }
}
