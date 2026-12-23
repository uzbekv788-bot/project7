package dev.naparnik.entity;

import java.util.Map;

/** Number of phrase variants for every line in the language files: naparnik.say.KEY.0, .1, ... */
public final class Speech {
    private static final Map<String, Integer> VARIANTS = Map.ofEntries(
            Map.entry("hello", 3), Map.entry("follow", 3), Map.entry("stay", 2), Map.entry("mine", 3),
            Map.entry("chop", 2), Map.entry("farm", 2), Map.entry("hunt", 2), Map.entry("build", 2),
            Map.entry("build_done", 2), Map.entry("fine", 3), Map.entry("thanks", 3), Map.entry("diamond", 3),
            Map.entry("low_health", 2), Map.entry("revived", 2), Map.entry("downed", 2), Map.entry("full", 2),
            Map.entry("creeper", 2), Map.entry("called", 3), Map.entry("level_up", 2));

    private Speech() {
    }

    public static int variants(String key) {
        return VARIANTS.getOrDefault(key, 1);
    }
}
