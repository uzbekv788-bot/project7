package dev.naparnik.entity;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.phys.Vec3;

/** Hauls the owner out of the lava and beats out their burning clothes. */
final class OwnerRescue {
    private static final double REACH = 32.0D;
    /** Ticks in the lava before he has got hold of them. The first burn comes at once, the second after half a second. */
    private static final int GRASP = 6;

    private final CompanionEntity companion;
    private final SafeGround ground = new SafeGround();
    private int sinking;
    private int lastOut = -1000;

    OwnerRescue(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Every tick. */
    void tick() {
        if (companion.isDowned() || !(companion.owner() instanceof ServerPlayer owner) || !owner.isAlive() || owner.isCreative() || owner.isSpectator()) {
            sinking = 0;
            return;
        }
        ground.enter(owner.level());
        if (!owner.isInLava()) {
            sinking = 0;
            if (companion.tickCount % 5 == 0) {
                ground.note(owner);
            }
            boolean again = companion.tickCount - lastOut < 60; // beating it out does not help, but a potion would
            if (companion.tickCount % 10 == 0 && owner.isOnFire() && companion.distanceTo(owner) < 6.0F && !isFireproof(owner)
                    && !(again && companion.hands().findSlot(NetherCare::isAgainstFire) >= 0)) {
                lastOut = companion.tickCount;
                owner.clearFire();
                show(owner);
                companion.say("fire_out", 200);
            }
            return;
        }
        if (companion.distanceTo(owner) > REACH || owner.isPassenger() || isFireproof(owner) || ++sinking < GRASP) {
            return;
        }
        BlockPos shore = ground.findShore(owner.blockPosition());
        if (shore == null) {
            return;
        }
        sinking = 0;
        owner.connection.teleport(shore.getX() + 0.5D, shore.getY(), shore.getZ() + 0.5D, owner.getYRot(), owner.getXRot());
        owner.setDeltaMovement(Vec3.ZERO);
        owner.fallDistance = 0.0F;
        owner.clearFire();
        show(owner);
        companion.say("pulled_out", 0);
    }

    private static boolean isFireproof(ServerPlayer owner) {
        return owner.getActiveEffects().stream().anyMatch(Compat::isFireResistance);
    }

    private void show(ServerPlayer owner) {
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        companion.swing(InteractionHand.MAIN_HAND);
        companion.serverLevel().playSound(null, owner.blockPosition(), SoundEvents.FIRE_EXTINGUISH, SoundSource.PLAYERS, 0.7F, 1.0F);
        companion.serverLevel().sendParticles(ParticleTypes.LARGE_SMOKE, owner.getX(), owner.getY() + 1.0D, owner.getZ(), 12, 0.3D, 0.6D, 0.3D, 0.02D);
    }
}
