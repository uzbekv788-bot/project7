package dev.naparnik.entity;

import dev.naparnik.job.Quarry;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.List;

/**
 * Takes the owner home. Runs a few steps ahead along the way they came, looks back and waits. Out of a mine he cuts steps
 * straight up to the surface unless the way out is short, and without any trail he heads straight for home.
 */
final class LeadHomeGoal extends Goal {
    private static final double TOO_FAR = 12.0D;
    private static final double CLOSE = 7.0D;
    private static final double ARRIVED = 4.0D;
    private static final int BLOCKED = 50;
    /** A climb of fewer blocks is not worth new steps, and neither is one that gets no higher for so long. */
    private static final int LOW = 8;
    private static final int HOPELESS = 400;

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
    /** Where his steps are to come out on the surface. */
    @Nullable
    private BlockPos exit;
    private int nextLook;
    /** He has cut his way up: the part of the thread that runs through the mine is of no use any more. */
    private boolean climbed;
    private int noWayTo;
    /** Where he has run after the owner lately, and how often. Again and again in the same place means that they go round in circles. */
    private Quarry quarry;
    private boolean gathering;
    private int stones;
    @Nullable
    private BlockPos chaseSpot;
    private int chases;
    private int noChaseUntil;
    private int highest;
    private double nearestExit;
    private int highestSince;

    LeadHomeGoal(CompanionEntity companion) {
        this.companion = companion;
        this.trail = new Trailblazer(companion);
        this.ladder = new LadderClimb(companion);
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public String toString() {
        return "LeadHomeGoal point " + point + " of " + known + (exit != null ? " exit " + exit.toShortString() : "") + (gathering ? " gathering" : digging ? " digging, " + trail : "") + (waiting ? " waiting" : "")
                + (overtaken ? " overtaken" : "") + (climbed ? " climbed" : "") + " blocked " + blocked + " to " + (headedFor == null ? "?" : headedFor.toShortString());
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
        quarry = companion.quarry(); // not in the constructor: his hands come later than his goals
        gathering = false;
        digging = false;
        waiting = false;
        overtaken = false;
        waited = 0;
        resetProgress();
        if (trip != companion.jobRevision()) {
            trip = companion.jobRevision();
            exit = null;
            climbed = false;
            nextLook = 0;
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
        if (companion.order() != Order.LEAD) {
            return; // has arrived a moment ago
        }
        double behind = companion.distanceTo(owner);
        if (gathering && behind < 90.0D) {
            gathering = quarry.collect(stones, stones + 64);
            if (gathering) {
                resetProgress();
                return;
            }
        }
        if (exit == null && companion.tickCount >= nextLook && companion.onGround()) {
            nextLook = companion.tickCount + 60;
            lookForWayUp();
        }
        if (exit != null && isOwnerAbove(6.0D)) {
            exit = null; // the owner is on their own way up, or has got further on his steps
            nextLook = companion.tickCount + 40;
        }
        if (companion.tickCount % 5 == 0) {
            boolean before = overtaken;
            overtaken = exit == null && !gathering && companion.tickCount > noChaseUntil && (isOvertaken() || isOwnerAbove(3.0D) && Scout.isUnderground(companion.level(), companion.blockPosition()));
            if (overtaken && !before) {
                countChase();
            }
        }
        if (overtaken && behind > 3.0D && catchUp(behind)) {
            return;
        }
        gathering &= digging;
        waiting = !overtaken && behind > (waiting ? CLOSE : TOO_FAR);
        if (waiting) {
            waitForOwner(behind);
            return;
        }
        waited = 0;
        if (exit != null && climbOut()) {
            return;
        }
        List<BlockPos> thread = thread();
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
            boolean nether = companion.level().dimensionType().hasCeiling(); // chasms and lakes of lava
            if (companion.tickCount % 20 == 0 || stones == 0) {
                stones = nether ? quarry.stonesFor(end) : 3;
            }
            gathering = quarry.collect(stones, stones + (nether ? 64 : 32));
            if (gathering) {
                resetProgress();
                return;
            }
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
        boolean ahead = behind > (companion.isSprinting() ? 8.0D : 5.0D);
        companion.setSprinting(!ahead);
        companion.getNavigation().setSpeedModifier(ahead ? 0.75D : 0.9D); // as fast as the owner can run, or slower until they are back at his heels
    }

    // ------------------------------------------------------------------ out of the mine

    /** So far up that it is better to follow them than to make another way. Unless there is no following them. */
    private boolean isOwnerAbove(double height) {
        return owner.getY() > companion.getY() + height && companion.tickCount > noWayTo;
    }

    /** Whether steps to the surface are quicker than the way they came, and where they can come out. */
    private void lookForWayUp() {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        BlockPos home = companion.homeHere();
        if (level.dimensionType().hasCeiling() || !Scout.isUnderground(level, feet) || isOwnerAbove(6.0D)) {
            return;
        }
        int height = BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, feet.getX(), feet.getZ()) - feet.getY();
        double worth = companion.hands().canHarvest(Blocks.STONE.defaultBlockState()) ? 1.5D : 5.0D; // with his fists it takes much longer
        if (height < LOW || home != null && Math.abs(home.getY() - feet.getY()) < LOW && home.closerThan(feet, 40.0D)
                || wayOut(companion.trail().here(), feet) < height * worth + 12.0D) {
            return;
        }
        BlockPos best = null;
        for (Direction side : Direction.Plane.HORIZONTAL) {
            BlockPos end = surfaceAt(level, feet, side);
            if (end != null && (best == null || home != null && end.distSqr(home) < best.distSqr(home))) {
                best = end;
            }
        }
        if (best != null) {
            exit = best;
            highest = feet.getY();
            nearestExit = Double.MAX_VALUE;
            highestSince = companion.tickCount;
            companion.getNavigation().stop();
            companion.say("dig_up", 1200);
        }
    }

    /** Blocks to walk along the thread until they are out in the open, or a very long way if he does not know. */
    private double wayOut(List<BlockPos> thread, BlockPos feet) {
        int from = nearest(thread, feet);
        double length = 0.0D;
        for (int i = from; i > 0; i--) {
            if (!Scout.isUnderground(companion.level(), thread.get(i))) {
                return length;
            }
            length += Math.sqrt(thread.get(i).distSqr(thread.get(i - 1)));
        }
        return from < 0 ? Double.MAX_VALUE : length;
    }

    /** Where steps in this direction come out, or null if there is water or somebody's house on top. */
    @Nullable
    private static BlockPos surfaceAt(Level level, BlockPos feet, Direction side) {
        for (int i = 1; i < 200; i++) {
            BlockPos column = feet.relative(side, i);
            BlockPos top = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, column);
            BlockState ground = level.getBlockState(top.below());
            if (!BlockSense.isReady(level, column) || feet.getY() + i > top.getY() - 12 && !ground.getFluidState().isEmpty()) {
                return null;
            }
            if (feet.getY() + i >= top.getY()) {
                return BlockSense.isNatural(ground) ? top : null;
            }
        }
        return null;
    }

