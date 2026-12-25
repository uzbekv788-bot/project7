package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;

/** Nobody stands stock-still while they wait: a few steps to another place beside the owner, a hop, a duck. And he gets out of their way. */
final class FidgetGoal extends Goal {
    /** Closer than this he is in the way. */
    private static final double TOO_CLOSE = 1.3D;

    private final CompanionEntity companion;
    private Vec3 spot = Vec3.ZERO;
    private int next;
    private int time;
    private double speed;

    FidgetGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE));
    }

    @Override
    public boolean canUse() {
        Player owner = companion.owner();
        if (owner == null || companion.order() != dev.naparnik.entity.Order.FOLLOW || companion.getTarget() != null || companion.isDowned() || companion.isNapping() || companion.isPassenger()
                || companion.isInWater() || !companion.onGround() || companion.distanceToSqr(owner) > 64.0D) {
            return false;
        }
        boolean crowded = companion.distanceToSqr(owner) < TOO_CLOSE * TOO_CLOSE;
        if (!crowded && companion.tickCount < next) {
            return false;
        }
        RandomSource random = companion.getRandom();
        next = companion.tickCount + 50 + random.nextInt(130);
        int dice = crowded ? 0 : random.nextInt(100);
        if (dice >= 88) {
            companion.getJumpControl().jump();
            return false;
        }
        if (dice >= 80) {
            companion.mimic().duckFor(5 + random.nextInt(8));
            return false;
        }
        if (dice >= 75) {
            companion.swing(InteractionHand.MAIN_HAND);
            return false;
        }
        Vec3 found = place(owner, random);
        if (found == null) {
            return false;
        }
        spot = found;
        speed = crowded ? 0.9D : 0.55D + random.nextDouble() * 0.25D;
        return true;
    }

    /** Somewhere else in the company of the owner, on the same level, and not right in front of their nose. */
    @Nullable
    private Vec3 place(Player owner, RandomSource random) {
        for (int i = 0; i < 10; i++) {
            double angle = random.nextDouble() * Math.PI * 2.0D;
            double far = 2.0D + random.nextDouble() * 2.5D;
            Vec3 pos = owner.position().add(Math.cos(angle) * far, 0.0D, Math.sin(angle) * far);
            double steps = pos.distanceTo(companion.position());
            BlockPos feet = BlockPos.containing(pos.x, companion.getY() + 0.1D, pos.z);
            if (steps < 1.0D || steps > 4.5D || !BlockSense.isOpen(companion.level(), feet) || !BlockSense.isOpen(companion.level(), feet.above()) || !BlockSense.isFloor(companion.level(), feet.below())
                    || passesThrough(owner.position(), companion.position(), pos)
                    || pos.subtract(owner.position()).normalize().dot(owner.getViewVector(1.0F)) > 0.92D && far < 3.0D) {
                continue;
            }
            return new Vec3(pos.x, companion.getY(), pos.z);
        }
        return null;
    }

    /** Around the owner, not between their feet. */
    private static boolean passesThrough(Vec3 owner, Vec3 from, Vec3 to) {
        Vec3 way = to.subtract(from);
        double along = Math.max(0.0D, Math.min(1.0D, owner.subtract(from).dot(way) / Math.max(0.01D, way.lengthSqr())));
        return along > 0.1D && from.add(way.scale(along)).distanceTo(owner) < 1.4D;
    }

    @Override
    public void start() {
        time = 0;
        companion.getNavigation().moveTo(spot.x, spot.y, spot.z, speed);
    }

    @Override
    public boolean canContinueToUse() {
        return ++time < 40 && !companion.getNavigation().isDone() && companion.getTarget() == null;
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }
}
