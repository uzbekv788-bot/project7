package dev.kratos.entity;

import dev.kratos.KratosMod;
import java.util.Set;
import net.minecraft.network.protocol.game.ClientboundStopSoundPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;

/**
 * Lets one hear the axe and the blades, on the server. A great move has a recording of its own, which breaks off if the move does; with all others each
 * blow sounds for itself.
 */
final class Edge {
    /** What the game itself has to offer for ice and steel: not needed where there are recordings. */
    private static final Set<SoundEvent> INSTEAD = Set.of(SoundEvents.CHAIN_PLACE, SoundEvents.PLAYER_ATTACK_SWEEP, SoundEvents.PLAYER_HURT_FREEZE, SoundEvents.GLASS_BREAK, SoundEvents.AMETHYST_BLOCK_BREAK,
            SoundEvents.TRIDENT_THROW, SoundEvents.TRIDENT_RETURN, SoundEvents.TRIDENT_THUNDER, SoundEvents.TRIDENT_RIPTIDE_2, SoundEvents.TRIDENT_RIPTIDE_3, SoundEvents.GENERIC_EXPLODE,
            SoundEvents.ELYTRA_FLYING, SoundEvents.PLAYER_BREATH, SoundEvents.ARMOR_EQUIP_NETHERITE);

    /** The same for fire and chains. */
    private static final Set<SoundEvent> BURNING = Set.of(SoundEvents.CHAIN_PLACE, SoundEvents.PLAYER_ATTACK_SWEEP, SoundEvents.GENERIC_EXPLODE, SoundEvents.TRIDENT_THROW);

    private final KratosEntity kratos;
    private Move ringing = Move.NONE;
    private int nextSlam;
    private int nextLash;

    Edge(KratosEntity kratos) {
        this.kratos = kratos;
    }

    /** Whether a noise of the game's own is not to be heard with this move. */
    static boolean replaces(Move move, SoundEvent sound) {
        return Steel.RECORDED && (move.fist() ? INSTEAD.contains(sound) : (move.strikes.length > 0 || move.chained()) && BURNING.contains(sound));
    }

    /**
     * Another move, or none: what was ringing breaks off if that one had not yet done its work after so many ticks. When the axe has only
     * been thrown and comes back now, nothing has been broken off.
     */
    void turn(Move next, int tick) {
        Steel before = Steel.of(ringing);
        if (before != null && tick < ringing.next && next != Move.RECALL && kratos.level() instanceof ServerLevel level && Steel.RECORDED) {
            ClientboundStopSoundPacket stop = new ClientboundStopSoundPacket(KratosMod.STEEL.get(before).getId(), SoundSource.NEUTRAL);
            level.players().forEach(player -> player.connection.send(stop));
        }
        ringing = next;
        Steel steel = Steel.of(next);
        if (steel != null) {
            play(steel, 1.0F);
        } else if (next == Move.RECALL) {
            play(Steel.RETURN, 1.0F);
        } else if (next == Move.SUMMON) {
            play(Steel.SUMMON, 1.0F);
        } else if (next.chained()) {
            play(Steel.LASH, 1.0F);
        }
    }

    /** The recordings of blows into the ground begin so many ticks before the axe strikes it: with the swing. */
    private static final int LEAD = 5;

    /** At every tick of a move: the blows that fall in a moment. Several into the ground in a row are one. */
    void tick(Move move, int tick) {
        if (Steel.RECORDED && !move.axe()) {
            burn(move, tick);
        }
        if (!Steel.RECORDED || !move.axe() || Steel.of(move) != null) {
            return;
        }
        int wheel = move == Move.FROSTWHEEL ? 9 : move == Move.WINTERWHEEL ? 26 : -1;
        if (wheel > 0 && tick == wheel - LEAD) {
            ground(true);
        }
        for (Move.Strike strike : move.strikes) {
            if (strike.impact() >= 0 && tick == Math.max(1, strike.impact() - LEAD)) {
                ground(move.blue());
            }
        }
        for (Move.Strike strike : move.strikes) {
            if (strike.from() > 0 && tick == Math.max(1, strike.from() - 1) && !buries(move, strike)) {
                play(strike.power() >= 1.4F ? Steel.HEAVE : Steel.SWING, 1.0F);
            }
        }
    }

    /** The blades: a whoosh of fire for every blow, but not for each of two that fall at once. */
    private void burn(Move move, int tick) {
        for (Move.Strike strike : move.strikes) {
            if (strike.impact() >= 0 && tick == Math.max(1, strike.impact() - 1) && kratos.tickCount >= nextSlam) {
                nextSlam = kratos.tickCount + 12;
                play(move.sword() ? Steel.GLORY : Steel.CRASH, 1.0F);
            } else if (strike.from() > 0 && tick == Math.max(1, strike.from() - 1) && kratos.tickCount >= nextLash) {
                nextLash = kratos.tickCount + 3;
                play(move.sword() ? Steel.SWORD : strike.power() >= 1.2F ? Steel.LASH : Steel.BLADE, 1.0F);
            }
        }
    }

    /** Whether this swing is the one that ends in the ground: then one hears it with that. */
    private static boolean buries(Move move, Move.Strike swing) {
        for (Move.Strike strike : move.strikes) {
            if (strike.impact() >= swing.from() && strike.impact() <= swing.to() + 1) {
                return true;
            }
        }
        return false;
    }

    private void ground(boolean blue) {
        if (kratos.tickCount >= nextSlam) {
            nextSlam = kratos.tickCount + 12;
            play(blue ? Steel.FROST : Steel.SLAM, 1.0F);
        }
    }

    void hurl(Move move) {
        if (Steel.of(move) == null) {
            play(Steel.HURL, 1.0F);
        }
    }

    private void play(Steel steel, float loud) {
        if (Steel.RECORDED && !kratos.level().isClientSide) {
            // Bound to him, like his voice. The long ones keep their pitch: they have to fit the move.
            float pitch = steel.ordinal() >= Steel.DANCE.ordinal() || steel == Steel.RETURN ? 1.0F : 0.97F + kratos.getRandom().nextFloat() * 0.06F;
            kratos.level().playSound(null, kratos, KratosMod.STEEL.get(steel).get(), SoundSource.NEUTRAL, steel.volume * loud * kratos.hush(), pitch);
        }
    }
}
