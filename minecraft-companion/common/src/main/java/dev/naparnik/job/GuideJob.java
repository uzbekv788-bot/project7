package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.Locale;

/** Leads the owner to a place far away: through tunnels, over bridges, and never further ahead than they can see. */
public final class GuideJob implements Job {
    private static final double TOO_FAR = 18.0D;
    private static final double CLOSE = 8.0D;
    /** He may go back so far for more stones. */
    private static final double FAR_BEHIND = 90.0D;
    private static final int STAGE = 30;

    private final CompanionEntity companion;
    private final Hands hands;
    private final ServerLevel level;
    private final Place place;
    private final Trek trek;
    private final Quarry quarry;
    @Nullable
    private BlockPos goal;
    @Nullable
    private PlaceSearch search;
    private int thinking;
    @Nullable
    private BlockPos stage;
    private boolean waiting;
    private boolean gathering;
    private int waited;
    private int detour;
    private int failures;
    private int stones;
    private double nearest = Double.MAX_VALUE;
    private int nextRemark;
    private boolean refined;

    /** Without a goal he has to think first where the nearest one is. */
    public GuideJob(CompanionEntity companion, Place place, @Nullable BlockPos goal) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.serverLevel();
        this.place = place;
        this.goal = goal;
        this.trek = new Trek(companion);
        this.quarry = companion.quarry();
        this.nextRemark = companion.tickCount + 600;
    }

    @Override
    public String state() {
        return goal == null ? place + " thinking " + thinking : place + " " + goal.toShortString() + " stage " + stage + (waiting ? " waiting" : gathering ? " gathering" : " " + trek) + " failures " + failures;
    }

    @Override
    public boolean tick() {
        Player owner = companion.owner();
        if (level.dimension() != place.dimension) {
            return false;
        }
        if (owner == null) {
            companion.getNavigation().stop();
            return true;
        }
        BlockPos feet = companion.blockPosition();
        if (goal == null && !think(owner)) {
            return companion.destination() == null && search != null;
        }
        if (place.isHere(level, feet, goal)) {
            companion.getNavigation().stop();
            companion.say("guide_here", 0, Component.translatable(place.key()));
            companion.shout(Voice.NEAR);
            companion.finishGuiding();
            return false;
        }
        if (gathering && companion.distanceTo(owner) < FAR_BEHIND) {
            gathering = quarry.collect(stones, stones + 64);
            if (gathering) {
                return true;
            }
        }
        if (waitFor(owner)) {
            return true;
        }
        if (companion.tickCount > nextRemark) {
            nextRemark = companion.tickCount + 1200;
            companion.say("guide_left", 0, (int) Math.sqrt(goal.distSqr(feet)));
        }
        double left = Math.sqrt(goal.distSqr(feet));
        if (left < nearest - 12.0D) {
            nearest = left;
            failures = 0;
        }
        if (!gathering && companion.tickCount % 20 == 0 || stones == 0) {
            stones = quarry.stonesFor(goal);
        }
        gathering = quarry.collect(stones, stones + 64);
        if (gathering) {
            return true;
        }
        if (stage == null) {
            stage = nextStage(feet);
        }
        Hands.Walk walk = trek.to(stage, 3.0D);
        if (walk == Hands.Walk.ARRIVED) {
            stage = null;
            detour = 0;
        } else if (walk == Hands.Walk.STUCK) {
            stage = null;
            detour++;
            if (++failures > 8) {
                companion.say("guide_lost", 0);
                companion.wit().say(Voice.MAYBE_NOT);
                return false;
            }
        }
        return true;
    }

    /** True once he knows where to go. */
    private boolean think(Player owner) {
        if (search == null) {
            search = new PlaceSearch(level, place, companion.blockPosition());
        }
        if (companion.distanceTo(owner) > CLOSE) {
            hands.walkTo(owner.blockPosition(), 4.0D);
        }
        if (++thinking == 15) {
            companion.say("guide_search", 0);
        }
        if (!search.advance()) {
            return false;
        }
        goal = search.found();
        search = null;
        if (goal == null) {
            companion.say("guide_unknown", 0);
            companion.wit().say(Voice.MAYBE_NOT);
            return false;
        }
        companion.setDestination(goal);
        companion.say(companion.purpose() == null ? "guide_go" : "guide_first_" + companion.purpose().name().toLowerCase(Locale.ROOT), 0,
                Component.translatable(place.key()), (int) Math.sqrt(goal.distSqr(companion.blockPosition())));
        return true;
    }

    /** Stops and calls until the owner has caught up. */
    private boolean waitFor(Player owner) {
        double behind = companion.distanceTo(owner);
        boolean before = waiting;
        waiting = behind > (waiting ? CLOSE : TOO_FAR);
        if (!waiting) {
            waited = 0;
            return false;
        }
        if (!before) {
            hands.stopDigging();
            companion.stopMakingWay();
        }
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        waited++;
        if (waited % 15 == 0) {
            companion.swing(InteractionHand.MAIN_HAND);
        }
        if (waited % 200 == 100) {
            companion.shout(behind > 24.0D ? Voice.FAR : Voice.NEAR);
            companion.say("guide_wait", 400);
        }
        if (waited > 300) { // they are not coming, so he goes and gets them
            hands.walkTo(owner.blockPosition(), CLOSE - 2.0D);
        } else {
            companion.getNavigation().stop();
        }
        return true;
    }

    /** A place to stand some way ahead, or simply the next point on the line if there is only rock or thin air. */
    private BlockPos nextStage(BlockPos feet) {
        Vec3 way = Vec3.atCenterOf(goal.subtract(feet)).multiply(1.0D, 0.0D, 1.0D);
        double length = way.length();
        if (length < STAGE + 6) {
            BlockPos part = refined ? null : place.nearestPart(level, goal, feet);
            refined = true;
            goal = part == null ? goal : part;
            return goal;
        }
        double turn = detour == 0 ? 0.0D : (detour % 2 == 0 ? 0.7D : -0.7D) * ((detour + 1) / 2);
        Vec3 step = way.normalize().yRot((float) turn).scale(STAGE);
        BlockPos ahead = feet.offset((int) step.x, 0, (int) step.z);
        if (!BlockSense.isReady(level, ahead)) {
            return ahead;
        }
        if (!level.dimensionType().hasCeiling()) {
            return level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, ahead);
        }
        for (int off = 0; off <= 14; off++) {
            for (int sign = 1; sign >= -1; sign -= 2) {
                BlockPos pos = ahead.above(off * sign);
                if (pos.getY() > level.getSeaLevel() + 2 && pos.getY() < 112 && isStandable(level, pos)) {
                    return pos;
                }
            }
        }
        return ahead.atY(Math.max(ahead.getY(), level.getSeaLevel() + 4));
    }

    private static boolean isStandable(Level level, BlockPos pos) {
        return BlockSense.isFloor(level, pos.below()) && BlockSense.isOpen(level, pos) && BlockSense.isOpen(level, pos.above());
    }
}
