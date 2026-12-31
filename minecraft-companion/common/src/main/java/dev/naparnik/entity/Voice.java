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
    COME_ON("line_comeon", 37, 0),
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
    LOONY("line_loony", 23, 500),
    /** Another list. That takes a while. */
    NEED_TIME("line_need", 28, 0),
    /** And one more list. */
    NEED_REST("line_hour", 48, 0),
    /** Hurt, and nothing to eat in his bag. */
    GUM("line_gum", 31, 6000),
    /** Sent for diamonds. */
    DIAMOND_RING("line_diamond", 30, 0),
    /** Told to build a house. */
    BUILDING_HOUSE("line_house", 20, 0),
    /** The house is finished, and it is as it is. */
    SLANTY("line_slanty", 95, 0),
    /** Told to do something: from now on it is his business. */
    TAKE_IT_FROM_HERE("line_takeover", 57, 0),
    MY_PLEASURE("line_pleasure", 12, 0),
    OF_COURSE("line_ofcourse", 15, 0),
    AGREE("line_agree", 33, 0),
    /** Hands something over. */
    HAVE_IT("line_haveit", 20, 0),
    /** Hands over something really precious. */
    YOURS("line_yours", 72, 0),
    /** Out of ammunition. */
    NO_REAL_GUN("line_nogun", 64, 2400),
    /** A whole crowd has been beaten. */
    NERVOUS("line_nervous", 38, 2400),
    /** Called back from the hunt. */
    CHASE("line_chase", 27, 0),
    /** Asked what comes next. */
    REVEALED("line_revealed", 21, 0),
    /** He is lost, or has just woken up. */
    NO_IDEA("line_noidea", 63, 0),
    /** In another world for the first time in a while. */
    INTERESTING_PLACE("line_place", 60, 12000),
    /** Something has been easy. */
    ROCKET_SURGERY("line_rocket", 41, 0),
    /** Something is finished that he is not too proud of. */
    A_START("line_start", 14, 0),
    /** Called, and he was thinking of something else. */
    DISTRACTED("line_distracted", 24, 0),
    /** Back on his feet. */
    WALK_IT_OFF("line_walk", 54, 0),
    /** Only wants to put something into a chest. */
    STOPPING_BY("line_stopping", 50, 2400),
    /** Over a witch or an illager. */
    FRAUD("line_fraud", 39, 1200),
    /** That went well. */
    TALKING_ABOUT("line_talking", 40, 0),
    /** He does not know the way after all. */
    GUESSING("line_guess", 18, 0),
    GOOD_TO_SEE("line_see", 21, 0),
    /** The owner has died and is back. */
    SPELL("line_spell", 56, 200),
    /** The owner sees things: dizzy, blind or in the dark of a warden. */
    VISIONS("line_visions", 51, 2400),
    /** Only one is left of a whole crowd. */
    ONE_MORE("line_onemore", 20, 900),
    /** The owner is in a bad way, in the middle of a fight. */
    DOING_FINE("line_fine", 45, 1800),
    /** The owner has beaten something big. */
    VERY_WELL("line_well", 17, 600),
    HOW_I_DO("line_howido", 19, 0),
    /** The owner has reached another ten levels. */
    CONGRATULATIONS("line_congrats", 18, 1200),
    /** The owner asks for something that does not work. */
    DIFFERENT("line_different", 25, 0),
    NOT_LIKE_THAT("line_works", 30, 0),
    /** Everybody goes for the owner, and nobody for him. */
    LEAVE_ME_ALONE("line_alone", 41, 6000),
    /** It is quiet down there. */
    NO_SPIRITS("line_spirits", 34, 12000),
    /** Has been called, and here he is. */
    FINDABLE("line_findable", 37, 0),
    /** The owner has hit him again; or he comes back with nothing. */
    SORRY("line_sorry", 37, 100),
    TAKE_IT_EASY("line_easy", 22, 100),
    /** Thinks about the way. */
    FIGURING_OUT("line_figuring", 46, 1200);

    /** When something does not work. */
    public static final java.util.Set<Voice> REFUSALS = java.util.EnumSet.of(MAYBE_NOT, NOT_LIKE_THAT, DIFFERENT);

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
