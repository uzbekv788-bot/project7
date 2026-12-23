package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Cuts whole trees and replants them. Logs without natural leaves around them are left alone: that is a house. */
public final class ChopJob implements Job {
    private static final int MAX_LOGS = 160;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final int radius;
    private final boolean helper;
    private final Set<BlockPos> rejected = new HashSet<>();
    private final Deque<BlockPos> logs = new ArrayDeque<>();
    private final List<BlockPos> stumps = new ArrayList<>();
    @Nullable
    private BlockPos base;

    public ChopJob(CompanionEntity companion, int radius, boolean helper) {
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
        if (logs.isEmpty()) {
            if (base != null) {
                replant();
                base = null;
            }
            if (!findTree()) {
                if (!helper) {
                    companion.say("no_trees", 200);
                }
                return false;
            }
        }
        if (hands.walkTo(base, 3.6D, true) == Hands.Walk.MOVING) {
            return true;
        }
        if (hands.distanceTo(base, true) > 6.5D) {
            rejected.addAll(logs);
            logs.clear();
            stumps.clear();
            base = null;
            return true;
        }
        BlockPos log = logs.peek();
        if (!level.getBlockState(log).is(BlockTags.LOGS) || hands.dig(log) != Hands.Dig.WORKING) {
            logs.poll();
        }
        return true;
    }

    private boolean findTree() {
        BlockPos center = helper ? companion.blockPosition() : companion.anchor();
        List<BlockPos> candidates = new ArrayList<>();
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-radius, -8, -radius), center.offset(radius, 10, radius))) {
            if (level.getBlockState(pos).is(BlockTags.LOGS) && !rejected.contains(pos)) {
                candidates.add(pos.immutable());
            }
        }
        BlockPos self = companion.blockPosition();
        candidates.sort(Comparator.comparingDouble(pos -> pos.distSqr(self)));
        for (BlockPos candidate : candidates) {
            if (!rejected.contains(candidate) && collectTree(candidate)) {
                return true;
            }
        }
        return false;
    }

    private boolean collectTree(BlockPos start) {
        Set<BlockPos> seen = new HashSet<>();
        Deque<BlockPos> queue = new ArrayDeque<>();
        queue.add(start);
        seen.add(start);
        Set<BlockPos> leaves = new HashSet<>();
        List<BlockPos> found = new ArrayList<>();
        while (!queue.isEmpty() && found.size() < MAX_LOGS) {
            BlockPos log = queue.poll();
            found.add(log);
            for (BlockPos near : BlockPos.betweenClosed(log.offset(-1, -1, -1), log.offset(1, 1, 1))) {
                BlockState state = level.getBlockState(near);
                if (BlockSense.isNaturalLeaves(state)) {
                    leaves.add(near.immutable());
                } else if (state.is(BlockTags.LOGS) && !seen.contains(near)) {
                    BlockPos next = near.immutable();
                    seen.add(next);
                    queue.add(next);
                }
            }
        }
        if (leaves.size() < 5) {
            rejected.addAll(found);
            return false;
        }
        found.sort(Comparator.<BlockPos>comparingInt(BlockPos::getY).thenComparingDouble(pos -> pos.distSqr(start)));
        base = found.get(0);
        for (BlockPos log : found) {
            if (log.getY() == base.getY() && level.getBlockState(log.below()).is(BlockTags.DIRT)) {
                stumps.add(log);
            }
        }
        logs.addAll(found);
        return true;
    }

    private void replant() {
        for (BlockPos stump : stumps) {
            int slot = hands.findSlot(stack -> stack.is(ItemTags.SAPLINGS) && stack.getItem() instanceof BlockItem);
            if (slot < 0) {
                break;
            }
            Block sapling = ((BlockItem) companion.storage().getItem(slot).getItem()).getBlock();
            BlockState state = sapling.defaultBlockState();
            if (level.getBlockState(stump).isAir() && state.canSurvive(level, stump) && hands.place(stump, state)) {
                hands.consume(slot);
            }
        }
        stumps.clear();
    }
}
