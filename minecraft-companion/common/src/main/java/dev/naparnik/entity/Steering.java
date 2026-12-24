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

    @Override
    public void tick() {
        if (operation == Operation.JUMPING && mob.isInWater()) {
            operation = Operation.MOVE_TO;
        }
        super.tick();
    }
}
