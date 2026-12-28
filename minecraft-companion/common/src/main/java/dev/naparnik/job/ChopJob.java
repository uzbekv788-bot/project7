package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Houses;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Cuts whole trees and replants them, wherever the nearest ones are, and brings the owner the wood. Logs without natural leaves around them, or with anything around them that somebody has built, are left alone: that is a house. */
public final class ChopJob implements Job {
    private static final int MAX_LOGS = 160;
    /** How far he goes for a tree, and how much wood he brings from one trip. */
    private static final int FAR = 96;
    private static final int LOAD = 64;
    /** Wood he keeps for his own tools. */
    private static final int OWN_LOGS = 4;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    private final int radius;
    private final boolean helper;
    private final Set<BlockPos> rejected = new HashSet<>();
    private final Deque<BlockPos> logs = new ArrayDeque<>();
    private final List<BlockPos> stumps = new ArrayList<>();
    @Nullable
    private BlockPos base;
    /** Off on his own, until he has got so many logs. */
    private int quota;
    private boolean forHimself;
    /** The trees close to the house are not for his own tools, unless there are no others. */
    private boolean sparesGarden;
    private int logsBefore;
    private boolean travelling;
    private List<BlockPos> tree = List.of();
    private boolean cutAny;
    private boolean bringing;
    private final Trek trek;
    /** Once he has got some wood he stays around here. */
    private final BlockPos start;

    /** The owner wants wood. */
    public static ChopJob order(CompanionEntity companion) {
        ChopJob job = new ChopJob(companion, 16, false);
        job.quota = LOAD;
        return job;
    }

    /** He needs a few logs himself. */
    static ChopJob trip(CompanionEntity companion, int logs) {
        ChopJob job = new ChopJob(companion, 16, false);
        job.quota = logs;
        job.forHimself = true;
        job.sparesGarden = true;
        return job;
    }

    /** Whether that log belongs to a tree, and not to anything somebody has built. */
    public static boolean isTree(CompanionEntity companion, BlockPos log) {
        return new ChopJob(companion, 16, false).collectTree(log);
    }

