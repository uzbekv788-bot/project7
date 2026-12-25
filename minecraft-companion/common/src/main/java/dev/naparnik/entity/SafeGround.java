package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.ArrayDeque;

/** Remembers where somebody last stood safely, and finds the way back out of lava for them. */
final class SafeGround {
    /** The latest first. */
    private final ArrayDeque<BlockPos> safe = new ArrayDeque<>();
    @Nullable
    private Level level;

    Level level() {
        return level;
    }

    /** A few times a second, while they are not in the lava. */
    void note(LivingEntity walker) {
        enter(walker.level());
        BlockPos feet = walker.blockPosition();
        if (walker.onGround() && (safe.isEmpty() || !safe.peekFirst().closerThan(feet, 3.0D)) && isSafe(feet)) {
            safe.addFirst(feet);
            if (safe.size() > 24) {
                safe.removeLast();
            }
        }
    }

    void enter(Level world) {
        if (level != world) {
            safe.clear();
            level = world;
        }
    }

    /** Back to where they have come from, or else the nearest firm ground. */
    @Nullable
    BlockPos findShore(BlockPos in) {
        BlockPos close = null;
        for (BlockPos pos : safe) {
            if (pos.closerThan(in, 64.0D) && BlockSense.isReady(level, pos) && isSafe(pos)) {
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
