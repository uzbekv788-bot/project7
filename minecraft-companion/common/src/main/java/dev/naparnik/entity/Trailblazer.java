package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

/**
 * Gets him to the owner where there is no way on foot, by the means a player would use: a bridge, steps, a pillar or a
 * short tunnel. Only natural blocks are ever dug.
 */
final class Trailblazer {
    private final CompanionEntity companion;
    private BlockPos pillar;
    private int detour;
    private int detourUntil;
    private Direction stairsWay;
    /** Decided once for every block: exactly on the diagonal he would keep changing his mind. */
    private Direction way;
    private BlockPos wayFrom;
    private int stairsHeight;
    /** The block he is working on and where he stood when he began: a current must not make him start on another one all the time. */
    private BlockPos digging;
    private BlockPos digFrom;
    private int refused;
    /** What he has just been trying to do, for the log. */
    private String doing = "";

    Trailblazer(CompanionEntity companion) {
        this.companion = companion;
    }

    void reset() {
        companion.hands().stopDigging();
        digging = null;
        pillar = null;
        detour = 0;
        stairsWay = null;
        wayFrom = null;
    }

    @Override
    public String toString() {
        return doing + (stairsWay == null ? "" : " " + stairsWay) + (detour > 0 ? " detour " + detour : "") + (refused > 0 ? " refused " + refused : "");
    }

    /** One tick of work. Expects to be called every tick, with the navigation switched off. */
    void tick(Entity goal) {
        tick(goal.position(), false);
    }

    /** With {@code stairs} he leaves a way the owner can walk up, too, instead of a pillar. */
    void tick(Vec3 goal, boolean stairs) {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        if (pillar != null) {
            finishPillar();
            return;
        }
        if (digging != null) {
            BlockPos pos = digging;
            digging = null;
            boolean bobbing = !companion.onGround() && !level.getFluidState(feet.below()).isEmpty(); // out of a shallow stream for a moment
            if ((companion.isInWater() || bobbing) && !isFree(level, pos) && companion.hands().distanceTo(pos, false) < Hands.REACH && companion.hands().obstacleTo(pos) == null) {
                doing = "still at " + pos.toShortString();
                clear(level, pos);
                return;
            }
        }
        double dx = goal.x - companion.getX();
        double dz = goal.z - companion.getZ();
        double dy = goal.y - companion.getY();
        if (stairs && dy > 0.5D && (companion.onGround() || companion.isInWater())) {
            climbStairs(level, feet, dx, dz);
            return;
        }
        if (stairs && (dy > 0.5D || !companion.onGround() && !companion.isInWater() && companion.getDeltaMovement().y > 0.0D)) {
            doing = "in the air";
            return; // in the middle of a jump
        }
        if (dy > 1.2D && Math.max(Math.abs(dx), Math.abs(dz)) < 2.5D) {
            startPillar(level, feet);
            return;
        }
        if (companion.tickCount > detourUntil) {
            detour = 0;
        }
        if (!feet.equals(wayFrom)) {
            wayFrom = feet;
            way = direction(dx, dz);
        }
        if (companion.onGround() && !isSafeBelow(level, feet)) { // leaning out over the edge: a plank under his toes first
            doing = "plank at " + feet.below().toShortString();
            if (companion.hands().placeFiller(feet.below())) {
                widen(level, feet.below());
                return;
            }
            BlockPos ledge = ledgeUnder(level, feet);
            if (ledge != null && !ledge.closerToCenterThan(companion.position(), 0.6D)) {
                moveTo(ledge);
                return;
            }
        }
        BlockPos next = feet.relative(way);
        doing = "straight on to " + next.toShortString();
        // Prefer walking level; go up or down only as steeply as the owner's height asks for.
        int rise = dy > 1.2D ? 1 : dy < -1.2D ? -1 : 0;
        if (rise == 1 && isFree(level, next) && !isSolid(level, next)) {
            rise = 0; // nothing to step onto here yet
        }
        BlockPos target = next.above(rise);
        if (rise == 1 && !clear(level, feet.above(2)) || !clear(level, target.above()) || rise == -1 && !clear(level, next.above())
                || !clear(level, target)) {
            return;
        }
        if (!isSafeBelow(level, target)) {
            if (!companion.hands().placeFiller(target.below())) {
                turnAside();
                return;
            }
            widen(level, target.below());
        }
        companion.getMoveControl().setWantedPosition(target.getX() + 0.5D, target.getY(), target.getZ() + 0.5D, 0.9D);
    }

