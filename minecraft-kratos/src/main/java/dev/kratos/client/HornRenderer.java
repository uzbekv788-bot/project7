package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import dev.kratos.KratosMod;
import dev.kratos.rite.StuckHorn;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Vector3f;

/** A real horn, round and bent. Its skin is drawn by tools/make_horn.py: once round it from left to right, from the point to the bell from top to bottom. */
final class HornRenderer extends EntityRenderer<StuckHorn> {
    private static final ResourceLocation SKIN = new ResourceLocation(KratosMod.ID, "textures/entity/horn.png");
    private static final int ALONG = 44, ROUND = 18;
    private boolean fine;

    HornRenderer(EntityRendererProvider.Context context) {
        super(context);
        shadowRadius = 0.22F;
    }

    @Override
    public ResourceLocation getTextureLocation(StuckHorn horn) {
        return SKIN;
    }

    /** The line it is bent along; its point is below the ground. */
    private static Vector3f line(float t) {
        return new Vector3f(0.46F * t * t * (1.15F - 0.15F * t) - 0.04F, -0.20F + 1.12F * t - 0.20F * t * t * t, 0.0F);
    }

    private static float thick(float t) {
        float band = Math.max(ring(t, 0.235F, 0.285F), Math.max(ring(t, 0.60F, 0.665F), ring(t, 0.93F, 1.0F)));
        return 0.012F + 0.135F * (float) Math.pow(t, 1.25D) + 0.035F * bell(t) + 0.011F * band;
    }

    private static float bell(float t) { // the bell opens
        float p = Mth.clamp((t - 0.86F) / 0.14F, 0.0F, 1.0F);
        return p * p;
    }

    private static float ring(float t, float from, float to) {
        return t >= from && t <= to ? 1.0F : 0.0F;
    }

    @Override
    public void render(StuckHorn horn, float yaw, float partial, PoseStack pose, MultiBufferSource buffers, int light) {
        if (!fine) {
            fine = true;
            Minecraft.getInstance().getTextureManager().register(SKIN, new Leviathan.Fine(SKIN));
        }
        float now = horn.tickCount + partial;
        pose.pushPose();
        float comes = Mth.clamp(now / 16.0F, 0.0F, 1.0F);
        pose.translate(0.0F, -1.15F * (1.0F - comes) * (1.0F - comes), 0.0F); // out of the ground
        pose.mulPose(Axis.YP.rotationDegrees(-horn.getYRot()));
        pose.mulPose(Axis.ZP.rotationDegrees(9.0F + 7.0F * Mth.sin(now * 1.7F) * (float) Math.exp(-now * 0.09F))); // it still trembles
        pose.scale(1.12F, 1.12F, 1.12F);
        int bright = LightTexture.pack(Math.max(LightTexture.block(light), 8), LightTexture.sky(light));
        VertexConsumer out = buffers.getBuffer(RenderType.entityCutoutNoCull(SKIN));
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        for (int i = 0; i < ALONG; i++) {
            for (int k = 0; k < ROUND; k++) {
                float a = i / (float) ALONG, b = (i + 1.0F) / ALONG, u = k / (float) ROUND, w = (k + 1.0F) / ROUND;
                put(out, m, n, a, u, false, bright);
                put(out, m, n, a, w, false, bright);
                put(out, m, n, b, w, false, bright);
                put(out, m, n, b, u, false, bright);
                if (a >= 0.50F) { // and one looks into it
                    put(out, m, n, a, u, true, bright);
                    put(out, m, n, b, u, true, bright);
                    put(out, m, n, b, w, true, bright);
                    put(out, m, n, a, w, true, bright);
                }
            }
        }
        for (int i = 0; i < 2; i++) {
            Smithy.glow(pose, buffers, new Vector3f(0.04F + 0.18F * i, 0.30F + 0.36F * i, 0.0F), new org.joml.Quaternionf(Axis.ZP.rotationDegrees(0.0F)).mul(turned(pose)), 0.9F, 0.20F + 0.06F * Mth.sin(now * 0.12F + i), true);
        }
        pose.popPose();
        super.render(horn, yaw, partial, pose, buffers, light);
    }

    /** What turns a flat light to whoever looks, although the horn itself is turned. */
    private org.joml.Quaternionf turned(PoseStack pose) {
        return pose.last().normal().getNormalizedRotation(new org.joml.Quaternionf()).conjugate().mul(entityRenderDispatcher.cameraOrientation());
    }

    private static void put(VertexConsumer out, Matrix4f m, Matrix3f n, float t, float u, boolean inside, int light) {
        Vector3f along = line(Math.min(1.0F, t + 0.01F)).sub(line(Math.max(0.0F, t - 0.01F))).normalize();
        Vector3f side = new Vector3f(0.0F, 0.0F, 1.0F), up = new Vector3f(side).cross(along).normalize();
        double a = u * Math.PI * 2.0D;
        Vector3f way = new Vector3f(side).mul((float) Math.sin(a)).add(new Vector3f(up).mul((float) Math.cos(a)));
        Vector3f at = new Vector3f(way).mul(thick(t) - (inside ? 0.022F : 0.0F)).add(line(t));
        if (inside) {
            way.negate();
        }
        int c = inside ? (int) (150.0F * Mth.clamp((t - 0.76F) / 0.24F, 0.06F, 1.0F)) : 255;
        out.vertex(m, at.x, at.y, at.z).color(c, c, c, 255).uv(u, t).overlayCoords(OverlayTexture.NO_OVERLAY).uv2(light).normal(n, way.x, way.y, way.z).endVertex();
    }
}
