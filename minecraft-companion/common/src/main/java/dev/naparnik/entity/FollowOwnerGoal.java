package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;

import java.util.EnumSet;

/** Walks after the owner. Long distances and other dimensions are handled by {@link Companions}. */
final class FollowOwnerGoal extends Goal {
    private static final double START = 5.0D;
    private static final double STOP = 3.0D;

    private final CompanionEntity companion;
    private Player owner;
    private int pathTimer;
    private int lagging;

    FollowOwnerGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        owner = companion.owner();
        return owner != null && !owner.isSpectator() && companion.order() == Order.FOLLOW && !companion.isDowned()
                && !companion.isPassenger() && companion.distanceToSqr(owner) > START * START;
    }

    @Override
    public boolean canContinueToUse() {
        return owner.isAlive() && companion.order() == Order.FOLLOW && !companion.isPassenger()
                && companion.distanceToSqr(owner) > STOP * STOP;
    }

    @Override
    public void start() {
        pathTimer = 0;
        lagging = 0;
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }

    @Override
    public void tick() {
        companion.getLookControl().setLookAt(owner, 10.0F, companion.getMaxHeadXRot());
        double distance = companion.distanceTo(owner);
        // Goals tick every other game tick: about six seconds of hanging back means the way is blocked.
        lagging = distance > 10.0D ? lagging + 1 : 0;
        if (lagging > 60 || distance > 28.0D) {
            lagging = 0;
            Companions.teleportNear(companion, owner);
            return;
        }
        if (--pathTimer <= 0) {
            pathTimer = 5;
            companion.getNavigation().moveTo(owner, distance > 12.0D ? 1.5D : 1.2D);
        }
    }
}
