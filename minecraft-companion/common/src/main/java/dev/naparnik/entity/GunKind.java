package dev.naparnik.entity;

/** The classes TaCZ sorts its guns into, with the distance each one is good for. */
public enum GunKind {
    PISTOL(22, 6), SMG(22, 10), RIFLE(32, 10), MG(32, 16), SHOTGUN(12, 3), SNIPER(44, 2), LAUNCHER(36, 1);

    public final double range;
    /** Ticks of holding the trigger before a short pause. */
    public final int burst;

    GunKind(double range, int burst) {
        this.range = range;
        this.burst = burst;
    }

    static GunKind byType(String type) {
        return switch (type) {
            case "pistol" -> PISTOL;
            case "smg" -> SMG;
            case "mg" -> MG;
            case "shotgun" -> SHOTGUN;
            case "sniper" -> SNIPER;
            case "rpg" -> LAUNCHER;
            default -> RIFLE;
        };
    }

    /** How suitable the gun is at this distance; negative means it must not be used at all. */
    double score(double distance) {
        return switch (this) {
            case PISTOL -> 2.5D;
            case SMG -> distance < 16.0D ? 5.5D : 3.0D;
            case RIFLE -> 5.0D;
            case MG -> 5.2D;
            case SHOTGUN -> distance < 9.0D ? 6.0D : 1.5D;
            case SNIPER -> distance < 9.0D ? 2.0D : distance < 20.0D ? 4.0D : 6.5D;
            case LAUNCHER -> distance < 13.0D ? -1.0D : 1.0D; // only when there is nothing better
        };
    }
}
