package dev.naparnik.entity;

import net.minecraft.world.InteractionHand;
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
    private float distanceBefore;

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
        distanceBefore = Float.MAX_VALUE;
        patience = find.brief() ? 30 : switch (find.kind()) {
            case TREASURE, CAVE -> 330;
            default -> 200;
        };
        companion.hands().stopDigging();
        companion.getNavigation().stop();
        shout();
        companion.call(find.brief() ? 200 : 1200);
        String key = "find_" + find.kind().name().toLowerCase(java.util.Locale.ROOT);
        companion.say(key, 0, find.name(), companion.where(find.pos()));
    }

    @Override
    public void tick() {
        Player owner = companion.owner();
        if (owner == null) {
            return;
        }
        time++;
        if (time > 100 && companion.isFollowing() && companion.distanceTo(owner) > 20.0F && companion.distanceTo(owner) > distanceBefore) {
            time = patience; // the owner is not interested, so stay with them
            return;
        }
        distanceBefore = time % 20 == 0 ? companion.distanceTo(owner) : distanceBefore;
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
                if (companion.hasOwnerComeFromAfar()) {
                    companion.wit().sayWhenQuiet(Voice.FINALLY);
                }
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
        boolean big = find.kind() == Scout.Kind.TREASURE || find.kind() == Scout.Kind.CAVE;
        boolean near = owner != null && companion.distanceTo(owner) < 8.0F;
        companion.shout(big && (time == 0 || companion.getRandom().nextInt(3) == 0) ? Voice.TERESA : near ? Voice.NEAR : Voice.FAR);
    }

    @Override
    public void stop() {
        companion.scout().done();
        companion.getNavigation().stop();
    }
}
