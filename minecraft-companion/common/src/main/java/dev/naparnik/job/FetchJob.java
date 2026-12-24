package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.Deque;

/** Gets what the owner has pointed at, be it up on the ceiling of a cave or across a lake of lava: over steps, a bridge or a pillar. */
public final class FetchJob extends TripJob {
    /** Everything of the same kind that hangs together with it. */
    private static final int VEIN = 48;
    private static final int PATIENCE = 1600;
    /** So far aside he can go right up a pillar. */
    private static final double BELOW = 1.6D;

    private final Deque<BlockPos> vein = new ArrayDeque<>();
    @Nullable
    private BlockPos goal;
    @Nullable
    private BlockState wanted;
    @Nullable
    private BlockPos foot;
    private int time;
    private int pause;
    private int broken;
    private boolean climbing;
    private boolean noWayBelow;
    private boolean failed;
    /** How many stones it will take to get there. */
    private int stones;
    private boolean planned;
    private final Quarry quarry;

    public FetchJob(CompanionEntity companion) {
        super(companion);
        this.quarry = companion.quarry();
    }

    @Override
    protected String doing() {
        return "to " + goal + (climbing ? " climbing " + companion.wayState() : " " + trek) + " time " + time;
    }

    @Override
    protected boolean isPrize(ItemStack stack) {
        return !ItemSense.isRubble(stack) && !ItemSense.isPersonal(stack, companion);
    }

    @Override
    protected String phrase() {
        return "mark_brought";
    }

    @Override
    protected void finished() {
        companion.finishMarks();
    }

    @Override
    protected boolean work() {
        if (goal == null && !next()) {
            if (climbDown()) {
                return true;
            }
            if (pause > 0) { // some of it may have fallen to the ground
                pause--;
                return true;
            }
            if (goBack()) {
                return true;
            }
            if (failed) {
                companion.wit().say(Voice.MAYBE_NOT);
            }
            companion.finishMarks();
            return companion.order() == dev.naparnik.entity.Order.FETCH;
        }
        if (!level.getBlockState(goal).is(wanted.getBlock())) {
            done();
            return true;
        }
        if (++time > PATIENCE) {
            return forget("mark_fail");
        }
        if (hands.distanceTo(goal, false) < Hands.REACH - 0.2D) {
            Hands.Dig dig = dig();
            if (dig == Hands.Dig.DONE) {
                broken++;
                pause = 50;
                hands.sealLava(goal);
                collectVein(goal);
                done();
            } else if (dig == Hands.Dig.FAILED && !hands.canHarvest(wanted)) {
                return forget("mark_tool");
            }
            if (dig != Hands.Dig.FAILED) {
                return true;
            }
        }
        approach();
        return true;
    }

    /** The block itself, or whatever is in the way of his arm. */
    private Hands.Dig dig() {
        BlockPos obstacle = hands.obstacleTo(goal);
        companion.getNavigation().stop();
        if (obstacle == null) {
            return hands.dig(goal);
        }
        if (!hands.mayDig(obstacle)) {
            return Hands.Dig.FAILED;
        }
        return hands.dig(obstacle) == Hands.Dig.FAILED ? Hands.Dig.FAILED : Hands.Dig.WORKING;
    }

    private void approach() {
        Vec3 target = Vec3.atBottomCenterOf(goal);
        double aside = Math.max(Math.abs(target.x - companion.getX()), Math.abs(target.z - companion.getZ()));
        double up = goal.getY() - companion.getY();
        if (climbing && aside > BELOW + 1.0D) { // the next one is somewhere else
            if (climbDown()) {
                return;
            }
            climbing = false;
        }
        if (!planned) {
            planned = true;
            stones = up > 3.0D ? (int) up : 0;
            stones = Math.min(64, stones + 3 * gapsOnTheWay());
        }
        if (stones > 0 && up > 2.0D | aside > 4.0D && quarry.collect(Math.min(stones, 6 + stones / 2), stones + 6)) {
            return;
        }
        if (!climbing && up > 3.0D && aside > BELOW && !noWayBelow && foot == null) {
            foot = placeBelow();
            noWayBelow = foot == null;
        }
        if (!climbing && foot != null && up > 3.0D) {
            Hands.Walk walk = aside <= BELOW ? Hands.Walk.ARRIVED : hands.walkTo(foot, 1.7D);
            if (walk == Hands.Walk.MOVING) {
                return;
            }
            climbing = walk == Hands.Walk.ARRIVED;
            noWayBelow |= walk == Hands.Walk.STUCK;
            foot = null;
        } else if (!climbing && up > 3.0D && aside <= BELOW) {
            climbing = true;
        }
        if (climbing) {
            companion.climbTo(target);
        } else if (trek.to(goal, 3.0D) == Hands.Walk.STUCK) {
            forget("mark_fail");
        }
    }

