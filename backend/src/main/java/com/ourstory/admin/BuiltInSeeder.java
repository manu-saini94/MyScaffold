package com.ourstory.admin;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.stereotype.Component;

/**
 * Upserts every built-in theme and layout as {@code built_in = TRUE} on every startup, before the web server starts
 * (like UnlockBootstrap), so a changed classpath file reaches the database with the next deploy. A row that already
 * matches is left alone. A CUSTOM row that happens to hold a built-in's id is never overwritten (warned and skipped).
 * Built-in rows whose file was removed stay: a chapter may still use them.
 */
@Component
public class BuiltInSeeder implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(BuiltInSeeder.class);

    private final BuiltInScenes builtIns;
    private final SceneRepository scenes;
    private final SceneJson json;
    private final Clock clock;

    public BuiltInSeeder(BuiltInScenes builtIns, SceneRepository scenes, SceneJson json, Clock clock) {
        this.builtIns = builtIns;
        this.scenes = scenes;
        this.json = json;
        this.clock = clock;
    }

    @Override
    public void afterSingletonsInstantiated() {
        seed();
    }

    /** @return how many rows were inserted or updated */
    int seed() {
        int changed = 0;
        Instant now = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
        for (SceneKind kind : SceneKind.values()) {
            for (BuiltInScenes.Preset preset : builtIns.all(kind).values()) {
                if (upsert(kind, preset, now)) {
                    changed++;
                }
            }
        }
        if (changed > 0) {
            log.info("Built-in scenes: {} inserted or updated", changed);
        }
        return changed;
    }

    private boolean upsert(SceneKind kind, BuiltInScenes.Preset preset, Instant now) {
        String definition = json.write(preset.definition());
        var existing = scenes.findById(kind, preset.id());
        if (existing.isEmpty()) {
            scenes.insert(kind, new SceneRow(preset.id(), preset.name(), true, null, definition, now, now));
            return true;
        }
        SceneRow row = existing.get();
        if (!row.builtIn()) {
            log.warn("{} '{}' is a custom row with a built-in id; the built-in was not applied", kind.label,
                    preset.id());
            return false;
        }
        if (row.name().equals(preset.name()) && row.definition().equals(definition) && row.basedOn() == null) {
            return false;
        }
        return scenes.update(kind, new SceneRow(row.id(), preset.name(), true, null, definition, row.createdAt(),
                now));
    }
}
