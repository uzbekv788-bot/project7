package dev.naparnik.entity;

import dev.naparnik.job.HelpKind;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.vehicle.MinecartChest;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.Deque;

/**
 * His eyes underground. Notices ores, big caves, loot chests and spawners, but only what a player standing in his place
 * could see. {@link CallOwnerGoal} then shouts for the owner.
 */
public final class Scout {
    public enum Kind {
        TREASURE(60, 10), CAVE(200, 48), SPAWNER(200, 8), CHEST(200, 4), ORE(600, 8), COMMON(2400, 16);

        /** Ticks to keep quiet after the previous call, and how close a second find counts as the same one. */
        final int cooldown;
        final int spread;

        Kind(int cooldown, int spread) {
            this.cooldown = cooldown;
            this.spread = spread;
        }
    }

    /** {@code brief}: worth a shout, but not worth waiting for the owner. */
    public record Find(Kind kind, BlockPos pos, Component name, boolean brief) {
    }

    private static final int INTERVAL = 30;
    private static final int RADIUS = 12;
    private static final double VIEW = 32.0D;
    private static final double AHEAD = 9.0D;

    private final CompanionEntity companion;
    private final Deque<Find> known = new ArrayDeque<>();
    @Nullable
    private Find pending;
    @Nullable
    private Find last;
    private int lastCall = -10000;
    /** Checks left until he forgets that he is inside a big cave. */
    private int insideCave;
    private boolean underground;

