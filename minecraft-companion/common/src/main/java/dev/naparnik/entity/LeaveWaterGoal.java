package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.Map;

/**
 * Steps in as soon as he gets nowhere in the water: he swims or dives to a place where he can get out, cuts or builds steps
 * if there is none, and climbs on until he can walk again.
 */
final class LeaveWaterGoal extends Goal {
    /** Ticks on the spot before he looks for another way: with the owner waiting, and at work. */
    private static final int IMPATIENT = 25;
    private static final int PATIENT = 120;
    private static final int LOW_AIR = 90;
    private static final int ENOUGH_AIR = 240;
    /** After this long he is fetched, much sooner if there is nothing at all he can do. */
    private static final int HOPELESS = 1000;
    private static final int HELPLESS = 200;

    private final CompanionEntity companion;
    private final Trailblazer trail;
    private final Map<BlockPos, Integer> avoided = new HashMap<>();
    /** Where he was when he last got anywhere, and when that was. */
    private Vec3 anchor = Vec3.ZERO;
    private int anchorTime;
    private double closest;
    private int closestTime;

    @Nullable
    private WaterRoute route;
    private int index;
    private int since;
    private int age;
    private int idle;
    private int dry;
    private boolean gasping;
    /** Ticks he has been at the surface for air. */
    private int breathing;
    /** Stays set until the selector asks, which it only does every other tick. */
    private boolean finished;
    /** Where he was going before he fell in. */
    @Nullable
    private BlockPos destination;

    LeaveWaterGoal(CompanionEntity companion) {
        this.companion = companion;
        this.trail = new Trailblazer(companion);
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        if (!companion.isInWater() || companion.isPassenger() || companion.isDowned() || companion.isNapping()) {
            anchorTime = closestTime = companion.tickCount;
            anchor = companion.position();
            closest = Double.MAX_VALUE;
            destination = null;
            return false;
        }
        Path path = companion.getNavigation().getPath();
        destination = path != null ? path.getTarget() : destination;
        gasping = companion.getAirSupply() < LOW_AIR && companion.isEyeInFluid(FluidTags.WATER);
        if (companion.position().distanceToSqr(anchor) > 1.5D * 1.5D) {
            anchor = companion.position();
            anchorTime = companion.tickCount;
        }
        int patience = patience();
        Player owner = companion.owner();
        if (patience == IMPATIENT && owner != null) {
            double distance = companion.distanceTo(owner);
            if (distance < closest - 1.0D || distance > closest + 6.0D) {
                closest = distance;
                closestTime = companion.tickCount;
            }
        } else {
            closestTime = companion.tickCount;
        }
        // Either he does not move at all, or he swims to and fro.
        boolean stuck = companion.tickCount - anchorTime > patience || companion.tickCount - closestTime > patience * 6;
        if (!gasping && !stuck) {
            return false;
        }
        anchorTime = closestTime = companion.tickCount;
        return plan();
    }

    @Override
    public String toString() {
        return "LeaveWaterGoal" + (gasping ? " gasping" : "") + (dry > 0 ? " dry " + dry : route == null ? " no way " + idle : " " + route.end + " " + route.spot.toShortString() + " " + index + "/" + route.cells.size());
    }

    /** How long he may stay where he is, depending on what he is up to. */
    private int patience() {
        Player owner = companion.owner();
        LivingEntity target = companion.getTarget();
        if (target != null) {
            return companion.gun().isReady() || companion.distanceTo(target) < 4.0F ? Integer.MAX_VALUE / 8 : 40;
        }
        if (companion.isFollowing() && owner != null) {
            double enough = BlockSense.isSwimming(owner) ? 6.0D : 1.6D;
            return companion.distanceTo(owner) > enough ? IMPATIENT : Integer.MAX_VALUE / 8;
        }
        boolean waiting = companion.order() == Order.STAY || companion.isFollowing() || companion.isUsingTool()
                || companion.order() == Order.LEAD && owner != null && companion.distanceTo(owner) > 8.0F;
        return waiting ? Integer.MAX_VALUE / 8 : PATIENT;
    }

