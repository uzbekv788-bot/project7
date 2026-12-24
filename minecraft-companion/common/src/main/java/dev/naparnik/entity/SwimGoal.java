package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** Keeps him at the right depth: lying on the surface while he swims, head above water while he waits, diving after the owner. */
final class SwimGoal extends Goal {
    /** How deep his feet are below the surface. Any deeper, and his eyes are under water while he swims. */
    private static final double SWIMMING = 0.26D;
    private static final double TREADING = 1.35D;

    private final CompanionEntity companion;
    private boolean needsAir;
    private int stroke;

    SwimGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.JUMP));
    }

    @Override
    public boolean canUse() {
        return !companion.isPassenger() && (companion.isInLava() || companion.isInWater() && (depth() > 0.12D || isHangingOnTheEdge()));
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void stop() {
        stroke = 0;
        lieDown(false);
    }

    @Override
    public void tick() {
        if (companion.isInLava()) {
            companion.getJumpControl().jump();
            return;
        }
        double depth = depth();
        needsAir = companion.getAirSupply() < (needsAir ? 280 : 110);
        if (companion.isDowned() || companion.isNapping()) {
            return;
        }
        boolean wading = depth < 1.1D && companion.getY() - companion.blockPosition().getY() < 0.3D
                && !BlockSense.isOpenWater(companion.level(), companion.blockPosition().below());
        if (wading && companion.swimTo() == null) {
            lieDown(false);
            // Standing on the bottom he has to jump like in the open: nobody floats up a bank from there.
            if (companion.zza > 0.01F && companion.horizontalCollision && canClimbOut()) {
                Vec3 motion = companion.getDeltaMovement();
                companion.setDeltaMovement(motion.x, Math.max(motion.y, companion.onGround() ? 0.42D : 0.3D), motion.z);
            }
            return;
        }
        stroke = companion.zza > 0.01F || companion.swimTo() != null ? 12 : stroke - 1;
        lieDown(stroke > 0);
        double rise = Mth.clamp((depth - (stroke > 0 ? SWIMMING : TREADING)) * 0.3D, -0.08D, 0.18D);
        Player owner = companion.owner();
        if (owner != null && shouldDive(owner)) {
            rise = Mth.clamp((owner.getY() - companion.getY()) * 0.15D, -0.22D, 0.22D);
        }
        if (companion.swimTo() != null && !(needsAir && depth < 1.0D)) {
            rise = Mth.clamp((companion.swimTo() - companion.getY()) * 0.3D, -0.22D, 0.22D);
        }
        Vec3 motion = companion.getDeltaMovement();
        if (stroke > 0 && depth < 1.0D && companion.swimTo() == null && companion.horizontalCollision && canClimbOut()) {
            companion.setDeltaMovement(motion.x, 0.34D, motion.z);
            return;
        }
        if (motion.y < 0.25D) { // more than that means he is climbing out onto the shore
            companion.setDeltaMovement(motion.x, Mth.lerp(0.35D, motion.y, rise), motion.z);
        }
    }

    /** From his feet to the surface. The game itself only measures up to the top of the head, and that is low when he swims. */
    private double depth() {
        BlockPos pos = companion.blockPosition();
        double top = companion.getY();
        for (int i = 0; i < 4; i++, pos = pos.above()) {
            FluidState fluid = companion.level().getFluidState(pos);
            if (!fluid.is(FluidTags.WATER)) {
                break;
            }
            top = pos.getY() + fluid.getHeight(companion.level(), pos);
        }
        return top - companion.getY();
    }

    /** Up as far as the water carries him, and still not high enough. */
    private boolean isHangingOnTheEdge() {
        return !companion.onGround() && companion.horizontalCollision && companion.zza > 0.01F;
    }

    /** The bank in front of him is no higher than a player could pull himself up. There may be a low ceiling above it. */
    private boolean canClimbOut() {
        Vec3 ahead = Vec3.directionFromRotation(0.0F, companion.getYRot()).scale(0.4D);
        for (int i = 12; i > 0; i--) {
            if (companion.level().noCollision(companion, companion.getBoundingBox().move(ahead.x, i * 0.1D, ahead.z))) {
                return true;
            }
        }
        return false;
    }

    private boolean shouldDive(Player owner) {
        return !needsAir && companion.isFollowing() && BlockSense.isDiving(owner) && companion.distanceTo(owner) < 24.0F;
    }

    /** Not in a flooded tunnel one block high. */
    private boolean canStandUp() {
        return companion.level().noCollision(companion, companion.getDimensions(Pose.STANDING).makeBoundingBox(companion.position()).deflate(1.0E-3D));
    }

    private void lieDown(boolean swim) {
        if (!swim && companion.isSwimming() && companion.isInWater() && !canStandUp()) {
            return;
        }
        if (companion.isSwimming() != swim) {
            companion.setSwimming(swim);
        }
        if (swim && companion.getPose() != Pose.SWIMMING && !companion.isDowned() && !companion.isNapping()) {
            companion.setPose(Pose.SWIMMING);
        } else if (!swim && companion.getPose() == Pose.SWIMMING && canStandUp()) {
            companion.standUp();
        }
    }
}
