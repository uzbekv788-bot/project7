package dev.kratos.client;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.platform.TextureUtil;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import dev.kratos.KratosMod;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.MipmapGenerator;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.renderer.texture.SimpleTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.util.Mth;

import java.io.IOException;
import java.io.InputStream;

/** The Leviathan Axe itself: a mesh of its own, made by tools/leviathan.py, with the hand at 0, the haft along y and the edge to -x. */
final class Leviathan {
    private static final ResourceLocation SKIN = new ResourceLocation(KratosMod.ID, "textures/entity/leviathan.png");
    private static final ResourceLocation RUNES = new ResourceLocation(KratosMod.ID, "textures/entity/leviathan_glow.png");
    private static Rig axe;
    private static Rig runes;

    private Leviathan() {
    }

    /** Cold is how brightly the runes shine, from 0, when it hangs on his back, to 1. */
    static void render(PoseStack pose, MultiBufferSource buffers, int light, float cold) {
        if (axe == null) {
            axe = Rig.load("/assets/kratos/leviathan.bin");
            runes = Rig.load("/assets/kratos/leviathan_glow.bin");
            Minecraft.getInstance().getTextureManager().register(SKIN, new Fine(SKIN));
            Minecraft.getInstance().getTextureManager().register(RUNES, new Fine(RUNES));
        }
        axe.render(pose, buffers.getBuffer(RenderType.entityCutoutNoCull(SKIN)), light, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, 1.0F);
        float breath = 0.5F + 0.5F * Mth.sin((Util.getMillis() % 100000L) * 0.0024F);
        float shine = Mth.clamp(0.50F + 0.14F * breath + 0.5F * cold, 0.0F, 1.0F);
        runes.render(pose, buffers.getBuffer(RenderType.entityTranslucentEmissive(RUNES)), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, shine);
    }

    /** The carving is finer than the points of the screen when he stands a few steps away: without smaller copies of the picture it would flicker. */
    private static final class Fine extends SimpleTexture {
        private static final int LEVELS = 3;

        Fine(ResourceLocation place) {
            super(place);
        }

        @Override
        public void load(ResourceManager manager) throws IOException {
            NativeImage image;
            try (InputStream file = manager.open(location)) {
                image = NativeImage.read(file);
            }
            if (RenderSystem.isOnRenderThreadOrInit()) {
                upload(image);
            } else {
                RenderSystem.recordRenderCall(() -> upload(image));
            }
        }

        private void upload(NativeImage image) {
            NativeImage[] all = MipmapGenerator.generateMipLevels(new NativeImage[]{image}, LEVELS);
            TextureUtil.prepareImage(getId(), LEVELS, image.getWidth(), image.getHeight());
            for (int i = 0; i <= LEVELS; i++) {
                all[i].upload(i, 0, 0, 0, 0, all[i].getWidth(), all[i].getHeight(), true, true, true, true);
            }
        }

        @Override
        public void setFilter(boolean blur, boolean mipmap) {
            super.setFilter(true, true); // whatever the kind of drawing asks for
        }
    }
}
