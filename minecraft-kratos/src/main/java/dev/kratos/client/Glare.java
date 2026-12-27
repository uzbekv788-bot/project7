package dev.kratos.client;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.BufferUploader;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.kratos.KratosMod;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderStateShard;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RenderLevelStageEvent;
import net.minecraftforge.client.event.ViewportEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.joml.Matrix4f;

/** The light in which one sees the end of the dragon. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
final class Glare extends RenderStateShard {
    private static final TransparencyStateShard SOFT = new TransparencyStateShard("kratos_soft", () -> {
        RenderSystem.enableBlend();
        RenderSystem.blendFunc(GlStateManager.SourceFactor.SRC_ALPHA, GlStateManager.DestFactor.ONE);
        RenderSystem.setShaderColor(0.42F, 0.42F, 0.42F, 1.0F);
    }, () -> {
        RenderSystem.setShaderColor(1.0F, 1.0F, 1.0F, 1.0F);
        RenderSystem.disableBlend();
        RenderSystem.defaultBlendFunc();
    });
    /** The rays that come out of it when it dies; other than usual they do not wipe out who stands in them. */
    private static final RenderType RAYS = RenderType.create("kratos_rays", DefaultVertexFormat.POSITION_COLOR, VertexFormat.Mode.QUADS, 256, false, true,
            RenderType.CompositeState.builder().setShaderState(RENDERTYPE_LIGHTNING_SHADER).setWriteMaskState(COLOR_WRITE).setTransparencyState(SOFT).createCompositeState(false));

    private Glare() {
        super("kratos", () -> {
        }, () -> {
        });
    }

    /** Whoever draws the dragon goes on drawing it; only its rays are of another kind. */
    static <T extends Entity> EntityRenderer<T> around(EntityRenderer<T> usual, Minecraft minecraft) {
        var context = new EntityRendererProvider.Context(minecraft.getEntityRenderDispatcher(), minecraft.getItemRenderer(), minecraft.getBlockRenderer(), minecraft.getEntityRenderDispatcher().getItemInHandRenderer(),
                minecraft.getResourceManager(), minecraft.getEntityModels(), minecraft.font);
        return new EntityRenderer<>(context) {
            @Override
            public ResourceLocation getTextureLocation(T one) {
                return usual.getTextureLocation(one);
            }

            @Override
            public boolean shouldRender(T one, net.minecraft.client.renderer.culling.Frustum frustum, double x, double y, double z) {
                return usual.shouldRender(one, frustum, x, y, z);
            }

            @Override
            public void render(T one, float yaw, float partial, PoseStack pose, MultiBufferSource buffers, int light) {
                usual.render(one, yaw, partial, pose, type -> buffers.getBuffer(type == RenderType.lightning() ? RAYS : type), light);
            }
        };
    }

    /** A glow all round, low over the horizon, so that something black stands out against it. */
    @SubscribeEvent
    public static void onSky(RenderLevelStageEvent event) {
        if (event.getStage() != RenderLevelStageEvent.Stage.AFTER_SKY || !Curtain.isRiding()) {
            return;
        }
        Matrix4f at = event.getPoseStack().last().pose();
        RenderSystem.enableBlend();
        RenderSystem.blendFunc(GlStateManager.SourceFactor.SRC_ALPHA, GlStateManager.DestFactor.ONE);
        RenderSystem.disableCull();
        RenderSystem.depthMask(false);
        RenderSystem.setShader(GameRenderer::getPositionColorShader);
        BufferBuilder out = Tesselator.getInstance().getBuilder();
        out.begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.POSITION_COLOR);
        float[] high = {-90.0F, -8.0F, 22.0F, 85.0F}, strong = {0.22F, 0.52F, 0.26F, 0.0F};
        for (int ring = 0; ring < 3; ring++) {
            for (int i = 0; i < 32; i++) {
                float a = Mth.TWO_PI * i / 32.0F, b = Mth.TWO_PI * (i + 1) / 32.0F;
                put(out, at, a, high[ring], strong[ring]);
                put(out, at, b, high[ring], strong[ring]);
                put(out, at, b, high[ring + 1], strong[ring + 1]);
                put(out, at, a, high[ring + 1], strong[ring + 1]);
            }
        }
        BufferUploader.drawWithShader(out.end());
        RenderSystem.depthMask(true);
        RenderSystem.enableCull();
        RenderSystem.defaultBlendFunc();
        RenderSystem.disableBlend();
    }

    private static void put(BufferBuilder out, Matrix4f at, float turn, float high, float strong) {
        float uneven = 1.0F + 0.18F * Mth.sin(turn * 3.0F + 0.7F) + 0.10F * Mth.sin(turn * 7.0F);
        out.vertex(at, 100.0F * Mth.cos(turn), high, 100.0F * Mth.sin(turn)).color(0.44F, 0.13F, 0.56F, Mth.clamp(strong * uneven, 0.0F, 1.0F)).endVertex();
    }

    @SubscribeEvent
    public static void onFog(ViewportEvent.RenderFog event) {
        if (Curtain.isRiding()) {
            event.setNearPlaneDistance(30.0F);
            event.setFarPlaneDistance(230.0F);
            event.setCanceled(true);
        }
    }

    @SubscribeEvent
    public static void onFogColour(ViewportEvent.ComputeFogColor event) {
        if (Curtain.isRiding()) {
            event.setRed(0.27F);
            event.setGreen(0.12F);
            event.setBlue(0.36F);
        }
    }
}
