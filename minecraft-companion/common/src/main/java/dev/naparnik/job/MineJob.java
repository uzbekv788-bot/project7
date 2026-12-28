package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Houses;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.Node;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Predicate;

/**
 * Mining. Digs a two-block-high tunnel (or stairs down to the requested depth), collects every ore that comes into
 * view, plugs lava and leaves torches behind. In helper mode he only collects visible ores around the owner.
 * The end of the tunnel is kept in the companion's anchor, so the work survives a trip home or a reload.
 */
public final class MineJob implements Job {
    private static final int LONG_LEG = 40;
    private static final int SHORT_LEG = 4;
    /** The longest way round to an ore he can see. */
    private static final int DETOUR = 32;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final boolean helper;
    /** On his own, with nobody there to show his finds to. */
    private boolean alone;
    private Predicate<BlockState> wanted = state -> true;
    /** Is told about ores he sees but cannot walk up to. */
    private Consumer<BlockPos> outOfReach = pos -> { };
    /** Where the tunnel has come from, in case there is no way on. */
    private final ArrayDeque<BlockPos> past = new ArrayDeque<>();
    private int retreats;
    private int stairs;
    private Map<BlockPos, Integer> skipped = new HashMap<>();
    private final Set<BlockPos> vein = new HashSet<>();

    private BlockPos cell;
    @Nullable
    private BlockPos ore;
    private int oreTime;
    private int steps;
    private int leg;
    private int blockedTurns;
    private int longLeg = LONG_LEG;
    private int shortLeg = SHORT_LEG;
    /** So many steps to one side, and then on in the old direction. */
    private int aside;
    private Direction course = Direction.NORTH;
    private int nextScan;
    /** He has just filled lava in the tunnel itself with rubble. */
    private boolean plugged;
    /** How many times he has plugged water since he last got on in the dry. */
    private int wet;
    /** The ore is right behind the wall: no use looking for a way round. */
    private boolean throughTheWall;

    /** On his own, and only after the ores somebody has asked for. */
    static MineJob prospecting(CompanionEntity companion, Predicate<BlockState> wanted, Map<BlockPos, Integer> skipped, Consumer<BlockPos> outOfReach) {
        MineJob job = new MineJob(companion, false);
        job.alone = true;
        job.wanted = wanted;
        job.skipped = skipped;
        job.outOfReach = outOfReach;
        return job;
    }

    @Override
    public String state() {
        return ore == null ? "cell " + cell.toShortString() : "ore " + ore.toShortString() + " " + BlockSense.path(level.getBlockState(ore)) + " " + oreTime;
    }

    /** Whether there is still something worth taking right here. */
    boolean hasMore() {
        if (ore == null && companion.onGround()) {
            nextScan = 0;
            lookForOre();
        }
        return ore != null;
    }

    /** The far end of the tunnel. */
    BlockPos cell() {
        return cell;
    }

    MineJob withLegs(int longLeg, int shortLeg) {
        this.longLeg = longLeg;
        this.shortLeg = shortLeg;
        return this;
    }

    void stepAside(Direction direction, int howFar) {
        course = companion.workDirection();
        aside = howFar;
        hands.stopDigging();
        companion.setWorkDirection(direction);
    }

    boolean isDiggingOre() {
        return ore != null;
    }