    Scout(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Checked together with the search, so that it costs nothing to ask. */
    boolean isUnderground() {
        return underground;
    }

    /** What he wants to show the owner right now. */
    @Nullable
    public Find pending() {
        return pending;
    }

    /** The latest thing he called the owner for. */
    @Nullable
    public Find last() {
        return last;
    }

    void done() {
        pending = null;
        lastCall = companion.tickCount;
    }

    void tick() {
        if (companion.tickCount % INTERVAL != 0 || pending != null || companion.getTarget() != null || companion.isDowned()
                || companion.isNapping() || companion.isPassenger()) {
            return;
        }
        Order order = companion.order();
        Player owner = companion.owner();
        if (owner == null || order != Order.FOLLOW && order != Order.MINE || owner.distanceToSqr(companion) > 96.0D * 96.0D) {
            return;
        }
        Find find = look();
        if (find != null) {
            remember(find);
            pending = find;
            last = find;
        }
    }

    /** He is about to dig this ore out, which may be quicker than the next look around. */
    public void notice(BlockPos pos) {
        BlockState state = companion.level().getBlockState(pos);
        Kind kind = classify(state, false);
        if (pending == null && companion.owner() != null && kind != null && isNews(kind, pos) && !isOwnersWork(kind, pos)) {
            pending = new Find(kind, pos, state.getBlock().getName(), kind != Kind.TREASURE);
            last = pending;
            remember(pending);
        }
    }

    @Nullable
    private Find look() {
        Level level = companion.level();
        BlockPos center = companion.blockPosition();
        underground = isUnderground(level, center);
        Find best = null;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-RADIUS, -6, -RADIUS), center.offset(RADIUS, 6, RADIUS))) {
            BlockState state = level.getBlockState(pos);
            if (state.isAir()) {
                continue;
            }
            Kind kind = classify(state, underground);
            if (kind == null || best != null && best.kind.ordinal() <= kind.ordinal() || !isNews(kind, pos)
                    || isOre(kind) && !isInRock(level, pos) || isOwnersWork(kind, pos) || !canSee(pos)) {
                continue;
            }
            best = new Find(kind, pos.immutable(), state.getBlock().getName(),
                    kind == Kind.COMMON || kind == Kind.ORE);
        }
        if (underground && !level.dimensionType().hasCeiling()) {
            Vec3 cave = findBigCave();
            boolean entered = cave != null && insideCave == 0;
            insideCave = cave != null ? 5 : Math.max(0, insideCave - 1);
            if (entered && (best == null || best.kind != Kind.TREASURE) && isNews(Kind.CAVE, BlockPos.containing(cave))) {
                best = new Find(Kind.CAVE, BlockPos.containing(cave), Component.empty(), false);
            }
        }
        if (best == null && underground && isNews(Kind.CHEST, center)) {
            MinecartChest cart = level.getEntitiesOfClass(MinecartChest.class, companion.getBoundingBox().inflate(RADIUS, 5.0D, RADIUS),
                            c -> isNews(Kind.CHEST, c.blockPosition()) && companion.hasLineOfSight(c))
                    .stream().findFirst().orElse(null);
            if (cart != null) {
                best = new Find(Kind.CHEST, cart.blockPosition(), cart.getName(), false);
            }
        }
        return best;
    }

    /** Coal, copper and quartz are everywhere, so he mentions those only once in a while. */
    @Nullable
    private static Kind classify(BlockState state, boolean underground) {
        if (BlockSense.isWantedOre(state)) {
            String name = BlockSense.path(state);
            if (name.contains("diamond") || name.contains("emerald") || state.is(Blocks.ANCIENT_DEBRIS)) {
                return Kind.TREASURE;
            }
            return name.contains("coal") || name.contains("copper") || name.contains("quartz") ? Kind.COMMON : Kind.ORE;
        }
        if (!underground) {
            return null;
        }
        return state.is(Blocks.SPAWNER) ? Kind.SPAWNER : state.is(Blocks.CHEST) ? Kind.CHEST : null;
    }

    private static boolean isOre(Kind kind) {
        return kind == Kind.TREASURE || kind == Kind.ORE || kind == Kind.COMMON;
    }

    /** The owner is digging ore as it is, or stands right in front of it. */
    private boolean isOwnersWork(Kind kind, BlockPos pos) {
        if (kind != Kind.ORE && kind != Kind.COMMON) {
            return false;
        }
        if (companion.order() == Order.MINE) {
            return companion.isOwnerMining();
        }
        return companion.order() == Order.FOLLOW && (companion.helpKind() == HelpKind.ORE || companion.owner() != null && companion.owner().distanceToSqr(Vec3.atCenterOf(pos)) < 36.0D);
    }

    private boolean isNews(Kind kind, BlockPos pos) {
        if (companion.tickCount - lastCall < kind.cooldown) {
            return false;
        }
        BlockPos home = companion.homeHere();
        if (kind == Kind.CHEST && home != null && home.closerThan(pos, 24.0D)) {
            return false;
        }
        for (Find old : known) {
            if (old.kind == kind && old.pos.closerThan(pos, kind.spread)) {
                return false;
            }
        }
        return true;
    }

    private void remember(Find find) {
        known.addLast(find);
        if (known.size() > 64) {
            known.removeFirst();
        }
    }

    /** Ore used as decoration in a house wall is not a discovery. */
    private static boolean isInRock(Level level, BlockPos pos) {
        int rock = 0;
        for (Direction side : Direction.values()) {
            rock += BlockSense.isNatural(level.getBlockState(pos.relative(side))) ? 1 : 0;
        }
        return rock >= 2;
    }

    private boolean canSee(BlockPos pos) {
        Vec3 eye = companion.getEyePosition();
        for (Direction side : Direction.values()) {
            BlockPos next = pos.relative(side);
            if (companion.level().getBlockState(next).isSolidRender(companion.level(), next)) {
                continue;
            }
            Vec3 face = Vec3.atCenterOf(pos).add(Vec3.atLowerCornerOf(side.getNormal()).scale(0.45D));
            BlockHitResult hit = clip(eye, face);
            if (hit.getType() == HitResult.Type.MISS || hit.getBlockPos().equals(pos)) {
                return true;
            }
        }
        return false;
    }

    public static boolean isUnderground(Level level, BlockPos pos) {
        return BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos.getX(), pos.getZ()) - pos.getY() > 7;
    }

    /** A big cave around him, or one he can see the mouth of a few steps ahead. */
    @Nullable
    private Vec3 findBigCave() {
        Vec3 eye = companion.getEyePosition();
        if (isSpacious(eye)) {
            return eye;
        }
        for (int i = 0; i < 8; i++) {
            Vec3 way = Vec3.directionFromRotation(0.0F, i * 45.0F);
            double distance = clip(eye, eye.add(way.scale(AHEAD + 1.0D))).getLocation().distanceTo(eye) - 1.0D;
            Vec3 mouth = eye.add(way.scale(distance));
            // The way out into the open is not a cave, however much space there is.
            if (distance > 4.0D && isUnderground(companion.level(), BlockPos.containing(mouth)) && isSpacious(mouth)) {
                return mouth;
            }
        }
        return null;
    }

    /** Looks in 26 directions. In a tunnel only a few of them are long, in a big cave at least a third is. */
    private boolean isSpacious(Vec3 eye) {
        int open = 0;
        double total = 0.0D;
        for (BlockPos step : BlockPos.betweenClosed(-1, -1, -1, 1, 1, 1)) {
            if (step.equals(BlockPos.ZERO)) {
                continue;
            }
            Vec3 way = Vec3.atLowerCornerOf(step).normalize().scale(VIEW);
            double distance = clip(eye, eye.add(way)).getLocation().distanceTo(eye);
            total += distance;
            open += distance > 9.0D ? 1 : 0;
        }
        return open >= 9 && total > 200.0D;
    }

    private BlockHitResult clip(Vec3 from, Vec3 to) {
        return companion.level().clip(new ClipContext(from, to, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, companion));
    }
}