    /** Under the sky, and not just at the bottom of his own steps or some other hole. */
    private static boolean isInTheOpen(Level level, BlockPos feet) {
        if (!level.canSeeSky(feet)) {
            return false;
        }
        int open = 0;
        for (Direction side : Direction.Plane.HORIZONTAL) {
            BlockPos next = feet.relative(side, 2);
            open += BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, next.getX(), next.getZ()) <= feet.getY() + 1 ? 1 : 0;
        }
        return open > 1;
    }

    /** One tick of cutting steps. False once they are out, or if there is no getting on. */
    private boolean climbOut() {
        BlockPos feet = companion.blockPosition();
        double left = Math.sqrt(exit.distSqr(feet));
        if (feet.getY() > highest || left < nearestExit - 1.0D) {
            highest = Math.max(highest, feet.getY());
            nearestExit = Math.min(nearestExit, left);
            highestSince = companion.tickCount;
        }
        // Inside a hill the way out may well be level, or lead down into the valley.
        boolean out = feet.getY() >= exit.getY() && !Scout.isUnderground(companion.level(), feet) || companion.onGround() && isInTheOpen(companion.level(), feet);
        boolean hopeless = companion.tickCount - highestSince > HOPELESS;
        if (out || hopeless) {
            exit = null;
            climbed |= out;
            nextLook = companion.tickCount + (out ? 200 : 1200);
            trail.reset();
            point = -1;
            resetProgress();
            return false;
        }
        companion.setSprinting(false);
        companion.getNavigation().stop();
        trail.tick(Vec3.atBottomCenterOf(exit), true);
        return true;
    }

    /** The way they came, or only the beginning of it that runs above ground once he has climbed out of the mine. */
    private List<BlockPos> thread() {
        List<BlockPos> all = companion.trail().here();
        known = Math.min(known, all.size()); // what comes after that is this very trip, and would only lead back to where they started
        List<BlockPos> thread = all.subList(0, known);
        if (!climbed) {
            return thread;
        }
        int end = 0;
        while (end < thread.size() && !Scout.isUnderground(companion.level(), thread.get(end))
                && (end == 0 || thread.get(end - 1).getY() - thread.get(end).getY() <= 3)) { // that is where they jumped down
            end++;
        }
        return thread.subList(0, end);
    }

    /** Closer to home than he is, along the thread if both of them are on it. */
    private boolean isOvertaken() {
        List<BlockPos> thread = thread();
        BlockPos home = companion.homeHere();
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
        for (int i = 0; i < Math.min(known, thread.size()); i++) { // it gets shorter when they cut a corner
            double distance = thread.get(i).distSqr(pos);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = i;
            }
        }
        return best;
    }

    /** Leads on regardless for a while once he has run back to the same place too often. */
    private void countChase() {
        BlockPos spot = owner.blockPosition();
        if (chaseSpot == null || !chaseSpot.closerThan(spot, 12.0D)) {
            chaseSpot = spot;
            chases = 0;
        }
        if (++chases > 3) {
            chaseSpot = null;
            overtaken = false;
            noChaseUntil = companion.tickCount + 600;
        }
    }

    /** The owner knows the way for the moment: run after them instead of standing there and calling. */
    private boolean catchUp(double behind) {
        if (--pathTimer <= 0 && (companion.onGround() || companion.isInWater())) {
            pathTimer = 6;
            Path path = companion.getNavigation().createPath(owner, 1);
            if (path == null || !path.canReach() && behind > 6.0D) {
                overtaken = false;
                noWayTo = companion.tickCount + 600;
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
        if (point == 0 || point > 0 && point < thread.size() && distanceToWay(thread.get(point), thread.get(point - 1), feet) < 32.0D) {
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

    /** How far off the straight line from one point to the next he is. They may lie far apart where nobody has seen the owner walk. */
    private static double distanceToWay(BlockPos from, BlockPos to, BlockPos feet) {
        Vec3 way = Vec3.atCenterOf(to).subtract(Vec3.atCenterOf(from));
        Vec3 his = Vec3.atCenterOf(feet).subtract(Vec3.atCenterOf(from));
        double part = way.lengthSqr() < 1.0D ? 0.0D : Math.max(0.0D, Math.min(1.0D, his.dot(way) / way.lengthSqr()));
        return his.subtract(way.scale(part)).multiply(1.0D, 0.5D, 1.0D).length();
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
        if (path != null && path.canReach() && point > 0 && next.closerThan(companion.blockPosition(), 8.0D) && !leadsTo(path, next)) {
            digging = true; // they jumped down here on the way there, and walking round it takes far too long
            resetProgress();
        } else if (path != null) {
            companion.getNavigation().moveTo(path, 1.0D);
        }
    }

    private boolean canWalk(BlockPos next) {
        Path path = companion.onGround() ? companion.getNavigation().createPath(next, 1) : null;
        return leadsTo(path, next);
    }

    /** The game also looks for paths to thin air, and ends them on the ground far below. Nor is a long way round what the owner expects. */
    private boolean leadsTo(@Nullable Path path, BlockPos goal) {
        return path != null && path.canReach() && path.getEndNode() != null && Math.abs(path.getEndNode().y - goal.getY()) <= 1
                && path.getNodeCount() <= 2.0D * companion.hands().distanceTo(goal, false) + 8.0D;
    }

    /** No thread to follow: up to the surface first, then across the country in short stretches. */
    private BlockPos headFor(BlockPos end) {
        BlockPos feet = companion.blockPosition();
        Vec3 way = Vec3.atCenterOf(end.subtract(feet)).multiply(1.0D, 0.0D, 1.0D);
        Vec3 step = way.length() < 16.0D ? way : way.normalize().scale(16.0D);
        BlockPos ahead = feet.offset((int) Math.round(step.x), 0, (int) Math.round(step.z));
        int surface = BlockSense.surface(companion.level(), Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, ahead.getX(), ahead.getZ());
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
