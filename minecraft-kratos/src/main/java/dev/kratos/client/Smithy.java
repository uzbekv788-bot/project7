package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.kratos.KratosMod;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.Sheets;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.model.BakedModel;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.List;

/** Draws a blade, a chain link by link, and the fire. All of it in blocks, measured from the feet of whoever wields them. */
final class Smithy {
    static final ResourceLocation LINK = new ResourceLocation(KratosMod.ID, "item/chain_link");
    private static final RenderType RIBBON = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/fire_ribbon.png"));
    private static final RenderType HOT = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/fire_ribbon_hot.png"));
    private static final RenderType GLOW = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/glow.png"));
    private static final RenderType RING = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/fire_ring.png"));
    private static final RenderType FROST = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/frost_ribbon.png"));
    private static final RenderType RIME = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/rime_ribbon.png"));
    private static final RenderType FROST_GLOW = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/frost_glow.png"));
    private static final RenderType FROST_RING = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/frost_ring.png"));
    /** White, to be coloured. */
    private static final RenderType LIGHT_GLOW = RenderType.entityTranslucentEmissive(new ResourceLocation(KratosMod.ID, "textures/effect/light_glow.png"));
    /** From his hand to the head of the axe, as tools/leviathan.py has made it. */
    static final float AXE_HEAD = 18.7F / 16.0F;
    /** From his fist to the ring at the end of the handle, as tools/blades.py has made it. */
    private static final float RING_AT = -3.55F / 16.0F;
    /** One link is fourteen sixteenths long before it is made smaller; the next one hangs in its eye. */
    private static final float LINK_SIZE = 0.100F;
    private static final float PITCH = LINK_SIZE * 8.4F / 16.0F;
    private static final RandomSource RANDOM = RandomSource.create(42L);

    private Smithy() {
    }

    private static List<BakedQuad> quads(ResourceLocation model) {
        BakedModel baked = Minecraft.getInstance().getModelManager().getModel(model);
        RANDOM.setSeed(42L);
        return baked.getQuads(null, null, RANDOM);
    }

    private static int light(Vec3 origin, Vector3f at) {
        Minecraft minecraft = Minecraft.getInstance();
        return net.minecraft.client.renderer.LevelRenderer.getLightColor(minecraft.level, net.minecraft.core.BlockPos.containing(origin.x + at.x, origin.y + at.y + 0.1D, origin.z + at.z));
    }

    /** With the handle at that place. */
    static void blade(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f at, Quaternionf turn, float heat) {
        blade(pose, buffers, origin, at, turn, 1.0F, heat);
    }

    /** Smaller than they are, while they hang on his back. */
    static void blade(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f at, Quaternionf turn, float size, float heat) {
        pose.pushPose();
        pose.translate(at.x, at.y, at.z);
        pose.mulPose(turn);
        pose.scale(size, size, size);
        int light = light(origin, at);
        Chaos.render(pose, buffers, LightTexture.pack(Math.max(LightTexture.block(light), (int) (4 + 9 * heat)), LightTexture.sky(light)), heat);
        pose.popPose();
    }

    /** The Leviathan Axe with the hand at that place. Its edge looks to -x of the turn, its haft along y. */
    static void axe(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f at, Quaternionf turn, float cold, float ice) {
        axe(pose, buffers, origin, at, turn, 1.0F, cold, ice);
    }

    /** It is smaller, too, while it hangs on his back. */
    static void axe(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f at, Quaternionf turn, float size, float cold, float ice) {
        pose.pushPose();
        pose.translate(at.x, at.y, at.z);
        pose.mulPose(turn);
        pose.scale(size, size, size);
        int light = light(origin, at);
        Leviathan.render(pose, buffers, LightTexture.pack(Math.max(LightTexture.block(light), 4), LightTexture.sky(light)), cold, ice);
        pose.popPose();
    }

