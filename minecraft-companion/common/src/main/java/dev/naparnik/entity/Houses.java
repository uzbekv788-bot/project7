package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;

/**
 * What people have built. A house is no wood, even if its walls are made of logs and a tree leans on it, and it is no quarry either,
 * even if they are made of stone or earth: he never takes anything out of it, whatever he needs it for.
 */
public final class Houses {
    /** Around the home of his owner he looks twice, as far as this to all sides and up. What is further down than BELOW is a mine. */
    private static final int AROUND = 24, BELOW = 4;
    /** The trees so near to it are not for him. */
    private static final double GARDEN = 16.0D;

    private Houses() {
    }

    /** Boards, bricks, doors, windows, furniture: nothing that grows or lies about anywhere. Torches, rails and ladders do not count, they are in every mine. */
    public static boolean isBuilt(BlockState state) {
        if (state.isAir() || BlockSense.isNatural(state)) {
            return false;
        }
        if (state.is(BlockTags.PLANKS) || state.is(BlockTags.STAIRS) || state.is(BlockTags.SLABS) || state.is(BlockTags.DOORS) || state.is(BlockTags.TRAPDOORS)
                || state.is(BlockTags.FENCES) || state.is(BlockTags.FENCE_GATES) || state.is(BlockTags.WALLS) || state.is(BlockTags.WOOL) || state.is(BlockTags.WOOL_CARPETS)
                || state.is(BlockTags.BEDS) || state.is(BlockTags.ALL_SIGNS) || state.is(BlockTags.STONE_BRICKS) || state.is(BlockTags.IMPERMEABLE)) {
            return true;
        }
        String path = BlockSense.path(state);
        if (state.is(BlockTags.LOGS)) { // nobody but a player strips a log or puts bark all round it
            return path.contains("stripped") || path.endsWith("_wood") || path.endsWith("_hyphae");
        }
        if (state.hasBlockEntity()) {
            return !path.contains("bee_nest") && !path.contains("spawner") && !path.contains("sculk") && !path.contains("suspicious");
        }
        return path.equals("cobblestone") || path.contains("planks") || path.contains("brick") || path.contains("glass") || path.contains("polished") || path.contains("concrete")
                || path.startsWith("smooth_") || path.contains("bookshelf") || path.endsWith("_table") || path.contains("lantern") || path.contains("tiles");
    }

    /** Whether that block of stone, earth or the like is a piece of a house: of the owner's anywhere, of others as long as he is not deep in the ground. */
    public static boolean isPartOf(CompanionEntity companion, BlockPos pos) {
        Level level = companion.level();
        if (level.getBlockState(pos).getCollisionShape(level, pos).isEmpty()) {
            return false; // a bit of grass
        }
        boolean home = isAround(companion.homeHere(), pos) || isAround(bed(companion), pos);
        if (!home && (level.dimension() != Level.OVERWORLD || Scout.isUnderground(level, pos))) {
            return false;
        }
        for (BlockPos near : BlockPos.betweenClosed(pos.offset(-2, -2, -2), pos.offset(2, 2, 2))) {
            if (isBuilt(level.getBlockState(near)) && !companion.hands().isOwn(near)) {
                return true;
            }
        }
        return false;
    }

    /** Whether something stands so near to the house that he does not help himself to it. */
    public static boolean isInTheGarden(CompanionEntity companion, BlockPos pos) {
        return isWithin(companion.homeHere(), pos, GARDEN) || isWithin(bed(companion), pos, GARDEN);
    }

    /** Where the owner sleeps is a home as well, also if nobody has told him so. */
    @Nullable
    private static BlockPos bed(CompanionEntity companion) {
        return companion.owner() instanceof ServerPlayer owner && owner.getRespawnDimension() == companion.level().dimension() ? owner.getRespawnPosition() : null;
    }

    private static boolean isAround(@Nullable BlockPos home, BlockPos pos) {
        return isWithin(home, pos, AROUND) && pos.getY() >= home.getY() - BELOW && pos.getY() <= home.getY() + AROUND;
    }

    private static boolean isWithin(@Nullable BlockPos home, BlockPos pos, double distance) {
        return home != null && Math.hypot(home.getX() - pos.getX(), home.getZ() - pos.getZ()) <= distance;
    }
}
