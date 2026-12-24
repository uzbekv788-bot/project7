package dev.naparnik.entity;

import net.minecraft.tags.FluidTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** Keeps him at the right depth: lying on the surface while he swims, head above water while he waits, diving after the owner. */
final class SwimGoal extends Goal {
    /** How deep his feet are below the surface. */
    private static final double SWIMMING = 0.45D;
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
        return !companion.isPassenger() && (companion.isInLava() || companion.isInWater() && companion.getFluidHeight(FluidTags.WATER) > 0.3D);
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
        double depth = companion.getFluidHeight(FluidTags.WATER);
        if (companion.isDowned() || companion.isNapping()) {
            return;
        }
        boolean wading = depth < 1.1D && !BlockSense.isOpenWater(companion.level(), companion.blockPosition().below());
        if (wading) {
            lieDown(false);
            return;
        }
        stroke = companion.zza > 0.01F ? 12 : stroke - 1;
        lieDown(stroke > 0);
        double rise = Mth.clamp((depth - (stroke > 0 ? SWIMMING : TREADING)) * 0.3D, -0.08D, 0.18D);
        Player owner = companion.owner();
        if (owner != null && shouldDive(owner)) {
            rise = Mth.clamp((owner.getY() - companion.getY()) * 0.15D, -0.22D, 0.22D);
        }
        Vec3 motion = companion.getDeltaMovement();
        if (stroke > 0 && depth < 1.0D && companion.horizontalCollision && canClimbOut()) {
            companion.setDeltaMovement(motion.x, 0.34D, motion.z);
            return;
        }
        if (motion.y < 0.25D) { // more than that means he is climbing out onto the shore
            companion.setDeltaMovement(motion.x, Mth.lerp(0.35D, motion.y, rise), motion.z);
        }
    }

    /** The bank in front of him is no higher than a player could pull himself up. */
    private boolean canClimbOut() {
        Vec3 ahead = Vec3.directionFromRotation(0.0F, companion.getYRot()).scale(0.4D);
        return companion.level().noCollision(companion, companion.getBoundingBox().move(ahead.x, 1.2D, ahead.z));
    }

    private boolean shouldDive(Player owner) {
        if (companion.getAirSupply() < 110) {
            needsAir = true;
        } else if (companion.getAirSupply() > 280) {
            needsAir = false;
        }
        return !needsAir && companion.order() == Order.FOLLOW && BlockSense.isDiving(owner) && companion.distanceTo(owner) < 24.0F;
    }

    private void lieDown(boolean swim) {
        if (companion.isSwimming() != swim) {
            companion.setSwimming(swim);
        }
        if (swim && companion.getPose() != Pose.SWIMMING && !companion.isDowned() && !companion.isNapping()) {
            companion.setPose(Pose.SWIMMING);
        } else if (!swim && companion.getPose() == Pose.SWIMMING) {
            companion.setPose(Pose.STANDING);
        }
    }
}
