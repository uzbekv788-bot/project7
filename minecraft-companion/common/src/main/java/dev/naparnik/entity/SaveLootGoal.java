package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;

import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;

/** The owner has died: collects what they dropped and keeps it apart from his own things until they meet again. */
final class SaveLootGoal extends Goal {
    private static final double RANGE = 10.0D;

    private final CompanionEntity companion;
    private int pathTimer;

    SaveLootGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE));
    }

    @Override
    public boolean canUse() {
        return companion.lootSpot() != null && !companion.isDowned() && !companion.isPassenger();
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        pathTimer = 0;
    }

    @Override
    public void tick() {
        BlockPos spot = companion.lootSpot();
        if (spot == null) {
            return;
        }
        List<ItemEntity> loot = companion.level().getEntitiesOfClass(ItemEntity.class, new net.minecraft.world.phys.AABB(spot).inflate(RANGE, 6.0D, RANGE),
                item -> item.isAlive() && item.tickCount < 1200);
        for (ItemEntity item : loot) {
            if (companion.distanceToSqr(item) < 5.0D) {
                ItemStack stack = item.getItem();
                companion.take(item, stack.getCount());
                companion.keepForOwner(stack.copy());
                item.discard();
            }
        }
        ItemEntity next = loot.stream().filter(ItemEntity::isAlive).min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
        if (--pathTimer > 0) {
            return;
        }
        pathTimer = 10;
        if (next != null) {
            companion.getNavigation().moveTo(next, 1.3D);
        } else if (companion.blockPosition().closerThan(spot, 3.0D)) {
            companion.finishSavingLoot();
        } else {
            companion.getNavigation().moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, 1.3D);
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }
}
