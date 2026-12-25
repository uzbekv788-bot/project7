package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.BedItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.BedBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BedPart;

import javax.annotation.Nullable;

/** Finds a place to sleep, and carries his own bed like a camping mat: put down at night, packed in the morning. */
public final class Beds {
    private static final int QUIET = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;

    private final CompanionEntity companion;
    /** Head of the bed he has put down himself. */
    @Nullable
    private BlockPos own;

    Beds(CompanionEntity companion) {
        this.companion = companion;
    }

    @Nullable
    BlockPos own() {
        return own;
    }

    void setOwn(@Nullable BlockPos pos) {
        own = pos;
    }

    /** Head of the bed to use tonight, or null if there is none. */
    @Nullable
    BlockPos find(@Nullable Player owner) {
        if (owner == null) {
            return null;
        }
        BlockPos center = owner.blockPosition();
        BlockPos best = null;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-8, -3, -8), center.offset(8, 3, 8))) {
            if (isFree(pos) && (best == null || pos.distSqr(center) < best.distSqr(center))) {
                best = pos.immutable();
            }
        }
        return best != null ? best : putDown(center);
    }

    boolean isFree(BlockPos pos) {
        BlockState state = companion.level().getBlockState(pos);
        return state.getBlock() instanceof BedBlock && state.getValue(BedBlock.PART) == BedPart.HEAD && !state.getValue(BedBlock.OCCUPIED);
    }

    @Nullable
    private BlockPos putDown(BlockPos center) {
        int slot = companion.hands().findSlot(stack -> stack.getItem() instanceof BedItem);
        if (slot < 0 || !BedBlock.canSetSpawn(companion.level())) { // beds explode in the Nether and the End
            return null;
        }
        Level level = companion.level();
        for (int radius = 1; radius <= 4; radius++) {
            for (BlockPos foot : BlockPos.betweenClosed(center.offset(-radius, -1, -radius), center.offset(radius, 1, radius))) {
                for (Direction direction : Direction.Plane.HORIZONTAL) {
                    BlockPos head = foot.relative(direction);
                    if (!isPlace(foot) || !isPlace(head)) {
                        continue;
                    }
                    ItemStack stack = companion.storage().getItem(slot);
                    BlockState state = ((BedItem) stack.getItem()).getBlock().defaultBlockState().setValue(BedBlock.FACING, direction);
                    level.setBlock(foot, state, QUIET);
                    level.setBlock(head, state.setValue(BedBlock.PART, BedPart.HEAD), QUIET);
                    companion.hands().consume(slot);
                    own = head.immutable();
                    return own;
                }
            }
        }
        return null;
    }

    private boolean isPlace(BlockPos pos) {
        Level level = companion.level();
        return level.getBlockState(pos).isAir() && level.getBlockState(pos.above()).isAir() && BlockSense.isFloor(level, pos.below());
    }

    /** Takes his own bed back, wherever the night ended. */
    void pack() {
        if (own == null || !BlockSense.isReady(companion.level(), own)) {
            return;
        }
        BlockPos head = own;
        own = null;
        Level level = companion.level();
        BlockState state = level.getBlockState(head);
        if (!isFree(head)) {
            return; // somebody broke it or sleeps in it
        }
        BlockPos foot = head.relative(state.getValue(BedBlock.FACING).getOpposite());
        level.setBlock(head, Blocks.AIR.defaultBlockState(), QUIET);
        if (level.getBlockState(foot).is(state.getBlock())) {
            level.setBlock(foot, Blocks.AIR.defaultBlockState(), QUIET);
        }
        companion.stash(new ItemStack(state.getBlock()));
    }
}
