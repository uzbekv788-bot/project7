package dev.kratos.entity;

import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** The fight is over: back to where he has been told to stay. */
final class PostGoal extends Goal {
    private final KratosEntity kratos;
    private int path;

    PostGoal(KratosEntity kratos) {
        this.kratos = kratos;
        setFlags(EnumSet.of(Flag.MOVE));
    }

    @Override
    public boolean canUse() {
        return kratos.isStaying() && kratos.getTarget() == null && kratos.position().distanceTo(kratos.post()) > 3.0D;
    }

    @Override
    public boolean canContinueToUse() {
        return kratos.isStaying() && kratos.getTarget() == null && kratos.position().distanceTo(kratos.post()) > 1.2D;
    }

    @Override
    public void start() {
        path = 0;
    }

    @Override
    public void stop() {
        kratos.getNavigation().stop();
    }

    @Override
    public void tick() {
        if (--path <= 0) {
            path = 10;
            Vec3 post = kratos.post();
            kratos.getNavigation().moveTo(post.x, post.y, post.z, 0.9D);
        }
    }
}
