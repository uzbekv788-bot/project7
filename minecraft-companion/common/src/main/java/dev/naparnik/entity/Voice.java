package dev.naparnik.entity;

/** What he says out loud: calls for the owner, and lines that fit the moment. */
public enum Voice {
    // Calls: across the mine, for something really big, up close, asking where the owner is, or just under his breath.
    FAR(4.0F, "shout_far"), TERESA(4.0F, "shout_teresa"), NEAR(1.5F, "shout_near"), ASK(1.5F, "shout_ask"), SOFT(1.0F, "shout_soft"),

    // Lines: how long they take and how long he does not repeat them, in ticks. Answers to the owner may be repeated at once.
    /** The owner has come from afar. */
    FINALLY("line_finally", 23, 400),
    HI("line_hi", 46, 0),
    MY_NAME("line_name", 25, 24000),
    THANKS("line_thanks", 12, 60),
    /** He had warned about it. */
    THOUGHT_SO("line_thought", 16, 1200),
    /** In the middle of a fight, or over a beaten monster. */
    BOYS("line_boys", 32, 0),
    /** Helps himself from a chest. */
    IF_I_MAY("line_may", 38, 6000),
    POINT_TAKEN("line_point", 16, 0),
    /** To a beaten monster. */
    THANKS_FOR_TIME("line_time", 15, 0),
    /** The owner has hit him. */
    HUG_OR_HIT("line_hug", 59, 200),
    /** An explosion, or a crowd all at once. */
    OUT_OF_ORDER(3.0F, "line_order", 54, 6000, true),
    /** Told to wait. */
    OKAY_WELL("line_okay", 36, 0),
    /** Gladly does what the owner asks. */
    NO_PROBLEM("line_problem", 14, 0),
    /** A whole list of ores! He goes, but does not feel like it. */
    COME_ON("line_comeon", 11, 0),
    /** Sent off on his own. */
    GREAT_TIME("line_great", 24, 0),
    /** The owner has been standing around for a long time. */
    CAN_WE_GO("line_go", 9, 6000),
    /** Over a monster that has given him trouble for a while. */
    ANNOYING("line_annoying", 47, 1800),
    /** Has beaten somebody at arm's length. */
    TWEAKED("line_nose", 24, 1200),
    /** The owner asks for something that does not work. */
    MAYBE_NOT("line_maybe", 18, 0),
    /** The owner has changed their mind about the list. */
    WHY_NOT("line_why", 19, 0),
    /** He has lost the owner. */
    SEEN_LISBON("line_seen", 38, 1200),
    /** Meets a zombie, or has just finished one off. */
    LOONY("line_loony", 23, 500);

    /** Sound volume; every whole unit carries 16 blocks. */
    public final float volume;
    /** Name of the sound event and of the chat line. */
    public final String key;
    /** How long it takes him to say it. */
    public final int length;
    /** A line is not repeated for this many ticks. */
    public final int rest;
    private final boolean line;

    Voice(float volume, String key) {
        this(volume, key, 50, 0, false);
    }

    Voice(String key, int length, int rest) {
        this(1.5F, key, length, rest, true);
    }

    Voice(float volume, String key, int length, int rest, boolean line) {
        this.volume = volume;
        this.key = key;
        this.length = length;
        this.rest = rest;
        this.line = line;
    }

    /** One of his lines, not a call. */
    public boolean isLine() {
        return line;
    }
}
