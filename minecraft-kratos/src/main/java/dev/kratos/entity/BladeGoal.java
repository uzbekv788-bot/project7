package dev.kratos.entity;

import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.phys.Vec3;

import java.util.Comparator;
import java.util.EnumSet;

/**
 * How he fights: he gets close and goes through one of his combinations, whirls when they are all around him, leaps at those
 * who are some way off, and drags to him whoever stays far away. If one falls in the middle of it, the next one gets the rest.
 */
final class BladeGoal extends Goal {
    // The combinations of the game, by the buttons one presses for them.
    private static final Move[][] LIGHT = {
            {Move.STAB, Move.WHIRL, Move.WHEEL, Move.RING, Move.WHEELS, Move.RINGS},
            {Move.STAB, Move.WHIRL, Move.PLUME},
            {Move.STAB, Move.WHIRL, Move.PLUME},
            {Move.FLURRY},
    };
    private static final Move[][] HEAVY = {
            {Move.HAMMER, Move.HAMMER_LEFT, Move.RINGS},
            {Move.HAMMER, Move.HAMMER_LEFT, Move.SKYFALL},
            {Move.RISE, Move.WHEEL, Move.PLUME},
    };

    private final KratosEntity kratos;
    private LivingEntity target;
    private Move[] combo = {};
    private int step;
    private int idle;
    private int path;
    private int unseen;

    BladeGoal(KratosEntity kratos) {
        this.kratos = kratos;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK, Flag.JUMP));
    }

    @Override
    public boolean canUse() {
        target = kratos.getTarget();
        return target != null && target.isAlive() && !kratos.isKneeling() && !kratos.isFriend(target);
    }

    @Override
    public boolean canContinueToUse() {
        if (!canUse()) {
            // The nearest of the others, at once, so that the blades do not have to stop.
            LivingEntity other = kratos.isKneeling() ? null : kratos.enemiesWithin(kratos.reach() + 2.5D).stream().min(Comparator.comparingDouble(kratos::distanceToSqr)).orElse(null);
            if (other == null) {
                return false;
            }
            kratos.setTarget(other);
            target = other;
        }
        LivingEntity owner = kratos.getOwner();
        boolean tooFar = kratos.isStaying() ? kratos.distanceTo(target) > 18.0F : owner != null && owner.level() == kratos.level() && kratos.distanceTo(owner) > 34.0F;
        if (tooFar || unseen > 200) {
            kratos.setTarget(null);
            return false;
        }
        return true;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        combo = new Move[0];
        step = 0;
        path = 0;
        unseen = 0;
        idle = 0;
    }

    @Override
    public void stop() {
        kratos.getNavigation().stop();
        target = null;
    }

    @Override
    public void tick() {
        kratos.getLookControl().setLookAt(target, 60.0F, 60.0F);
        boolean seen = kratos.hasLineOfSight(target);
        unseen = seen ? 0 : unseen + 1;
        double gap = kratos.distanceTo(target) - target.getBbWidth() / 2.0F;
        double reach = kratos.reach();
        double high = target.getY() - kratos.getY();
        Move move = kratos.move();
        if (move != Move.NONE && !kratos.mayStrike()) {
            // In the middle of it: he steps into the light swings.
            if (move.heat() < 1.0F && move != Move.HOOK && gap > 2.4D) {
                kratos.getMoveControl().setWantedPosition(target.getX(), target.getY(), target.getZ(), 0.5D);
            }
            return;
        }
        if (++idle > 25) {
            combo = new Move[0];
            step = 0;
        }
        if (seen && gap < reach - 1.0D && Math.abs(high) < 3.4D) {
            strike(gap);
            return;
        }
        if (seen && Math.abs(high) < 2.0D && kratos.canGoWild() && gap > reach && gap < reach + 4.5D) {
            kratos.getNavigation().stop();
            begin(gap > reach + 2.0D ? Move.HYPERION : Move.TARTARUS);
            return;
        }
        if (seen && kratos.canHook() && gap > reach + 0.4D && gap < KratosEntity.HOOK_RANGE && (kratos.canDrag(target) || high > 3.0D)) {
            kratos.getNavigation().stop();
            kratos.hook(target);
            idle = 0;
            return;
        }
        if (--path <= 0) {
            path = 6;
            kratos.getNavigation().moveTo(target, 1.25D);
        }
    }

    private void begin(Move move) {
        idle = 0;
        kratos.begin(move, kratos.yawTo(target));
    }

    private void strike(double gap) {
        if (gap < 3.0D) {
            kratos.getNavigation().stop();
        }
        int around = 0;
        int behind = 0;
        Vec3 look = Move.direction(Vec3.ZERO, kratos.yawTo(target));
        for (LivingEntity enemy : kratos.enemiesWithin(kratos.reach() - 0.5D)) {
            around++;
            behind += enemy.position().subtract(kratos.position()).normalize().dot(look) < 0.1D ? 1 : 0;
        }
        if (kratos.canGoWild() && (around >= 5 || behind >= 3)) {
            combo = new Move[0];
            step = 0;
            begin(Move.CYCLONE);
            return;
        }
        if (step >= combo.length) {
            Move[][] some = kratos.getRandom().nextInt(5) < 3 ? LIGHT : HEAVY;
            combo = some[kratos.getRandom().nextInt(some.length)];
            step = 0;
        }
        begin(combo[step++]);
    }
}
