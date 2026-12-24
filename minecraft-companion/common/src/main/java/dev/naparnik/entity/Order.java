package dev.naparnik.entity;

/** What the companion is doing right now. */
public enum Order {
    FOLLOW, STAY, MINE, CHOP, FARM, HUNT, BUILD, DEPOSIT, LEAD, PROSPECT, RODS, PEARLS, BARTER, FETCH, GUIDE, POWDER;

    private static final Order[] VALUES = values();

    public static Order byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : FOLLOW;
    }

    public boolean isJob() {
        return this == MINE || this == FARM || this == BUILD || this == DEPOSIT || this == GUIDE || isTrip();
    }

    /** Takes him a long way off, and back to the owner afterwards. */
    public boolean isTrip() {
        return this == PROSPECT || this == CHOP || this == HUNT || this == RODS || this == PEARLS || this == BARTER || this == FETCH || this == POWDER;
    }

    public String key() {
        return "naparnik.order." + name().toLowerCase(java.util.Locale.ROOT);
    }
}
