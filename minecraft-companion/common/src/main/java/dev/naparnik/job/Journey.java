package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** Hundreds of blocks on his own, stage by stage, and always with enough stones in his bag for the next bridge. */
final class Journey {
    static final int STAGE = 30;

    private final CompanionEntity companion;
    private final Hands hands;
    private final ServerLevel level;
    private final Quarry quarry;
    private final Trek trek;
    @Nullable
    private BlockPos goal;
    @Nullable
    private BlockPos stage;
    private int stones;
    private boolean gathering;
    private int detour;
    private int failures;
    private double nearest = Double.MAX_VALUE;

    Journey(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.serverLevel();
        this.quarry = companion.quarry();
        this.trek = new Trek(companion);
    }

    @Override
    public String toString() {
        return "journey to " + (goal == null ? "" : goal.toShortString()) + " stage " + (stage == null ? "" : stage.toShortString()) + (gathering ? " gathering" : " " + trek) + " failures " + failures;
    }

    /** One tick on the way. The goal may move a little. */
    Hands.Walk to(BlockPos target, double reach) {
        if (goal == null || !goal.closerThan(target, 12.0D)) {
            if (goal == null || !goal.closerThan(target, 48.0D)) {
                failures = 0;
                detour = 0;
            }
            goal = target;
            stage = null;
            nearest = Double.MAX_VALUE;
        }
        BlockPos feet = companion.blockPosition();
        double left = Math.sqrt(goal.distSqr(feet));
        if (left <= reach) {
            companion.stopMakingWay();
            companion.getNavigation().stop();
            return Hands.Walk.ARRIVED;
        }
        if (left < nearest - 12.0D) {
            nearest = left;
            failures = 0;
        }
        if (!gathering && companion.tickCount % 20 == 0 || stones == 0) {
            stones = quarry.stonesFor(goal);
        }
        gathering = quarry.collect(stones, stones + 64);
        if (gathering) {
            return Hands.Walk.MOVING;
        }
        if (stage == null) {
            stage = left < STAGE + 6 ? goal : ahead(level, feet, goal, detour);
        }
        Hands.Walk walk = trek.to(stage, Math.min(3.0D, reach));
        if (walk == Hands.Walk.ARRIVED) {
            stage = null;
            detour = 0;
        } else if (walk == Hands.Walk.STUCK) {
            stage = null;
            detour++;
            if (++failures > (hands.canHarvest(Blocks.STONE.defaultBlockState()) ? 8 : 1)) { // with bare hands there is no way through, and no bridge either
                failures = 0;
                return Hands.Walk.STUCK;
            }
        }
        return Hands.Walk.MOVING;
    }

    /** A place to stand some way ahead, or simply the next point on the line if there is only rock or thin air. */
    static BlockPos ahead(ServerLevel level, BlockPos feet, BlockPos goal, int detour) {
        Vec3 way = Vec3.atCenterOf(goal.subtract(feet)).multiply(1.0D, 0.0D, 1.0D);
        double turn = detour == 0 ? 0.0D : (detour % 2 == 0 ? 0.7D : -0.7D) * ((detour + 1) / 2);
        Vec3 step = way.normalize().yRot((float) turn).scale(STAGE);
        BlockPos ahead = feet.offset((int) step.x, 0, (int) step.z);
        if (!BlockSense.isReady(level, ahead)) {
            return ahead;
        }
        if (!level.dimensionType().hasCeiling()) {
            return level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, ahead);
        }
        for (int off = 0; off <= 14; off++) {
            for (int sign = 1; sign >= -1; sign -= 2) {
                BlockPos pos = ahead.above(off * sign);
                if (pos.getY() > level.getSeaLevel() + 2 && pos.getY() < 112 && BlockSense.isFloor(level, pos.below()) && BlockSense.isOpen(level, pos) && BlockSense.isOpen(level, pos.above())) {
                    return pos;
                }
            }
        }
        return ahead.atY(Math.max(ahead.getY(), level.getSeaLevel() + 4));
    }
}