    /** The Blade of Olympus with the hand at that place: its edges look to both sides of x, its blade along y. */
    static void sword(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f at, Quaternionf turn, float size, float bright) {
        pose.pushPose();
        pose.translate(at.x, at.y, at.z);
        pose.mulPose(turn);
        pose.scale(size, size, size);
        int light = light(origin, at);
        Olympus.render(pose, buffers, LightTexture.pack(Math.max(LightTexture.block(light), 9), LightTexture.sky(light)), bright);
        pose.popPose();
    }

    /** Where the chain is fastened to a blade that is held like that. */
    static Vector3f pommel(Vector3f at, Quaternionf turn) {
        return new Vector3f(0.0F, RING_AT, 0.0F).rotate(turn).add(at);
    }

    /**
     * A chain along a line of points. The links are counted from its far end, so they do not slide along the blade when the
     * chain runs out. They glow where they have been in the fire.
     */
    static void chain(PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f[] line, float heat, float size) {
        VertexConsumer out = buffers.getBuffer(Sheets.cutoutBlockSheet());
        List<BakedQuad> quads = quads(LINK);
        float pitch = PITCH * size;
        float rest = 0.0F;
        int number = 0;
        int light = 0;
        Vector3f way = new Vector3f();
        Vector3f at = new Vector3f();
        for (int i = line.length - 1; i > 0; i--) {
            way.set(line[i - 1]).sub(line[i]);
            float length = way.length();
            if (length < 1.0E-5F) {
                continue;
            }
            way.div(length);
            while (rest <= length && number < 400) {
                at.set(way).mul(rest).add(line[i]);
                if (number % 6 == 0) {
                    light = light(origin, at);
                }
                float hot = heat * Math.max(0.0F, 1.0F - number * pitch / 2.2F);
                link(pose, out, quads, at, way, null, number, size, hot, light);
                rest += pitch;
                number++;
            }
            rest -= length;
        }
    }

    private static void link(PoseStack pose, VertexConsumer out, List<BakedQuad> quads, Vector3f at, Vector3f way, Vector3f up, int number, float size, float hot, int light) {
        pose.pushPose();
        pose.translate(at.x, at.y, at.z);
        pose.mulPose(up == null ? new Quaternionf().rotationTo(0.0F, 1.0F, 0.0F, way.x, way.y, way.z) : frame(way, up));
        pose.mulPose(com.mojang.math.Axis.YP.rotation(up == null ? number % 2 * Mth.HALF_PI + 0.4F : number % 2 == 0 ? 0.0F : Mth.HALF_PI));
        float scale = LINK_SIZE * size;
        pose.scale(scale, scale, scale);
        pose.translate(-0.5F, -0.5F, -0.5F);
        if (hot > 0.05F) {
            light = LightTexture.pack(Math.max(LightTexture.block(light), (int) (15 * hot)), LightTexture.sky(light));
        }
        for (BakedQuad quad : quads) {
            out.putBulkData(pose.last(), quad, 1.0F, 1.0F - 0.38F * hot, 1.0F - 0.68F * hot, light, OverlayTexture.NO_OVERLAY);
        }
        pose.popPose();
    }

    /** Turns y along the way and z as far up as that allows. */
    private static Quaternionf frame(Vector3f way, Vector3f up) {
        Vector3f x = new Vector3f(way).cross(up).normalize();
        Vector3f z = new Vector3f(x).cross(way).normalize();
        return new Quaternionf().setFromNormalized(new Matrix3f(x, way, z));
    }

