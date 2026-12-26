package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.block.Blocks;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RenderLivingEvent;
import net.minecraftforge.client.model.data.ModelData;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/** Whoever the axe has turned into ice stands in a block of it. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class Frost {
    private Frost() {
    }

    @SubscribeEvent
    public static void after(RenderLivingEvent.Post<?, ?> event) {
        LivingEntity entity = event.getEntity();
        if (entity.getTicksFrozen() <= KratosEntity.ICE || entity.isDeadOrDying() || entity.getVehicle() instanceof KratosEntity || Knees.before(entity) != null) {
            return;
        }
        float wide = entity.getBbWidth() + 0.34F;
        // The great ones go on moving, so it only holds their feet.
        float high = dev.kratos.entity.Doom.great(entity) ? 0.55F : entity.getBbHeight() + 0.12F;
        PoseStack pose = event.getPoseStack();
        pose.pushPose();
        pose.mulPose(com.mojang.math.Axis.YP.rotationDegrees(-entity.yBodyRot));
        pose.scale(wide, high, wide);
        pose.translate(-0.5F, 0.0F, -0.5F);
        Minecraft.getInstance().getBlockRenderer().renderSingleBlock(Blocks.ICE.defaultBlockState(), pose, event.getMultiBufferSource(), event.getPackedLight(), OverlayTexture.NO_OVERLAY, ModelData.EMPTY, RenderType.translucent());
        pose.popPose();
    }
}
