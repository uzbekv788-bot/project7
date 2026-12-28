package dev.kratos.entity;

import dev.kratos.KratosMod;
import dev.kratos.ShineBlock;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.Mth;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.Map;

/**
 * Where it is dark he is the light: at night, and in caves. One light alone reaches fourteen blocks along the axes and much less in between,
 * so there are more of them round him, as far as one can see from where he stands, and all of it together is one round patch of eighteen.
 * They go along with him, but not at every step, for every time the world around has to be drawn again.
 */
public final class Torch {
    /** To the side, ahead, and so much weaker than the one on him: four near by, so that there is no gap, and eight further out. */
    private static final double[][] ROUND = {{4, 4, 1}, {-4, 4, 1}, {-4, -4, 1}, {4, -4, 1},
            {11, 0, 2}, {8, 8, 2}, {0, 11, 2}, {-8, 8, 2}, {-11, 0, 2}, {-8, -8, 2}, {0, -11, 2}, {8, -8, 2}};
    private static final double NEAR = 2.6D, FAR = 4.5D;
    /** As bright as the sky may be there: from the first one on it burns, from the second one on it does not. */
    private static final int DARK = 8, BRIGHT = 11;
    /** Which of the lights somebody looks after, and when he has done it last. */
    private static final Map<GlobalPos, Long> HELD = new HashMap<>();

    private final BlockPos[] at = new BlockPos[1 + ROUND.length];
    @Nullable
    private ServerLevel level;
    @Nullable
    private Vec3 around;
    @Nullable
    private Vec3 before;
    private int still, strength;
    private boolean burns;

    public static boolean isHeld(ServerLevel level, BlockPos pos) {
        Long seen = HELD.get(GlobalPos.of(level.dimension(), pos));
        return seen != null && level.getGameTime() - seen < 40L && level.getGameTime() >= seen;
    }

    boolean burns() {
        return burns;
    }

    void tick(KratosEntity kratos, ServerLevel now) {
        if (level != null && level != now) {
            release();
        }
        level = now;
        if (kratos.tickCount % 5 == 0) {
            BlockPos head = BlockPos.containing(kratos.getX(), kratos.getEyeY(), kratos.getZ());
            int sky = now.getBrightness(LightLayer.SKY, head) - now.getSkyDarken();
            burns = sky <= (burns ? BRIGHT - 1 : DARK) && kratos.isAlive();
            boolean seen = !kratos.isFalling() && now.players().stream().anyMatch(player -> player.distanceTo(kratos) < 72.0F); // in the air nobody needs it
            int wanted = Mth.clamp(strength + (burns && seen ? 4 : -5), 0, 15);
            if (wanted == 0) {
                release();
                strength = 0;
            } else {
                shine(kratos, wanted);
            }
        }
        if (kratos.tickCount % 10 == 0) {
            for (BlockPos each : at) {
                if (each != null) {
                    HELD.put(GlobalPos.of(now.dimension(), each), now.getGameTime());
                }
            }
        }
    }

    private void shine(KratosEntity kratos, int wanted) {
        boolean changed = wanted != strength;
        strength = wanted;
        Vec3 eye = new Vec3(kratos.getX(), kratos.getEyeY(), kratos.getZ());
        if (changed || at[0] == null || !isMine(at[0]) || Vec3.atCenterOf(at[0]).distanceTo(eye) > NEAR) {
            move(0, free(BlockPos.containing(eye)), wanted);
        }
        still = before != null && before.distanceTo(eye) < 0.4D ? still + 1 : 0;
        before = eye;
        if (around == null || around.distanceTo(eye) > (still > 3 ? 1.2D : FAR)) { // when he stands there they stand evenly round him
            around = eye;
            for (int i = 0; i < ROUND.length; i++) {
                move(i + 1, look(kratos, eye, eye.add(ROUND[i][0], 0.0D, ROUND[i][1])), Math.max(1, wanted - (int) ROUND[i][2]));
            }
        } else if (changed) {
            for (int i = 1; i < at.length; i++) {
                move(i, at[i], Math.max(1, wanted - (int) ROUND[i - 1][2]));
            }
        }
    }

    /** As far that way as one can see. Not through a wall: what is behind it stays dark. */
    @Nullable
    private BlockPos look(KratosEntity kratos, Vec3 eye, Vec3 to) {
        BlockHitResult hit = level.clip(new ClipContext(eye, to, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, kratos));
        double far = eye.distanceTo(to);
        if (hit.getType() != HitResult.Type.MISS) {
            far = hit.getLocation().distanceTo(eye) - 0.7D;
        }
        return far < 3.0D ? null : free(BlockPos.containing(eye.add(to.subtract(eye).normalize().scale(far))));
    }

    /** Only where there is nothing at all. */
    @Nullable
    private BlockPos free(BlockPos pos) {
        for (int up : new int[]{0, 1, -1, 2}) {
            BlockPos next = pos.above(up);
            if (level.isLoaded(next) && !level.isOutsideBuildHeight(next)) {
                BlockState state = level.getBlockState(next);
                if (state.is(Blocks.AIR) || state.is(Blocks.CAVE_AIR) || state.is(KratosMod.SHINE.get())) {
                    return next;
                }
            }
        }
        return null;
    }

    private boolean isMine(BlockPos pos) {
        return level.getBlockState(pos).is(KratosMod.SHINE.get());
    }

    /** The new one first and then the old one out, so that it is never dark in between. */
    private void move(int which, @Nullable BlockPos to, int bright) {
        BlockPos before = at[which];
        at[which] = to;
        if (to != null) {
            HELD.put(GlobalPos.of(level.dimension(), to), level.getGameTime());
            level.setBlock(to, KratosMod.SHINE.get().defaultBlockState().setValue(ShineBlock.LEVEL, bright), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
        }
        if (before != null && !before.equals(to)) {
            for (BlockPos each : at) {
                if (before.equals(each)) {
                    return; // two of them are in the same place
                }
            }
            out(before);
        }
    }

    private void out(BlockPos pos) {
        HELD.remove(GlobalPos.of(level.dimension(), pos));
        if (level.isLoaded(pos) && isMine(pos)) {
            level.setBlock(pos, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
        }
    }

    /** The chunk is put away with everything in it: the lights go out as soon as somebody comes back and nobody looks after them. */
    void forget() {
        for (int i = 0; i < at.length; i++) {
            if (at[i] != null && level != null) {
                HELD.remove(GlobalPos.of(level.dimension(), at[i]));
            }
            at[i] = null;
        }
        around = null;
        strength = 0;
    }

    public static void forgetAll() {
        HELD.clear();
    }

    void release() {
        if (level != null) {
            for (int i = 0; i < at.length; i++) {
                if (at[i] != null) {
                    out(at[i]);
                    at[i] = null;
                }
            }
        }
        around = null;
        strength = 0;
    }
}
