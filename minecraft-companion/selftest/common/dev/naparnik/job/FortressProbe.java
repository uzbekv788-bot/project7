package dev.naparnik.job;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;

/** For the tests: a place in the nearest fortress, a good walk away from the blazes. */
public final class FortressProbe {
    private FortressProbe() {
    }

    public static BlockPos corridorAwayFromTheBlazes(ServerLevel level, BlockPos from) {
        PlaceSearch search = new PlaceSearch(level, Place.FORTRESS, from);
        while (!search.advance()) {
            Thread.onSpinWait();
            level.getChunkSource().pollTask();
        }
        BlockPos throne = search.found();
        for (int x = -3; x <= 3; x++) {
            for (int z = -3; z <= 3; z++) {
                level.getChunk((throne.getX() >> 4) + x, (throne.getZ() >> 4) + z);
            }
        }
        Fortress fortress = Fortress.around(level, throne);
        BlockPos best = throne;
        for (int x = -40; x <= 40; x += 8) {
            for (int z = -40; z <= 40; z += 8) {
                java.util.List<BlockPos> route = fortress.route(throne.offset(x, 0, z), throne);
                BlockPos start = Fortress.standable(level, route.get(0));
                if (start.distSqr(throne) > best.distSqr(throne) && start.distSqr(throne) < 3000.0D && !start.equals(route.get(0))) {
                    best = start;
                }
            }
        }
        return best;
    }
}
