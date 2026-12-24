package dev.naparnik.job;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.nbt.CompoundTag;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** A building plan: a type, an origin and a direction. The list of blocks is always computed from those three. */
public record Blueprint(Type type, BlockPos origin, Direction facing) {
    public enum Type { HOUSE, TOWER, BRIDGE, WALL, PORTAL }

    public enum Part { CLEAR, FLOOR, WALL, PILLAR, ROOF, RIDGE, WINDOW, DOOR_LOWER, DOOR_UPPER, LADDER, TORCH, CHEST, TABLE, OBSIDIAN, FIRE }

    /** One block of the plan. {@code side} is where stairs, ladders, doors and chests should face. */
    public record Step(BlockPos pos, Part part, Direction side) {
    }

    public CompoundTag save() {
        CompoundTag tag = new CompoundTag();
        tag.putString("Type", type.name());
        tag.putLong("Origin", origin.asLong());
        tag.putInt("Facing", facing.get2DDataValue());
        return tag;
    }

    public static Blueprint load(CompoundTag tag) {
        Type type = Type.HOUSE;
        for (Type candidate : Type.values()) {
            if (candidate.name().equals(tag.getString("Type"))) {
                type = candidate;
            }
        }
        return new Blueprint(type, BlockPos.of(tag.getLong("Origin")), Direction.from2DDataValue(tag.getInt("Facing")));
    }

    public String key() {
        return "naparnik.blueprint." + type.name().toLowerCase(Locale.ROOT);
    }

    /** Where to stand so as not to be walled in. */
    public BlockPos outside() {
        return at(0, 0, -2);
    }

    /** Plan coordinates: right of the entrance, up from the ground, away from the player. */
    private BlockPos at(int right, int up, int forward) {
        return origin.relative(facing.getClockWise(), right).relative(facing, forward).above(up);
    }

    public List<Step> steps() {
        List<Step> steps = new ArrayList<>();
        switch (type) {
            case HOUSE -> house(steps);
            case TOWER -> tower(steps);
            case BRIDGE -> bridge(steps);
            case WALL -> wall(steps);
            case PORTAL -> portal(steps);
        }
        return steps;
    }

    private void add(List<Step> steps, int right, int up, int forward, Part part, Direction side) {
        steps.add(new Step(at(right, up, forward), part, side));
    }

    private void house(List<Step> steps) {
        Direction right = facing.getClockWise();
        for (int x = -3; x <= 3; x++) {
            for (int z = 0; z <= 6; z++) {
                add(steps, x, -1, z, Part.FLOOR, facing);
            }
        }
        for (int y = 0; y <= 2; y++) {
            for (int x = -3; x <= 3; x++) {
                for (int z = 0; z <= 6; z++) {
                    boolean sideWall = Math.abs(x) == 3;
                    boolean endWall = z == 0 || z == 6;
                    if (!sideWall && !endWall || z == 0 && x == 0 && y < 2) {
                        continue;
                    }
                    boolean window = y == 1 && (sideWall && (z == 2 || z == 4) || endWall && Math.abs(x) == (z == 0 ? 2 : 1));
                    add(steps, x, y, z, sideWall && endWall ? Part.PILLAR : window ? Part.WINDOW : Part.WALL, facing);
                }
            }
        }
        for (int layer = 0; layer <= 3; layer++) {
            for (int x = -(3 - layer); x <= 3 - layer; x++) {
                add(steps, x, 3 + layer, 0, Part.WALL, facing);
                add(steps, x, 3 + layer, 6, Part.WALL, facing);
            }
            for (int z = -1; z <= 7; z++) {
                // Stairs climb towards the ridge from both sides.
                add(steps, -(4 - layer), 3 + layer, z, Part.ROOF, right);
                add(steps, 4 - layer, 3 + layer, z, Part.ROOF, right.getOpposite());
            }
        }
        for (int z = -1; z <= 7; z++) {
            add(steps, 0, 7, z, Part.RIDGE, facing);
        }
        add(steps, 0, 0, 0, Part.DOOR_LOWER, facing);
        add(steps, 0, 1, 0, Part.DOOR_UPPER, facing);
        add(steps, -2, 0, 5, Part.TORCH, facing);
        add(steps, 2, 0, 1, Part.TORCH, facing);
        add(steps, 2, 0, 5, Part.CHEST, facing.getOpposite());
        add(steps, 1, 0, 5, Part.TABLE, facing);
        clearAround(steps, -4, 4, 0, 7, -1, 7);
    }

