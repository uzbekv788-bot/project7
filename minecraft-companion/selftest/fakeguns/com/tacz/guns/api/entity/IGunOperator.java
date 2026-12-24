package com.tacz.guns.api.entity;

import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.item.ItemStack;

import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;

public interface IGunOperator {
    Map<LivingEntity, Fake> OPERATORS = new HashMap<>();

    static IGunOperator fromLivingEntity(LivingEntity entity) {
        return OPERATORS.computeIfAbsent(entity, Fake::new);
    }

    void draw(Supplier<ItemStack> gun);

    ShootResult shoot(Supplier<Float> pitch, Supplier<Float> yaw);

    void reload();

    void bolt();

    void aim(boolean aim);

    ReloadState getSynReloadState();

    /** A bolt-action gun with three rounds per magazine. */
    final class Fake implements IGunOperator {
        private final LivingEntity shooter;
        private boolean drawn;
        private int rounds;
        private boolean chambered;
        public int shots;
        public int reloads;

        Fake(LivingEntity shooter) {
            this.shooter = shooter;
        }

        @Override
        public void draw(Supplier<ItemStack> gun) {
            drawn = !gun.get().isEmpty();
        }

        @Override
        public ShootResult shoot(Supplier<Float> pitch, Supplier<Float> yaw) {
            if (!drawn) {
                return ShootResult.NOT_DRAW;
            }
            if (rounds == 0) {
                return ShootResult.NO_AMMO;
            }
            if (!chambered) {
                return ShootResult.NEED_BOLT;
            }
            chambered = false;
            rounds--;
            shots++;
            if (((Mob) shooter).getTarget() != null) {
                ((Mob) shooter).getTarget().hurt(shooter.damageSources().mobAttack(shooter), 4.0F);
            }
            return ShootResult.SUCCESS;
        }

        @Override
        public void reload() {
            rounds = 3;
            reloads++;
        }

        @Override
        public void bolt() {
            chambered = true;
        }

        @Override
        public void aim(boolean aim) {
        }

        @Override
        public ReloadState getSynReloadState() {
            return new ReloadState();
        }
    }
}
