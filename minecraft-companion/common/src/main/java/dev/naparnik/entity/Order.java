package dev.naparnik.entity;

/** What the companion is doing right now. */
public enum Order {
    FOLLOW, STAY, MINE, CHOP, FARM, HUNT, BUILD, DEPOSIT, LEAD, PROSPECT;

    private static final Order[] VALUES = values();

    public static Order byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : FOLLOW;
    }

    public boolean isJob() {
        return this == MINE || this == CHOP || this == HUNT || this == FARM || this == BUILD || this == DEPOSIT || this == PROSPECT;
    }

    /** Takes him a long way off, and back to the owner afterwards. */
    public boolean isTrip() {
        return this == PROSPECT || this == CHOP || this == HUNT;
    }

    public String key() {
        return "naparnik.order." + name().toLowerCase(java.util.Locale.ROOT);
    }
}