    /** The chain he has worn on his forearms ever since the blades were burnt to them. Fewer turns while it is out. */
    static void wraps(PoseStack pose, MultiBufferSource buffers, Matrix4f forearm, float turns, int light) {
        VertexConsumer out = buffers.getBuffer(Sheets.cutoutBlockSheet());
        List<BakedQuad> quads = quads(LINK);
        float size = 0.95F;
        float pitch = PITCH * size * 16.0F; // in pixels of the arm
        Vector3f at = new Vector3f();
        Vector3f next = new Vector3f();
        Vector3f axis = new Vector3f();
        float angle = 0.6F;
        for (int number = 0; angle < turns * Mth.TWO_PI && number < 160; number++) {
            float radius = spiral(angle, turns, at);
            float step = pitch / radius;
            spiral(angle + step, turns, next);
            axis.set(0.0F, at.y, 0.0F).mulPosition(forearm);
            Vector3f a = new Vector3f(at).mulPosition(forearm);
            Vector3f b = new Vector3f(next).mulPosition(forearm);
            link(pose, out, quads, a, b.sub(a).normalize(), new Vector3f(a).sub(axis).normalize(), number, size, 0.0F, light);
            angle += step;
        }
    }

    /** From the wrist up to the elbow. Gives back the radius in pixels, the place is in blocks. */
    private static float spiral(float angle, float turns, Vector3f out) {
        float y = 4.35F - 3.55F * angle / (Mth.TWO_PI * 3.0F);
        float radius = Mth.lerp(Mth.clamp((y - 0.4F) / 4.2F, 0.0F, 1.0F), 2.02F, 1.60F) + 0.10F;
        out.set(Mth.sin(angle) * radius / 16.0F, (y + 0.16F * Mth.sin(angle * 1.7F)) / 16.0F, -Mth.cos(angle) * radius / 16.0F);
        return radius;
    }

    // ------------------------------------------------------------------ fire

    /** One piece of the ribbon a blade draws behind it. It glows by itself and can be seen from both sides. */
    static void ribbon(PoseStack pose, MultiBufferSource buffers, Vector3f in0, Vector3f out0, float age0, Vector3f in1, Vector3f out1, float age1, float strength, boolean hot) {
        ribbon(pose, buffers.getBuffer(hot ? HOT : RIBBON), in0, out0, age0, in1, out1, age1, strength);
    }

    /** The same out of frost: blue light, or white powder. */
    static void frost(PoseStack pose, MultiBufferSource buffers, Vector3f in0, Vector3f out0, float age0, Vector3f in1, Vector3f out1, float age1, float strength, boolean blue) {
        ribbon(pose, buffers.getBuffer(blue ? FROST : RIME), in0, out0, age0, in1, out1, age1, strength);
    }

    private static void ribbon(PoseStack pose, VertexConsumer to, Vector3f in0, Vector3f out0, float age0, Vector3f in1, Vector3f out1, float age1, float strength) {
        int c = (int) (255 * Mth.clamp(strength, 0.0F, 1.0F));
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        for (int corner = 0; corner < 4; corner++) {
                Vector3f p = corner == 0 ? in0 : corner == 1 ? out0 : corner == 2 ? out1 : in1;
                to.vertex(m, p.x, p.y, p.z).color(255, 255, 255, c).uv(corner < 2 ? age0 : age1, corner == 1 || corner == 2 ? 1.0F : 0.0F)
                        .overlayCoords(OverlayTexture.NO_OVERLAY).uv2(LightTexture.FULL_BRIGHT).normal(n, 0.0F, 1.0F, 0.0F).endVertex();
        }
    }

    /** The light round a blade that burns, always turned to whoever looks. */
    static void glow(PoseStack pose, MultiBufferSource buffers, Vector3f at, Quaternionf camera, float size, float strength) {
        glow(pose, buffers, at, camera, size, strength, false);
    }

    /** In any colour. */
    static void glow(PoseStack pose, MultiBufferSource buffers, Vector3f at, Quaternionf camera, float size, float strength, float r, float g, float b) {
        glow(pose, buffers.getBuffer(LIGHT_GLOW), at, camera, size, strength, r, g, b);
    }

    static void glow(PoseStack pose, MultiBufferSource buffers, Vector3f at, Quaternionf camera, float size, float strength, boolean cold) {
        glow(pose, buffers.getBuffer(cold ? FROST_GLOW : GLOW), at, camera, size, strength, 1.0F, 1.0F, 1.0F);
    }

