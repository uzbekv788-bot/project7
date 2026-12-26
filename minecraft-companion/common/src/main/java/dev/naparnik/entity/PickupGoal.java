package dev.naparnik.entity;

import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.pathfinder.Path;

import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.Set;

/** Fetches loot lying around. Actually taking it happens in {@link CompanionEntity} once he is close enough. */
final class PickupGoal extends Goal {
    private final CompanionEntity companion;
    private final Set<Integer> unreachable = new HashSet<>();
    private ItemEntity item;
    private int timeLeft;
    private double nearest;
    private int idle;
    private int nextLook;

    PickupGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE));
    }

    @Override
    public boolean canUse() {
        if (companion.tickCount < nextLook || companion.isInLava() || !companion.picksUpItems() || companion.isDowned() || companion.isPassenger()
                || companion.order() == Order.STAY || companion.order() == Order.DEPOSIT || companion.order() == Order.LEAD || isLeftBehind()) {
            return false;
        }
        nextLook = companion.tickCount + 15;
        double range = companion.order() == Order.FOLLOW ? 6.0D : 8.0D;
        item = companion.level().getEntitiesOfClass(ItemEntity.class, companion.getBoundingBox().inflate(range, 3.0D, range),
                        entity -> companion.wantsItem(entity) && !unreachable.contains(entity.getId()))
                .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
        if (item == null) {
            return false;
        }
        timeLeft = 50; // goal ticks, i.e. five seconds
        nearest = Double.MAX_VALUE;
        idle = 0;
        return true;
    }

    /** The owner is walking away, that matters more than a few blocks of cobblestone. */
    private boolean isLeftBehind() {
        return companion.isFollowing() && companion.owner() != null && companion.distanceToSqr(companion.owner()) > 100.0D;
    }

    @Override
    public boolean canContinueToUse() {
        return !companion.isInLava() && item.isAlive() && !isLeftBehind() && timeLeft > 0 && companion.wantsItem(item);
    }

    @Override
    public void tick() {
        double distance = companion.distanceTo(item);
        if (distance < nearest - 0.3D) {
            nearest = distance;
            idle = 0;
        } else if (++idle > 16) {
            timeLeft = 0; // it looks so near, but he does not get there
        }
        if (timeLeft-- % 10 == 0) {
            Path path = companion.getNavigation().createPath(item, 1);
            if (path == null || path.canReach()) {
                companion.getNavigation().moveTo(path, 1.2D);
            } else {
                timeLeft = 0; // somewhere down a hole
            }
        }
        if (timeLeft <= 0) {
            if (unreachable.size() > 200) {
                unreachable.clear();
            }
            unreachable.add(item.getId());
        }
    }

    @Override
    public void stop() {
        if (companion.isInLava()) {
            unreachable.add(item.getId()); // burnt once is enough
        }
        companion.getNavigation().stop();
    }
}
