package dev.naparnik.entity;

import net.minecraft.util.Mth;
import net.minecraft.world.entity.ai.control.LookControl;

/** Turns his head like somebody with a mouse in his hand: fast at first, slower towards the end, and it stays where it is instead of snapping back. */
final class Eyes extends LookControl {
    /** How far down he looks when there is nothing to see. */
    private static final float AT_EASE = 6.0F;

    Eyes(CompanionEntity companion) {
        super(companion);
    }

    @Override
    public void tick() {
        if (lookAtCooldown > 0) {
            lookAtCooldown--;
            getYRotD().ifPresent(yaw -> mob.yHeadRot = turn(mob.yHeadRot, yaw, yMaxRotSpeed));
            getXRotD().ifPresent(pitch -> mob.setXRot(turn(mob.getXRot(), Mth.clamp(pitch, -85.0F, 85.0F), yMaxRotSpeed)));
        } else {
            mob.yHeadRot = turn(mob.yHeadRot, mob.yBodyRot, 8.0F);
            mob.setXRot(turn(mob.getXRot(), AT_EASE, 4.0F));
        }
        clampHeadRotationToBody();
    }

    private static float turn(float from, float to, float fastest) {
        float left = Mth.degreesDifference(from, to);
        float step = Mth.clamp(Math.abs(left) * 0.4F, 1.5F, Math.max(1.5F, fastest));
        return from + Mth.clamp(left, -step, step);
    }
}
