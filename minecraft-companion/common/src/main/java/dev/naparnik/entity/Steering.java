package dev.naparnik.entity;

import net.minecraft.world.entity.ai.control.MoveControl;

/**
 * The game lets go of a jump only when the feet are on the ground again. In the water that never happens, and he would swim
 * on in the direction he jumped in, against the bank, for good.
 */
final class Steering extends MoveControl {
    Steering(CompanionEntity companion) {
        super(companion);
    }

    /** The game lets monsters shuffle sideways at a quarter of their speed. He is quicker on his feet. */
    void step(float forward, float sideways, double speed) {
        strafe(forward, sideways);
        speedModifier = speed;
    }

    @Override
    public void tick() {
        if (operation == Operation.JUMPING && mob.isInWater()) {
            operation = Operation.MOVE_TO;
        }
        if (operation == Operation.MOVE_TO && mob.isInWater() && mob.horizontalCollision && mob.tickCount % 24 < 16) {
            lineUp();
        }
        super.tick();
    }

    /**
     * With one shoulder against the corner of an opening the current can hold him there for good. So first he gets in front
     * of the opening, and only then swims through. Every now and then he pushes on all the same, in case there is none.
     */
    private void lineUp() {
        double dx = Math.abs(wantedX - mob.getX());
        double dz = Math.abs(wantedZ - mob.getZ());
        if (Math.min(dx, dz) < 0.12D) {
            return;
        }
        if (dx < dz) {
            wantedZ = mob.getZ();
        } else {
            wantedX = mob.getX();
        }
    }
}
