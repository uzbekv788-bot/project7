package dev.naparnik.entity;

import net.minecraft.util.RandomSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;

/** Does what the owner does, a moment later, the way friends do who play together: ducks, hops, and waves back. */
final class Mimic {
    private static final double NEAR = 14.0D;

    private final CompanionEntity companion;
    /** Whether the owner was sneaking in the last few ticks. */
    private final ArrayDeque<Boolean> sneaking = new ArrayDeque<>();
    /** So long it takes him to notice. */
    private int delay = 4;
    private boolean sneaksBefore;
    private boolean onGroundBefore = true;
    /** The game does not tell how fast a player walks, so he goes by where they were a moment ago. */
    @Nullable
    private Vec3 ownerBefore;
    private Vec3 pace = Vec3.ZERO;
    private double rise;
    private int hops;
    private int lastHop;
    private int hopAt;
    private int waveAt;
    private int nextWave;
    /** He ducks by himself for so long. */
    private int duckUntil;

    Mimic(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Every tick. */
    void tick() {
        Player owner = companion.owner();
        watchTheirStep(owner);
        boolean free = companion.getTarget() == null && !companion.isInWater() && !companion.order().isJob() && !companion.isPassenger();
        boolean together = owner != null && free && companion.distanceToSqr(owner) < NEAR * NEAR;
        boolean sneaks = together && owner.isShiftKeyDown();
        RandomSource random = companion.getRandom();
        if (sneaks != sneaksBefore) {
            sneaksBefore = sneaks;
            delay = sneaking.contains(!sneaks) && sneaking.contains(sneaks) ? delay : 2 + random.nextInt(4);
        }
        sneaking.addLast(sneaks);
        while (sneaking.size() > delay) {
            sneaking.removeFirst();
        }
        duck(together && (sneaking.getFirst() || companion.tickCount < duckUntil));
        if (together) {
            hopAlong(owner, random);
            waveBack(owner, random);
        }
        onGroundBefore = owner == null || owner.onGround();
    }

    private void watchTheirStep(@Nullable Player owner) {
        Vec3 step = owner == null || ownerBefore == null ? Vec3.ZERO : owner.position().subtract(ownerBefore);
        ownerBefore = owner == null ? null : owner.position();
        rise = step.y;
        pace = step.lengthSqr() > 4.0D ? Vec3.ZERO : pace.lerp(step.multiply(1.0D, 0.0D, 1.0D), 0.25D);
    }

    /** Which way the owner is walking, in blocks for each tick. */
    Vec3 pace() {
        return pace;
    }

    boolean isOwnerWalking() {
        return pace.lengthSqr() > 0.05D * 0.05D;
    }

    private void duck(boolean down) {
        if (down && companion.getPose() == Pose.STANDING) {
            companion.setPose(Pose.CROUCHING);
        } else if (!down && companion.getPose() == Pose.CROUCHING) {
            companion.setPose(Pose.STANDING);
        }
    }

    void duckFor(int ticks) {
        duckUntil = companion.tickCount + ticks;
    }

    /** The owner jumps up and down on the spot: whoever stands beside them cannot help joining in. */
    private void hopAlong(Player owner, RandomSource random) {
        int now = companion.tickCount;
        if (onGroundBefore && !owner.onGround() && rise > 0.1D && !isOwnerWalking()) {
            hops = now - lastHop < 40 ? hops + 1 : 1;
            lastHop = now;
            if (hops >= 2 && random.nextInt(5) > 0) {
                hopAt = now + 3 + random.nextInt(6);
            }
        }
        if (now == hopAt && companion.onGround()) {
            companion.getJumpControl().jump();
        }
    }

    /** The owner swings their arm at him from a few steps away. */
    private void waveBack(Player owner, RandomSource random) {
        int now = companion.tickCount;
        if (owner.swinging && now > nextWave && companion.distanceToSqr(owner) < 64.0D && isLookedAt(owner)) {
            nextWave = now + 60;
            waveAt = now + 6 + random.nextInt(6);
        }
        if (now == waveAt || now == waveAt + 7) {
            companion.swing(InteractionHand.MAIN_HAND);
        }
    }

    boolean isLookedAt(Player owner) {
        Vec3 way = companion.getEyePosition().subtract(owner.getEyePosition()).normalize();
        return owner.getViewVector(1.0F).dot(way) > 0.95D;
    }
}