    /** Over lava, or a deep drop, the owner needs more than one block to walk on. */
    private void widen(Level level, BlockPos plank) {
        if (companion.isAlone()) {
            return; // one is enough for him, and he gets three times as far with his stones
        }
        for (int side = -1; side <= 1; side += 2) {
            BlockPos edge = plank.relative(way.getClockWise(), side);
            if (companion.hands().count(ItemSense::isFiller) > 12 && (isFree(level, edge) || BlockSense.isLava(level, edge)) && !isSafeBelow(level, edge.above())) {
                companion.hands().placeFiller(edge);
            }
        }
    }

    private Direction direction(double dx, double dz) {
        Direction direct = Math.abs(dx) > Math.abs(dz) ? dx > 0 ? Direction.EAST : Direction.WEST : dz > 0 ? Direction.SOUTH : Direction.NORTH;
        return switch (detour % 4) {
            case 1 -> direct.getClockWise();
            case 2 -> direct.getCounterClockWise();
            case 3 -> direct.getOpposite();
            default -> direct;
        };
    }

    private void turnAside() {
        companion.hands().stopDigging();
        detour++;
        wayFrom = null;
        detourUntil = companion.tickCount + 40;
    }

    /** True once the block is out of the way. */
    private boolean clear(Level level, BlockPos pos) {
        if (isFree(level, pos)) {
            return true;
        }
        BlockState state = level.getBlockState(pos);
        if (BlockSense.isLava(level, pos)) {
            if (!companion.hands().placeFiller(pos)) {
                turnAside();
            }
            return false;
        }
        if (!companion.hands().mayDig(pos)) {
            turnAside();
            return false;
        }
        if (!pos.equals(companion.hands().digging())) {
            digFrom = companion.blockPosition();
        }
        if (companion.isInWater() && digFrom != null) {
            companion.getMoveControl().setWantedPosition(digFrom.getX() + 0.5D, companion.getY(), digFrom.getZ() + 0.5D, 0.6D);
        } else {
            companion.getMoveControl().setWantedPosition(companion.getX(), companion.getY(), companion.getZ(), 0.0D);
        }
        Hands.Dig result = companion.hands().digThrough(pos);
        if (result == Hands.Dig.FAILED) {
            turnAside();
        } else if (result == Hands.Dig.DONE) {
            companion.hands().sealLava(pos);
        } else {
            digging = pos;
        }
        return false;
    }

    private static boolean isFree(Level level, BlockPos pos) {
        return level.getBlockState(pos).getCollisionShape(level, pos).isEmpty() && !BlockSense.isLava(level, pos);
    }

    private static boolean isSolid(Level level, BlockPos pos) {
        return !level.getBlockState(pos).getCollisionShape(level, pos).isEmpty();
    }