    private void tower(List<Step> steps) {
        int height = 10;
        for (int x = -2; x <= 2; x++) {
            for (int z = 0; z <= 4; z++) {
                add(steps, x, -1, z, Part.FLOOR, facing);
            }
        }
        for (int y = 0; y < height; y++) {
            for (int x = -2; x <= 2; x++) {
                for (int z = 0; z <= 4; z++) {
                    boolean edge = Math.abs(x) == 2 || z == 0 || z == 4;
                    if (!edge || z == 0 && x == 0 && y < 2) {
                        continue;
                    }
                    boolean corner = Math.abs(x) == 2 && (z == 0 || z == 4);
                    boolean loophole = y % 4 == 3 && y < height - 1 && (x == 0 && z == 0 || z == 2);
                    add(steps, x, y, z, corner ? Part.PILLAR : loophole ? Part.WINDOW : Part.WALL, facing);
                }
            }
        }
        for (int x = -2; x <= 2; x++) {
            for (int z = 0; z <= 4; z++) {
                boolean edge = Math.abs(x) == 2 || z == 0 || z == 4;
                if (!edge && !(x == 0 && z == 3)) {
                    add(steps, x, height - 1, z, Part.FLOOR, facing);
                }
                if (edge && (x + z) % 2 == 0) {
                    add(steps, x, height, z, Part.WALL, facing);
                }
            }
        }
        for (int y = 0; y < height; y++) {
            add(steps, 0, y, 3, Part.LADDER, facing.getOpposite());
        }
        add(steps, -1, 0, 3, Part.TORCH, facing);
        add(steps, -1, height, 1, Part.TORCH, facing);
        clearAround(steps, -2, 2, 0, height + 1, 0, 4);
    }

    private void bridge(List<Step> steps) {
        for (int z = 0; z < 24; z++) {
            for (int x = -1; x <= 1; x++) {
                add(steps, x, -1, z, Part.FLOOR, facing);
            }
            if (z % 8 == 4) {
                add(steps, -1, 0, z, Part.TORCH, facing);
            }
        }
    }

    private void wall(List<Step> steps) {
        for (int y = 0; y < 3; y++) {
            for (int x = -6; x <= 6; x++) {
                add(steps, x, y, 0, x % 6 == 0 ? Part.PILLAR : Part.WALL, facing);
            }
        }
        for (int x = -6; x <= 6; x += 2) {
            add(steps, x, 3, 0, Part.WALL, facing);
        }
    }

    /** The smallest one: ten blocks of obsidian, without the corners. */
    private void portal(List<Step> steps) {
        add(steps, 0, 0, 0, Part.OBSIDIAN, facing);
        add(steps, 1, 0, 0, Part.OBSIDIAN, facing);
        for (int y = 1; y <= 3; y++) {
            add(steps, -1, y, 0, Part.OBSIDIAN, facing);
            add(steps, 2, y, 0, Part.OBSIDIAN, facing);
        }
        add(steps, 0, 4, 0, Part.OBSIDIAN, facing);
        add(steps, 1, 4, 0, Part.OBSIDIAN, facing);
        clearAround(steps, 0, 1, 1, 3, 0, 0);
        add(steps, 0, 1, 0, Part.FIRE, facing);
    }

    /** Puts "remove whatever is here" steps first, top to bottom, for every spot the plan leaves empty. */
    private void clearAround(List<Step> steps, int minX, int maxX, int minY, int maxY, int minZ, int maxZ) {
        Set<BlockPos> used = new HashSet<>();
        for (Step step : steps) {
            used.add(step.pos());
        }
        List<Step> clearing = new ArrayList<>();
        for (int x = minX; x <= maxX; x++) {
            for (int y = minY; y <= maxY; y++) {
                for (int z = minZ; z <= maxZ; z++) {
                    BlockPos pos = at(x, y, z);
                    if (!used.contains(pos)) {
                        clearing.add(new Step(pos, Part.CLEAR, facing));
                    }
                }
            }
        }
        clearing.sort(Comparator.comparingInt(step -> -step.pos().getY()));
        steps.addAll(0, clearing);
    }
}
