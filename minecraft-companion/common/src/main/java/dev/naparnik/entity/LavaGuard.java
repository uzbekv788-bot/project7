package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;

/** Remembers where he last stood safely, and gets him back there when he has been knocked into lava. */
final class LavaGuard {
    /** Ticks in the lava before he has hauled himself out. */
    private static final int PATIENCE = 8;
    /** Fire hurts him, but never knocks him out. */
    private static final float LAST_HEARTS = 6.0F;

    private final CompanionEntity companion;
    /** Places where he has stood safely, the latest first. */
    private final ArrayDeque<BlockPos> safe = new ArrayDeque<>();
    @Nullable
    private Level safeLevel;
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
        return hot != null && companion.tickCount < hotUntil && safeLevel == companion.level() && hot.closerThan(to, 6.0D) && hot.distSqr(to) <= hot.distSqr(from);
    }

    /** What is left of the damage done by fire or lava. */
    float soften(float amount) {
        return Math.min(amount * 0.5F, companion.getHealth() - LAST_HEARTS);
    }

    void tick() {
        if (safeLevel != companion.level()) {
            safe.clear();
            safeLevel = companion.level();
        }
        if (!companion.isInLava()) {
            burning = 0;
            BlockPos feet = companion.blockPosition();
            if (companion.tickCount % 5 == 0 && companion.onGround() && (safe.isEmpty() || !safe.peekFirst().closerThan(feet, 3.0D)) && isSafe(feet)) {
                safe.addFirst(feet);
                if (safe.size() > 24) {
                    safe.removeLast();
                }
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
        BlockPos shore = findShore(companion.blockPosition());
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

    /** Back to where he has come from, or else the nearest firm ground. */
    @Nullable
    private BlockPos findShore(BlockPos in) {
        BlockPos close = null;
        for (BlockPos pos : safe) {
            if (pos.closerThan(in, 64.0D) && BlockSense.isReady(companion.level(), pos) && isSafe(pos)) {
                if (!pos.closerThan(in, 4.0D)) {
                    return pos;
                }
                close = close == null ? pos : close; // the lava may still be on its way there
            }
        }
        if (close != null) {
            return close;
        }
        for (int range = 6; range <= 24; range += 6) {
            BlockPos best = null;
            for (BlockPos pos : BlockPos.betweenClosed(in.offset(-range, -range, -range), in.offset(range, range * 2, range))) {
                if ((best == null || pos.distSqr(in) < best.distSqr(in)) && isSafe(pos)) {
                    best = pos.immutable();
                }
            }
            if (best != null) {
                return best;
            }
        }
        return null;
    }

    /** Firm ground, and no lava right beside it. */
    private boolean isSafe(BlockPos feet) {
        Level level = companion.level();
        if (!BlockSense.isFloor(level, feet.below()) || !BlockSense.isOpen(level, feet) || !BlockSense.isOpen(level, feet.above())) {
            return false;
        }
        for (Direction side : Direction.Plane.HORIZONTAL) {
            if (BlockSense.isLava(level, feet.relative(side)) || BlockSense.isLava(level, feet.relative(side).below())) {
                return false;
            }
        }
        return true;
    }
}
