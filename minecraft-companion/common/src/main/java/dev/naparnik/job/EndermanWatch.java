package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.Difficulty;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.SpawnPlacements;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.phys.Vec3;

/** Endermen only turn up where there are players. When he is alone in the warped forest he counts as one, and they come as they would for the owner. */
final class EndermanWatch {
    /** Closer than that to a player the game sees to it by itself. */
    private static final double PLAYERS = 128.0D;
    /** Not under his nose, and not where nothing moves any more. */
    private static final int NEAR = 20;
    private static final int FAR = 36;
    private static final int CROWD = 6;
    /** Chunks to each side that stay awake: the endermen have to be able to walk about in there. */
    private static final int AWAKE = 4;

    private int delay = 20;

    /** Every tick. */
    void tick(CompanionEntity companion) {
        ServerLevel level = companion.serverLevel();
        if (--delay > 0) {
            return;
        }
        RandomSource random = companion.getRandom();
        delay = 40 + random.nextInt(60);
        if (level.getDifficulty() == Difficulty.PEACEFUL || !level.getGameRules().getBoolean(GameRules.RULE_DOMOBSPAWNING)
                || level.hasNearbyAlivePlayer(companion.getX(), companion.getY(), companion.getZ(), PLAYERS)) {
            return;
        }
        CompanionEntity.keepLoaded(level, companion.chunkPosition(), AWAKE);
        if (level.getEntitiesOfClass(EnderMan.class, companion.getBoundingBox().inflate(48.0D, 14.0D, 48.0D), EnderMan::isAlive).size() >= CROWD) {
            return;
        }
        for (int i = 0; i < 12; i++) {
            double angle = random.nextDouble() * Math.PI * 2.0D;
            double far = NEAR + random.nextInt(FAR - NEAR);
            BlockPos column = companion.blockPosition().offset((int) (Math.cos(angle) * far), 0, (int) (Math.sin(angle) * far));
            BlockPos spot = BlockSense.isReady(level, column) && level.getBiome(column).is(Biomes.WARPED_FOREST) ? place(level, column) : null;
            if (spot != null && SpawnPlacements.checkSpawnRules(EntityType.ENDERMAN, level, MobSpawnType.NATURAL, spot, random)) {
                EntityType.ENDERMAN.spawn(level, spot, MobSpawnType.NATURAL);
                return;
            }
        }
    }

    @javax.annotation.Nullable
    private static BlockPos place(ServerLevel level, BlockPos column) {
        for (int off = 0; off <= 12; off++) {
            for (int sign = 1; sign >= -1; sign -= 2) {
                BlockPos pos = column.above(off * sign);
                if (BlockSense.isFloor(level, pos.below()) && level.noCollision(EntityType.ENDERMAN.getDimensions().makeBoundingBox(Vec3.atBottomCenterOf(pos)))
                        && level.getFluidState(pos).isEmpty() && level.getFluidState(pos.below()).isEmpty()) {
                    return pos;
                }
            }
        }
        return null;
    }
}
