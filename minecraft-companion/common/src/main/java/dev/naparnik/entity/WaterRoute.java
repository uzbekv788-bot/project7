package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * A way through the water in all three dimensions, which the path finder of the game does not know for somebody who walks.
 * It ends at a bank, at a spot where a bank can be made, at the air, or next to somebody else in the water.
 */
final class WaterRoute {
    enum End {
        /** Step onto {@code spot}. */
        SHORE,
        /** Break {@code spot}, then look again. */
        DIG,
        /** Put a block at {@code spot}, then look again. */
        BUILD,
        /** There is nothing more to do than to be there. */
        WATER
    }

    private static final int RADIUS = 40;
    private static final int LIMIT = 9000;
    private static final double DIG_COST = 12.0D;
    private static final double BUILD_COST = 30.0D;
    /** Through the ceiling. That is hardly ever the end of it. */
    private static final double UP_COST = 36.0D;

    final List<BlockPos> cells;
    final BlockPos spot;
    final End end;

    private WaterRoute(List<BlockPos> cells, BlockPos spot, End end) {
        this.cells = cells;
        this.spot = spot;
        this.end = end;
    }

    /** What a cell of water can be used for. Null if for nothing. */
    private record Use(BlockPos spot, End end, double cost) {
    }

    @FunctionalInterface
    private interface Judge {
        @Nullable
        Use judge(BlockPos cell);
    }

    /** The best way ashore, or the nearest one if there is no goal. */
    @Nullable
    static WaterRoute ashore(Level level, BlockPos start, @Nullable Vec3 goal, boolean canBuild, Predicate<BlockPos> canDig, Predicate<BlockPos> avoid) {
        return search(level, start, cell -> {
            Use use = bank(level, cell, canBuild, canDig, avoid);
            return use == null || goal == null ? use
                    : new Use(use.spot, use.end, use.cost + Math.sqrt(use.spot.distToCenterSqr(goal)));
        });
    }

    /** To the water closest to the goal. */
    @Nullable
    static WaterRoute towards(Level level, BlockPos start, Vec3 goal) {
        return search(level, start, cell -> new Use(cell, End.WATER, 4.0D * Math.sqrt(cell.distToCenterSqr(goal))));
    }

    /** The shortest way to breathe. */
    @Nullable
    static WaterRoute toAir(Level level, BlockPos start) {
        return search(level, start, cell -> isAir(level, cell.above()) ? new Use(cell, End.WATER, 0.0D) : null);
    }

    @Nullable
    private static WaterRoute search(Level level, BlockPos start, Judge judge) {
        BlockPos first = isWater(level, start) || !isWater(level, start.below()) ? start : start.below();
        Map<BlockPos, BlockPos> cameFrom = new HashMap<>();
        Map<BlockPos, Integer> steps = new HashMap<>();
        ArrayDeque<BlockPos> open = new ArrayDeque<>();
        open.add(first);
        cameFrom.put(first, first);
        steps.put(first, 0);
        BlockPos best = null;
        Use bestUse = null;
        double bestCost = Double.MAX_VALUE;
        while (!open.isEmpty() && steps.size() < LIMIT) {
            BlockPos cell = open.poll();
            int step = steps.get(cell);
            if (step > bestCost) {
                break; // all the others are further away than the best one costs
            }
            Use use = judge.judge(cell);
            if (use != null && use.cost + step < bestCost) {
                bestCost = use.cost + step;
                bestUse = use;
                best = cell;
            }
            for (Direction side : Direction.values()) {
                BlockPos next = cell.relative(side);
                if (!cameFrom.containsKey(next) && isWater(level, next) && Math.abs(next.getX() - start.getX()) <= RADIUS
                        && Math.abs(next.getZ() - start.getZ()) <= RADIUS) {
                    cameFrom.put(next, cell);
                    steps.put(next, step + 1);
                    open.add(next);
                }
            }
        }
        if (bestUse == null) {
            return null;
        }
        List<BlockPos> cells = new ArrayList<>();
        for (BlockPos cell = best; !cell.equals(first); cell = cameFrom.get(cell)) {
            cells.add(cell);
        }
        cells.add(first);
        Collections.reverse(cells);
        return new WaterRoute(cells, bestUse.spot, bestUse.end);
    }

    @Nullable
    private static Use bank(Level level, BlockPos cell, boolean canBuild, Predicate<BlockPos> canDig, Predicate<BlockPos> avoid) {
        boolean surface = isAir(level, cell.above());
        Use best = null;
        for (Direction side : Direction.Plane.HORIZONTAL) {
            BlockPos next = cell.relative(side);
            for (int up = 0; up <= (surface ? 1 : 0); up++) {
                BlockPos spot = next.above(up);
                if (!isSolid(level, spot.below()) || BlockSense.isLava(level, spot) || avoid.test(spot)) {
                    continue;
                }
                double cost = 0.0D;
                BlockPos obstacle = null;
                for (BlockPos body : List.of(spot.above(), spot)) {
                    if (!isAir(level, body)) {
                        cost += DIG_COST;
                        obstacle = !canDig.test(body) ? spot.below() : obstacle == null ? body : obstacle;
                    }
                }
                if (spot.below().equals(obstacle) || obstacle != null && up == 0) {
                    continue; // he may not break it, or the water would only follow him
                }
                if (best == null || cost < best.cost) {
                    best = obstacle == null ? new Use(spot, End.SHORE, 0.0D) : new Use(obstacle, End.DIG, cost);
                }
            }
            // A block in the water right by the wall is a step to stand on.
            if (canBuild && surface && best == null && isWater(level, next) && isAir(level, next.above()) && isAir(level, next.above(2))
                    && !avoid.test(next) && touchesSomething(level, next)) {
                best = new Use(next, End.BUILD, BUILD_COST);
            }
        }
        // Under ice or in a flooded pocket the way out is up.
        if (!surface && !isWater(level, cell.above()) && canDig.test(cell.above()) && !avoid.test(cell.above()) && (best == null || best.cost > UP_COST)) {
            best = new Use(cell.above(), End.DIG, UP_COST);
        }
        return best;
    }

    private static boolean touchesSomething(Level level, BlockPos pos) {
        for (Direction side : Direction.values()) {
            if (side != Direction.UP && isSolid(level, pos.relative(side))) {
                return true;
            }
        }
        return false;
    }

    static boolean isWater(Level level, BlockPos pos) {
        return BlockSense.isReady(level, pos) && BlockSense.isOpenWater(level, pos);
    }

    static boolean isAir(Level level, BlockPos pos) {
        return BlockSense.isReady(level, pos) && BlockSense.isOpen(level, pos);
    }

    private static boolean isSolid(Level level, BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        return !state.getCollisionShape(level, pos).isEmpty();
    }
}
