package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.List;

/**
 * Takes the owner home. Goes a few steps ahead along the way they came, looks back and waits. Where the owner had jumped
 * down he builds or digs steps, and without any trail he heads for the surface and then straight for home.
 */
final class LeadHomeGoal extends Goal {
    private static final double TOO_FAR = 9.0D;
    private static final double CLOSE = 5.0D;
    private static final double ARRIVED = 4.0D;
    private static final int BLOCKED = 50;

    private final CompanionEntity companion;
    private final Trailblazer trail;
    private final LadderClimb ladder;
    private Player owner;
    private boolean waiting;
    private int waited;
    private int pathTimer;
    private int blocked;
    private double closest;
    @Nullable
    private BlockPos headedFor;
    /** How far along the thread he has got; counts down to 0, which is home. */
    private int point;
    private boolean digging;
    private int farewell;
    /** The owner has run ahead of him. */
    private boolean overtaken;
    /** How much of the thread there was when he set out. What has been added since is where the owner is running about now. */
    private int known;
    private int trip = -1;

    LeadHomeGoal(CompanionEntity companion) {
        this.companion = companion;
        this.trail = new Trailblazer(companion);
        this.ladder = new LadderClimb(companion);
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        owner = companion.owner();
        return companion.order() == Order.LEAD && owner != null && owner.isAlive() && !companion.isDowned() && !companion.isPassenger();
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        point = -1;
        digging = false;
        waiting = false;
        overtaken = false;
        waited = 0;
        resetProgress();
        if (trip != companion.jobRevision()) {
            trip = companion.jobRevision();
            known = companion.trail().here().size();
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
        companion.setSprinting(false);
        trail.reset();
        ladder.reset();
    }

    @Override
    public void tick() {
        if (ladder.isActive()) {
            ladder.tick();
            resetProgress();
            pathTimer = 0;
            return;
        }
        double behind = companion.distanceTo(owner);
        if (companion.tickCount % 5 == 0) {
            overtaken = isOvertaken();
        }
        if (overtaken && behind > 3.0D && catchUp(behind)) {
            return;
        }
        waiting = !overtaken && behind > (waiting ? CLOSE : TOO_FAR);
        if (waiting) {
            waitForOwner(behind);
            return;
        }
        waited = 0;
        List<BlockPos> thread = companion.trail().here();
        locate(thread);
        BlockPos home = companion.homeHere();
        BlockPos end = home != null ? home : thread.isEmpty() ? null : thread.get(0);
        if (end == null) {
            companion.say("lost", 0);
            companion.setOrder(Order.FOLLOW);
            return;
        }
        if (companion.blockPosition().closerThan(end, ARRIVED)) {
            arrive(home != null);
            return;
        }
        BlockPos next = point > 0 ? thread.get(point - 1) : point == 0 ? end : headFor(end);
        if (!next.closerThan(companion.blockPosition(), 20.0D)) {
            next = headFor(next); // off the thread, or the owner was teleported on the way
        }
        measureProgress(next);
        if (blocked > 10 && blocked % 20 == 0 && ladder.start(Vec3.atBottomCenterOf(next))) {
            return;
        }
        if (blocked > BLOCKED) {
            digging = true;
            resetProgress();
        }
        if (digging) {
            if (companion.tickCount % 10 == 0 && canWalk(next)) {
                digging = false;
                resetProgress();
                trail.reset();
                return;
            }
            companion.getNavigation().stop();
            trail.tick(Vec3.atBottomCenterOf(next), true);
            return;
        }
        if (--pathTimer <= 0 && (companion.onGround() || companion.isInWater())) {
            pathTimer = 8;
            walk(thread, next);
        }
        boolean hurry = owner.isSprinting() || overtaken;
        companion.setSprinting(hurry);
        companion.getNavigation().setSpeedModifier(overtaken ? 0.9D : hurry ? 0.8D : 0.85D); // as fast as the owner
    }

    /** Closer to home than he is, along the thread if both of them are on it. */
    private boolean isOvertaken() {
        List<BlockPos> thread = companion.trail().here();
        BlockPos home = companion.homeHere();
        known = Math.min(known, thread.size());
        int his = nearest(thread, companion.blockPosition());
        int owners = nearest(thread, owner.blockPosition());
        if (known > 2 && his >= 0 && owners >= 0) {
            return owners < his;
        }
        BlockPos end = home != null ? home : thread.isEmpty() ? null : thread.get(0);
        return end != null && Math.sqrt(end.distSqr(owner.blockPosition())) + 2.0D < Math.sqrt(end.distSqr(companion.blockPosition()));
    }

    private int nearest(List<BlockPos> thread, BlockPos pos) {
        int best = -1;
        double bestDistance = 12.0D;
        for (int i = 0; i < known; i++) {
            double distance = thread.get(i).distSqr(pos);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = i;
            }
        }
        return best;
    }

