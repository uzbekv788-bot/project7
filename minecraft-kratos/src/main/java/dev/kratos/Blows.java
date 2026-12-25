package dev.kratos;

import dev.kratos.entity.KratosEntity;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraftforge.event.entity.ProjectileImpactEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/** Blows that need a word before they land. */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Blows {
    private Blows() {
    }

    /** Whatever he does, by blade, by fire or with an arrow he has sent back: his friends are not hurt by it. */
    @SubscribeEvent
    public static void onAttack(LivingAttackEvent event) {
        if (event.getSource().getEntity() instanceof KratosEntity kratos && kratos.isFriend(event.getEntity())) {
            event.setCanceled(true);
        }
    }

    /** Who burns or freezes to death afterwards has still been killed by him. */
    @SubscribeEvent
    public static void onDeath(LivingDeathEvent event) {
        if (event.getSource().getEntity() == null && event.getEntity().level() instanceof ServerLevel level && event.getEntity().getKillCredit() instanceof KratosEntity kratos) {
            kratos.reap(level, event.getEntity());
        }
    }

    @SubscribeEvent
    public static void onImpact(ProjectileImpactEvent event) {
        if (event.getProjectile() instanceof AbstractArrow arrow && !arrow.level().isClientSide && event.getRayTraceResult() instanceof EntityHitResult hit
                && hit.getEntity() instanceof KratosEntity kratos && kratos.returns(arrow)) {
            event.setImpactResult(ProjectileImpactEvent.ImpactResult.SKIP_ENTITY);
        }
    }
}