    public MineJob(CompanionEntity companion, boolean helper) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.helper = helper;
        this.cell = helper ? companion.blockPosition() : companion.anchor();
    }

    @Override
    public boolean tick() {
        if (companion.isStorageFull() && !alone) {
            if (helper) {
                return false;
            }
            companion.say("full", 200);
            if (companion.homeHere() == null) {
                return false;
            }
            companion.goDeposit();
            return true;
        }
        lookForOre();
        if (ore != null) {
            mineOre();
            return true;
        }
        return !helper && digTunnel();
    }

    // ------------------------------------------------------------------ ores

    @Override
    public boolean hasWork() {
        lookForOre();
        return !helper || ore != null;
    }

    private void lookForOre() {
        if (ore != null || companion.tickCount < nextScan || !companion.onGround() && !companion.isInWater()) {
            return; // in mid-air there is no telling how to get anywhere
        }
        ore = findOre();
        oreTime = 0;
        if (ore != null) {
            boolean close = hands.distanceTo(ore, false) <= Hands.REACH + 1.0D;
            throughTheWall = !hasWayTo(ore);
            if (throughTheWall && !close) { // behind a wall, or at the bottom of a cave: he would only run to and fro
                BlockPos lost = ore;
                skipOre();
                outOfReach.accept(lost);
            }
        }
        if (ore != null && !alone) {
            companion.scout().notice(ore);
        }
        nextScan = companion.tickCount + (alone ? 15 : 10);
    }

    @Nullable
    private BlockPos findOre() {
        BlockPos center = companion.blockPosition();
        int radius = alone ? 11 : helper ? 8 : 6;
        BlockPos best = null;
        double bestDistance = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-radius, -4, -radius), center.offset(radius, 5, radius))) {
            BlockState state = level.getBlockState(pos);
            if (!BlockSense.isWantedOre(state) || helper && isAwayFromOwner(pos)) {
                continue;
            }
            if (!wanted.test(state)) {
                continue;
            }
            double distance = pos.distSqr(center);
            Integer until = skipped.get(pos);
            if (distance < bestDistance && (until == null || companion.tickCount > until)
                    && (vein.contains(pos) || BlockSense.isExposed(level, pos)) && hands.canHarvest(state)) {
                bestDistance = distance;
                best = pos.immutable();
            }
        }
        return best;
    }

    /** Helping means digging beside the owner, not running back for something they have passed. */
    private boolean isAwayFromOwner(BlockPos pos) {
        Player owner = companion.owner();
        return owner == null || owner.distanceToSqr(Vec3.atCenterOf(pos)) > 9.0D * 9.0D;
    }

    private void mineOre() {
        BlockPos target = ore;
        if (!BlockSense.isOre(level.getBlockState(target)) || helper && isAwayFromOwner(target)) {
            ore = null;
            nextScan = 0;
            return;
        }
        if (++oreTime > 600) {
            skipOre();
            return;
        }
        if (!throughTheWall || hands.distanceTo(target, false) > Hands.REACH + 1.0D) {
            Hands.Walk walk = hands.walkTo(target, Hands.REACH);
            if (walk == Hands.Walk.MOVING) {
                return;
            }
            throughTheWall |= walk == Hands.Walk.STUCK;
        }
        // If the way there is closed he digs towards the ore, but only through natural rock.
        BlockPos next = target;
        BlockPos obstacle = hands.obstacleTo(target);
        if (obstacle != null) {
            if (!hands.mayDig(obstacle)) {
                skipOre();
                return;
            }
            next = obstacle;
        }
        if (hands.distanceTo(target, false) > Hands.REACH + 1.0D) {
            skipOre();
            return;
        }
        Hands.Dig result = hands.dig(next);
        if (result == Hands.Dig.DONE) {
            hands.sealLava(next);
            if (next.equals(target)) {
                rememberVein(target);
            }
        } else if (result == Hands.Dig.FAILED) {
            skipOre();
        }
    }

    /** Veins often continue diagonally, so he also checks around the ore he has just taken. */
    private void rememberVein(BlockPos mined) {
        vein.remove(mined);
        for (BlockPos pos : BlockPos.betweenClosed(mined.offset(-1, -1, -1), mined.offset(1, 1, 1))) {
            if (BlockSense.isWantedOre(level.getBlockState(pos))) {
                vein.add(pos.immutable());
            }
        }
    }

    /** Close enough to dig, or a short walk away. */
    private boolean hasWayTo(BlockPos target) {
        if (hands.distanceTo(target, false) <= Hands.REACH) {
            return true;
        }
        Path path = hands.pathTo(target);
        if (path == null) {
            return false;
        }
        Node end = path.getEndNode();
        return end != null && path.getNodeCount() <= DETOUR
                && Vec3.atCenterOf(target).distanceTo(new Vec3(end.x + 0.5D, end.y + companion.getEyeHeight(), end.z + 0.5D)) <= Hands.REACH;
    }

    /** The whole vein: if he cannot get at one block of it, the next one is no better. */
    private void skipOre() {
        int until = companion.tickCount + (helper ? 1200 : 24000);
        Block kind = level.getBlockState(ore).getBlock();
        ArrayDeque<BlockPos> open = new ArrayDeque<>(List.of(ore));
        skipped.put(ore, until);
        for (int i = 0; i < 40 && !open.isEmpty(); i++) {
            BlockPos center = open.poll();
            for (BlockPos pos : BlockPos.betweenClosed(center.offset(-1, -1, -1), center.offset(1, 1, 1))) {
                if (level.getBlockState(pos).is(kind) && skipped.getOrDefault(pos, 0) != until) {
                    skipped.put(pos.immutable(), until);
                    open.add(pos.immutable());
                }
            }
        }
        hands.stopDigging();
        ore = null;
    }

    // ------------------------------------------------------------------ tunnel

    private boolean digTunnel() {
        Hands.Walk walk = hands.walkTo(cell.above(), 1.9D);
        if (walk == Hands.Walk.MOVING) {
            return true;
        }
        if (walk == Hands.Walk.STUCK) {
            if (companion.blockPosition().closerThan(cell, 4.0D) && BlockSense.isOpen(level, cell) && BlockSense.isOpen(level, cell.above()) && BlockSense.isFloor(level, cell.below())) {
                companion.teleportTo(cell.getX() + 0.5D, cell.getY(), cell.getZ() + 0.5D);
            } else {
                moveCell(companion.blockPosition()); // goes on from here
            }
            return true;
        }
        Direction direction = companion.workDirection();
        boolean descend = companion.targetY() != Integer.MIN_VALUE && cell.getY() > companion.targetY();
        BlockPos next = cell.relative(direction);
        if (descend) {
            next = next.below();
        }
        if (companion.leadsIntoHeat(cell, next)) {
            turn();
            return !turnedTooOften();
        }
        // Stairs need one more free block above to step down.
        for (int height = descend ? 2 : 1; height >= 0; height--) {
            switch (clear(next.above(height))) {
                case WORKING -> {
                    return true;
                }
                case BLOCKED -> {
                    return !turnedTooOften();
                }
                default -> {
                }
            }
        }
        if (!BlockSense.isFloor(level, next.below()) && !hands.placeFiller(next.below())) {
            turn();
            return !turnedTooOften();
        }
        advance(next, descend);
        return true;
    }

    private enum Clearing { OPEN, WORKING, BLOCKED }

    /** Works on one block of the tunnel. BLOCKED means he has turned away from something he must not remove. */
    private Clearing clear(BlockPos pos) {
        if (BlockSense.isOpen(level, pos)) {
            return Clearing.OPEN;
        }
        BlockState state = level.getBlockState(pos);
        if (BlockSense.isLava(level, pos)) {
            if (hands.placeFiller(pos)) {
                plugged = true;
                return Clearing.WORKING;
            }
            turn();
            return Clearing.BLOCKED;
        }
        if (BlockSense.isOpenWater(level, pos) && wet < 40 && !companion.isInWater() && hands.placeFiller(pos)) {
            plugged = true;
            wet++;
            return Clearing.WORKING;
        }
        if (!state.getFluidState().isEmpty() || !hands.mayDig(pos) && !(isRubble(state) && !Houses.isPartOf(companion, pos)) || BlockSense.isRuinWall(state)) { // there is no ore in old walls
            turn();
            return Clearing.BLOCKED;
        }
        Hands.Dig result = hands.dig(pos);
        if (result == Hands.Dig.FAILED) {
            companion.say("no_pickaxe", 200);
            blockedTurns = 99;
            return Clearing.BLOCKED;
        }
        if (result == Hands.Dig.DONE && !hands.sealLava(pos)) {
            companion.say("lava", 200);
            turn();
            return Clearing.BLOCKED;
        }
        if (result == Hands.Dig.DONE && wet < 40) {
            hands.sealWater(pos);
        }
        return Clearing.WORKING;
    }

    /** Cobblestone he plugged lava with ends up in his own way, so he may take it out again. */
    private boolean isRubble(BlockState state) {
        return plugged && (state.is(Blocks.COBBLESTONE) || state.is(Blocks.COBBLED_DEEPSLATE));
    }

    private void advance(BlockPos next, boolean descend) {
        if (!BlockSense.isOpen(level, next) || !BlockSense.isOpen(level, next.above())) {
            return; // gravel fell down, clear it again on the next tick
        }
        if (companion.placesTorches() && steps % 7 == 3 && level.getBrightness(LightLayer.BLOCK, cell) < 6) {
            hands.placeTorch(cell);
        }
        past.addLast(cell);
        if (past.size() > 48) {
            past.removeFirst();
        }
        moveCell(next);
        wet = plugged ? wet : 0;
        plugged = false;
        blockedTurns = 0;
        steps++;
        retreats = steps % 12 == 0 ? 0 : retreats;
        if (descend && alone && ++stairs % 9 == 0) { // round and round, so that he does not end up a hundred blocks away
            companion.setWorkDirection(companion.workDirection().getClockWise());
        }
        // A snake of parallel tunnels: 40 forward, 4 aside, 40 back, 4 aside...
        if (aside > 0 && --aside == 0) {
            companion.setWorkDirection(course);
            steps = 0;
        }
        if (!descend && aside == 0 && steps >= (leg % 2 == 0 ? longLeg : shortLeg)) {
            Direction direction = companion.workDirection();
            companion.setWorkDirection(leg % 4 < 2 ? direction.getClockWise() : direction.getCounterClockWise());
            leg++;
            steps = 0;
        }
    }

    private void moveCell(BlockPos pos) {
        cell = pos.immutable();
        companion.setAnchor(cell);
    }

    private void turn() {
        aside = 0;
        hands.stopDigging();
        companion.setWorkDirection(companion.workDirection().getClockWise());
        blockedTurns++;
        steps = 0;
    }

    private boolean turnedTooOften() {
        if (blockedTurns < 4) {
            return false;
        }
        if (blockedTurns < 99 && !alone && !past.isEmpty() && retreats++ < 5) { // a few steps back and off to another side
            for (int i = 0; i < 3 + retreats * 2 && past.size() > 1; i++) {
                past.removeLast();
            }
            moveCell(past.getLast());
            companion.setWorkDirection(Direction.Plane.HORIZONTAL.getRandomDirection(companion.getRandom()));
            blockedTurns = 0;
            return false;
        }
        if (blockedTurns < 99 && !alone) {
            companion.say("mine_blocked", 0);
        }
        Companions.track(companion);
        return true;
    }
}
