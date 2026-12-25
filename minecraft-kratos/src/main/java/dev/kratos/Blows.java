package dev.kratos;

import dev.kratos.entity.KratosEntity;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraftforge.event.entity.ProjectileImpactEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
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

    @SubscribeEvent
    public static void onImpact(ProjectileImpactEvent event) {
        if (event.getProjectile() instanceof AbstractArrow arrow && !arrow.level().isClientSide && event.getRayTraceResult() instanceof EntityHitResult hit
                && hit.getEntity() instanceof KratosEntity kratos && kratos.returns(arrow)) {
            event.setImpactResult(ProjectileImpactEvent.ImpactResult.SKIP_ENTITY);
        }
    }
}