    /** Something to stand on, water, or a drop that does not hurt. */
    private static boolean isSafeBelow(Level level, BlockPos pos) {
        for (int i = 0; i <= 3; i++) {
            BlockPos below = pos.below(i);
            if (BlockSense.isLava(level, below)) {
                return false;
            }
            if (!level.getFluidState(below).isEmpty() || i > 0 && isSolid(level, below)) {
                return true;
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ stairs

    /** One block up and one ahead at a time: cut into the rock where there is some, laid out of rubble in the open. */
    private void climbStairs(Level level, BlockPos feet, double dx, double dz) {
        if (!isSolid(level, feet.below()) && !companion.isInWater()) {
            BlockPos ledge = ledgeUnder(level, feet);
            if (ledge != null) { // only his heels are on the last step
                doing = "onto the ledge " + ledge.toShortString();
                moveTo(ledge);
                return;
            }
        }
        boolean close = Math.max(Math.abs(dx), Math.abs(dz)) < 2.5D;
        if (stairsWay == null) {
            stairsWay = direction(dx, dz);
            stairsHeight = feet.getY();
        } else if (feet.getY() != stairsHeight) {
            stairsHeight = feet.getY();
            Direction before = stairsWay;
            stairsWay = close ? stairsWay.getClockWise() : direction(dx, dz); // right below the goal: round and round
            if (stairsWay == before.getOpposite()) {
                stairsWay = before.getClockWise(); // the owner is still standing on the last but one step
            }
        }
        BlockPos step = feet.relative(stairsWay).above();
        doing = "clearing " + step.toShortString();
        if (!clear(level, feet.above(2)) || !clear(level, step.above()) || !clear(level, step)) {
            if (detour > 0) {
                detour = 0;
                stairsWay = stairsWay.getClockWise();
            }
            return;
        }
        doing = "up to " + step.toShortString();
        if (isSolid(level, step.below())) {
            moveTo(step);
            return;
        }
        if (companion.hands().findSlot(ItemSense::isFiller) < 0) {
            doing = "looking for stones";
            gatherFiller(level, feet);
        } else if (companion.hands().placeFiller(step.below())) {
            refused = 0;
        } else {
            moveTo(feet); // he is standing too close to the edge, or somebody else is in the way
            if (++refused > 40) {
                refused = 0;
                stairsWay = stairsWay.getClockWise();
            }
        }
    }

    private void moveTo(BlockPos pos) {
        companion.getMoveControl().setWantedPosition(pos.getX() + 0.5D, pos.getY(), pos.getZ() + 0.5D, 0.7D);
    }

    /** The block that holds him up when there is nothing right below his feet. */
    private BlockPos ledgeUnder(Level level, BlockPos feet) {
        BlockPos nearest = null;
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-1, 0, -1), feet.offset(1, 0, 1))) {
            if (isSolid(level, pos.below()) && isFree(level, pos) && (nearest == null
                    || pos.distToCenterSqr(companion.position()) < nearest.distToCenterSqr(companion.position()))) {
                nearest = pos.immutable();
            }
        }
        return nearest;
    }

    // ------------------------------------------------------------------ pillar

    private void startPillar(Level level, BlockPos feet) {
        if (!clear(level, feet.above(2)) || !companion.onGround()) {
            return;
        }
        if (companion.hands().findSlot(ItemSense::isFiller) < 0) {
            gatherFiller(level, feet);
            return;
        }
        companion.getMoveControl().setWantedPosition(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.5D);
        double off = Math.max(Math.abs(companion.getX() - feet.getX() - 0.5D), Math.abs(companion.getZ() - feet.getZ() - 0.5D));
        if (off < 0.25D) {
            pillar = feet;
            companion.getJumpControl().jump();
        }
    }

    private void finishPillar() {
        if (companion.getY() >= pillar.getY() + 1.0D) {
            companion.hands().placeFiller(pillar);
            pillar = null;
        } else if (companion.onGround() && companion.getDeltaMovement().y <= 0.0D) {
            companion.getJumpControl().jump();
            if (!companion.blockPosition().equals(pillar)) {
                pillar = null;
            }
        }
    }

    private void gatherFiller(Level level, BlockPos feet) {
        for (Direction side : Direction.Plane.HORIZONTAL) {
            if (stairsWay != null && side == stairsWay.getOpposite()) {
                continue; // the steps he has just come up
            }
            for (int height = 1; height >= -1; height--) {
                BlockPos pos = feet.relative(side).above(height);
                BlockState state = level.getBlockState(pos);
                if (isSolid(level, pos) && companion.hands().mayDig(pos) && companion.hands().canHarvest(state)
                        && companion.hands().obstacleTo(pos) == null) {
                    companion.hands().dig(pos);
                    return;
                }
            }
        }
    }
}
