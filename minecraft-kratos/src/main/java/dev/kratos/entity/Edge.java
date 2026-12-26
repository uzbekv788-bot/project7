package dev.kratos.entity;

import dev.kratos.KratosMod;
import java.util.Set;
import net.minecraft.network.protocol.game.ClientboundStopSoundPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;

/**
 * Lets one hear the axe, on the server. A great move has a recording of its own, which breaks off if the move does; with all others each
 * blow sounds for itself.
 */
final class Edge {
    /** What the game itself has to offer for ice and steel: not needed where there are recordings. */
    private static final Set<SoundEvent> INSTEAD = Set.of(SoundEvents.CHAIN_PLACE, SoundEvents.PLAYER_ATTACK_SWEEP, SoundEvents.PLAYER_HURT_FREEZE, SoundEvents.GLASS_BREAK, SoundEvents.AMETHYST_BLOCK_BREAK,
            SoundEvents.TRIDENT_THROW, SoundEvents.TRIDENT_RETURN, SoundEvents.TRIDENT_THUNDER, SoundEvents.TRIDENT_RIPTIDE_2, SoundEvents.TRIDENT_RIPTIDE_3, SoundEvents.GENERIC_EXPLODE,
            SoundEvents.ELYTRA_FLYING, SoundEvents.PLAYER_BREATH, SoundEvents.ARMOR_EQUIP_NETHERITE);

    private final KratosEntity kratos;
    private Move ringing = Move.NONE;
    private int nextSlam;

    Edge(KratosEntity kratos) {
        this.kratos = kratos;
    }

    /** Whether a noise of the game's own is not to be heard with this move. */
    static boolean replaces(Move move, SoundEvent sound) {
        return Steel.RECORDED && move.axe() && INSTEAD.contains(sound);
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
        }
    }

    /** One of the blows, just before it falls. */
    void swing(Move move, Move.Strike strike, boolean ground) {
        if (move.axe() && strike.from() > 0 && Steel.of(move) == null) {
            play(ground || strike.power() >= 1.4F ? Steel.HEAVE : Steel.SWING, 1.0F);
        }
    }

    void hurl(Move move) {
        if (Steel.of(move) == null) {
            play(Steel.HURL, 1.0F);
        }
    }

    /** The ground bursts. Several in a row are one. */
    void slam(Move move, boolean blue, float strength) {
        if (Steel.of(move) == null && kratos.tickCount >= nextSlam) {
            nextSlam = kratos.tickCount + 9;
            play(blue ? Steel.FROST : Steel.SLAM, Math.min(1.25F, 0.75F + 0.2F * strength));
        }
    }

    private void play(Steel steel, float loud) {
        if (Steel.RECORDED && !kratos.level().isClientSide) {
            // Bound to him, like his voice. The long ones keep their pitch: they have to fit the move.
            float pitch = steel.ordinal() >= Steel.DANCE.ordinal() || steel == Steel.RETURN ? 1.0F : 0.94F + kratos.getRandom().nextFloat() * 0.12F;
            kratos.level().playSound(null, kratos, KratosMod.STEEL.get(steel).get(), SoundSource.NEUTRAL, steel.volume * loud, pitch);
        }
    }
}