    public ChopJob(CompanionEntity companion, int radius, boolean helper) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.radius = radius;
        this.helper = helper;
        this.trek = new Trek(companion);
        this.start = companion.blockPosition();
        this.logsBefore = hands.count(ItemSense::isLog);
    }

    @Override
    public boolean tick() {
        if (bringing) {
            return bring();
        }
        if (companion.isStorageFull()) {
            if (helper || forHimself) {
                return false;
            }
            bringing = true;
            return true;
        }
        if (logs.isEmpty()) {
            if (base != null) {
                replant();
                if (!cutAny) { // all of it out of reach
                    rejected.addAll(tree);
                }
                base = null;
            }
            boolean enough = quota > 0 && gathered() >= quota;
            if (enough || !findTree() && (helper || !findFarTree())) {
                if (!enough && sparesGarden) {
                    sparesGarden = false;
                    return true;
                }
                if (helper || forHimself) {
                    return false;
                }
                if (gathered() > 0) {
                    bringing = true;
                    return true;
                }
                companion.say("no_trees", 0);
                companion.wit().say(Voice.MAYBE_NOT);
                return false;
            }
            tree = List.copyOf(logs);
            cutAny = false;
            travelling = !helper && !isNear(base);
        }
        if (travelling) {
            Hands.Walk walk = trek.to(base, 2.6D);
            if (walk == Hands.Walk.STUCK) {
                rejectTree();
            }
            travelling = walk == Hands.Walk.MOVING;
            return true;
        }
        if (hands.walkTo(base, 3.6D, true) == Hands.Walk.MOVING) {
            return true;
        }
        if (hands.distanceTo(base, true) > 6.5D) {
            rejectTree();
            return true;
        }
        BlockPos log = logs.peek();
        Hands.Dig dig = level.getBlockState(log).is(BlockTags.LOGS) ? hands.dig(log) : Hands.Dig.FAILED;
        if (dig != Hands.Dig.WORKING) {
            cutAny |= dig == Hands.Dig.DONE;
            logs.poll();
        }
        return true;
    }

    @Override
    public String state() {
        return (bringing ? "bringing" : travelling ? "travelling to " : "tree ") + base + " " + gathered() + "/" + quota + (travelling || bringing ? " " + trek : "");
    }

    private int gathered() {
        return hands.count(ItemSense::isLog) - logsBefore;
    }

    /** He can simply walk up to it. */
    private boolean isNear(BlockPos base) {
        Path path = hands.distanceTo(base, true) > 20.0D ? null : hands.pathTo(base);
        return path != null && path.getEndNode() != null && Math.abs(path.getEndNode().y - base.getY()) <= 2
                && path.getEndNode().asBlockPos().closerThan(base, 4.0D);
    }

    private void rejectTree() {
        rejected.addAll(logs);
        logs.clear();
        stumps.clear();
        base = null;
    }

    /** He keeps some for pickaxes. */
    private int ownLogs() {
        int wood = hands.count(ItemSense::isLog);
        return wood > OWN_LOGS * 2 ? OWN_LOGS : wood > 2 && Crafter.sticks(companion) - wood * 8 < 8 ? 2 : 0;
    }

    @Override
    public java.util.Map<net.minecraft.world.item.Item, Integer> spoils() {
        return hands.pack(ItemSense::isLog, ownLogs());
    }

    /** Back to the owner with the wood. */
    private boolean bring() {
        if (!(companion.owner() instanceof ServerPlayer owner)) {
            if (!companion.bringAcross(spoils())) {
                companion.getNavigation().stop(); // waits until they are back in the game
            }
            return true;
        }
        if (companion.isAwayFrom(owner)) {
            if (!trek.toOwner(owner)) {
                companion.goToOwner();
            }
            return true;
        }
        int given = Companions.handOver(companion, owner, ItemSense::isLog, hands.count(ItemSense::isLog) - ownLogs());
        companion.say(given > 0 ? "chop_brought" : "prospect_no_room", 0, given);
        companion.wit().say(Voice.HI);
        return false;
    }

    private boolean findTree() {
        BlockPos center = companion.blockPosition();
        List<BlockPos> candidates = new ArrayList<>();
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-radius, -8, -radius), center.offset(radius, 10, radius))) {
            if (level.getBlockState(pos).is(BlockTags.LOGS) && !rejected.contains(pos)) {
                candidates.add(pos.immutable());
            }
        }
        BlockPos self = companion.blockPosition();
        candidates.sort(Comparator.comparingDouble(pos -> pos.distSqr(self)));
        for (BlockPos candidate : candidates) {
            if (!rejected.contains(candidate) && isFree(candidate) && collectTree(candidate)) {
                return true;
            }
        }
        return false;
    }

    /** Looks for treetops all around, also from the bottom of a mine. */
    private boolean findFarTree() {
        if (level.dimensionType().hasCeiling()) {
            return false;
        }
        BlockPos center = companion.blockPosition();
        // Rather a bit further on level ground than up a mountain. From a mine he has to go up to the owner's home country anyway.
        int ground = BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, center.getX(), center.getZ());
        List<BlockPos> tops = new ArrayList<>();
        for (int x = center.getX() - FAR; x <= center.getX() + FAR; x += 2) {
            for (int z = center.getZ() - FAR; z <= center.getZ() + FAR; z += 2) {
                if (!BlockSense.isReady(level, new BlockPos(x, center.getY(), z))) {
                    continue;
                }
                BlockPos top = new BlockPos(x, BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING, x, z) - 1, z);
                if (BlockSense.isNaturalLeaves(level.getBlockState(top))) {
                    tops.add(top);
                }
            }
        }
        tops.sort(Comparator.comparingDouble(top -> Math.hypot(top.getX() - center.getX(), top.getZ() - center.getZ()) + 3.0D * Math.abs(top.getY() - ground)));
        for (int i = 0; i < Math.min(tops.size(), 300); i++) {
            BlockPos log = logUnder(tops.get(i));
            if (log != null && isFree(log) && (gathered() == 0 || log.closerThan(start.atY(log.getY()), FAR)) && Trek.isOverLand(level, center, log) && collectTree(log)) {
                return true;
            }
        }
        return false;
    }

    private boolean isFree(BlockPos log) {
        return !sparesGarden || !Houses.isInTheGarden(companion, log);
    }

    @Nullable
    private BlockPos logUnder(BlockPos top) {
        for (BlockPos pos : BlockPos.betweenClosed(top.offset(-2, -10, -2), top.offset(2, 0, 2))) {
            if (level.getBlockState(pos).is(BlockTags.LOGS) && !rejected.contains(pos)) {
                return pos.immutable();
            }
        }
        return null;
    }

    private boolean collectTree(BlockPos start) {
        Set<BlockPos> seen = new HashSet<>();
        Deque<BlockPos> queue = new ArrayDeque<>();
        queue.add(start);
        seen.add(start);
        Set<BlockPos> leaves = new HashSet<>();
        List<BlockPos> found = new ArrayList<>();
        boolean house = Houses.isBuilt(level.getBlockState(start));
        while (!queue.isEmpty() && found.size() < MAX_LOGS) {
            BlockPos log = queue.poll();
            found.add(log);
            for (BlockPos near : BlockPos.betweenClosed(log.offset(-1, -1, -1), log.offset(1, 1, 1))) {
                BlockState state = level.getBlockState(near);
                if (BlockSense.isNaturalLeaves(state)) {
                    leaves.add(near.immutable());
                } else if (Houses.isBuilt(state) && !hands.isOwn(near)) {
                    house = true;
                } else if (state.is(BlockTags.LOGS) && !seen.contains(near)) {
                    BlockPos next = near.immutable();
                    seen.add(next);
                    queue.add(next);
                }
            }
        }
        if (house || leaves.size() < 5 || leaves.size() * 4 < found.size()) {
            rejected.addAll(found);
            return false;
        }
        found.sort(Comparator.<BlockPos>comparingInt(BlockPos::getY).thenComparingDouble(pos -> pos.distSqr(start)));
        base = found.get(0);
        for (BlockPos log : found) {
            if (log.getY() == base.getY() && level.getBlockState(log.below()).is(BlockTags.DIRT)) {
                stumps.add(log);
            }
        }
        logs.addAll(found);
        return true;
    }

    private void replant() {
        for (BlockPos stump : stumps) {
            int slot = hands.findSlot(stack -> stack.is(ItemTags.SAPLINGS) && stack.getItem() instanceof BlockItem);
            if (slot < 0) {
                break;
            }
            Block sapling = ((BlockItem) companion.storage().getItem(slot).getItem()).getBlock();
            BlockState state = sapling.defaultBlockState();
            if (level.getBlockState(stump).isAir() && state.canSurvive(level, stump) && hands.place(stump, state)) {
                hands.consume(slot);
            }
        }
        stumps.clear();
    }
}
