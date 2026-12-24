package dev.naparnik.entity;

import net.minecraft.world.InteractionHand;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** "LISBOOON!" Shouts, waves and hops beside something interesting until the owner comes to have a look. */
final class CallOwnerGoal extends Goal {
    private static final double CLOSE = 6.0D;
    private static final int SHOUT_EVERY = 110;

    private final CompanionEntity companion;
    private Scout.Find find;
    private int time;
    private int patience;

    CallOwnerGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK, Flag.JUMP));
    }

    @Override
    public boolean canUse() {
        return companion.scout().pending() != null && companion.owner() != null && !companion.isDowned() && !companion.isPassenger();
    }

    @Override
    public boolean canContinueToUse() {
        return canUse() && time < patience;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        find = companion.scout().pending();
        time = 0;
        patience = find.brief() ? 30 : switch (find.kind()) {
            case TREASURE, CAVE -> 330;
            case ORE -> 120;
            default -> 200;
        };
        companion.hands().stopDigging();
        companion.getNavigation().stop();
        if (!find.brief()) {
            companion.addEffect(new MobEffectInstance(MobEffects.GLOWING, patience, 0, false, false));
        }
        shout();
        String key = "find_" + find.kind().name().toLowerCase(java.util.Locale.ROOT);
        companion.say(key, 0, find.name(), find.pos().toShortString());
    }

    @Override
    public void tick() {
        Player owner = companion.owner();
        if (owner == null) {
            return;
        }
        time++;
        if (find.brief()) { // waves and goes on digging
            companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
            if (time % 12 == 0) {
                companion.swing(InteractionHand.MAIN_HAND);
            }
            return;
        }
        double distance = companion.distanceTo(owner);
        if (distance < CLOSE && time > 30) {
            companion.getLookControl().setLookAt(Vec3.atCenterOf(find.pos()));
            if (time < patience - 25) {
                companion.say("look_here", 0);
                companion.swing(InteractionHand.MAIN_HAND);
                time = patience - 25; // points at it for a second and gets back to what he was doing
            }
            return;
        }
        if (find.kind() != Scout.Kind.CAVE && find.kind() != Scout.Kind.SPAWNER && time < 60
                && companion.hands().distanceTo(find.pos(), false) > 4.0D) {
            companion.hands().walkTo(find.pos(), 4.0D);
            return;
        }
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        if (time % 12 == 0) {
            companion.swing(InteractionHand.MAIN_HAND);
        }
        if (time % 25 == 0 && companion.onGround()) {
            companion.getJumpControl().jump();
        }
        if (time % SHOUT_EVERY == 0) {
            shout();
        }
    }

    private void shout() {
        Player owner = companion.owner();
        companion.shout(owner != null && companion.distanceTo(owner) < 8.0F ? Voice.NEAR : Voice.FAR);
    }

    @Override
    public void stop() {
        companion.scout().done();
        companion.removeEffect(MobEffects.GLOWING);
        companion.getNavigation().stop();
    }
}
