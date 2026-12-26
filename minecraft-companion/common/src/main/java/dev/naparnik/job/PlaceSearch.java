package dev.naparnik.job;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.QuartPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.biome.Climate;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureStart;
import net.minecraft.world.level.levelgen.structure.placement.ConcentricRingsStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacement;

import net.minecraft.world.level.NoiseColumn;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CompletableFuture;

/** Looks for the nearest place of its kind, a few milliseconds each tick, while the game goes on. */
final class PlaceSearch {
    /** How long one tick may take, in nanoseconds. */
    private static final long SLICE = 3_000_000L;
    /** Stretches of the map to each side, with one candidate each. */
    private static final int REGIONS = 10;
    /** Pieces of the world that other threads prepare at the same time. */
    private static final int AT_ONCE = 4;
    private static final int BIOME_STEP = 32;
    private static final int BIOME_STEPS = 100;

    private record Candidate(ChunkPos chunk, StructurePlacement placement) {
    }

    private record Loading(ChunkPos chunk, CompletableFuture<ChunkAccess> ready) {
    }

    private final ServerLevel level;
    private final BlockPos from;
    @Nullable
    private final Structure structure;
    private final List<Candidate> candidates = new ArrayList<>();
    private final ArrayDeque<Loading> loading = new ArrayDeque<>();
    private final Climate.Sampler sampler;
    private int next;
    private int time;
    @Nullable
    private BlockPos found;

    PlaceSearch(ServerLevel level, Place place, BlockPos from) {
        this.level = level;
        this.from = from;
        this.sampler = level.getChunkSource().randomState().sampler();
        if (place.structure() == null) {
            this.structure = null;
            return;
        }
        Holder<Structure> holder = level.registryAccess().registryOrThrow(Registries.STRUCTURE).getHolderOrThrow(place.structure());
        this.structure = holder.value();
        if (level.getServer().getWorldData().worldGenOptions().generateStructures()) {
            listCandidates(holder);
        }
    }

    /** Where the game may have put one, the nearest first. */
    private void listCandidates(Holder<Structure> holder) {
        ChunkGeneratorStructureState state = level.getChunkSource().getGeneratorState();
        ChunkPos center = new ChunkPos(from);
        for (StructurePlacement placement : state.getPlacementsForStructure(holder)) {
            if (placement instanceof RandomSpreadStructurePlacement spread) {
                for (int x = -REGIONS; x <= REGIONS; x++) {
                    for (int z = -REGIONS; z <= REGIONS; z++) {
                        candidates.add(new Candidate(spread.getPotentialStructureChunk(state.getLevelSeed(), center.x + x * spread.spacing(), center.z + z * spread.spacing()), placement));
                    }
                }
            } else if (placement instanceof ConcentricRingsStructurePlacement rings) {
                List<ChunkPos> known = state.getRingPositionsFor(rings);
                if (known != null) {
                    known.forEach(chunk -> candidates.add(new Candidate(chunk, placement)));
                }
            }
        }
        candidates.sort(Comparator.comparingDouble(candidate -> Math.hypot(candidate.chunk.x - center.x, candidate.chunk.z - center.z)));
    }

    @Nullable
    BlockPos found() {
        return found;
    }

    /** One tick of thinking. True once it is over, whether he has found one or not. */
    boolean advance() {
        time++;
        return structure == null ? advanceThroughBiomes(System.nanoTime() + SLICE) : advanceThroughCandidates(System.nanoTime() + SLICE);
    }

    private boolean advanceThroughCandidates(long deadline) {
        while (loading.size() < AT_ONCE && next < candidates.size() && System.nanoTime() < deadline) {
            Candidate candidate = candidates.get(next++);
            if (Compat.mayBegin(level, candidate.chunk, structure, candidate.placement)) {
                loading.add(new Loading(candidate.chunk, Compat.prepareStructures(level, candidate.chunk)));
            }
        }
        if (time % 100 == 0) {
            loading.forEach(chunk -> Compat.keepPreparing(level, chunk.chunk));
        }
        while (!loading.isEmpty() && loading.peek().ready.isDone()) {
            Loading done = loading.poll();
            ChunkAccess chunk = done.ready.isCompletedExceptionally() ? null : done.ready.join();
            StructureStart start = chunk == null ? null : chunk.getStartForStructure(structure);
            if (start != null && start.isValid()) {
                found = Place.partOf(start, from);
                return true;
            }
        }
        return loading.isEmpty() && next >= candidates.size();
    }

    /** In a square spiral around him, at three heights. */
    private boolean advanceThroughBiomes(long deadline) {
        BiomeSource source = level.getChunkSource().getGenerator().getBiomeSource();
        int side = 2 * BIOME_STEPS + 1;
        for (; next < side * side; next++) {
            if (next % 16 == 0 && System.nanoTime() > deadline) {
                return false;
            }
            int ring = (int) Math.ceil((Math.sqrt(next + 1.0D) - 1.0D) / 2.0D);
            int along = ring == 0 ? 0 : next - (2 * ring - 1) * (2 * ring - 1);
            int leg = ring == 0 ? 0 : along / (2 * ring);
            int step = ring == 0 ? 0 : along % (2 * ring) - ring + 1;
            int x = switch (leg) { case 0 -> ring; case 1 -> -step; case 2 -> -ring; default -> step; };
            int z = switch (leg) { case 0 -> step; case 1 -> ring; case 2 -> -step; default -> -ring; };
            int blockX = from.getX() + (ring == 0 ? 0 : x) * BIOME_STEP;
            int blockZ = from.getZ() + (ring == 0 ? 0 : z) * BIOME_STEP;
            if (!isForest(source, blockX, blockZ)) {
                continue;
            }
            if (barren == null) {
                barren = new BlockPos(blockX, 72, blockZ);
            }
            BlockPos ground = ground(blockX, blockZ);
            int around = 0;
            for (int side4 = 0; side4 < 4 && ground != null; side4++) {
                int nextX = blockX + (side4 == 0 ? 14 : side4 == 1 ? -14 : 0);
                int nextZ = blockZ + (side4 == 2 ? 14 : side4 == 3 ? -14 : 0);
                around += isForest(source, nextX, nextZ) && ground(nextX, nextZ) != null ? 1 : 0;
            }
            if (around >= 3) {
                found = ground;
                return true;
            }
        }
        found = barren; // better than nothing
        return true;
    }

    /** The first forest of all, though there is only a sea of lava under it. */
    @Nullable
    private BlockPos barren;

    private boolean isForest(BiomeSource source, int x, int z) {
        return source.getNoiseBiome(QuartPos.fromBlock(x), QuartPos.fromBlock(64), QuartPos.fromBlock(z), sampler).is(Biomes.WARPED_FOREST);
    }

    /** Where one could stand there: the game knows the shape of the land before it makes it. */
    @Nullable
    private BlockPos ground(int x, int z) {
        NoiseColumn column = level.getChunkSource().getGenerator().getBaseColumn(x, z, level, level.getChunkSource().randomState());
        BlockPos best = null;
        for (int y = 33; y < 112; y++) {
            boolean floor = !column.getBlock(y - 1).isAir() && column.getBlock(y - 1).getFluidState().isEmpty();
            if (floor && column.getBlock(y).isAir() && column.getBlock(y + 1).isAir() && column.getBlock(y + 2).isAir()
                    && (best == null || Math.abs(y - from.getY()) < Math.abs(best.getY() - from.getY()))) {
                best = new BlockPos(x, y, z);
            }
        }
        return best;
    }
}
