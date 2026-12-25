package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** Remembers where he last stood safely, and gets him back there when he has been knocked into lava. */
final class LavaGuard {
    /** Ticks in the lava before he has hauled himself out. */
    private static final int PATIENCE = 8;
    /** Fire hurts him, but never knocks him out. */
    private static final float LAST_HEARTS = 6.0F;

    private final CompanionEntity companion;
    private final SafeGround ground = new SafeGround();
    private int burning;
    /** Where he burnt himself last. */
    @Nullable
    private BlockPos hot;
    private int hotUntil;

    LavaGuard(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Whether this step takes him back to where he has burnt himself. */
    boolean leadsIntoHeat(BlockPos from, BlockPos to) {
        return hot != null && companion.tickCount < hotUntil && ground.level() == companion.level() && hot.closerThan(to, 6.0D) && hot.distSqr(to) <= hot.distSqr(from);
    }

    /** What is left of the damage done by fire or lava. */
    float soften(float amount) {
        return Math.min(amount * 0.5F, companion.getHealth() - LAST_HEARTS);
    }

    void tick() {
        ground.enter(companion.level());
        if (!companion.isInLava()) {
            burning = 0;
            if (companion.tickCount % 5 == 0) {
                ground.note(companion);
            }
            return;
        }
        companion.stopMakingWay();
        if (++burning < PATIENCE) {
            companion.getNavigation().stop();
            return;
        }
        burning = 0;
        hot = companion.blockPosition();
        hotUntil = companion.tickCount + 3600;
        BlockPos shore = ground.findShore(companion.blockPosition());
        if (shore == null) {
            Companions.rescue(companion);
        } else {
            companion.teleportTo(shore.getX() + 0.5D, shore.getY(), shore.getZ() + 0.5D);
            companion.setDeltaMovement(Vec3.ZERO);
            companion.fallDistance = 0.0F;
        }
        companion.clearFire();
        companion.steer(null);
        companion.serverLevel().sendParticles(ParticleTypes.LARGE_SMOKE, companion.getX(), companion.getY() + 1.0D, companion.getZ(), 12, 0.3D, 0.6D, 0.3D, 0.02D);
        companion.say("hot", 200);
    }
}