    /** Whom or what he wants to get to. Null if any dry spot will do. */
    @Nullable
    private Vec3 goal() {
        if (companion.getTarget() != null) {
            return companion.getTarget().position();
        }
        Player owner = companion.owner();
        if (owner != null && (companion.isFollowing() || destination == null && !BlockSense.isSwimming(owner) && companion.distanceTo(owner) < 32.0F)) {
            return owner.position();
        }
        return destination == null ? null : Vec3.atBottomCenterOf(destination);
    }

    private boolean isOwnerSwimming() {
        Player owner = companion.owner();
        return companion.getTarget() == null && companion.isFollowing() && owner != null && BlockSense.isSwimming(owner);
    }

    private boolean plan() {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        Vec3 goal = goal();
        avoided.values().removeIf(until -> companion.tickCount > until);
        index = 0;
        since = 0;
        if (gasping) {
            route = WaterRoute.toAir(level, feet);
        } else if (isOwnerSwimming() && goal != null) {
            route = WaterRoute.towards(level, feet, goal);
        } else {
            route = null;
        }
        if (route == null || route.end == WaterRoute.End.WATER && route.cells.size() < 2 && !gasping) {
            boolean canBuild = companion.hands().findSlot(ItemSense::isFiller) >= 0;
            route = WaterRoute.ashore(level, feet, gasping ? null : goal, canBuild, this::canDig, avoided::containsKey);
        }
        return route != null || companion.isFollowing();
    }

    private boolean canDig(BlockPos pos) {
        if (!companion.hands().mayDig(pos)) {
            return false;
        }
        for (Direction side : Direction.values()) {
            if (BlockSense.isLava(companion.level(), pos.relative(side))) {
                return false;
            }
        }
        return true;
    }

    @Override
    public boolean canContinueToUse() {
        return !companion.isPassenger() && !companion.isDowned() && !companion.isNapping() && !finished;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        finished = false;
        age = 0;
        dry = 0;
        idle = 0;
        breathing = 0;
        companion.getNavigation().stop();
        companion.steer(null);
    }

    @Override
    public void stop() {
        trail.reset();
        companion.swimTo(null);
        companion.setSprinting(false);
        route = null;
        anchorTime = closestTime = companion.tickCount;
        anchor = companion.position();
        closest = Double.MAX_VALUE;
    }

    private void finish() {
        finished = true;
    }

    @Override
    public void tick() {
        if (finished) {
            return;
        }
        if (++age > HOPELESS || idle > HELPLESS) {
            giveUp();
            return;
        }
        if (!companion.isInWater() && companion.onGround()) {
            climbOn();
            return;
        }
        dry = 0;
        companion.getNavigation().stop();
        if (route == null) {
            idle++;
            companion.swimTo(null);
            if (idle % 20 == 0) {
                plan();
            }
            return;
        }
        if (gasping && companion.getAirSupply() > ENOUGH_AIR) {
            finish(); // breathe first, and if there is still a problem he will be back
            return;
        }
        if (gasping && index >= route.cells.size()) {
            hold(route.cells.get(route.cells.size() - 1));
            if (++breathing > 60 && companion.isEyeInFluid(FluidTags.WATER)) {
                gasping = false; // there is no air here after all: out of the water, wherever that may be
                plan();
            }
            return;
        }
        if (++since > 60) {
            avoided.put(route.spot, companion.tickCount + 400);
            plan();
            return;
        }
        if (index < route.cells.size()) {
            swim();
        } else {
            getOut(route);
        }
    }

