package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** A long way on foot. Where there is no path he cuts steps and builds bridges, so he gets out of any hole. */
public final class Trek {
    /** Ticks without getting any closer before he gives up. */
    private static final int HOPELESS = 500;
    /** Ticks on one trip he spends on getting stones. */
    private static final int LONGEST_BREAK = 1200;

    private final CompanionEntity companion;
    private final Hands hands;
    @Nullable
    private BlockPos goal;
    /** Where the owner was when he set out for them. */
    @Nullable
    private BlockPos meeting;
    private double nearest;
    private int idle;
    private boolean cutting;
    private boolean gathering;
    private int gathered;

    public Trek(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
    }

    @Override
    public String toString() {
        return (gathering ? "gathering" : cutting ? "cutting, " + companion.wayState() : "walking") + " idle " + idle;
    }

    /** One tick on the way. STUCK means that he does not get there at all. */
    public Hands.Walk to(BlockPos target, double reach) {
        double distance = companion.position().distanceTo(Vec3.atBottomCenterOf(target));
        if (cutting && target.equals(goal) && gathered < LONGEST_BREAK && (gathering || hands.count(ItemSense::isFiller) < 2)) {
            gathered++; // nothing left for bridges and steps
            gathering = companion.quarry().collect(24, 72);
            if (gathering) {
                return Hands.Walk.MOVING;
            }
        }
        if (!target.equals(goal)) {
            gathered = 0;
            gathering = false;
            goal = target;
            nearest = Double.MAX_VALUE;
            idle = 0;
            stopCutting();
        }
        if (distance < nearest - 1.5D) {
            nearest = distance;
            idle = 0;
        } else if (++idle > HOPELESS && (idle > 3 * HOPELESS || hands.canHarvest(Blocks.STONE.defaultBlockState()))) { // with his fists it takes a while
            goal = null;
            stopCutting();
            return Hands.Walk.STUCK;
        }
        if (distance <= reach) {
            goal = null;
            stopCutting();
            companion.getNavigation().stop();
            return Hands.Walk.ARRIVED;
        }
        if (cutting) {
            if (companion.tickCount % 40 == 0 && companion.onGround() && isWalkable(target, distance)) {
                stopCutting();
            } else {
                companion.makeWay(Vec3.atBottomCenterOf(target));
            }
        } else if (hands.walkTo(target, reach) != Hands.Walk.MOVING) {
            cutting = true; // no way on, or his arms would reach it but he has to stand there himself
        }
        return Hands.Walk.MOVING;
    }

    /** Back to the owner from afar. False once he is so close that he can simply run up to them, and if he does not get on. */
    boolean toOwner(Player owner) {
        if (companion.distanceTo(owner) < 40.0F) {
            return false;
        }
        if (meeting == null || !meeting.closerThan(owner.blockPosition(), 16.0D)) {
            meeting = owner.blockPosition();
        }
        return to(meeting, 24.0D) == Hands.Walk.MOVING;
    }

    /** There is a path again, at least for a good part of the way. */
    private boolean isWalkable(BlockPos target, double distance) {
        Path path = hands.pathTo(target);
        return path != null && (path.canReach() || path.getEndNode() != null
                && Math.sqrt(path.getEndNode().asBlockPos().distSqr(target)) < distance - 8.0D);
    }

    /** No lake or sea in between that he would have to swim across. */
    static boolean isOverLand(Level level, BlockPos from, BlockPos to) {
        int steps = Math.max(1, (int) (Math.sqrt(from.distSqr(to)) / 3.0D));
        int wet = 0;
        for (int i = 0; i <= steps; i++) {
            int x = from.getX() + (to.getX() - from.getX()) * i / steps;
            int z = from.getZ() + (to.getZ() - from.getZ()) * i / steps;
            BlockPos top = new BlockPos(x, BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z) - 1, z);
            wet = BlockSense.isReady(level, top) && level.getFluidState(top).isEmpty() ? 0 : wet + 1;
            if (wet > 3) {
                return false;
            }
        }
        return wet == 0;
    }

    private void stopCutting() {
        if (cutting) {
            cutting = false;
            companion.stopMakingWay();
        }
    }
}
