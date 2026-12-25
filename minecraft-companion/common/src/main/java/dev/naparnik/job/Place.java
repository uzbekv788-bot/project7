package dev.naparnik.job;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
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

    @Nullable
    ResourceKey<Structure> structure() {
        return structure;
    }

    /** The middle of the part of the building closest to him, on its floor. */
    @Nullable
    public BlockPos nearestPart(ServerLevel level, BlockPos begin, BlockPos from) {
        if (structure == null) {
            return null;
        }
        StructureStart start = Compat.structureStart(level, begin, level.registryAccess().registryOrThrow(Registries.STRUCTURE).getOrThrow(structure));
        return start == null || !start.isValid() ? null : partOf(start, from);
    }

    @Nullable
    static BlockPos partOf(StructureStart start, BlockPos from) {
        BlockPos best = null;
        BlockPos throne = null;
        for (StructurePiece piece : start.getPieces()) {
            BoundingBox box = piece.getBoundingBox();
            BlockPos center = new BlockPos((box.minX() + box.maxX()) / 2, box.minY() + Math.min(4, box.getYSpan() / 2), (box.minZ() + box.maxZ()) / 2);
            if (piece.getType() == StructurePieceType.NETHER_FORTRESS_MONSTER_THRONE) {
                throne = throne == null || center.distSqr(from) < throne.distSqr(from) ? center : throne; // that is where the blazes come from
            }
            if (best == null || center.distSqr(from) < best.distSqr(from)) {
                best = center;
            }
        }
        return throne != null ? throne : best;
    }

    /** Whether somebody standing here has arrived. */
    public boolean isHere(ServerLevel level, BlockPos pos, BlockPos goal) {
        if (structure == null) {
            return level.getBiome(pos).is(Biomes.WARPED_FOREST) || pos.closerThan(goal, 5.0D); // the border is a bit fuzzy
        }
        return pos.closerThan(goal, 9.0D);
    }
}
