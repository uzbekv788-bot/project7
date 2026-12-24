package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Remembers the way from home, dimension by dimension, as a thread of points the owner has walked over. Loops are cut
 * out as soon as the owner crosses the thread again, so following it backwards is the shortest way they know.
 */
public final class HomeTrail {
    private static final int LONGEST = 4000;
    private static final double AT_HOME = 8.0D;

    private final CompanionEntity companion;
    private final Map<String, List<BlockPos>> threads = new HashMap<>();

    HomeTrail(CompanionEntity companion) {
        this.companion = companion;
    }

    /** The way walked in this dimension: the first point is home, or the portal they came through. */
    public List<BlockPos> here() {
        return threads.computeIfAbsent(companion.level().dimension().location().toString(), id -> new ArrayList<>());
    }

    void clear() {
        threads.clear();
    }

    public void record(Player owner) {
        Entity walker = owner.getRootVehicle();
        if (owner.isSpectator() || !walker.onGround() && !walker.isInWater() && !owner.onClimbable()) {
            return;
        }
        List<BlockPos> thread = here();
        BlockPos pos = walker.blockPosition();
        BlockPos home = companion.homeHere();
        if (home != null && home.closerThan(pos, AT_HOME)) {
            thread.clear();
            thread.add(home);
            return;
        }
        if (home != null && (thread.isEmpty() || !thread.get(0).closerThan(home, AT_HOME + 4.0D))) {
            thread.add(0, home); // nobody has seen how they came here, but that is where it should end
        }
        if (thread.isEmpty()) {
            thread.add(pos);
            return;
        }
        double moved = thread.get(thread.size() - 1).distSqr(pos);
        if (moved < 4.0D) {
            return;
        }
        if (moved > 400.0D && home == null) {
            thread.clear(); // came through another portal
        }
        for (int i = 0; i < thread.size() - 3; i++) {
            BlockPos old = thread.get(i);
            if (old.distSqr(pos) <= 5.0D && isOpenBetween(owner.level(), old, pos)) {
                thread.subList(i + 1, thread.size()).clear();
                return;
            }
        }
        thread.add(pos);
        if (thread.size() > LONGEST) {
            thread.remove(1);
        }
    }

    private boolean isOpenBetween(Level level, BlockPos from, BlockPos to) {
        Vec3 up = new Vec3(0.0D, 0.6D, 0.0D);
        return level.clip(new ClipContext(Vec3.atCenterOf(from).add(up), Vec3.atCenterOf(to).add(up), ClipContext.Block.COLLIDER,
                ClipContext.Fluid.NONE, companion)).getType() == HitResult.Type.MISS;
    }

    CompoundTag save() {
        CompoundTag tag = new CompoundTag();
        threads.forEach((dimension, thread) -> {
            if (!thread.isEmpty()) {
                tag.putLongArray(dimension, thread.stream().mapToLong(BlockPos::asLong).toArray());
            }
        });
        return tag;
    }

    void load(CompoundTag tag) {
        threads.clear();
        for (String dimension : tag.getAllKeys()) {
            List<BlockPos> thread = new ArrayList<>();
            for (long point : tag.getLongArray(dimension)) {
                thread.add(BlockPos.of(point));
            }
            threads.put(dimension, thread);
        }
    }
}
