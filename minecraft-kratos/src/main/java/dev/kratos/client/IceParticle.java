package dev.kratos.client;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.kratos.KratosMod;
import dev.kratos.entity.IceOptions;
import dev.kratos.entity.Move;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.texture.TextureManager;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import javax.annotation.Nullable;

/** All the ice there is: what grows out of the ground, what flies, what flashes. Cut out of one picture (tools/make_ice.py). */
final class IceParticle extends Particle {
    private static final ResourceLocation PICTURE = new ResourceLocation(KratosMod.ID, "textures/effect/ice.png");
    private static final float WIDE = 512.0F, HIGH = 256.0F;

    /** Whoever has drawn before may have put out the light, or have forgotten what is in front of what. */
    static void ready() {
        Minecraft.getInstance().gameRenderer.lightTexture().turnOnLightLayer();
        RenderSystem.enableDepthTest();
        RenderSystem.depthFunc(515);
    }

    /** Hard ice, that hides what is behind it. */
    private static final ParticleRenderType HARD = new ParticleRenderType() {
        @Override
        public void begin(BufferBuilder builder, TextureManager textures) {
            RenderSystem.depthMask(true);
            RenderSystem.disableCull();
            RenderSystem.enableBlend();
            RenderSystem.defaultBlendFunc();
            RenderSystem.setShaderTexture(0, PICTURE);
            ready();
            builder.begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.PARTICLE);
        }

        @Override
        public void end(Tesselator tesselator) {
            tesselator.end();
            RenderSystem.enableCull();
        }

