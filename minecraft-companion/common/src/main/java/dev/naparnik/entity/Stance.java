package dev.naparnik.entity;

/** Who the companion is willing to fight. */
public enum Stance {
    AGGRESSIVE, DEFENSIVE, PASSIVE;

    private static final Stance[] VALUES = values();

    public static Stance byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : AGGRESSIVE;
    }

    /** The button in the menu never leads to {@link #PASSIVE}: too easily pressed, and then he watches his owner die. */
    public Stance next() {
        return this == AGGRESSIVE ? DEFENSIVE : AGGRESSIVE;
    }

    public String key() {
        return "naparnik.stance." + name().toLowerCase(java.util.Locale.ROOT);
    }
}
