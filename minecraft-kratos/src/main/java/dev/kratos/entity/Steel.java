package dev.kratos.entity;

import java.util.Locale;

/** What the Leviathan Axe, the Blades of Chaos and the Blade of Olympus sound like: the recordings, how long the longest take of each is (in ticks) and how loud it is. */
public enum Steel {
    /** Through the air, and through the air with all his weight behind it. */
    SWING(11, 0.8F),
    HEAVE(15, 1.0F),
    /** Into the ground, and into the ground with the frost on the blade: from the swing on, five ticks before it strikes. */
    SLAM(32, 1.3F),
    FROST(46, 1.6F),
    /** It leaves his hand; it comes back, and the last of it is the haft in his fist. */
    HURL(20, 1.1F),
    RETURN(20, 1.1F),
    /** The blades on their chains: one light blow, one with all of him behind it, and both of them into the ground. */
    BLADE(10, 0.75F),
    LASH(15, 1.0F),
    CRASH(26, 1.4F),
    /** The Blade of Olympus: through the air, into the ground, and when it comes to him. */
    SWORD(11, 0.9F),
    GLORY(30, 1.8F),
    SUMMON(32, 1.4F),
    /** The Horn of Sparta: Zeus calls his son by his name, out of the clouds. */
    CALL(92, 3.0F),

    // One recording for the whole of the move of the same name, from its first tick to its last.
    DANCE(98, 1.1F),
    AWAKEN(22, 1.1F),
    HEL(56, 1.7F),
    TEMPEST(84, 1.6F),
    WRATH(104, 1.7F),
    ANVIL(86, 1.7F),
    HELHEIM(84, 1.7F),
    THAMUR(123, 1.8F),
    BITE(53, 1.7F),
    FOG(60, 1.7F),
    SKADI(56, 1.6F),
    LANCE(50, 1.6F),
    ASCENT(60, 1.7F),
    RAKE(74, 1.7F),
    ROAR(100, 1.7F),
    STORM(70, 1.7F);

    /** Whether the recordings are there. */
    public static final boolean RECORDED = Steel.class.getResource("/assets/kratos/sounds/axe_swing1.ogg") != null;

    public final int ticks;
    public final float volume;

    Steel(int ticks, float volume) {
        this.ticks = ticks;
        this.volume = volume;
    }

    public String key() {
        return "axe." + name().toLowerCase(Locale.ROOT);
    }

    /** The recording of this very move, or null if it has none and every blow of it sounds for itself. */
    static Steel of(Move move) {
        if (move.ordinal() < Move.DANCE.ordinal() && move != Move.AWAKEN || !move.axe()) {
            return null;
        }
        for (Steel steel : values()) {
            if (steel.ordinal() >= DANCE.ordinal() && steel.name().equals(move.name())) {
                return steel;
            }
        }
        return null;
    }
}
