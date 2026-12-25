package dev.naparnik.job;

import dev.naparnik.entity.CompanionEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.Difficulty;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.level.block.entity.SpawnerBlockEntity;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** A spawner only wakes up for players. He counts as one: with him beside it, it works exactly as fast as it would for the owner. */
final class SpawnerWatch {
    private static final double REACH = 16.0D;
    private static final int RANGE = 4;
    private static final int AT_ONCE = 4;
    private static final int CROWD = 6;

    private int delay = 20;

    /** What comes out of it. */
    @Nullable
    static EntityType<?> typeOf(SpawnerBlockEntity spawner) {
        CompoundTag entity = spawner.getSpawner().save(new CompoundTag()).getCompound("SpawnData").getCompound("entity");
        return EntityType.by(entity).orElse(null);
    }

    /** Every tick. */
    void tick(CompanionEntity companion, BlockPos pos) {
        ServerLevel level = companion.serverLevel();
        Vec3 center = Vec3.atCenterOf(pos);
        if (level.hasNearbyAlivePlayer(center.x, center.y, center.z, REACH) || companion.distanceToSqr(center) > REACH * REACH || level.getDifficulty() == Difficulty.PEACEFUL
                || !(level.getBlockEntity(pos) instanceof SpawnerBlockEntity spawner)) {
            return;
        }
        if (delay % 4 == 0) {
            level.sendParticles(ParticleTypes.FLAME, center.x, center.y, center.z, 2, 0.3D, 0.3D, 0.3D, 0.0D);
        }
        if (--delay > 0) {
            return;
        }
        RandomSource random = level.getRandom();
        delay = 200 + random.nextInt(600);
        EntityType<?> type = typeOf(spawner);
        if (type == null || level.getEntitiesOfClass(Mob.class, new AABB(pos).inflate(RANGE), mob -> mob.getType() == type).size() >= CROWD) {
            return;
        }
        for (int i = 0; i < AT_ONCE; i++) {
            BlockPos spot = BlockPos.containing(center.x + (random.nextDouble() - random.nextDouble()) * RANGE, pos.getY() + random.nextInt(3) - 1, center.z + (random.nextDouble() - random.nextDouble()) * RANGE);
            if (level.noCollision(type.getDimensions().makeBoundingBox(Vec3.atBottomCenterOf(spot))) && type.spawn(level, spot, MobSpawnType.SPAWNER) != null) {
                level.levelEvent(2004, pos, 0);
            }
        }
    }
}
