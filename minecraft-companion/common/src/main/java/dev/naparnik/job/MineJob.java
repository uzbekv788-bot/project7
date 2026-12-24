package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Mining. Digs a two-block-high tunnel (or stairs down to the requested depth), collects every ore that comes into
 * view, plugs lava and leaves torches behind. In helper mode he only collects visible ores around the owner.
 * The end of the tunnel is kept in the companion's anchor, so the work survives a trip home or a reload.
 */
public final class MineJob implements Job {
    private static final int LONG_LEG = 40;
    private static final int SHORT_LEG = 4;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final boolean helper;
    private final Map<BlockPos, Integer> skipped = new HashMap<>();
    private final Set<BlockPos> vein = new HashSet<>();

    private BlockPos cell;
    @Nullable
    private BlockPos ore;
    private int oreTime;
    private int steps;
    private int leg;
    private int blockedTurns;
    private int nextScan;
    /** He has just filled lava in the tunnel itself with rubble. */
    private boolean plugged;

    public MineJob(CompanionEntity companion, boolean helper) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.helper = helper;
        this.cell = helper ? companion.blockPosition() : companion.anchor();
    }

    @Override
    public boolean tick() {
        if (companion.isStorageFull()) {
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
        if (ore != null || companion.tickCount < nextScan) {
            return;
        }
        ore = findOre();
        oreTime = 0;
        if (ore != null) {
            companion.scout().notice(ore);
        }
        nextScan = companion.tickCount + 10;
    }

    @Nullable
    private BlockPos findOre() {
        BlockPos center = companion.blockPosition();
        int radius = helper ? 8 : 6;
        BlockPos best = null;
        double bestDistance = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-radius, -4, -radius), center.offset(radius, 5, radius))) {
            BlockState state = level.getBlockState(pos);
            if (!BlockSense.isWantedOre(state) || helper && isAwayFromOwner(pos)) {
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
        Hands.Walk walk = hands.walkTo(target, Hands.REACH);
        if (walk == Hands.Walk.MOVING) {
            return;
        }
        // If the way there is closed he digs towards the ore, but only through natural rock.
        BlockPos next = target;
        BlockPos obstacle = hands.obstacleTo(target);
        if (obstacle != null) {
            if (!BlockSense.isNatural(level.getBlockState(obstacle))) {
                skipOre();
                return;
            }
            next = obstacle;
        }
        if (hands.distanceTo(next, false) > Hands.REACH + 1.0D) {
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

    private void skipOre() {
        skipped.put(ore, companion.tickCount + 1200);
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
            if (BlockSense.isOpen(level, cell) && BlockSense.isOpen(level, cell.above()) && BlockSense.isFloor(level, cell.below())) {
                companion.teleportTo(cell.getX() + 0.5D, cell.getY(), cell.getZ() + 0.5D);
            } else {
                moveCell(companion.blockPosition());
            }
            return true;
        }
        Direction direction = companion.workDirection();
        boolean descend = companion.targetY() != Integer.MIN_VALUE && cell.getY() > companion.targetY();
        BlockPos next = cell.relative(direction);
        if (descend) {
            next = next.below();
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
        if (!state.getFluidState().isEmpty() || !BlockSense.isNatural(state) && !isRubble(state)) {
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
        moveCell(next);
        plugged = false;
        blockedTurns = 0;
        steps++;
        // A snake of parallel tunnels: 40 forward, 4 aside, 40 back, 4 aside...
        if (!descend && steps >= (leg % 2 == 0 ? LONG_LEG : SHORT_LEG)) {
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
        hands.stopDigging();
        companion.setWorkDirection(companion.workDirection().getClockWise());
        blockedTurns++;
        steps = 0;
    }

    private boolean turnedTooOften() {
        if (blockedTurns < 4) {
            return false;
        }
        if (blockedTurns < 99) {
            companion.say("mine_blocked", 0);
        }
        Companions.track(companion);
        return true;
    }
}
