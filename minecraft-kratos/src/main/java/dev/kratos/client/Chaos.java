package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import dev.kratos.KratosMod;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;

/** One of the Blades of Chaos: a mesh made by tools/blades.py, with the fist at 0, the blade upwards and its edge to -x. */
final class Chaos {
    private static final ResourceLocation SKIN = new ResourceLocation(KratosMod.ID, "textures/entity/chaos.png");
    private static final ResourceLocation RUNES = new ResourceLocation(KratosMod.ID, "textures/entity/chaos_glow.png");
    private static Rig blade;
    private static Rig runes;

    private Chaos() {
    }

    /** Heat goes from 0, cold on his back, to 1, straight out of the fire. */
    static void render(PoseStack pose, MultiBufferSource buffers, int light, float heat) {
        if (blade == null) {
            blade = Rig.load("/assets/kratos/chaos.bin");
            runes = Rig.load("/assets/kratos/chaos_glow.bin");
            Minecraft.getInstance().getTextureManager().register(SKIN, new Leviathan.Fine(SKIN));
            Minecraft.getInstance().getTextureManager().register(RUNES, new Leviathan.Fine(RUNES));
        }
        blade.render(pose, buffers.getBuffer(RenderType.entityCutoutNoCull(SKIN)), light, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F - 0.20F * heat, 1.0F - 0.38F * heat, 1.0F);
        float flicker = 0.5F + 0.5F * Mth.sin((Util.getMillis() % 100000L) * 0.0051F) * Mth.sin((Util.getMillis() % 100000L) * 0.0017F);
        runes.render(pose, buffers.getBuffer(RenderType.entityTranslucentEmissive(RUNES)), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, Mth.clamp(0.50F + 0.16F * flicker + 0.55F * heat, 0.0F, 1.0F));
    }
}