    private void swim() {
        BlockPos cell = route.cells.get(index);
        double dx = cell.getX() + 0.5D - companion.getX();
        double dz = cell.getZ() + 0.5D - companion.getZ();
        boolean surface = WaterRoute.isAir(companion.level(), cell.above());
        double dy = surface ? 0.0D : cell.getY() + 0.2D - companion.getY();
        boolean straight = index + 1 < route.cells.size() && route.cells.get(index + 1).getY() == cell.getY();
        // To dig from there he need not hit the middle: in shallow water he would only shuffle about.
        boolean last = index + 1 == route.cells.size() && (route.end != WaterRoute.End.SHORE || since > 15);
        if (dx * dx + dz * dz < (straight || last ? 0.3D : 0.09D) && Math.abs(dy) < 0.35D && (!surface || companion.getY() > cell.getY() - 0.7D)) {
            index++;
            since = 0;
            return;
        }
        companion.setSprinting(true);
        companion.swimTo(surface ? null : cell.getY() + 0.2D);
        if (dx * dx + dz * dz > 0.02D) {
            companion.getMoveControl().setWantedPosition(cell.getX() + 0.5D, companion.getY(), cell.getZ() + 0.5D, 1.0D);
        }
    }

    private void getOut(WaterRoute way) {
        BlockPos last = way.cells.get(way.cells.size() - 1);
        switch (way.end) {
            case WATER -> finish();
            case SHORE -> {
                companion.swimTo(null);
                companion.getMoveControl().setWantedPosition(way.spot.getX() + 0.5D, companion.getY(), way.spot.getZ() + 0.5D, 1.0D);
            }
            case DIG -> {
                since = Math.max(0, since - 1); // hard rock takes a while
                hold(last);
                Hands.Dig result = companion.hands().digThrough(way.spot);
                if (result == Hands.Dig.FAILED) {
                    avoided.put(way.spot, companion.tickCount + 1200);
                }
                if (result != Hands.Dig.WORKING) {
                    plan();
                }
            }
            case BUILD -> {
                hold(last);
                if (companion.hands().placeFiller(way.spot)) {
                    plan();
                }
            }
        }
    }

    /** Stays in the middle of the cell. */
    private void hold(BlockPos cell) {
        double dx = cell.getX() + 0.5D - companion.getX();
        double dz = cell.getZ() + 0.5D - companion.getZ();
        if (!WaterRoute.isAir(companion.level(), cell.above())) {
            companion.swimTo(cell.getY() + 0.2D);
        } else {
            companion.swimTo(null);
        }
        if (dx * dx + dz * dz > 0.04D) {
            companion.getMoveControl().setWantedPosition(cell.getX() + 0.5D, companion.getY(), cell.getZ() + 0.5D, 0.6D);
        }
    }

    /** Out of the water, but perhaps only on a ledge above it. */
    private void climbOn() {
        dry++;
        companion.swimTo(null);
        companion.setSprinting(false);
        Vec3 goal = goal();
        if (goal == null || isOwnerSwimming()) {
            finish();
            return;
        }
        boolean there = companion.position().distanceToSqr(goal) < 9.0D && Math.abs(goal.y - companion.getY()) < 1.5D;
        if (there) {
            finish();
            return;
        }
        if (dry % 20 == 1) {
            Path path = companion.getNavigation().createPath(BlockPos.containing(goal), 1);
            if (path != null && path.canReach() && leadsAway(path)) {
                finish();
                return;
            }
            // Perhaps there are steps already, even if he cannot see all the way from here.
            if (path != null && path.getEndNode() != null && path.getEndNode().y > companion.blockPosition().getY() && leadsAway(path)) {
                companion.getNavigation().moveTo(path, 1.0D);
            }
        }
        if (!companion.getNavigation().isDone()) {
            return;
        }
        companion.getNavigation().stop();
        trail.tick(goal, true);
    }

    /** Not straight back into the water. */
    private boolean leadsAway(Path path) {
        for (int i = 0; i < path.getNodeCount(); i++) {
            if (BlockSense.isOpenWater(companion.level(), path.getNodePos(i))) {
                return i > 6; // a swim later on is fine
            }
        }
        return true;
    }

    private void giveUp() {
        Player owner = companion.owner();
        if (companion.isFollowing() && owner != null) {
            Companions.catchUp(companion, owner);
        } else {
            Companions.unstick(companion);
        }
        finish();
    }
}
