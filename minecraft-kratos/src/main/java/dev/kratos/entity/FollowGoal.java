package dev.kratos.entity;

import dev.kratos.data.KratosStore;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;

import java.util.EnumSet;

/** Walks beside the owner and runs when they run. Only if he is hopelessly far behind or stuck he steps through the fire. */
final class FollowGoal extends Goal {
    private final KratosEntity kratos;
    private LivingEntity owner;
    private int path;
    private int stuck;
    private double nearest;

    FollowGoal(KratosEntity kratos) {
        this.kratos = kratos;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        owner = kratos.getOwner();
        return owner != null && !owner.isSpectator() && !kratos.isStaying() && !kratos.flees() && kratos.distanceTo(owner) > 5.0F;
    }

    @Override
    public boolean canContinueToUse() {
        return owner != null && owner.isAlive() && !kratos.isStaying() && !kratos.flees() && kratos.distanceTo(owner) > 2.8F;
    }

    @Override
    public void start() {
        path = 0;
        stuck = 0;
        nearest = Double.MAX_VALUE;
    }

    @Override
    public void stop() {
        kratos.getNavigation().stop();
        owner = null;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        kratos.getLookControl().setLookAt(owner, 30.0F, 30.0F);
        double far = kratos.distanceTo(owner);
        if (far < nearest - 0.5D) {
            nearest = far;
            stuck = 0;
        } else {
            stuck++;
            nearest = Math.min(nearest + 0.01D, far);
        }
        if ((far > 44.0D || stuck > 130 && far > 4.5D) && owner instanceof ServerPlayer player && owner.onGround()) {
            KratosStore.step(player);
            return;
        }
        if (--path <= 0) {
            path = 8;
            kratos.getNavigation().moveTo(owner, far > 12.0D ? 1.5D : far > 7.0D ? 1.25D : 0.85D);
        }
    }
}
