package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Houses;
import dev.naparnik.entity.ItemSense;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.Set;

/** Sees to it that he has got enough stones before he builds a pillar or a bridge: out of the walls, or else out of the ground. */
public final class Quarry {
    private static final int RANGE = 14;
    private static final int FEW = 48;
    private static final int LOOK_AHEAD = 96;
    private static final int LIFT = 12;
    /** Stones he could not get at, one after the other, before he goes on with what he has. */
    private static final int PATIENCE = 3;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final Set<BlockPos> hopeless = new HashSet<>();
    @Nullable
    private BlockPos block;
    private boolean busy;
    private int dryUntil;
    private int misses;
    /** Where he stood before he began to build out into the open. */
    @Nullable
    private BlockPos ground;
    /** Points on his bridge since then, the last one at the end: out on a sea of lava he cannot see the shore any more. */
    private final Deque<BlockPos> bridge = new ArrayDeque<>();
    private boolean returning;
    /** Taking up the planks behind him to lay them down again in front. */
    private boolean lifting;

    public Quarry(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
    }

    /** The next few hundred steps in a straight line, so much is needed for a bridge the owner can walk on: three stones for every block without ground. One if he is alone. */
    public int stonesFor(BlockPos goal) {
        BlockPos feet = companion.blockPosition();
        Vec3 way = Vec3.atCenterOf(goal.subtract(feet)).multiply(1.0D, 0.0D, 1.0D);
        int length = (int) Math.min(LOOK_AHEAD, way.length());
        way = way.normalize();
        int gap = 0;
        for (int i = 1; i <= length; i++) {
            BlockPos pos = feet.offset((int) Math.round(way.x * i), 0, (int) Math.round(way.z * i));
            if (!BlockSense.isReady(level, pos)) {
                break;
            }
            boolean ground = false;
            for (int y = 2; y >= -4 && !ground; y--) {
                ground = !level.getBlockState(pos.above(y)).getCollisionShape(level, pos.above(y)).isEmpty();
            }
            gap += ground ? 0 : 1;
        }
        return Math.max(FEW, Math.min(hands.freeSlots() > 12 ? 320 : 192, (companion.isAlone() ? 1 : 3) * gap + 24));
    }

    /** One tick of collecting. False if he has enough, or if there is nothing more to be had. */
    public boolean collect(int need, int plenty) {
        int stones = hands.count(ItemSense::isFiller);
        if (companion.onGround() && !isOnABridge()) {
            ground = companion.blockPosition();
            bridge.clear();
            returning = false;
        } else if (companion.onGround() && !returning && ground != null && !companion.blockPosition().closerThan(bridge.isEmpty() ? ground : bridge.getLast(), 8.0D)) {
            bridge.add(companion.blockPosition());
        }
        if (!returning && companion.isAlone() && companion.onGround() && (lifting || stones < 2 && isOnABridge())) {
            lifting = stones < LIFT && takeUp();
            if (lifting) {
                return true;
            }
            stones = hands.count(ItemSense::isFiller);
        }
        if (returning || stones < 2 && ground != null && companion.tickCount >= dryUntil && companion.onGround() && isOnABridge() && hands.canHarvest(Blocks.STONE.defaultBlockState())) {
            if (!returning && !companion.isAlone()) { // nobody wants to read that at home, again and again
                companion.say("more_stones", 6000);
            }
            Hands.Walk walk = bridge.isEmpty() ? hands.walkTo(ground, 1.0D) : hands.walkTo(bridge.getLast(), 2.5D);
            if (walk != Hands.Walk.MOVING && !bridge.isEmpty()) {
                bridge.removeLast();
                walk = Hands.Walk.MOVING;
            }
            returning = walk == Hands.Walk.MOVING;
            if (!returning) {
                dryUntil = companion.tickCount + 400;
            }
            return returning;
        }
        if (companion.tickCount < dryUntil || stones >= (busy ? plenty : need) || companion.isStorageFull()) {
            busy = false;
            return false;
        }
        if (!companion.onGround()) {
            return busy;
        }
        if (!busy && isOnABridge()) {
            return false; // not now
        }
        busy = true;
        BlockPos below = companion.blockPosition().below();
        if (hands.isOwn(below) && hands.isOwn(below.below()) && hands.dig(below) != Hands.Dig.FAILED) {
            return true; // down from his pillar first
        }
        if (block == null && hands.gatherRubble()) {
            return true;
        }
        if (block == null || !isStone(level.getBlockState(block))) {
            block = find();
        }
        if (block == null || misses >= PATIENCE) {
            dryUntil = companion.tickCount + 400;
            hopeless.clear();
            misses = 0;
            block = null;
            busy = false;
            return false;
        }
        Hands.Walk walk = hands.obstacleTo(block) == null ? hands.walkTo(block, 3.6D) : hands.walkTo(block, 1.9D);
        if (walk == Hands.Walk.MOVING) {
            return true;
        }
        Hands.Dig dig = walk == Hands.Walk.STUCK ? Hands.Dig.FAILED : hands.dig(block);
        if (dig != Hands.Dig.WORKING) {
            if (dig == Hands.Dig.FAILED) {
                hopeless.add(block);
                misses++;
            } else {
                misses = 0;
            }
            block = null;
        }
        return true;
    }