    /** Blocks of the straight line to it that have nothing to stand on. */
    private int gapsOnTheWay() {
        BlockPos feet = companion.blockPosition();
        int steps = Math.max(Math.abs(goal.getX() - feet.getX()), Math.abs(goal.getZ() - feet.getZ()));
        int gaps = 0;
        for (int i = 1; i < steps; i++) {
            BlockPos pos = new BlockPos(feet.getX() + (goal.getX() - feet.getX()) * i / steps, feet.getY(), feet.getZ() + (goal.getZ() - feet.getZ()) * i / steps);
            boolean solid = false;
            for (int down = 0; down <= 3 && !solid && !BlockSense.isLava(level, pos.below(down)); down++) {
                solid = !level.getBlockState(pos.below(down)).getCollisionShape(level, pos.below(down)).isEmpty() || !level.getFluidState(pos.below(down)).isEmpty();
            }
            gaps += solid ? 0 : 1;
        }
        return gaps;
    }

    /** The ground right under it, with nothing but air in between. */
    @Nullable
    private BlockPos placeBelow() {
        for (int down = 1; down < 28; down++) {
            BlockPos pos = goal.below(down);
            if (!level.getFluidState(pos).isEmpty()) {
                return null;
            }
            if (!level.getBlockState(pos).getCollisionShape(level, pos).isEmpty()) {
                return down > 2 && BlockSense.isFloor(level, pos) ? pos.above() : null;
            }
        }
        return null;
    }

    /** Off the pillar he has come up, taking it along. */
    private boolean climbDown() {
        BlockPos below = companion.blockPosition().below();
        if (!companion.onGround()) {
            return climbing;
        }
        if (climbing && hands.isOwn(below) && BlockSense.isFloor(level, below.below()) && hands.dig(below) != Hands.Dig.FAILED) {
            return true;
        }
        climbing = false;
        return false;
    }

    private void collectVein(BlockPos from) {
        if (!BlockSense.isOre(wanted)) {
            return;
        }
        for (BlockPos pos : BlockPos.betweenClosed(from.offset(-1, -1, -1), from.offset(1, 1, 1))) {
            if (broken + vein.size() < VEIN && level.getBlockState(pos).is(wanted.getBlock()) && !vein.contains(pos)) {
                vein.add(pos.immutable());
            }
        }
    }

    private void done() {
        goal = null;
        foot = null;
        noWayBelow = false;
        planned = false;
        time = 0;
        hands.stopDigging();
    }

    private boolean forget(String phrase) {
        companion.say(phrase, 0);
        failed = true;
        vein.clear();
        done();
        companion.stopMakingWay();
        return true;
    }

    private boolean next() {
        while (goal == null) {
            BlockPos pos = vein.isEmpty() ? companion.nextMark() : vein.poll();
            if (pos == null) {
                return false;
            }
            BlockState state = level.getBlockState(pos);
            if (!state.isAir()) {
                goal = pos;
                wanted = state;
            }
        }
        return true;
    }

    /** Whether he would take this out for the owner: any ore, also of other mods, wood, and what else grows or lies around. */
    public static boolean isFetchable(BlockState state) {
        return BlockSense.isNatural(state) || BlockSense.isOre(state) || state.is(net.minecraft.tags.BlockTags.LOGS) || state.is(net.minecraft.world.level.block.Blocks.OBSIDIAN)
                || state.is(net.minecraft.world.level.block.Blocks.GLOWSTONE) || state.is(net.minecraft.world.level.block.Blocks.SHROOMLIGHT)
                || state.is(net.minecraft.world.level.block.Blocks.CRYING_OBSIDIAN) || BlockSense.path(state).startsWith("amethyst") || BlockSense.path(state).endsWith("amethyst_bud")
                || state.is(net.minecraft.world.level.block.Blocks.MELON) || state.is(net.minecraft.world.level.block.Blocks.PUMPKIN);
    }
}
