package dev.kratos.entity;

import java.util.List;
import java.util.Locale;

/**
 * His voice. The recordings are not part of the public sources: they go into voice/assets/kratos (sounds.json and sounds/*.ogg),
 * and without them he is silent. A shout has many takes under one name; the words have one each.
 */
public enum Voice {
    /** A short one with a light blow, a deeper one with a heavy blow, a roar with the greatest. */
    LIGHT(8, 1.0F),
    HEAVY(14, 1.2F),
    RAGE(24, 1.6F),
    ROAR(36, 2.2F),
    /** A leap, a throw, a chain on its way. */
    EFFORT(8, 0.9F),
    /** Somebody comes apart in his hands: what he shouts, and what one hears of the other. */
    TEAR(26, 1.6F),
    FLESH(16, 1.3F),
    PAIN(12, 1.1F),

    RETURNED("Zeus! Your son has returned! I bring the destruction of Olympus!", 140, 3.0F),
    GATES("The gates of Hades have never held me.", 56, 1.5F),
    HANDS("The hands of death could not defeat me.", 56, 1.5F),
    REVENGE("I will have my revenge!", 50, 1.8F),
    DENY("Do not deny me my revenge!", 44, 1.6F),
    SHOW("Show yourself!", 26, 1.6F),
    COWARD("Face me, coward!", 28, 1.6F),
    WARRIOR("A true warrior does not hide.", 56, 1.5F),
    PREPARE("Then prepare for your death.", 44, 1.5F),
    FALL("They will fall as well.", 36, 1.5F),
    SUFFER("Let them suffer.", 30, 1.4F),
    MY_WAR("No! This is my war. Not yours!", 60, 1.6F),
    HAD_TO_BE("I did what had to be done.", 40, 1.3F),
    OVERESTIMATE("The Olympians overestimate themselves.", 64, 1.3F),
    HELPFUL("You have been truly helpful.", 44, 1.2F),
    CALM("Calm yourself.", 26, 1.2F),
    MEANING("What is the meaning of this?", 30, 1.4F),
    CONCERN("Your child is not my concern.", 40, 1.2F),
    LOST("All I remember is what I have lost.", 70, 1.2F);

    static final List<Voice> ARRIVAL = List.of(RETURNED);
    static final List<Voice> CALLED = List.of(MEANING);
    static final List<Voice> STAY = List.of(CALM);
    static final List<Voice> FOLLOW = List.of(MY_WAR);
    static final List<Voice> THANKS = List.of(HELPFUL);
    static final List<Voice> ENEMY = List.of(SHOW, COWARD, WARRIOR, PREPARE);
    static final List<Voice> GREAT_ENEMY = List.of(REVENGE, PREPARE, DENY);
    static final List<Voice> VICTORY = List.of(FALL, SUFFER, HAD_TO_BE);
    static final List<Voice> GREAT_VICTORY = List.of(OVERESTIMATE);
    static final List<Voice> RISEN = List.of(GATES, HANDS);
    static final List<Voice> THOUGHT = List.of(LOST, CONCERN);

    /** Whether the recordings are there. */
    public static final boolean RECORDED = Voice.class.getResource("/assets/kratos/sounds.json") != null;

    /** The words, or null if it is only a shout. */
    public final String text;
    public final int ticks;
    public final float volume;

    Voice(int ticks, float volume) {
        this(null, ticks, volume);
    }

    Voice(String text, int ticks, float volume) {
        this.text = text;
        this.ticks = ticks;
        this.volume = volume;
    }

    public String key() {
        return "voice." + name().toLowerCase(Locale.ROOT);
    }

    public boolean isWords() {
        return text != null;
    }

    boolean isLouder() {
        return this == RAGE || this == ROAR || this == TEAR || this == PAIN;
    }
}
