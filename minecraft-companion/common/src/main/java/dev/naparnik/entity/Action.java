package dev.naparnik.entity;

import java.util.Locale;

/**
 * Everything the owner can ask for. Menu buttons, chat phrases and commands all end up here.
 * The ordinal travels in the vanilla container-button packet, so only append new values at the end.
 */
public enum Action {
    FOLLOW, STAY, MINE, DIAMONDS, CHOP, FARM, HUNT,
    BUILD_HOUSE, BUILD_TOWER, BUILD_BRIDGE, BUILD_WALL,
    SET_HOME, DEPOSIT, GIVE_ALL, CALL,
    STANCE, PICKUP, TORCHES, SKIN, STATUS, IRON, GOLD, COAL, SHOUT, LEAD_HOME, PROSPECT, PHRASE, COLLECT, CLEAR_LIST,
    NEXT_STEP, RODS, PEARLS, BARTER, FORTRESS, WARPED_FOREST, STRONGHOLD, BUILD_PORTAL, POWDER;

    private static final Action[] VALUES = values();

    public static Action byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : null;
    }

    public String key() {
        return "naparnik.action." + name().toLowerCase(Locale.ROOT);
    }
}
