package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import java.util.List;

/** Holds him back at the edge of lava and of deadly drops, the way a player sneaks there. Not even a fight makes him forget. */
final class EdgeGuard {
    /** A drop that does not hurt much. */
    private static final double DROP = 4.2D;
    private static final int WATER_BELOW = 24;

    private EdgeGuard() {
    }

    static Vec3 keepOff(CompanionEntity companion, Vec3 step) {
        if (step.x == 0.0D && step.z == 0.0D || companion.isInWater() || companion.isInLava() || companion.onClimbable() || !hasGround(companion, companion.getBoundingBox(), 1.3D)) {
            return step;
        }
        if (isSound(companion, step.x, step.z)) {
            return step;
        }
        if (isSound(companion, step.x, 0.0D)) {
            return new Vec3(step.x, step.y, 0.0D);
        }
        return new Vec3(0.0D, step.y, isSound(companion, 0.0D, step.z) ? step.z : 0.0D);
    }

    private static boolean isSound(CompanionEntity companion, double x, double z) {
        Level level = companion.level();
        AABB now = companion.getBoundingBox();
        Vec3 real = Entity.collideBoundingBox(companion, new Vec3(x, 0.0D, z), now, level, List.of());
        AABB box = now.move(real.x, 0.0D, real.z);
        if (hasGround(companion, box, 0.6D)) {
            return true;
        }
        for (double side = 0.0D; side < 5.0D; side++) { // the middle first, then the corners
            boolean middle = side == 0.0D;
            int column = Mth.floor(middle ? (box.minX + box.maxX) / 2.0D : side < 3.0D ? box.minX : box.maxX);
            int row = Mth.floor(middle ? (box.minZ + box.maxZ) / 2.0D : side % 2.0D == 0.0D ? box.minZ : box.maxZ);
            for (int down = 0; down < WATER_BELOW; down++) {
                BlockPos pos = BlockPos.containing(column, box.minY - 0.01D - down, row);
                BlockState state = level.getBlockState(pos);
                if (state.getFluidState().is(FluidTags.LAVA)) {
                    if (middle) {
                        return false;
                    }
                    break;
                }
                if (state.getFluidState().is(FluidTags.WATER) || state.is(BlockTags.CLIMBABLE)) {
                    return true;
                }
                boolean hatch = state.getBlock() instanceof TrapDoorBlock && state.getValue(TrapDoorBlock.OPEN); // with a ladder below, perhaps
                if (!hatch && !state.getCollisionShape(level, pos).isEmpty()) {
                    break;
                }
            }
        }
        return hasGround(companion, box, DROP);
    }

    private static boolean hasGround(CompanionEntity companion, AABB box, double depth) {
        return !companion.level().noCollision(companion, new AABB(box.minX, box.minY - depth, box.minZ, box.maxX, box.minY - 0.001D, box.maxZ));
    }
}