    /** One tick of taking up his own bridge within reach, the furthest plank first. Nobody else needs it. False if there is nothing left of it. */
    private boolean takeUp() {
        BlockPos feet = companion.blockPosition();
        if (block == null || !hands.isOwn(block) || !block.closerThan(feet, 5.0D)) {
            block = null;
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-4, -2, -4), feet.offset(4, 0, 4))) {
                double far = Math.hypot(pos.getX() - feet.getX(), pos.getZ() - feet.getZ());
                if (far >= 2.0D && hands.isOwn(pos) && hands.distanceTo(pos, false) < Hands.REACH && hands.canHarvest(level.getBlockState(pos))
                        && (block == null || far > Math.hypot(block.getX() - feet.getX(), block.getZ() - feet.getZ()))) {
                    block = pos.immutable();
                }
            }
            if (block == null) {
                return false;
            }
        }
        companion.getNavigation().stop();
        Hands.Dig dig = hands.dig(block);
        if (dig != Hands.Dig.WORKING) {
            block = null;
        }
        return dig != Hands.Dig.FAILED;
    }

    /** Nothing but the plank he is standing on. */
    private boolean isOnABridge() {
        BlockPos below = companion.blockPosition().below();
        return hands.isOwn(below) && level.getBlockState(below.below()).getCollisionShape(level, below.below()).isEmpty();
    }

    /** The nearest one he can see. Holes in the ground only if there are no walls. */
    @Nullable
    private BlockPos find() {
        BlockPos feet = companion.blockPosition();
        BlockPos best = null;
        double bestScore = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-RANGE, -1, -RANGE), feet.offset(RANGE, 4, RANGE))) {
            double score = Math.sqrt(pos.distSqr(feet)) + (pos.getY() < feet.getY() ? 9.0D : 0.0D);
            if (score >= bestScore || pos.getY() < feet.getY() && pos.closerThan(feet, 2.0D) || hopeless.contains(pos)) {
                continue;
            }
            BlockState state = level.getBlockState(pos);
            if (isStone(state) && !hands.isOwn(pos) && BlockSense.isExposed(level, pos) && hands.canHarvest(state) && level.getFluidState(pos.above()).isEmpty()
                    && !Houses.isPartOf(companion, pos)) {
                best = pos.immutable();
                bestScore = score;
            }
        }
        return best;
    }

    private static boolean isStone(BlockState state) {
        return state.is(BlockTags.BASE_STONE_OVERWORLD) || state.is(BlockTags.BASE_STONE_NETHER) || state.is(BlockTags.NYLIUM)
                || BlockSense.isNatural(state) && ItemSense.isFiller(new ItemStack(state.getBlock()));
    }
}
