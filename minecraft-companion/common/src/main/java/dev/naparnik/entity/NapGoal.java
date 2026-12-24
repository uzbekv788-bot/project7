package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;

import javax.annotation.Nullable;
import java.util.EnumSet;

/** When the owner goes to bed he does the same: in a free bed nearby, in his own, or on the floor. */
final class NapGoal extends Goal {
    /** The night is skipped after five seconds, so there is no time to stroll. */
    private static final int HURRY = 40;

    private final CompanionEntity companion;
    @Nullable
    private BlockPos bed;
    private int time;

    NapGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK, Flag.JUMP));
    }

    @Override
    public boolean canUse() {
        Player owner = companion.owner();
        return owner != null && owner.isSleeping() && companion.getTarget() == null && !companion.isDowned()
                && !companion.isPassenger() && !companion.isNapping() && companion.distanceTo(owner) < 32.0F;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        time = 0;
        companion.hands().stopDigging();
        bed = companion.beds().find(companion.owner());
        companion.say("good_night", 200);
    }

    @Override
    public void tick() {
        time++;
        if (bed == null) {
            Player owner = companion.owner();
            if (owner == null || time >= HURRY || companion.hands().walkTo(owner.blockPosition(), 3.0D) != Hands.Walk.MOVING) {
                companion.fallAsleep(null);
            }
        } else if (companion.hands().walkTo(bed, 2.2D) != Hands.Walk.MOVING || time >= HURRY) {
            companion.fallAsleep(companion.beds().isFree(bed) ? bed : null);
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }
}