    /** A jagged line of light, white with a blue edge, always turned to whoever looks. */
    static void lightning(PoseStack pose, MultiBufferSource buffers, Vector3f[] line, Vector3f eye, float wide, float strength) {
        VertexConsumer to = buffers.getBuffer(LIGHT_GLOW);
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        for (int pass = 0; pass < 2; pass++) {
            float size = pass == 0 ? wide * 3.2F : wide;
            int c = (int) (255 * Mth.clamp(strength * (pass == 0 ? 0.55F : 1.0F), 0.0F, 1.0F));
            int r = pass == 0 ? 70 : 255;
            int g = pass == 0 ? 150 : 255;
            for (int i = 0; i + 1 < line.length; i++) {
                Vector3f way = new Vector3f(line[i + 1]).sub(line[i]);
                Vector3f side = new Vector3f(way).cross(eye);
                if (side.lengthSquared() < 1.0E-8F) {
                    continue;
                }
                side.normalize().mul(size * (1.0F - 0.55F * i / line.length));
                Vector3f a = new Vector3f(line[i]).sub(new Vector3f(way).mul(0.08F));
                Vector3f b = new Vector3f(line[i + 1]).add(new Vector3f(way).mul(0.08F));
                for (int corner = 0; corner < 4; corner++) {
                    boolean left = corner == 0 || corner == 3;
                    Vector3f p = new Vector3f(corner < 2 ? a : b).add(new Vector3f(side).mul(left ? 1.0F : -1.0F));
                    to.vertex(m, p.x, p.y, p.z).color(r, g, 255, c).uv(left ? 0.0F : 1.0F, 0.5F).overlayCoords(OverlayTexture.NO_OVERLAY).uv2(LightTexture.FULL_BRIGHT).normal(n, 0.0F, 1.0F, 0.0F).endVertex();
                }
            }
        }
    }

    private static void glow(PoseStack pose, VertexConsumer to, Vector3f at, Quaternionf camera, float size, float strength, float r, float g, float b) {
        int c = (int) (255 * Mth.clamp(strength, 0.0F, 1.0F));
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        for (int corner = 0; corner < 4; corner++) {
            float u = corner == 0 || corner == 3 ? 0.0F : 1.0F;
            float v = corner < 2 ? 0.0F : 1.0F;
            Vector3f p = new Vector3f((u - 0.5F) * size, (0.5F - v) * size, 0.0F).rotate(camera).add(at);
            to.vertex(m, p.x, p.y, p.z).color((int) (255 * r), (int) (255 * g), (int) (255 * b), c).uv(u, v).overlayCoords(OverlayTexture.NO_OVERLAY).uv2(LightTexture.FULL_BRIGHT).normal(n, 0.0F, 1.0F, 0.0F).endVertex();
        }
    }

    /** The fire that runs over the ground. */
    static void ring(PoseStack pose, MultiBufferSource buffers, Vector3f middle, float radius, float turn, float strength, boolean cold) {
        VertexConsumer to = buffers.getBuffer(cold ? FROST_RING : RING);
        int c = (int) (255 * Mth.clamp(strength, 0.0F, 1.0F));
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        for (int corner = 0; corner < 4; corner++) {
                float u = corner == 0 || corner == 3 ? 0.0F : 1.0F;
                float v = corner < 2 ? 0.0F : 1.0F;
                float x = (u * 2.0F - 1.0F) * radius;
                float z = (v * 2.0F - 1.0F) * radius;
                to.vertex(m, middle.x + x * Mth.cos(turn) - z * Mth.sin(turn), middle.y, middle.z + x * Mth.sin(turn) + z * Mth.cos(turn)).color(255, 255, 255, c).uv(u, v)
                        .overlayCoords(OverlayTexture.NO_OVERLAY).uv2(LightTexture.FULL_BRIGHT).normal(n, 0.0F, 1.0F, 0.0F).endVertex();
        }
    }
}
