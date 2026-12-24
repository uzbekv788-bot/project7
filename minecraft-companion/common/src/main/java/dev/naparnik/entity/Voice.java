package dev.naparnik.entity;

/** What he says out loud: calls for the owner, and lines that fit the moment. */
public enum Voice {
    // Calls: across the mine, for something really big, up close, asking where the owner is, or just under his breath.
    FAR(4.0F, "shout_far"), TERESA(4.0F, "shout_teresa"), NEAR(1.5F, "shout_near"), ASK(1.5F, "shout_ask"), SOFT(1.0F, "shout_soft"),

    /** The owner has come after a long wait. */
    FINALLY("line_finally", 6000),
    HI("line_hi", 6000),
    MY_NAME("line_name", 24000),
    THANKS("line_thanks", 6000),
    /** He had warned about it. */
    THOUGHT_SO("line_thought", 6000),
    /** Together they beat a whole crowd. */
    BOYS("line_boys", 6000),
    /** Helps himself from a chest. */
    IF_I_MAY("line_may", 6000),
    POINT_TAKEN("line_point", 6000),
    /** To the last monster of a small fight. */
    THANKS_FOR_TIME("line_time", 6000),
    /** The owner has hit him. */
    HUG_OR_HIT("line_hug", 6000),
    /** An explosion, or a crowd all at once. */
    OUT_OF_ORDER(3.0F, "line_order", 6000),
    /** The owner wants something that does not work. */
    NO_YOU_CANT("line_cant", 6000),
    OKAY_WELL("line_okay", 6000);

    /** Sound volume; every whole unit carries 16 blocks. */
    public final float volume;
    /** Name of the sound event and of the chat line. */
    public final String key;
    /** A line is not repeated for this many ticks; 0 for calls. */
    public final int rest;

    Voice(float volume, String key) {
        this(volume, key, 0);
    }

    Voice(String key, int rest) {
        this(1.5F, key, rest);
    }

    Voice(float volume, String key, int rest) {
        this.volume = volume;
        this.key = key;
        this.rest = rest;
    }

    public boolean isLine() {
        return rest > 0;
    }
}
