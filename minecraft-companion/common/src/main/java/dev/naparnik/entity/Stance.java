package dev.naparnik.entity;

/** Who the companion is willing to fight. */
public enum Stance {
    AGGRESSIVE, DEFENSIVE, PASSIVE;

    private static final Stance[] VALUES = values();

    public static Stance byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : AGGRESSIVE;
    }

    public Stance next() {
        return VALUES[(ordinal() + 1) % VALUES.length];
    }

    public String key() {
        return "naparnik.stance." + name().toLowerCase(java.util.Locale.ROOT);
    }
}
