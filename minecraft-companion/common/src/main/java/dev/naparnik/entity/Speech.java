package dev.naparnik.entity;

import java.util.Map;

/** Number of phrase variants for every line in the language files: naparnik.say.KEY.0, .1, ... */
public final class Speech {
    private static final Map<String, Integer> VARIANTS = Map.ofEntries(
            Map.entry("hello", 3), Map.entry("follow", 3), Map.entry("stay", 2), Map.entry("mine", 3),
            Map.entry("chop", 2), Map.entry("farm", 2), Map.entry("hunt", 2), Map.entry("build", 2),
            Map.entry("build_done", 2), Map.entry("fine", 3), Map.entry("thanks", 3), Map.entry("diamond", 3),
            Map.entry("low_health", 2), Map.entry("downed", 2), Map.entry("revived", 2), Map.entry("full", 2),
            Map.entry("creeper", 2), Map.entry("called", 3), Map.entry("level_up", 2), Map.entry("shout_far", 2),
            Map.entry("shout_near", 2), Map.entry("debris", 2), Map.entry("pulled_out", 2), Map.entry("prospect", 2), Map.entry("shout_ask", 2), Map.entry("find_treasure", 2), Map.entry("find_ore", 2), Map.entry("find_common", 2),
            Map.entry("find_cave", 2), Map.entry("look_here", 3), Map.entry("good_night", 2), Map.entry("good_morning", 2),
            Map.entry("evening", 2), Map.entry("idle", 4), Map.entry("got_gun", 2), Map.entry("lead", 2),
            Map.entry("come_on", 2), Map.entry("guide_wait", 2), Map.entry("fetch", 2), Map.entry("home_here", 2), Map.entry("with_you", 2), Map.entry("behind_you", 2),
            Map.entry("hot", 2), Map.entry("mark_ok", 2));

    private Speech() {
    }

    public static int variants(String key) {
        return VARIANTS.getOrDefault(key, 1);
    }
}