    /** The owner knows the way for the moment: run after them instead of standing there and calling. */
    private boolean catchUp(double behind) {
        if (--pathTimer <= 0 && (companion.onGround() || companion.isInWater())) {
            pathTimer = 6;
            Path path = companion.getNavigation().createPath(owner, 1);
            if (path == null || !path.canReach() && behind > 6.0D) {
                overtaken = false;
                return false; // leads on by his own way
            }
            companion.getNavigation().moveTo(path, 1.0D);
        }
        trail.reset();
        digging = false;
        waiting = false;
        waited = 0;
        point = -1;
        resetProgress();
        companion.setSprinting(true);
        companion.getNavigation().setSpeedModifier(behind > 5.0D ? 1.1D : 0.95D);
        return true;
    }

    private void waitForOwner(double behind) {
        trail.reset();
        companion.getNavigation().stop();
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        waited++;
        if (waited % 15 == 0) {
            companion.swing(InteractionHand.MAIN_HAND);
        }
        if (waited % 160 == 80) {
            companion.shout(behind > 16.0D ? Voice.FAR : Voice.NEAR);
            companion.say("come_on", 400);
        }
        if (waited > 240 && behind > CLOSE) { // the owner is not coming, so he goes back for them
            companion.getNavigation().moveTo(owner, 1.1D);
        }
        point = -1;
        digging = false;
        resetProgress();
    }

    /** Finds the point of the thread closest to home that he stands next to, or the nearest one if he is off the way. */
    private void locate(List<BlockPos> thread) {
        BlockPos feet = companion.blockPosition();
        int limit = point < 0 ? thread.size() : Math.min(point, thread.size());
        for (int i = 0; i < limit; i++) {
            if (thread.get(i).distSqr(feet) <= 4.0D) {
                point = i;
                return;
            }
        }
        if (point > 0 && point < thread.size() && thread.get(point - 1).closerThan(feet, 32.0D) || point == 0) {
            return;
        }
        point = -1;
        double best = 24.0D * 24.0D;
        for (int i = 0; i < thread.size(); i++) {
            double distance = thread.get(i).distSqr(feet);
            if (distance < best) {
                best = distance;
                point = i + 1; // the point itself comes first
            }
        }
    }

    /** Skips ahead along the thread as far as there is a path, which makes for a straighter walk. */
    private void walk(List<BlockPos> thread, BlockPos next) {
        if (point > 0) {
            for (int skip : new int[]{7, 4}) {
                Path path = point - skip < 0 ? null : companion.getNavigation().createPath(thread.get(point - skip), 1);
                if (leadsTo(path, thread.get(Math.max(0, point - skip)))) {
                    companion.getNavigation().moveTo(path, 1.0D);
                    return;
                }
            }
        }
        Path path = companion.getNavigation().createPath(next, 1);
        if (path != null) {
            companion.getNavigation().moveTo(path, 1.0D);
        }
    }

    private boolean canWalk(BlockPos next) {
        Path path = companion.onGround() ? companion.getNavigation().createPath(next, 1) : null;
        return leadsTo(path, next);
    }

    /** The game also looks for paths to thin air, and ends them on the ground far below. */
    private static boolean leadsTo(@Nullable Path path, BlockPos goal) {
        return path != null && path.canReach() && path.getEndNode() != null && Math.abs(path.getEndNode().y - goal.getY()) <= 1;
    }

    /** No thread to follow: up to the surface first, then across the country in short stretches. */
    private BlockPos headFor(BlockPos end) {
        BlockPos feet = companion.blockPosition();
        Vec3 way = Vec3.atCenterOf(end.subtract(feet)).multiply(1.0D, 0.0D, 1.0D);
        Vec3 step = way.length() < 16.0D ? way : way.normalize().scale(16.0D);
        BlockPos ahead = feet.offset((int) Math.round(step.x), 0, (int) Math.round(step.z));
        int surface = companion.level().getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, ahead.getX(), ahead.getZ());
        if (way.length() < 24.0D && Math.abs(end.getY() - feet.getY()) < 6) {
            return end;
        }
        return companion.level().dimensionType().hasCeiling() ? new BlockPos(ahead.getX(), end.getY(), ahead.getZ())
                : new BlockPos(ahead.getX(), surface, ahead.getZ());
    }

    private void measureProgress(BlockPos next) {
        double distance = Vec3.atBottomCenterOf(next).distanceTo(companion.position());
        if (!next.equals(headedFor) || distance < closest - 0.4D || distance > closest + 3.0D) {
            headedFor = next;
            closest = distance;
            blocked = 0;
        } else {
            blocked++;
        }
    }

    private void resetProgress() {
        closest = Double.MAX_VALUE;
        blocked = 0;
    }

    private void arrive(boolean home) {
        if (home) {
            companion.say("home_here", 0);
            companion.shout(Voice.SOFT);
            companion.setOrder(Order.FOLLOW);
            return;
        }
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        companion.getNavigation().stop();
        companion.say("portal_here", 600);
        if (++farewell > 1200) {
            farewell = 0;
            companion.setOrder(Order.FOLLOW);
        }
    }
}
