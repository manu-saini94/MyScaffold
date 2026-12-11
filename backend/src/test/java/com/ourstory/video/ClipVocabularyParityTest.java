package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

/** clip-vocabulary.json pins the reel filters and transitions here and in the frontend (reel.test.ts). */
class ClipVocabularyParityTest {

    @Test
    void theServerKnowsExactlyTheListedFiltersAndTransitions() throws IOException {
        try (InputStream in = getClass().getResourceAsStream("/clip-vocabulary.json")) {
            JsonNode root = new ObjectMapper().readTree(in);
            assertThat(names(ClipEffects.Filter.values())).isEqualTo(texts(root.get("filters")));
            assertThat(names(ClipEffects.Transition.values())).isEqualTo(texts(root.get("transitions")));
        }
    }

    private static List<String> names(Enum<?>[] values) {
        return Arrays.stream(values).map(Enum::name).toList();
    }

    private static List<String> texts(JsonNode array) {
        List<String> out = new ArrayList<>();
        array.forEach(n -> out.add(n.asText()));
        return out;
    }
}
