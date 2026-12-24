package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;

/**
 * Gets him to the owner where there is no way on foot, by the means a player would use: a bridge, steps, a pillar or a
 * short tunnel. Only natural blocks are ever dug.
 */
final class Trailblazer {
    private final CompanionEntity companion;
    private BlockPos pillar;
    private int detour;
    private int detourUntil;

    Trailblazer(CompanionEntity companion) {
        this.companion = companion;
    }

    void reset() {
        companion.hands().stopDigging();
        pillar = null;
        detour = 0;
    }

    /** One tick of work. Expects to be called every tick, with the navigation switched off. */
    void tick(Entity goal) {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        if (pillar != null) {
            finishPillar();
            return;
        }
        double dx = goal.getX() - companion.getX();
        double dz = goal.getZ() - companion.getZ();
        double dy = goal.getY() - companion.getY();
        if (dy > 1.2D && Math.max(Math.abs(dx), Math.abs(dz)) < 2.5D) {
            startPillar(level, feet);
            return;
        }
        if (companion.tickCount > detourUntil) {
            detour = 0;
        }
        BlockPos next = feet.relative(direction(dx, dz));
        // Prefer walking level; go up or down only as steeply as the owner's height asks for.
        int step = dy > 1.2D ? 1 : dy < -1.2D ? -1 : 0;
        if (step == 1 && isFree(level, next) && !isSolid(level, next)) {
            step = 0; // nothing to step onto here yet
        }
        BlockPos target = next.above(step);
        if (step == 1 && !clear(level, feet.above(2)) || !clear(level, target.above()) || step == -1 && !clear(level, next.above())
                || !clear(level, target)) {
            return;
        }
        if (!isSafeBelow(level, target) && !companion.hands().placeFiller(target.below())) {
            turnAside();
            return;
        }
        companion.getMoveControl().setWantedPosition(target.getX() + 0.5D, target.getY(), target.getZ() + 0.5D, 0.9D);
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
        if (!BlockSense.isNatural(state)) {
            turnAside();
            return false;
        }
        companion.getMoveControl().setWantedPosition(companion.getX(), companion.getY(), companion.getZ(), 0.0D);
        Hands.Dig result = companion.hands().dig(pos);
        if (result == Hands.Dig.FAILED) {
            turnAside();
        } else if (result == Hands.Dig.DONE) {
            companion.hands().sealLava(pos);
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
            for (int height = 1; height >= -1; height--) {
                BlockPos pos = feet.relative(side).above(height);
                BlockState state = level.getBlockState(pos);
                if (isSolid(level, pos) && BlockSense.isNatural(state) && companion.hands().canHarvest(state)
                        && companion.hands().obstacleTo(pos) == null) {
                    companion.hands().dig(pos);
                    return;
                }
            }
        }
    }
}