        @Override
        public String toString() {
            return "KRATOS_ICE";
        }
    };
    /** Light: it adds to what is there. */
    private static final ParticleRenderType LIGHT = new ParticleRenderType() {
        @Override
        public void begin(BufferBuilder builder, TextureManager textures) {
            RenderSystem.depthMask(false);
            RenderSystem.disableCull();
            RenderSystem.enableBlend();
            RenderSystem.blendFunc(GlStateManager.SourceFactor.SRC_ALPHA, GlStateManager.DestFactor.ONE);
            RenderSystem.setShaderTexture(0, PICTURE);
            ready();
            builder.begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.PARTICLE);
        }

        @Override
        public void end(Tesselator tesselator) {
            tesselator.end();
            RenderSystem.defaultBlendFunc();
            RenderSystem.depthMask(true);
            RenderSystem.enableCull();
        }

        @Override
        public String toString() {
            return "KRATOS_COLD_LIGHT";
        }
    };

    private final IceOptions what;
    private int delay;
    private final int shape;
    private final Quaternionf turn = new Quaternionf();
    private final Vector3f axis;
    private float spin;
    private Vec3 eye = Vec3.ZERO;
    private VertexConsumer out;
    private int glow;

    private IceParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, IceOptions what) {
        super(level, x, y, z);
        this.what = what;
        xd = dx;
        yd = dy;
        zd = dz;
        delay = what.delay();
        shape = random.nextInt(3);
        axis = new Vector3f(random.nextFloat() - 0.5F, random.nextFloat() - 0.5F, random.nextFloat() - 0.5F).normalize();
        spin = 0.15F + 0.4F * random.nextFloat();
        hasPhysics = what.kind() == IceOptions.SPLINTER;
        gravity = what.kind() == IceOptions.SPLINTER ? 0.9F : 0.0F;
        friction = what.kind() == IceOptions.SPLINTER ? 0.97F : 1.0F;
        lifetime = switch (what.kind()) {
            case IceOptions.RIME -> 34 + random.nextInt(18);
            case IceOptions.CRYSTAL -> 34 + random.nextInt(14);
            case IceOptions.BLADE -> 17;
            case IceOptions.RING -> 11;
            case IceOptions.SPLINTER -> 22 + random.nextInt(16);
            case IceOptions.COLUMN -> 13;
            default -> 7;
        };
        setSize(0.1F, 0.1F);
        if (what.kind() == IceOptions.SPLINTER) {
            turn.rotateAxis(random.nextFloat() * 6.0F, axis);
        }
    }

    @Override
    public void tick() {
        if (delay > 0) {
            delay--;
            return;
        }
        boolean flew = !onGround;
        super.tick();
        turn.premul(new Quaternionf().rotationAxis(spin, axis));
        if (onGround && flew) {
            spin *= 0.2F;
        }
        if (age == lifetime - 9 && (what.kind() == IceOptions.RIME || what.kind() == IceOptions.CRYSTAL) && random.nextInt(3) == 0) {
            level.addParticle(net.minecraft.core.particles.ParticleTypes.SNOWFLAKE, x, y + what.size() * 0.5D, z, random.nextGaussian() * 0.02D, 0.01D, random.nextGaussian() * 0.02D);
        }
    }

    @Override
    public void render(VertexConsumer to, Camera camera, float partial) {
        if (delay > 0) {
            return;
        }
        eye = camera.getPosition();
        out = to;
        Vector3f at = new Vector3f((float) (Mth.lerp(partial, xo, x) - eye.x), (float) (Mth.lerp(partial, yo, y) - eye.y), (float) (Mth.lerp(partial, zo, z) - eye.z));
        float time = age + partial;
        float left = Mth.clamp((lifetime - time) / 9.0F, 0.0F, 1.0F);
        int light = getLightColor(partial);
        switch (what.kind()) {
            case IceOptions.RIME -> {
                glow = brighter(light, 12);
                rime(at, grown(time, 5.0F) * Move.smooth(left));
            }
            case IceOptions.CRYSTAL -> {
                glow = brighter(light, 11);
                float grown = grown(time, 3.5F) * Move.smooth(left * 1.4F);
                crystal(at, what.size() * grown, what.tilt(), what.yaw());
                for (int i = 0; i < 3; i++) {
                    float to2 = what.yaw() + 90.0F + i * 125.0F + shape * 40.0F;
                    crystal(at, what.size() * (0.42F + 0.12F * i) * grown, 28.0F + 9.0F * i, to2);
                }
            }
            case IceOptions.SPLINTER -> {
                glow = brighter(light, 9);
                splinter(at, what.size() * Move.smooth(left * 2.0F), partial);
            }
            case IceOptions.BLADE -> {
                glow = LightTexture.FULL_BRIGHT;
                blade(at, time);
            }
            case IceOptions.RING -> {
                glow = LightTexture.FULL_BRIGHT;
                ring(at, time);
            }
            case IceOptions.COLUMN -> {
                glow = LightTexture.FULL_BRIGHT;
                column(at, time);
            }
            default -> {
                glow = LightTexture.FULL_BRIGHT;
                float part = time / lifetime;
                flash(at, what.size() * (0.45F + 0.75F * Mth.sqrt(part)), 0.75F * (1.0F - part) * (1.0F - part), camera.rotation());
            }
        }
    }

    private static int brighter(int light, int least) {
        return LightTexture.pack(Math.max(LightTexture.block(light), least), LightTexture.sky(light));
    }

    /** Shoots up, a little too far, and settles. */
    private static float grown(float time, float ticks) {
        float p = Mth.clamp(time / ticks, 0.0F, 1.0F);
        return p >= 1.0F ? 1.0F : 1.0F + 2.4F * (float) Math.pow(p - 1.0F, 3.0D) + 1.4F * (p - 1.0F) * (p - 1.0F);
    }

    /** Upwards, but leaning so far that way. */
    private static Vector3f leaning(float tilt, float yaw) {
        float a = tilt * Mth.DEG_TO_RAD;
        float b = yaw * Mth.DEG_TO_RAD;
        return new Vector3f(-Mth.sin(b) * Mth.sin(a), Mth.cos(a), Mth.cos(b) * Mth.sin(a));
    }

    private void corner(Vector3f p, float u, float v, float r, float g, float b, float a) {
        out.vertex(p.x, p.y, p.z).uv(u / WIDE, v / HIGH).color(Mth.clamp(r, 0.0F, 1.0F), Mth.clamp(g, 0.0F, 1.0F), Mth.clamp(b, 0.0F, 1.0F), Mth.clamp(a, 0.0F, 1.0F)).uv2(glow).endVertex();
    }

    private void quad(Vector3f a, Vector3f b, Vector3f c, Vector3f d, float u0, float v0, float u1, float v1, float shade, float alpha) {
        corner(a, u0, v1, shade, shade, shade, alpha);
        corner(b, u1, v1, shade, shade, shade, alpha);
        corner(c, u1, v0, shade, shade, shade, alpha);
        corner(d, u0, v0, shade, shade, shade, alpha);
    }

    private static Vector3f plus(Vector3f at, Vector3f a, float s, Vector3f b, float t) {
        return new Vector3f(at.x + a.x * s + b.x * t, at.y + a.y * s + b.y * t, at.z + a.z * s + b.z * t);
    }

    private void rime(Vector3f at, float grown) {
        if (grown <= 0.01F) {
            return;
        }
        Vector3f up = leaning(what.tilt(), what.yaw());
        float high = what.size() * grown;
        float wide = what.size() * (0.55F + 0.45F * grown) * 0.52F;
        for (int k = 0; k < 3; k++) {
            float b = (what.yaw() + 90.0F + k * 60.0F) * Mth.DEG_TO_RAD;
            Vector3f side = new Vector3f(-Mth.sin(b), 0.0F, Mth.cos(b));
            float u = 128.0F * ((shape + k) % 3);
            quad(plus(at, side, -wide, up, -0.04F), plus(at, side, wide, up, -0.04F), plus(at, side, wide, up, high), plus(at, side, -wide, up, high), u + 1.0F, 1.0F, u + 127.0F, 127.0F, 1.0F - 0.05F * k, 1.0F);
        }
    }

    /** Six sides and a point. */
    private void crystal(Vector3f at, float high, float tilt, float yaw) {
        if (high <= 0.02F) {
            return;
        }
        Vector3f up = leaning(tilt, yaw);
        Vector3f x = new Vector3f(up).cross(Math.abs(up.x) > 0.8F ? new Vector3f(0.0F, 0.0F, 1.0F) : new Vector3f(1.0F, 0.0F, 0.0F)).normalize();
        Vector3f z = new Vector3f(up).cross(x);
        float wide = high * 0.135F;
        Vector3f tip = plus(at, up, high, up, 0.0F);
        for (int k = 0; k < 6; k++) {
            float a = k * Mth.PI / 3.0F, b = a + Mth.PI / 3.0F;
            Vector3f low0 = plus(plus(at, up, -0.12F, up, 0.0F), x, Mth.cos(a) * wide * 0.8F, z, Mth.sin(a) * wide * 0.8F);
            Vector3f low1 = plus(plus(at, up, -0.12F, up, 0.0F), x, Mth.cos(b) * wide * 0.8F, z, Mth.sin(b) * wide * 0.8F);
            Vector3f mid0 = plus(plus(at, up, high * 0.62F, up, 0.0F), x, Mth.cos(a) * wide, z, Mth.sin(a) * wide);
            Vector3f mid1 = plus(plus(at, up, high * 0.62F, up, 0.0F), x, Mth.cos(b) * wide, z, Mth.sin(b) * wide);
            float shade = 0.74F + 0.26F * Mth.cos(a + 0.7F);
            float u = 386.0F + 20.0F * k;
            quad(low0, low1, mid1, mid0, u, 46.0F, u + 20.0F, 126.0F, shade, 0.93F);
            quad(mid0, mid1, tip, tip, u, 2.0F, u + 20.0F, 46.0F, Math.min(1.0F, shade + 0.14F), 0.96F);
        }
    }

    private void splinter(Vector3f at, float size, float partial) {
        Quaternionf now = new Quaternionf().rotationAxis(spin * (partial - 1.0F), axis).mul(turn);
        Vector3f up = new Vector3f(0.0F, 1.0F, 0.0F).rotate(now), x = new Vector3f(1.0F, 0.0F, 0.0F).rotate(now), z = new Vector3f(0.0F, 0.0F, 1.0F).rotate(now);
        for (int half = -1; half <= 1; half += 2) {
            Vector3f tip = plus(at, up, half * size, up, 0.0F);
            for (int k = 0; k < 4; k++) {
                float a = k * Mth.HALF_PI, b = a + Mth.HALF_PI;
                Vector3f p = plus(at, x, Mth.cos(a) * size * 0.3F, z, Mth.sin(a) * size * 0.3F), q = plus(at, x, Mth.cos(b) * size * 0.3F, z, Mth.sin(b) * size * 0.3F);
                float u = 390.0F + 26.0F * k;
                quad(p, q, tip, tip, u, 4.0F, u + 24.0F, 70.0F, 0.78F + 0.22F * Mth.cos(a + half), 0.94F);
            }
        }
    }

    /** A crescent as wide as a gate, hollow behind, sharp in front. */
    private void blade(Vector3f at, float time) {
        float in = Move.smooth(time / 2.0F), gone = Move.smooth((time - lifetime + 6.0F) / 6.0F);
        float yaw = what.yaw() * Mth.DEG_TO_RAD, tilt = what.tilt() * Mth.DEG_TO_RAD;
        Vector3f ahead = new Vector3f(-Mth.sin(yaw), 0.0F, Mth.cos(yaw));
        Vector3f right = new Vector3f(-Mth.cos(yaw), 0.0F, -Mth.sin(yaw));
        Vector3f up = new Vector3f(0.0F, 1.0F, 0.0F);
        Vector3f side = plus(new Vector3f(), right, Mth.cos(tilt), up, Mth.sin(tilt));
        Vector3f across = plus(new Vector3f(), right, -Mth.sin(tilt), up, Mth.cos(tilt));
        float size = what.size() * (0.55F + 0.45F * in) * (1.0F + 0.10F * gone);
        float alpha = in * (1.0F - gone);
        int pieces = 18;
        for (int layer = 0; layer < 5; layer++) {
            float lift = (layer - 2) * 0.075F * size;
            float thick = layer == 2 ? 1.0F : Math.abs(layer - 2) == 1 ? 0.72F : 0.42F;
            Vector3f lastIn = null, lastOut = null;
            for (int i = 0; i <= pieces; i++) {
                float a = Mth.lerp((float) i / pieces, -1.28F, 1.28F);
                Vector3f outer = plus(plus(at, ahead, (Mth.cos(a) - 0.62F) * size, side, Mth.sin(a) * size), across, lift * 0.25F, across, 0.0F);
                float deep = 0.46F * size * Mth.cos(a * 1.1F) * thick;
                Vector3f inner = plus(plus(at, ahead, (Mth.cos(a) - 0.62F) * size - deep, side, Mth.sin(a) * size * (1.0F - 0.10F * thick)), across, lift, across, 0.0F);
                if (lastIn != null) {
                    float u0 = 2.0F + 252.0F * (i - 1) / pieces, u1 = 2.0F + 252.0F * i / pieces;
                    corner(lastIn, u0, 130.0F, 1, 1, 1, alpha * thick);
                    corner(lastOut, u0, 190.0F, 1, 1, 1, alpha * thick);
                    corner(outer, u1, 190.0F, 1, 1, 1, alpha * thick);
                    corner(inner, u1, 130.0F, 1, 1, 1, alpha * thick);
                }
                lastIn = inner;
                lastOut = outer;
            }
        }
    }

    /** A wave that runs over the ground to all sides, with a low wall of light. A tilt of 90 stands for a thin one in the air. */
    private void ring(Vector3f at, float time) {
        float part = Mth.clamp(time / lifetime, 0.0F, 1.0F);
        float far = what.size() * (1.0F - (1.0F - part) * (1.0F - part));
        float alpha = (1.0F - part) * (1.0F - part * 0.4F);
        float wall = (what.tilt() > 45.0F ? 0.10F : 0.75F) * (1.0F - 0.5F * part);
        int pieces = 40;
        for (int i = 0; i < pieces; i++) {
            float a = i * Mth.TWO_PI / pieces, b = (i + 1) * Mth.TWO_PI / pieces;
            Vector3f p = new Vector3f(Mth.cos(a), 0.0F, Mth.sin(a)), q = new Vector3f(Mth.cos(b), 0.0F, Mth.sin(b));
            Vector3f up = new Vector3f(0.0F, 1.0F, 0.0F);
            float u0 = 256.0F + 255.0F * ((i * 4) % pieces) / pieces, u1 = u0 + 255.0F * 4.0F / pieces;
            float in = Math.max(0.0F, far - 0.55F * what.size() * (0.35F + 0.4F * part));
            corner(plus(at, p, in, up, 0.04F), u0, 130.0F, 1, 1, 1, alpha);
            corner(plus(at, p, far, up, 0.04F), u0, 190.0F, 1, 1, 1, alpha);
            corner(plus(at, q, far, up, 0.04F), u1, 190.0F, 1, 1, 1, alpha);
            corner(plus(at, q, in, up, 0.04F), u1, 130.0F, 1, 1, 1, alpha);
            corner(plus(at, p, far * 1.04F, up, wall), u0, 130.0F, 1, 1, 1, alpha * 0.8F);
            corner(plus(at, p, far, up, 0.0F), u0, 188.0F, 1, 1, 1, alpha * 0.8F);
            corner(plus(at, q, far, up, 0.0F), u1, 188.0F, 1, 1, 1, alpha * 0.8F);
            corner(plus(at, q, far * 1.04F, up, wall), u1, 130.0F, 1, 1, 1, alpha * 0.8F);
        }
    }

    private void column(Vector3f at, float time) {
        float part = Mth.clamp(time / lifetime, 0.0F, 1.0F);
        float alpha = 0.42F * Move.smooth(time / 1.5F) * (1.0F - part) * (1.0F - part);
        float wide = Math.min(0.9F, 0.25F + what.size() * 0.055F) * (1.0F - 0.6F * part);
        Vector3f up = new Vector3f(0.0F, 1.0F, 0.0F);
        for (int k = 0; k < 4; k++) {
            float b = (what.yaw() + k * 45.0F) * Mth.DEG_TO_RAD;
            Vector3f side = new Vector3f(-Mth.sin(b), 0.0F, Mth.cos(b));
            Vector3f top = plus(at, up, what.size(), up, 0.0F);
            corner(plus(at, side, -wide, up, 0.0F), 66.0F, 254.0F, 1, 1, 1, alpha);
            corner(plus(at, side, wide, up, 0.0F), 190.0F, 254.0F, 1, 1, 1, alpha);
            corner(plus(top, side, wide * 1.3F, up, 0.0F), 190.0F, 194.0F, 1, 1, 1, 0.0F);
            corner(plus(top, side, -wide * 1.3F, up, 0.0F), 66.0F, 194.0F, 1, 1, 1, 0.0F);
        }
    }

    private void flash(Vector3f at, float size, float alpha, Quaternionf camera) {
        Vector3f x = new Vector3f(1.0F, 0.0F, 0.0F).rotate(camera), y = new Vector3f(0.0F, 1.0F, 0.0F).rotate(camera);
        corner(plus(at, x, -size, y, -size), 1.0F, 255.0F, 1, 1, 1, alpha);
        corner(plus(at, x, size, y, -size), 63.0F, 255.0F, 1, 1, 1, alpha);
        corner(plus(at, x, size, y, size), 63.0F, 193.0F, 1, 1, 1, alpha);
        corner(plus(at, x, -size, y, size), 1.0F, 193.0F, 1, 1, 1, alpha);
    }

    @Override
    public ParticleRenderType getRenderType() {
        return what.kind() == IceOptions.RIME || what.kind() == IceOptions.CRYSTAL || what.kind() == IceOptions.SPLINTER ? HARD : LIGHT;
    }

    @Override
    public boolean shouldCull() {
        return false;
    }

    record Provider() implements ParticleProvider<IceOptions> {
        @Nullable
        @Override
        public Particle createParticle(IceOptions options, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            return new IceParticle(level, x, y, z, dx, dy, dz, options);
        }
    }
}
