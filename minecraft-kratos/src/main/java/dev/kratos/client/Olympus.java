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

/** The Blade of Olympus itself: a mesh of its own, made by tools/olympus.py, with the hand at 0, the blade along y and its edges to both sides of x. */
final class Olympus {
    private static final ResourceLocation SKIN = new ResourceLocation(KratosMod.ID, "textures/entity/olympus.png");
    private static final ResourceLocation LIGHT = new ResourceLocation(KratosMod.ID, "textures/entity/olympus_glow.png");
    /** From his hand to the tip, to where the blade begins, and to the lower end, as that program prints them. */
    static final float TIP = 34.3F / 16.0F, ROOT = 10.8F / 16.0F, END = 3.3F / 16.0F;
    private static Rig sword;
    private static Rig light;

    private Olympus() {
    }

    /** Bright is how much of the light of the gods is in it, from 0 to 1. */
    static void render(PoseStack pose, MultiBufferSource buffers, int around, float bright) {
        if (sword == null) {
            sword = Rig.load("/assets/kratos/olympus.bin");
            light = Rig.load("/assets/kratos/olympus_glow.bin");
            Minecraft.getInstance().getTextureManager().register(SKIN, new Leviathan.Fine(SKIN));
            Minecraft.getInstance().getTextureManager().register(LIGHT, new Leviathan.Fine(LIGHT));
        }
        sword.render(pose, buffers.getBuffer(RenderType.entityCutoutNoCull(SKIN)), around, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, 1.0F);
        float breath = 0.5F + 0.5F * Mth.sin((Util.getMillis() % 100000L) * 0.006F);
        light.render(pose, buffers.getBuffer(RenderType.entityTranslucentEmissive(LIGHT)), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, Mth.clamp(0.55F + 0.15F * breath + 0.4F * bright, 0.0F, 1.0F));
    }
}
