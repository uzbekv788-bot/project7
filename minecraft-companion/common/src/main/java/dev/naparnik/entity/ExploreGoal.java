package dev.naparnik.entity;

import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** While the owner stays in one place underground he looks around the next corner, never too far, and comes back. */
final class ExploreGoal extends Goal {
    static final double LEASH = 15.0D;
    /** The owner has to stay in one place for this long before he gets bored. */
    private static final int BORED = 200;
    private static final int LIMIT = 80; // goal ticks, i.e. eight seconds

    private final CompanionEntity companion;
    private Vec3 spot;
    private int time;
    private int nextWalk;

    ExploreGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE));
    }

    @Override
    public boolean canUse() {
        if (companion.tickCount < nextWalk || !mayRoam()) {
            return false;
        }
        nextWalk = companion.tickCount + 40;
        Vec3 found = DefaultRandomPos.getPos(companion, 12, 4);
        if (found == null || found.distanceTo(companion.position()) < 5.0D || found.distanceTo(companion.owner().position()) > LEASH - 3.0D) {
            return false;
        }
        spot = found;
        return true;
    }

    private boolean mayRoam() {
        Player owner = companion.owner();
        return owner != null && companion.order() == Order.FOLLOW && companion.getTarget() == null && companion.helpKind() == null
                && companion.ownerIdleTime() > BORED && companion.scout().isUnderground()
                && !companion.isDowned() && !companion.isPassenger() && !owner.isShiftKeyDown()
                && companion.getHealth() > companion.getMaxHealth() * 0.6F && companion.distanceTo(owner) < LEASH;
    }

    @Override
    public void start() {
        time = 0;
        companion.setExploring(true);
        companion.getNavigation().moveTo(spot.x, spot.y, spot.z, 1.0D);
    }

    @Override
    public boolean canContinueToUse() {
        return ++time < LIMIT && mayRoam() && !companion.getNavigation().isDone();
    }

    @Override
    public void stop() {
        companion.setExploring(false);
        companion.getNavigation().stop();
        nextWalk = companion.tickCount + 200 + companion.getRandom().nextInt(200);
    }
}
