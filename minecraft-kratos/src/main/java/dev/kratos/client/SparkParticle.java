package dev.kratos.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureManager;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

import javax.annotation.Nullable;

/** A spark of the power of the gods, white or blue: a streak of light as long as it is fast, that falls, bounces and dies. */
final class SparkParticle extends TextureSheetParticle {
    /** As bright as can be, and in its own colour in front of everything. */
    private static final ParticleRenderType LIGHT = new ParticleRenderType() {
        @Override
        public void begin(BufferBuilder builder, TextureManager textures) {
            RenderSystem.depthMask(false);
            RenderSystem.disableCull();
            RenderSystem.enableBlend();
            RenderSystem.defaultBlendFunc(); // adding light to a bright sky would leave nothing but white
            RenderSystem.setShaderTexture(0, TextureAtlas.LOCATION_PARTICLES);
            IceParticle.ready();
            builder.begin(VertexFormat.Mode.QUADS, DefaultVertexFormat.PARTICLE);
        }

        @Override
        public void end(Tesselator tesselator) {
            tesselator.end();
            RenderSystem.depthMask(true);
            RenderSystem.enableCull();
        }

        @Override
        public String toString() {
            return "KRATOS_SPARK";
        }
    };

    private final float wide;

    private SparkParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
        super(level, x, y, z);
        xd = dx;
        yd = dy;
        zd = dz;
        friction = 0.93F;
        gravity = 0.42F;
        hasPhysics = true;
        setSize(0.04F, 0.04F);
        lifetime = 8 + random.nextInt(13);
        wide = 0.020F + 0.026F * random.nextFloat();
        if (random.nextInt(5) < 2) {
            setColor(1.0F, 1.0F, 1.0F);
        } else {
            float pale = random.nextFloat() * 0.22F;
            setColor(0.08F + pale, 0.38F + pale, 1.0F);
        }
    }

    @Override
    public void tick() {
        double before = yd;
        super.tick();
        if (onGround && before < -0.05D) { // it bounces
            yd = -before * 0.45D;
            onGround = false;
        }
    }

    @Override
    public void render(VertexConsumer to, Camera camera, float partial) {
        Vec3 eye = camera.getPosition();
        Vector3f at = new Vector3f((float) (Mth.lerp(partial, xo, x) - eye.x), (float) (Mth.lerp(partial, yo, y) - eye.y), (float) (Mth.lerp(partial, zo, z) - eye.z));
        Vector3f way = new Vector3f((float) (x - xo), (float) (y - yo), (float) (z - zo));
        float fast = way.length();
        if (fast < 1.0E-3F) {
            way.set(0.0F, 1.0F, 0.0F);
        } else {
            way.div(fast);
        }
        float left = Mth.clamp((lifetime - age - partial) / 7.0F, 0.0F, 1.0F);
        float size = wide * (0.4F + 0.6F * left);
        Vector3f along = new Vector3f(way).mul(Math.max(size * 1.4F, Math.min(0.42F, fast * 1.35F)));
        Vector3f side = new Vector3f(way).cross(at);
        if (side.lengthSquared() < 1.0E-6F) {
            side.set(1.0F, 0.0F, 0.0F);
        }
        side.normalize();
        // A wide blue one, and a white one in it.
        streak(to, at, along, new Vector3f(side).mul(size * 2.6F), rCol, gCol, bCol, 0.90F * left);
        streak(to, at, new Vector3f(along).mul(0.8F), new Vector3f(side).mul(size * (rCol > 0.9F ? 1.4F : 0.8F)), 1.0F, 1.0F, 1.0F, left);
    }

    private void streak(VertexConsumer to, Vector3f at, Vector3f along, Vector3f side, float r, float g, float b, float a) {
        corner(to, at, along, side, 1, 1, getU0(), getV0(), r, g, b, a);
        corner(to, at, along, side, 1, -1, getU1(), getV0(), r, g, b, a);
        corner(to, at, along, side, -1, -1, getU1(), getV1(), r, g, b, a);
        corner(to, at, along, side, -1, 1, getU0(), getV1(), r, g, b, a);
    }

    private static void corner(VertexConsumer to, Vector3f at, Vector3f along, Vector3f side, int i, int j, float u, float v, float r, float g, float b, float a) {
        to.vertex(at.x + along.x * i + side.x * j, at.y + along.y * i + side.y * j, at.z + along.z * i + side.z * j).uv(u, v).color(r, g, b, a).uv2(LightTexture.FULL_BRIGHT).endVertex();
    }

    @Override
    public ParticleRenderType getRenderType() {
        return LIGHT;
    }

    record Provider(SpriteSet sprites) implements ParticleProvider<SimpleParticleType> {
        @Nullable
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            SparkParticle spark = new SparkParticle(level, x, y, z, dx, dy, dz);
            spark.pickSprite(sprites);
            return spark;
        }
    }
}
