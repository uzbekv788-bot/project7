package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.pathfinder.Node;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/**
 * Keeps up with the owner the way another player would: walks, sprints and jumps, swims and dives, and makes his own way
 * where there is none. Moving him by magic is the last resort and happens out of sight, see {@link Companions#catchUp}.
 */
final class FollowOwnerGoal extends Goal {
    private static final double START = 5.0D;
    private static final double STOP = 3.0D;
    private static final double RUN = 7.0D;
    /** Ticks without getting closer before he starts digging and building, and before he gives up. */
    private static final int BLOCKED = 50;
    private static final int LOST = 1200;

    private final CompanionEntity companion;
    private final Trailblazer trail;
    private Player owner;
    private int pathTimer;
    private int hopTimer;
    private int blocked;
    private double closest;
    private boolean direct;
    private int hopAge;
    /** Until then he takes the long way instead of swimming straight at a cliff. */
    private int detourUntil;

    FollowOwnerGoal(CompanionEntity companion) {
        this.companion = companion;
        this.trail = new Trailblazer(companion);
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        owner = companion.owner();
        if (owner == null) {
            return false; // offline or in another dimension
        }
        double start = companion.isExploring() ? ExploreGoal.LEASH : isLeftInWater() ? 1.5D : START;
        return !owner.isSpectator() && companion.order() == Order.FOLLOW && !companion.isDowned()
                && !companion.isPassenger() && companion.distanceToSqr(owner) > start * start;
    }

    @Override
    public boolean canContinueToUse() {
        return owner == companion.owner() && owner.isAlive() && !owner.isSpectator() && companion.order() == Order.FOLLOW && !companion.isDowned()
                && !companion.isPassenger() && (companion.distanceToSqr(owner) > STOP * STOP || isLeftInWater() && companion.distanceToSqr(owner) > 2.0D);
    }

    /** The owner is ashore already, so he should get out too. */
    private boolean isLeftInWater() {
        return companion.isInWater() && !BlockSense.isSwimming(owner);
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        pathTimer = 0;
        blocked = 0;
        direct = false;
        closest = Double.MAX_VALUE;
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
        companion.setSprinting(false);
        companion.steer(null);
        trail.reset();
    }

    @Override
    public void tick() {
        companion.getLookControl().setLookAt(owner, 30.0F, companion.getMaxHeadXRot());
        double distance = companion.distanceTo(owner);
        boolean running = distance > RUN || companion.isSprinting() && distance > STOP + 1.0D;
        companion.setSprinting(running);
        double speed = !running ? 1.0D : distance > 14.0D ? 1.08D : 0.95D;
        measureProgress(distance);
        if (companion.steering() != null) {
            if (++hopAge < 3 || !companion.onGround() && hopAge < 30 && !companion.isInWater()) {
                return; // in the middle of a running jump
            }
            companion.steer(null);
            pathTimer = 0;
        }

        if (companion.isInWater() && companion.hasLineOfSight(owner) && (BlockSense.isSwimming(owner) || blocked <= BLOCKED && companion.tickCount > detourUntil)) {
            blocked = BlockSense.isSwimming(owner) ? 0 : blocked;
            direct = true;
            companion.getNavigation().stop();
            companion.getMoveControl().setWantedPosition(owner.getX(), companion.getY(), owner.getZ(), speed);
            return;
        }
        if (direct) {
            direct = false;
            pathTimer = 0;
        }
        if (blocked > BLOCKED && owner.onGround()) {
            makeWay(distance);
            return;
        }
        if (--pathTimer <= 0 && (companion.onGround() || companion.isInWater())) {
            pathTimer = distance > 20.0D ? 15 : 8;
            findWay(speed);
        }
        companion.getNavigation().setSpeedModifier(speed);
        if (running && --hopTimer <= 0 && companion.onGround() && !companion.isInWater() && distance > RUN && isStraightAhead()) {
            hopTimer = 14;
            hopAge = 0;
            companion.getJumpControl().jump();
        }
    }

    private void measureProgress(double distance) {
        if (distance < closest - 0.5D) {
            closest = distance;
            blocked = Math.max(0, blocked - 20);
        } else {
            blocked++;
            // The owner moves too: he is only stuck if he stands still himself.
            if (blocked <= BLOCKED && companion.getDeltaMovement().horizontalDistanceSqr() > 0.01D) {
                blocked = Math.max(0, blocked - 2);
                closest = Math.max(closest, distance);
            }
        }
    }

    /** Straight to the owner, or along the footsteps of the owner if that leads nowhere. */
    private void findWay(double speed) {
        Path path = companion.getNavigation().createPath(owner, 1);
        if (path == null || !path.canReach()) {
            BlockPos step = Companions.nextFootstep(owner, companion.blockPosition());
            Path detour = step == null ? null : companion.getNavigation().createPath(step, 1);
            if (detour != null && detour.canReach()) {
                path = detour;
            }
        }
        if (path != null) {
            companion.getNavigation().moveTo(path, speed);
        }
    }

    private void makeWay(double distance) {
        if (blocked == BLOCKED + 1) {
            companion.getNavigation().stop();
            companion.shout(Voice.ASK);
        }
        if (blocked > LOST) {
            blocked = 0;
            closest = Double.MAX_VALUE;
            trail.reset();
            Companions.catchUp(companion, owner);
            return;
        }
        companion.setSprinting(false);
        if (blocked % 30 == 0 && (companion.onGround() || companion.isInWater())) {
            Path path = companion.getNavigation().createPath(owner, 1);
            if (path != null && path.canReach()) {
                trail.reset();
                blocked = 0;
                closest = distance;
                pathTimer = 0;
                detourUntil = companion.tickCount + 300;
                return;
            }
        }
        trail.tick(owner);
    }

    /** Flat ground without turns for the length of a running jump, and nothing to bump his head on. */
    private boolean isStraightAhead() {
        Path path = companion.getNavigation().getPath();
        int from = path == null ? 0 : path.getNextNodeIndex();
        if (path == null || from + 6 >= path.getNodeCount()) {
            return false;
        }
        Node first = path.getNode(from);
        Node second = path.getNode(from + 1);
        int dx = second.x - first.x;
        int dz = second.z - first.z;
        for (int i = 0; i <= 6; i++) {
            Node node = path.getNode(from + i);
            BlockPos pos = node.asBlockPos();
            if (node.x != first.x + dx * i || node.z != first.z + dz * i || node.y != first.y
                    || !BlockSense.isOpen(companion.level(), pos) || !BlockSense.isOpen(companion.level(), pos.above(2))) {
                return false;
            }
        }
        Vec3 heading = Vec3.directionFromRotation(0.0F, companion.getYRot());
        if (first.y != companion.blockPosition().getY() || (heading.x * dx + heading.z * dz) / Math.sqrt(dx * dx + dz * dz) < 0.95D) {
            return false;
        }
        companion.steer(new Vec3(first.x + 0.5D + dx * 14, first.y, first.z + 0.5D + dz * 14));
        return true;
    }
}
