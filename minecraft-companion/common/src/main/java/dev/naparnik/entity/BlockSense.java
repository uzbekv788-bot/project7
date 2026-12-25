package dev.naparnik.entity;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.Fluids;

import java.util.Set;

/** What the companion knows about blocks. He only ever digs what {@link #isNatural} allows, so houses stay whole. */
public final class BlockSense {
    private static final Set<Block> NATURAL = Set.of(Blocks.GRAVEL, Blocks.SUSPICIOUS_GRAVEL, Blocks.CLAY, Blocks.SANDSTONE,
            Blocks.RED_SANDSTONE, Blocks.CALCITE, Blocks.SMOOTH_BASALT, Blocks.DRIPSTONE_BLOCK, Blocks.POINTED_DRIPSTONE,
            Blocks.SNOW, Blocks.SNOW_BLOCK, Blocks.POWDER_SNOW, Blocks.ICE, Blocks.PACKED_ICE, Blocks.SOUL_SAND, Blocks.SOUL_SOIL,
            Blocks.MAGMA_BLOCK, Blocks.END_STONE, Blocks.MOSS_BLOCK, Blocks.MOSS_CARPET, Blocks.SCULK, Blocks.SCULK_VEIN,
            Blocks.COBWEB, Blocks.GLOW_LICHEN, Blocks.BROWN_MUSHROOM_BLOCK, Blocks.RED_MUSHROOM_BLOCK, Blocks.MUSHROOM_STEM);

    /** What old fortresses and bastions are built of. */
    private static final Set<Block> RUINS = Set.of(Blocks.NETHER_BRICKS, Blocks.NETHER_BRICK_FENCE, Blocks.NETHER_BRICK_STAIRS, Blocks.POLISHED_BLACKSTONE_BRICKS,
            Blocks.CRACKED_POLISHED_BLACKSTONE_BRICKS, Blocks.CHISELED_POLISHED_BLACKSTONE, Blocks.POLISHED_BLACKSTONE, Blocks.POLISHED_BASALT,
            Blocks.BLACKSTONE_STAIRS, Blocks.BLACKSTONE_SLAB, Blocks.POLISHED_BLACKSTONE_BRICK_STAIRS, Blocks.POLISHED_BLACKSTONE_BRICK_SLAB);

    private BlockSense() {
    }

    public static boolean isOre(BlockState state) {
        if (state.isAir()) {
            return false;
        }
        if (state.is(Compat.ORES) || state.is(Blocks.ANCIENT_DEBRIS)) {
            return true;
        }
        return path(state).endsWith("_ore");
    }

    /** Ores of the game itself. What other mods add is mostly useless to the owner, so he leaves it alone. */
    public static boolean isWantedOre(BlockState state) {
        return isOre(state) && BuiltInRegistries.BLOCK.getKey(state.getBlock()).getNamespace().equals("minecraft");
    }

    public static String path(BlockState state) {
        return BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath();
    }

    public static boolean isNatural(BlockState state) {
        return state.is(BlockTags.BASE_STONE_OVERWORLD) || state.is(BlockTags.BASE_STONE_NETHER) || state.is(BlockTags.DIRT)
                || state.is(BlockTags.SAND) || state.is(BlockTags.TERRACOTTA) || state.is(BlockTags.NYLIUM)
                || isNaturalLeaves(state) || NATURAL.contains(state.getBlock()) || isOre(state) || isSmallPlant(state);
    }

    /** Whether the game can tell at once what is there. For a chunk that is still in the making it would stand still until it is done. */
    public static boolean isReady(Level level, BlockPos pos) {
        return !level.isOutsideBuildHeight(pos) && level.getChunkSource().getChunkNow(pos.getX() >> 4, pos.getZ() >> 4) != null;
    }

    /** The height of the ground there, or the bottom of the world if it is not known yet. */
    public static int surface(Level level, Heightmap.Types type, int x, int z) {
        LevelChunk chunk = level.getChunkSource().getChunkNow(x >> 4, z >> 4);
        return chunk == null ? level.getMinBuildHeight() : chunk.getHeight(type, x & 15, z & 15) + 1;
    }

    public static boolean isRuinWall(BlockState state) {
        return RUINS.contains(state.getBlock());
    }

    /** Grass, flowers, mushrooms, saplings, vines: anything without a hitbox that just stands in the way. */
    public static boolean isSmallPlant(BlockState state) {
        return state.is(BlockTags.FLOWERS) || state.is(BlockTags.REPLACEABLE_BY_TREES) && !state.is(BlockTags.LEAVES)
                && state.getFluidState().isEmpty() || state.is(BlockTags.SAPLINGS) || state.is(BlockTags.CAVE_VINES)
                || state.is(Blocks.BROWN_MUSHROOM) || state.is(Blocks.RED_MUSHROOM) || state.is(Blocks.SUGAR_CANE);
    }

    public static boolean isNaturalLeaves(BlockState state) {
        return state.is(BlockTags.WART_BLOCKS) || (state.is(BlockTags.LEAVES)
                && !(state.hasProperty(LeavesBlock.PERSISTENT) && state.getValue(LeavesBlock.PERSISTENT)));
    }

    /** Dry and free to stand in. */
    public static boolean isOpen(BlockGetter level, BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        return state.getFluidState().isEmpty() && state.getCollisionShape(level, pos).isEmpty()
                && !state.is(BlockTags.FIRE) && !state.is(Blocks.POWDER_SNOW);
    }

    public static boolean isFloor(BlockGetter level, BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        return state.isFaceSturdy(level, pos, Direction.UP) && !state.is(Blocks.MAGMA_BLOCK) && !state.is(BlockTags.CAMPFIRES);
    }

    public static boolean isSwimming(net.minecraft.world.entity.Entity entity) {
        return entity.level().getFluidState(entity.blockPosition()).is(net.minecraft.tags.FluidTags.WATER);
    }

    public static boolean isDiving(net.minecraft.world.entity.Entity entity) {
        return entity.level().getFluidState(BlockPos.containing(entity.getEyePosition())).is(net.minecraft.tags.FluidTags.WATER);
    }

    /** Water without anything solid in it. */
    public static boolean isOpenWater(BlockGetter level, BlockPos pos) {
        return level.getFluidState(pos).getType().isSame(Fluids.WATER) && level.getBlockState(pos).getCollisionShape(level, pos).isEmpty();
    }

    public static boolean isLava(BlockGetter level, BlockPos pos) {
        return level.getFluidState(pos).getType().isSame(Fluids.LAVA);
    }

    /** True if at least one side of the block is visible, i.e. a player could have spotted it. */
    public static boolean isExposed(BlockGetter level, BlockPos pos) {
        for (Direction side : Direction.values()) {
            BlockPos next = pos.relative(side);
            if (!level.getBlockState(next).isSolidRender(level, next)) {
                return true;
            }
        }
        return false;
    }
}
