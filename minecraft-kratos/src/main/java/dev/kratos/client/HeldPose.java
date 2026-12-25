package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RenderLivingEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.joml.Quaternionf;

/** Whoever Kratos has in his hands does not stand upright: he lies across his arms or on the ground. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class HeldPose {
    private HeldPose() {
    }

    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void before(RenderLivingEvent.Pre<?, ?> event) {
        if (!(event.getEntity().getVehicle() instanceof KratosEntity kratos)) {
            return;
        }
        PoseStack pose = event.getPoseStack();
        pose.pushPose();
        turn(pose, kratos, event.getEntity(), event.getPartialTick());
    }

    static void turn(PoseStack pose, KratosEntity kratos, Entity rider, float partial) {
        float[] turned = kratos.turned(partial, rider);
        Vec3 ahead = Move.direction(Vec3.ZERO, kratos.headingAt(kratos.tickCount + partial));
        pose.mulPose(new Quaternionf().rotationAxis(turned[1] * Mth.DEG_TO_RAD, (float) ahead.x, 0.0F, (float) ahead.z));
        pose.mulPose(new Quaternionf().rotationAxis(turned[0] * Mth.DEG_TO_RAD, (float) -ahead.z, 0.0F, (float) ahead.x));
    }

    @SubscribeEvent(priority = EventPriority.HIGHEST)
    public static void after(RenderLivingEvent.Post<?, ?> event) {
        if (event.getEntity().getVehicle() instanceof KratosEntity) {
            event.getPoseStack().popPose();
        }
    }
}
