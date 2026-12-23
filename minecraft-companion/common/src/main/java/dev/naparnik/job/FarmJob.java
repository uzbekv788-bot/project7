package dev.naparnik.job;

import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import net.minecraft.core.BlockPos;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.NetherWartBlock;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.HashSet;
import java.util.Set;

/** Harvests ripe crops and sows them again. Stays on the field until told otherwise. */
public final class FarmJob implements Job {
    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final int radius;
    private final boolean helper;
    private final Set<BlockPos> unreachable = new HashSet<>();

    @Nullable
    private BlockPos plot;
    @Nullable
    private Block replant;
    private int nextScan;

    public FarmJob(CompanionEntity companion, int radius, boolean helper) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.radius = radius;
        this.helper = helper;
    }

    @Override
    public boolean tick() {
        if (companion.isStorageFull()) {
            if (helper) {
                return false;
            }
            companion.say("full", 200);
            if (companion.homeHere() == null) {
                return false;
            }
            companion.goDeposit();
            return true;
        }
        if (plot == null) {
            if (companion.tickCount < nextScan) {
                return true;
            }
            plot = findPlot();
            if (plot == null) {
                if (helper) {
                    return false;
                }
                unreachable.clear();
                nextScan = companion.tickCount + 100;
                hands.walkTo(companion.anchor(), 6.0D);
                return true;
            }
        }
        switch (hands.walkTo(plot, 3.5D)) {
            case MOVING -> {
                return true;
            }
            case STUCK -> {
                unreachable.add(plot);
                finishPlot();
                return true;
            }
            default -> work();
        }
        return true;
    }

    private void work() {
        BlockState state = level.getBlockState(plot);
        if (isRipe(plot, state)) {
            replant = state.getBlock();
            if (hands.dig(plot) == Hands.Dig.FAILED) {
                unreachable.add(plot);
                finishPlot();
            }
            return;
        }
        if (state.isAir() && (replant instanceof CropBlock || replant instanceof NetherWartBlock || replant == null)) {
            int slot = hands.findSlot(this::isSeed);
            if (slot >= 0) {
                BlockState seedling = ((BlockItem) companion.storage().getItem(slot).getItem()).getBlock().defaultBlockState();
                if (seedling.canSurvive(level, plot) && hands.place(plot, seedling)) {
                    hands.consume(slot);
                }
            }
        }
        finishPlot();
    }

    private void finishPlot() {
        plot = null;
        replant = null;
        nextScan = companion.tickCount + 4;
    }

    /** Prefers the crop that grew here before; on an empty plot anything will do. */
    private boolean isSeed(ItemStack stack) {
        if (!(stack.getItem() instanceof BlockItem item)) {
            return false;
        }
        Block block = item.getBlock();
        return replant != null ? block == replant : block instanceof CropBlock;
    }

    @Nullable
    private BlockPos findPlot() {
        BlockPos center = helper ? companion.blockPosition() : companion.anchor();
        boolean hasSeeds = hands.findSlot(stack -> stack.getItem() instanceof BlockItem item && item.getBlock() instanceof CropBlock) >= 0;
        BlockPos best = null;
        double bestDistance = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-radius, -3, -radius), center.offset(radius, 3, radius))) {
            BlockState state = level.getBlockState(pos);
            boolean wanted = isRipe(pos, state)
                    || hasSeeds && !helper && state.isAir() && level.getBlockState(pos.below()).is(Blocks.FARMLAND);
            if (!wanted || unreachable.contains(pos)) {
                continue;
            }
            double distance = pos.distSqr(companion.blockPosition());
            if (distance < bestDistance) {
                bestDistance = distance;
                best = pos.immutable();
            }
        }
        return best;
    }

    private boolean isRipe(BlockPos pos, BlockState state) {
        if (state.getBlock() instanceof CropBlock crop) {
            return crop.isMaxAge(state);
        }
        if (state.getBlock() instanceof NetherWartBlock) {
            return state.getValue(NetherWartBlock.AGE) == 3;
        }
        if (state.is(Blocks.MELON) || state.is(Blocks.PUMPKIN)) {
            return true;
        }
        // Sugar cane: cut the second block, the one above falls down by itself.
        return state.is(Blocks.SUGAR_CANE) && level.getBlockState(pos.below()).is(Blocks.SUGAR_CANE)
                && !level.getBlockState(pos.below(2)).is(Blocks.SUGAR_CANE);
    }
}
