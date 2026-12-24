package dev.naparnik.job;

import com.mojang.datafixers.util.Pair;
import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.BuiltinStructures;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;
import net.minecraft.world.level.levelgen.structure.StructureStart;

import javax.annotation.Nullable;
import java.util.Locale;

/** Places everybody has to find on the way to the dragon. */
public enum Place {
    FORTRESS(Level.NETHER, BuiltinStructures.FORTRESS),
    WARPED_FOREST(Level.NETHER, null),
    STRONGHOLD(Level.OVERWORLD, BuiltinStructures.STRONGHOLD);

    /** How far he looks, in stretches of the map with one candidate each. The game stands still while he does. */
    private static final int REGIONS = 8;

    public final ResourceKey<Level> dimension;
    @Nullable
    private final ResourceKey<Structure> structure;

    Place(ResourceKey<Level> dimension, @Nullable ResourceKey<Structure> structure) {
        this.dimension = dimension;
        this.structure = structure;
    }

    @Nullable
    public static Place byName(String name) {
        for (Place place : values()) {
            if (place.name().equals(name)) {
                return place;
            }
        }
        return null;
    }

    public String key() {
        return "naparnik.place." + name().toLowerCase(Locale.ROOT);
    }

    /** The nearest one, or null if there is none far and wide. */
    @Nullable
    public BlockPos find(ServerLevel level, BlockPos from) {
        if (structure == null) {
            Pair<BlockPos, ?> biome = level.findClosestBiome3d(holder -> holder.is(Biomes.WARPED_FOREST), from, 3200, 32, 64);
            return biome == null ? null : biome.getFirst();
        }
        if (!level.getServer().getWorldData().worldGenOptions().generateStructures()) {
            return null;
        }
        Holder<Structure> holder = level.registryAccess().registryOrThrow(Registries.STRUCTURE).getHolderOrThrow(structure);
        Pair<BlockPos, Holder<Structure>> found = level.getChunkSource().getGenerator().findNearestMapStructure(level, HolderSet.direct(holder), from, REGIONS, false);
        if (found == null) {
            return null;
        }
        BlockPos entrance = nearestPart(level, found.getFirst(), from);
        return entrance == null ? found.getFirst() : entrance;
    }

    /** The middle of the part of the building closest to him, on its floor. */
    @Nullable
    public BlockPos nearestPart(ServerLevel level, BlockPos begin, BlockPos from) {
        if (structure == null) {
            return null;
        }
        StructureStart start = Compat.structureStart(level, begin, level.registryAccess().registryOrThrow(Registries.STRUCTURE).getOrThrow(structure));
        if (start == null || !start.isValid()) {
            return null;
        }
        BlockPos best = null;
        for (StructurePiece piece : start.getPieces()) {
            BoundingBox box = piece.getBoundingBox();
            BlockPos center = new BlockPos((box.minX() + box.maxX()) / 2, box.minY() + Math.min(4, box.getYSpan() / 2), (box.minZ() + box.maxZ()) / 2);
            if (piece.getType() == StructurePieceType.NETHER_FORTRESS_MONSTER_THRONE) {
                return center; // that is where the blazes come from
            }
            if (best == null || center.distSqr(from) < best.distSqr(from)) {
                best = center;
            }
        }
        return best;
    }

    /** Whether somebody standing here has arrived. */
    public boolean isHere(ServerLevel level, BlockPos pos, BlockPos goal) {
        if (structure == null) {
            return level.getBiome(pos).is(Biomes.WARPED_FOREST) || pos.closerThan(goal, 5.0D); // the border is a bit fuzzy
        }
        return pos.closerThan(goal, 9.0D);
    }
}
