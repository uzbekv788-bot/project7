package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.BuiltinStructures;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.StructureStart;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The plan of a Nether fortress: how its bridges and corridors hang together, and where the blazes come from. */
final class Fortress {
    /** From further away it is of no use yet. */
    private static final double NEAR = 48.0D;

    private final List<StructurePiece> pieces;

    private Fortress(List<StructurePiece> pieces) {
        this.pieces = pieces;
    }

    /** The one he is in, or right beside. */
    @Nullable
    static Fortress around(ServerLevel level, BlockPos pos) {
        Structure fortress = level.registryAccess().registryOrThrow(Registries.STRUCTURE).getOrThrow(BuiltinStructures.FORTRESS);
        StructureStart best = null;
        double nearest = NEAR * NEAR;
        for (int x = -3; x <= 3; x++) {
            for (int z = -3; z <= 3; z++) {
                ChunkPos chunk = new ChunkPos((pos.getX() >> 4) + x, (pos.getZ() >> 4) + z);
                if (level.getChunkSource().getChunkNow(chunk.x, chunk.z) == null) {
                    continue;
                }
                for (StructureStart start : level.structureManager().startsForStructure(chunk, structure -> structure == fortress)) {
                    for (StructurePiece piece : start.isValid() ? start.getPieces() : List.<StructurePiece>of()) {
                        double distance = distance(piece, pos);
                        if (distance < nearest) {
                            nearest = distance;
                            best = start;
                        }
                    }
                }
            }
        }
        return best == null ? null : new Fortress(best.getPieces());
    }

    private static double distance(StructurePiece piece, BlockPos pos) {
        BoundingBox box = piece.getBoundingBox();
        int x = Math.max(0, Math.max(box.minX() - pos.getX(), pos.getX() - box.maxX()));
        int y = Math.max(0, Math.max(box.minY() - pos.getY(), pos.getY() - box.maxY()));
        int z = Math.max(0, Math.max(box.minZ() - pos.getZ(), pos.getZ() - box.maxZ()));
        return x * x + y * y + z * z;
    }

    /** Where the blazes come from, the nearest first. */
    List<BlockPos> thrones(BlockPos from) {
        return pieces.stream().filter(piece -> piece.getType() == StructurePieceType.NETHER_FORTRESS_MONSTER_THRONE).map(Fortress::center)
                .sorted(Comparator.comparingDouble(from::distSqr)).toList();
    }

    static BlockPos center(StructurePiece piece) {
        BoundingBox box = piece.getBoundingBox();
        return new BlockPos((box.minX() + box.maxX()) / 2, box.minY() + Math.min(4, box.getYSpan() / 2), (box.minZ() + box.maxZ()) / 2);
    }

    /** From one part to the next, the way the corridors go. */
    List<BlockPos> route(BlockPos from, BlockPos to) {
        StructurePiece first = nearest(from);
        StructurePiece last = nearest(to);
        Map<StructurePiece, StructurePiece> before = new HashMap<>();
        Map<StructurePiece, Double> length = new HashMap<>();
        Set<StructurePiece> done = new HashSet<>();
        before.put(first, first);
        length.put(first, 0.0D);
        while (!done.contains(last)) {
            StructurePiece piece = length.keySet().stream().filter(other -> !done.contains(other)).min(Comparator.comparingDouble(length::get)).orElse(null);
            if (piece == null) {
                break;
            }
            done.add(piece);
            for (StructurePiece next : pieces) {
                double far = length.get(piece) + Math.sqrt(center(piece).distSqr(center(next)));
                if (!done.contains(next) && piece.getBoundingBox().inflatedBy(1).intersects(next.getBoundingBox()) && far < length.getOrDefault(next, Double.MAX_VALUE)) {
                    length.put(next, far);
                    before.put(next, piece);
                }
            }
        }
        List<BlockPos> route = new ArrayList<>();
        for (StructurePiece piece = last; before.containsKey(piece); piece = before.get(piece)) {
            route.add(0, center(piece));
            if (piece == first) {
                break;
            }
        }
        if (route.isEmpty()) {
            route.add(to);
        }
        return route;
    }

    private StructurePiece nearest(BlockPos pos) {
        return pieces.stream().min(Comparator.comparingDouble(piece -> distance(piece, pos))).orElseThrow();
    }

    /** A place to stand as close as possible to the middle of a corridor or a bridge. */
    static BlockPos standable(ServerLevel level, BlockPos center) {
        if (!BlockSense.isReady(level, center)) {
            return center;
        }
        BlockPos best = null;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-2, -4, -2), center.offset(2, 5, 2))) {
            if ((best == null || pos.distSqr(center) < best.distSqr(center)) && BlockSense.isFloor(level, pos.below()) && BlockSense.isOpen(level, pos) && BlockSense.isOpen(level, pos.above())
                    && !isBesideLava(level, pos)) {
                best = pos.immutable();
            }
        }
        return best == null ? center : best;
    }

    /** There is a well full of it right behind the gate. */
    private static boolean isBesideLava(ServerLevel level, BlockPos feet) {
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-1, -1, -1), feet.offset(1, 1, 1))) {
            if (BlockSense.isLava(level, pos)) {
                return true;
            }
        }
        return false;
    }
}
