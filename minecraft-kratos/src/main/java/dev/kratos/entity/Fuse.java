package dev.kratos.entity;

import dev.kratos.KratosMod;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraftforge.fml.util.ObfuscationReflectionHelper;

import java.lang.reflect.Field;

/** Creepers run up to him as they run up to a player. He does not wait for the bang, for there may be a house behind him: his blows put the fuse out. */
final class Fuse {
    /** So many of its thirty ticks he lets it burn at most. */
    private static final int LATE = 21;
    private static final Field BURNT = ObfuscationReflectionHelper.findField(Creeper.class, "f_32270_");

    private Fuse() {
    }

    static boolean burns(LivingEntity enemy) {
        return enemy instanceof Creeper creeper && creeper.isAlive() && creeper.getSwellDir() > 0;
    }

    static void putOut(LivingEntity enemy) {
        if (enemy instanceof Creeper creeper) {
            creeper.setSwellDir(-1);
            try {
                BURNT.setInt(creeper, 0);
            } catch (IllegalAccessException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    private static boolean isLate(Creeper creeper) {
        try {
            return BURNT.getInt(creeper) >= LATE;
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
    }

    /** One that has got through to him while he was busy with others: at the last moment he deals with it all the same. */
    static void watch(KratosEntity kratos) {
        if (kratos.isKneeling() || !(kratos.level() instanceof ServerLevel level)) {
            return;
        }
        for (Creeper creeper : level.getEntitiesOfClass(Creeper.class, kratos.getBoundingBox().inflate(4.5D, 2.5D, 4.5D), each -> burns(each) && !each.isIgnited())) {
            if (isLate(creeper) && kratos.hasLineOfSight(creeper)) {
                putOut(creeper);
                level.sendParticles(KratosMod.SPARK.get(), creeper.getX(), creeper.getY(0.6D), creeper.getZ(), 16, 0.2D, 0.3D, 0.2D, 0.3D);
                level.playSound(null, creeper.getX(), creeper.getY(), creeper.getZ(), SoundEvents.FIRE_EXTINGUISH, SoundSource.PLAYERS, 0.7F, 1.4F);
                kratos.strikeDown(creeper);
            }
        }
    }
}
