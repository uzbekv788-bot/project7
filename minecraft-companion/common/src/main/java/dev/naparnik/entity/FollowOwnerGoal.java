package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.util.Mth;
import javax.annotation.Nullable;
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
    /** While the owner strolls along he stays beside them instead of stopping at every step. */
    private static final double BESIDE = 1.8D;
    private static final double RUN = 7.0D;
    /** Ticks without getting closer before he starts digging and building, and before he gives up. */
    private static final int BLOCKED = 50;
    private static final int LOST = 1200;

    private final CompanionEntity companion;
    private final Trailblazer trail;
    private final LadderClimb ladder;
    private Player owner;
    private int pathTimer;
    private int hopTimer;
    private int blocked;
    /** The closest he has been to the place where the owner is standing, and when. */
    private double record;
    private int recordTime;
    private Vec3 ownerSpot = Vec3.ZERO;
    private double closest;
    private boolean direct;
    private boolean cutting;
    private int hopAge;
    /** Until then he takes the long way instead of swimming straight at a cliff. */
    private int detourUntil;

    FollowOwnerGoal(CompanionEntity companion) {
        this.companion = companion;
        this.trail = new Trailblazer(companion);
        this.ladder = new LadderClimb(companion);
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public String toString() {
        return "FollowOwnerGoal" + (blocked > BLOCKED ? " blocked " + blocked + " " + trail : "");
    }

    @Override
    public boolean canUse() {
        owner = companion.owner();
        if (owner == null) {
            return false; // offline or in another dimension
        }
        double start = companion.isExploring() ? ExploreGoal.LEASH : isLeftInWater() ? 1.5D : companion.mimic().isOwnerWalking() ? 3.3D : START;
        return !owner.isSpectator() && companion.isFollowing() && !companion.isDowned()
                && !companion.isPassenger() && (companion.distanceToSqr(owner) > start * start || !companion.isExploring() && isOnAnotherFloor() || isExpected());
    }

    @Override
    public boolean canContinueToUse() {
        return owner == companion.owner() && owner.isAlive() && !owner.isSpectator() && companion.isFollowing() && !companion.isDowned()
                && !companion.isPassenger() && (ladder.isOnIt() || isOnAnotherFloor() || isExpected() || companion.distanceToSqr(owner) > halt * halt || isStrolling() && companion.distanceToSqr(owner) > BESIDE * BESIDE || isLeftInWater() && companion.distanceToSqr(owner) > 2.0D);
    }

    private boolean isStrolling() {
        return companion.mimic().isOwnerWalking() && !companion.isExploring();
    }

    /** Upstairs or downstairs: close as the crow flies, but not with him. */
    private boolean isOnAnotherFloor() {
        return Math.abs(owner.getY() - companion.getY()) > 2.2D && owner.onGround() && !companion.isInWater() && !companion.hasLineOfSight(owner);
    }

    /** He has something for the owner, and only hands it over when he is right there. */
    private boolean isExpected() {
        return companion.isCatchingUp() && companion.isAwayFrom(owner);
    }

    /** The owner is ashore already, so he should get out too. */
    private boolean isLeftInWater() {
        return isWet() && !BlockSense.isSwimming(owner);
    }

    /** In the water, or in the middle of the leap out of it: if he stopped now he would drop straight back. */
    private boolean isWet() {
        return companion.isInWater() || !companion.onGround() && companion.tickCount - companion.lastSwim() < 20;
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
        cutting = false;
        closest = Double.MAX_VALUE;
        record = Double.MAX_VALUE;
        halt = STOP - 0.7D + companion.getRandom().nextDouble() * 1.4D;
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
        companion.setSprinting(false);
        companion.steer(null);
        trail.reset();
        ladder.reset();
    }

    @Override
    public void tick() {
        if (ladder.isActive()) {
            blocked = 0;
            pathTimer = 0;
            closest = Double.MAX_VALUE;
            ladder.tick();
            return;
        }
        double distance = companion.distanceTo(owner);
        boolean running = distance > RUN || companion.isSprinting() && distance > STOP + 1.0D;
        lookAhead(running);
        companion.setSprinting(running);
        double speed = !running ? Mth.clamp(0.4D + distance * 0.2D, 0.6D, 1.25D) : distance > 14.0D ? 1.08D : 0.95D;
        measureProgress(distance);
        if (hasGivenUp(distance)) {
            closest = Double.MAX_VALUE;
            blocked = 0;
            trail.reset();
            Companions.catchUp(companion, owner);
            return;
        }
        if (companion.steering() != null) {
            if (++hopAge < 3 || !companion.onGround() && hopAge < 30 && !companion.isInWater()) {
                return; // in the middle of a running jump
            }
            companion.steer(null);
            pathTimer = 0;
        }

        if (isWet() && companion.hasLineOfSight(owner) && (BlockSense.isSwimming(owner) || blocked <= BLOCKED && companion.tickCount > detourUntil)) {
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
        // Close by but on another floor there are stairs somewhere: no holes in the ceiling, unless he is cutting through rock already.
        if (blocked > BLOCKED && owner.onGround() && (cutting || distance > START || !isOnAnotherFloor())) {
            makeWay(distance);
            return;
        }
        if (glide(speed, running)) {
            pathTimer = 0;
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

    /** Watches where he is going, and the owner every now and then. Side by side with them he has more time to look at them. */
    private void lookAhead(boolean running) {
        int beat = (companion.tickCount + companion.getId() * 7) % 100;
        Path path = companion.getNavigation().getPath();
        if (path != null && !path.isDone() && companion.steering() == null && (running ? beat > 22 : beat > 55)) {
            Vec3 ahead = Vec3.atBottomCenterOf(path.getNodePos(Math.min(path.getNodeCount() - 1, path.getNextNodeIndex() + 3)));
            companion.getLookControl().setLookAt(ahead.x, ahead.y + (running ? 1.3D : 1.0D), ahead.z, 14.0F, 40.0F);
        } else {
            companion.getLookControl().setLookAt(owner, 16.0F, 40.0F);
        }
    }

    /** Over open ground he simply walks up to them, in a line and not from block to block. */
    private boolean glide(double speed, boolean running) {
        if (!companion.onGround() || companion.isInWater() || !owner.onGround() || Math.abs(owner.getY() - companion.getY()) > 0.6D || companion.distanceToSqr(owner) > 400.0D || !companion.hasLineOfSight(owner)) {
            return false;
        }
        Vec3 spot = besideSpot();
        if (!isClearWalk(companion.position(), spot)) {
            spot = owner.position();
            if (!isClearWalk(companion.position(), spot)) {
                return false;
            }
        }
        companion.getNavigation().stop();
        if (spot.distanceToSqr(companion.position()) < 0.3D) {
            return true;
        }
        companion.getMoveControl().setWantedPosition(spot.x, spot.y, spot.z, speed);
        if (running && --hopTimer <= 0 && companion.distanceTo(owner) > RUN) {
            hopTimer = 12 + companion.getRandom().nextInt(10);
            companion.getJumpControl().jump();
        }
        return true;
    }

    /** Firm level ground all the way, and nothing at his shoulders. */
    private boolean isClearWalk(Vec3 from, Vec3 to) {
        Vec3 way = new Vec3(to.x - from.x, 0.0D, to.z - from.z);
        double length = way.length();
        Vec3 step = length < 0.01D ? Vec3.ZERO : way.scale(1.0D / length);
        Level level = companion.level();
        for (double done = 0.0D; done <= length; done += 0.5D) {
            for (int shoulder = -1; shoulder <= 1; shoulder++) {
                BlockPos feet = BlockPos.containing(from.x + step.x * done - step.z * 0.35D * shoulder, from.y + 0.1D, from.z + step.z * done + step.x * 0.35D * shoulder);
                if (!BlockSense.isOpen(level, feet) || !BlockSense.isOpen(level, feet.above()) || !BlockSense.isFloor(level, feet.below())) {
                    return false;
                }
            }
        }
        return true;
    }

    /** A step or two to one side of the owner, the way friends walk. */
    private Vec3 besideSpot() {
        Vec3 way = companion.mimic().isOwnerWalking() ? companion.mimic().pace().normalize() : Vec3.directionFromRotation(0.0F, owner.getYRot());
        if (companion.tickCount > sideUntil) {
            sideUntil = companion.tickCount + 160 + companion.getRandom().nextInt(240);
            Vec3 now = companion.position().subtract(owner.position());
            side = (way.x * now.z - way.z * now.x > 0.0D ? 1.0D : -1.0D) * (1.4D + companion.getRandom().nextDouble());
        }
        return owner.position().add(-way.z * side - way.x * 0.8D, 0.0D, way.x * side - way.z * 0.8D);
    }

    /** The way there, or null if there is no room for him. */
    @Nullable
    private Path besideThem() {
        Vec3 spot = besideSpot();
        BlockPos feet = BlockPos.containing(spot.x, owner.getY() + 0.1D, spot.z);
        Level level = companion.level();
        if (!BlockSense.isOpen(level, feet) || !BlockSense.isOpen(level, feet.above()) || !BlockSense.isFloor(level, feet.below())) {
            return null;
        }
        Path path = companion.getNavigation().createPath(feet, 0);
        return path != null && path.canReach() ? path : null;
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

    /** He is busy all the time, but climbs up and falls down again. */
    private boolean hasGivenUp(double distance) {
        if (distance < record - 1.0D || owner.position().distanceToSqr(ownerSpot) > 36.0D) {
            record = distance;
            recordTime = companion.tickCount;
            ownerSpot = owner.position();
        }
        if (companion.tickCount - recordTime <= LOST * 3 / 2) {
            return false;
        }
        recordTime = companion.tickCount;
        return true;
    }

    /** Straight to the owner, or along the footsteps of the owner if that leads nowhere. */
    private void findWay(double speed) {
        Path path = owner.onGround() && companion.distanceToSqr(owner) < 256.0D ? besideThem() : null;
        path = path == null ? companion.getNavigation().createPath(owner, 1) : path;
        if (path == null || !path.canReach()) {
            BlockPos step = Companions.nextFootstep(owner, companion.blockPosition());
            Path detour = step == null ? null : companion.getNavigation().createPath(step, 1);
            if (ladder.start(owner.position())) {
                return;
            }
            if (detour != null && detour.canReach()) {
                path = detour;
            }
        }
        if (path != null) {
            companion.getNavigation().moveTo(path, speed);
        }
    }

    private int nextAsk;
    private double side;
    private int sideUntil;
    private double halt = STOP;

    private void makeWay(double distance) {
        if (blocked == BLOCKED + 1) {
            companion.getNavigation().stop();
            if (!companion.wit().quip(Voice.SEEN_LISBON) && companion.tickCount >= nextAsk) {
                nextAsk = companion.tickCount + 600; // once is enough on a long way up
                companion.shout(Voice.ASK);
            }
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
                cutting = false;
                blocked = 0;
                closest = distance;
                pathTimer = 0;
                detourUntil = companion.tickCount + 300;
                return;
            }
        }
        cutting = true;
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
