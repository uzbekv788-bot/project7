package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.List;

/** Where he looks when nothing calls for his attention: at the owner's face, at whatever they are looking at, at a cow, or into the distance. */
final class GazeGoal extends Goal {
    private final CompanionEntity companion;
    @Nullable
    private Entity somebody;
    @Nullable
    private Vec3 something;
    private int until;
    private float speed;
    /** His eyes never rest on exactly the same point. */
    private Vec3 drift = Vec3.ZERO;

    GazeGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        return !companion.isDowned() && !companion.isNapping() && companion.getTarget() == null;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        until = 0;
    }

    @Override
    public void tick() {
        Player owner = companion.owner();
        int now = companion.tickCount;
        if (now >= until || somebody != null && (!somebody.isAlive() || companion.distanceToSqr(somebody) > 400.0D)) {
            choose(owner, companion.getRandom());
        } else if (owner != null && somebody != owner && until - now > 10 && now % 5 == 0 && companion.isLookedAt(owner) && companion.distanceToSqr(owner) < 64.0D) {
            look(owner, null, 40 + companion.getRandom().nextInt(60), 16.0F); // feels their eyes on him
        }
        if (now % 23 == 0) {
            RandomSource random = companion.getRandom();
            drift = new Vec3(random.nextGaussian() * 0.12D, random.nextGaussian() * 0.08D, random.nextGaussian() * 0.12D);
        }
        Vec3 spot = somebody != null ? somebody instanceof LivingEntity being ? being.getEyePosition() : somebody.position().add(0.0D, 0.2D, 0.0D) : something;
        if (spot != null) {
            companion.getLookControl().setLookAt(spot.x + drift.x, spot.y + drift.y, spot.z + drift.z, speed, 40.0F);
        }
    }

    private void choose(@Nullable Player owner, RandomSource random) {
        boolean near = owner != null && companion.distanceToSqr(owner) < 144.0D && companion.hasLineOfSight(owner);
        int dice = random.nextInt(100);
        if (near && dice < 55) {
            look(owner, null, 40 + random.nextInt(90), 9.0F + random.nextInt(8));
            return;
        }
        if (near && dice < 68 && owner.pick(24.0D, 1.0F, false) instanceof BlockHitResult hit && hit.getType() == HitResult.Type.BLOCK && !hit.getBlockPos().closerThan(owner.blockPosition(), 2.5D)) {
            look(null, hit.getLocation(), 25 + random.nextInt(35), 9.0F);
            return;
        }
        if (dice < 85) {
            List<Entity> around = companion.level().getEntities(companion, companion.getBoundingBox().inflate(12.0D, 5.0D, 12.0D),
                    entity -> entity != owner && (entity instanceof LivingEntity || entity instanceof ItemEntity) && entity.isAlive() && !entity.isInvisible() && companion.hasLineOfSight(entity));
            if (!around.isEmpty()) {
                look(around.get(random.nextInt(around.size())), null, 25 + random.nextInt(50), 10.0F);
                return;
            }
        }
        double angle = Math.toRadians(companion.yBodyRot + 90.0F + (random.nextFloat() - 0.5F) * 200.0F);
        double height = random.nextInt(4) == 0 ? 4.0D : random.nextInt(3) == 0 ? -2.5D : random.nextDouble() - 0.5D;
        look(null, companion.getEyePosition().add(Math.cos(angle) * 9.0D, height, Math.sin(angle) * 9.0D), 15 + random.nextInt(40), 6.0F + random.nextInt(6));
    }

    private void look(@Nullable Entity entity, @Nullable Vec3 spot, int ticks, float speed) {
        somebody = entity;
        something = spot;
        until = companion.tickCount + ticks;
        this.speed = speed;
    }
}
