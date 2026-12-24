package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.VoxelShape;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Up and down ladders and vines, which the path finder of the game treats as air. */
final class LadderClimb {
    private static final int RADIUS = 12;
    private static final int HEIGHT = 32;
    private static final double SPEED = 0.15D;

    private enum Phase { IDLE, APPROACH, MOUNT, CLIMB, LEAVE }

    /** From one landing to another along a column of rungs. */
    private record Way(BlockPos foot, BlockPos from, BlockPos to, double cost) {
    }

    private final CompanionEntity companion;
    private final Map<BlockPos, Integer> avoided = new HashMap<>();
    private Phase phase = Phase.IDLE;
    private Way way;
    private int age;
    private int nextSearch;
    @Nullable
    private BlockPos trapdoor;

    LadderClimb(CompanionEntity companion) {
        this.companion = companion;
    }

    boolean isActive() {
        return phase != Phase.IDLE;
    }

    /** He must not be called off with one foot on the rungs. */
    boolean isOnIt() {
        return phase == Phase.CLIMB || phase == Phase.LEAVE;
    }

    void reset() {
        phase = Phase.IDLE;
        closeTrapdoor();
    }

    /** Looks for a ladder that takes him to the height of the goal, and starts climbing it. */
    boolean start(Vec3 goal) {
        if (companion.tickCount < nextSearch || Math.abs(goal.y - companion.getY()) < 1.5D || !companion.onGround()) {
            return false;
        }
        nextSearch = companion.tickCount + 20;
        avoided.values().removeIf(until -> companion.tickCount > until);
        List<Way> ways = new ArrayList<>();
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        Set<BlockPos> seen = new HashSet<>();
        int low = Math.min(0, Math.max(-HEIGHT, Mth.floor(goal.y) - feet.getY())) - 2;
        int high = Math.max(0, Math.min(HEIGHT, Mth.floor(goal.y) - feet.getY())) + 2;
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-RADIUS, low, -RADIUS), feet.offset(RADIUS, high, RADIUS))) {
            if (isRung(level, pos) && !seen.contains(pos)) {
                BlockPos foot = pos.immutable();
                while (isRung(level, foot.below())) {
                    foot = foot.below();
                }
                List<BlockPos> column = new ArrayList<>();
                for (BlockPos rung = foot; isRung(level, rung); rung = rung.above()) {
                    seen.add(rung);
                    column.add(rung);
                }
                if (!avoided.containsKey(foot)) {
                    consider(level, foot, column, goal, ways);
                }
            }
        }
        ways.sort(Comparator.comparingDouble(Way::cost));
        for (int i = 0; i < Math.min(4, ways.size()); i++) {
            Way candidate = ways.get(i);
            Path path = companion.getNavigation().createPath(candidate.from, 0);
            boolean beside = candidate.from.closerToCenterThan(companion.position(), 1.3D);
            if (beside || path != null && path.canReach()) {
                way = candidate;
                phase = Phase.APPROACH;
                age = 0;
                if (!beside) {
                    companion.getNavigation().moveTo(path, 1.0D);
                }
                return true;
            }
        }
        return false;
    }

    /** All landings beside the rungs: he gets on at the one nearest to his height and off at the one nearest to the goal. */
    private void consider(Level level, BlockPos foot, List<BlockPos> column, Vec3 goal, List<Way> ways) {
        List<BlockPos> landings = new ArrayList<>();
        List<BlockPos> levels = new ArrayList<>(column);
        BlockPos top = column.get(column.size() - 1).above();
        levels.add(top);
        if (level.getBlockState(top).is(BlockTags.WOODEN_TRAPDOORS)) {
            levels.add(top.above());
        }
        for (BlockPos rung : levels) {
            for (Direction side : Direction.Plane.HORIZONTAL) {
                BlockPos spot = rung.relative(side);
                if (isLanding(level, spot) && !isWall(level, rung, side)) {
                    landings.add(spot);
                }
            }
        }
        BlockPos from = landings.stream().min(Comparator.comparingDouble(spot -> Math.abs(spot.getY() - companion.getY()) * 8.0D
                + Math.sqrt(spot.distToCenterSqr(companion.position())))).orElse(null);
        BlockPos to = landings.stream().min(Comparator.comparingDouble(spot -> Math.abs(spot.getY() - goal.y) * 8.0D
                + Math.sqrt(spot.distToCenterSqr(goal)))).orElse(null);
        if (from == null || Math.abs(from.getY() - to.getY()) < 2 || Math.abs(from.getY() - companion.getY()) > 6.0D
                || Math.abs(to.getY() - goal.y) > Math.abs(companion.getY() - goal.y) - 1.5D) {
            return;
        }
        ways.add(new Way(foot, from, to, Math.sqrt(from.distToCenterSqr(companion.position())) + Math.sqrt(to.distToCenterSqr(goal)) * 2.0D
                + Math.abs(to.getY() - goal.y) * 4.0D));
    }

    /** One tick on the way. Returns false once he is off the ladder again. */
    boolean tick() {
        if (++age > 200 + Math.abs(way.to.getY() - way.from.getY()) * 12) {
            fail();
            return false;
        }
        Vec3 position = companion.position();
        double x = way.foot.getX() + 0.5D - position.x;
        double z = way.foot.getZ() + 0.5D - position.z;
        boolean up = way.to.getY() > way.from.getY();
        switch (phase) {
            case APPROACH -> {
                if (way.from.closerToCenterThan(position, 1.2D) || Math.sqrt(x * x + z * z) < 1.1D && Math.abs(position.y - way.from.getY()) < 0.6D) {
                    companion.getNavigation().stop();
                    phase = Phase.MOUNT;
                } else if (companion.getNavigation().isDone() && age % 10 == 0
                        && !companion.getNavigation().moveTo(way.from.getX() + 0.5D, way.from.getY(), way.from.getZ() + 0.5D, 1.0D)) {
                    fail();
                    return false;
                }
            }
            case MOUNT -> {
                companion.setSprinting(false);
                openTrapdoor(BlockPos.containing(way.foot.getX(), position.y + (up ? 2.0D : -0.5D), way.foot.getZ()));
                if (Math.sqrt(x * x + z * z) < 0.2D) {
                    phase = Phase.CLIMB;
                } else {
                    push(x, z, 0.12D, companion.getDeltaMovement().y);
                }
            }
            case CLIMB -> {
                companion.fallDistance = 0.0F;
                openTrapdoor(BlockPos.containing(way.foot.getX(), position.y + (up ? 2.0D : -0.5D), way.foot.getZ()));
                double rest = way.to.getY() - position.y;
                if (up ? rest <= 0.0D : rest >= -0.3D) {
                    phase = Phase.LEAVE;
                } else {
                    companion.setDeltaMovement(x * 0.3D, up ? Math.max(0.08D, Math.min(SPEED, rest + 0.05D)) : -SPEED, z * 0.3D);
                    companion.getLookControl().setLookAt(position.x + x, position.y + (up ? 4.0D : -2.0D), position.z + z);
                    if (age % 8 == 0) {
                        companion.playSound(SoundEvents.LADDER_STEP, 0.4F, 1.0F);
                    }
                }
            }
            case LEAVE -> {
                companion.fallDistance = 0.0F;
                double outX = way.to.getX() + 0.5D - position.x;
                double outZ = way.to.getZ() + 0.5D - position.z;
                if (companion.onGround() && (outX * outX + outZ * outZ < 0.3D || !up)) {
                    reset();
                    return false;
                }
                double lift = position.y < way.to.getY() ? 0.12D : companion.onGround() ? 0.0D : -0.05D;
                push(outX, outZ, 0.14D, lift);
            }
            default -> {
                return false;
            }
        }
        return true;
    }

    private void push(double x, double z, double speed, double y) {
        double length = Math.max(1.0E-3D, Math.sqrt(x * x + z * z));
        double pace = Math.min(speed, length);
        companion.setDeltaMovement(x / length * pace, y, z / length * pace);
        companion.setYRot((float) (Mth.atan2(z, x) * Mth.RAD_TO_DEG) - 90.0F);
    }

    private void fail() {
        avoided.put(way.foot, companion.tickCount + 600);
        reset();
    }

    private void openTrapdoor(BlockPos pos) {
        BlockState state = companion.level().getBlockState(pos);
        if (state.is(BlockTags.WOODEN_TRAPDOORS) && !state.getValue(TrapDoorBlock.OPEN)) {
            companion.level().setBlock(pos, state.setValue(TrapDoorBlock.OPEN, true), 3);
            companion.level().playSound(null, pos, SoundEvents.WOODEN_TRAPDOOR_OPEN, SoundSource.BLOCKS, 1.0F, 1.0F);
            trapdoor = pos;
        }
    }

    /** He leaves it the way he has found it. */
    private void closeTrapdoor() {
        if (trapdoor == null) {
            return;
        }
        BlockState state = companion.level().getBlockState(trapdoor);
        if (state.is(BlockTags.WOODEN_TRAPDOORS) && state.getValue(TrapDoorBlock.OPEN)) {
            companion.level().setBlock(trapdoor, state.setValue(TrapDoorBlock.OPEN, false), 3);
            companion.level().playSound(null, trapdoor, SoundEvents.WOODEN_TRAPDOOR_CLOSE, SoundSource.BLOCKS, 1.0F, 1.0F);
        }
        trapdoor = null;
    }

    private static boolean isRung(Level level, BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        return state.is(BlockTags.CLIMBABLE) && !state.is(Blocks.SCAFFOLDING);
    }

    /** Room to stand in and something below to stand on. */
    private static boolean isLanding(Level level, BlockPos pos) {
        return isRoom(level, pos) && isRoom(level, pos.above()) && !level.getBlockState(pos.below()).getCollisionShape(level, pos.below()).isEmpty();
    }

    private static boolean isRoom(Level level, BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        VoxelShape shape = state.getCollisionShape(level, pos);
        return !isRung(level, pos) && state.getFluidState().isEmpty() && (shape.isEmpty() || shape.max(Direction.Axis.Y) < 0.2D);
    }

    /** The wall the ladder hangs on may be only one block thick, with a landing behind it. */
    private static boolean isWall(Level level, BlockPos rung, Direction side) {
        BlockState state = level.getBlockState(rung);
        return state.is(Blocks.LADDER) && state.getValue(net.minecraft.world.level.block.LadderBlock.FACING) == side.getOpposite();
    }
}
