package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.data.Doors;
import dev.naparnik.job.Trek;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.ai.goal.Goal;

import java.util.EnumSet;

/** The owner is in another world: he walks to the portal they went through and goes in after them. */
final class PortalGoal extends Goal {
    private static final double INSIDE = 1.3D;
    /** Ticks after which he is through anyway, for whoever waits on the other side. */
    private static final int LONGEST = 3600;

    private final CompanionEntity companion;
    private Trek trek;
    private Doors.Door door;
    private int time;
    private int limit;

    PortalGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public String toString() {
        return "PortalGoal to " + (door == null ? "?" : door.portal().toShortString()) + " " + trek + " time " + time;
    }

    @Override
    public boolean canUse() {
        return companion.door() != null && !companion.isDowned() && !companion.isPassenger();
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        companion.hands().stopDigging();
        if (door != companion.door()) {
            door = companion.door();
            trek = new Trek(companion);
            time = 0;
            limit = (int) Math.min(LONGEST, 400.0D + 12.0D * Math.sqrt(door.portal().distSqr(companion.blockPosition())));
        }
    }

    @Override
    public void tick() {
        if (door != companion.door()) {
            start();
        }
        if (!door.leadsFrom(companion.level()) || companion.owner() != null && !companion.isGoingBack()) {
            companion.headFor(null, false); // they are here again
            return;
        }
        BlockPos portal = door.portal();
        double x = portal.getX() + 0.5D - companion.getX();
        double z = portal.getZ() + 0.5D - companion.getZ();
        boolean inside = Math.sqrt(x * x + z * z) < INSIDE && Math.abs(portal.getY() - companion.getY()) < 3.5D;
        if (inside || ++time > limit || trek.to(portal, 1.0D) != dev.naparnik.entity.Hands.Walk.MOVING) {
            Companions.passThrough(companion, door);
            return;
        }
        companion.setSprinting(true);
    }

    @Override
    public void stop() {
        companion.setSprinting(false);
        companion.stopMakingWay();
        companion.getNavigation().stop();
    }
}
