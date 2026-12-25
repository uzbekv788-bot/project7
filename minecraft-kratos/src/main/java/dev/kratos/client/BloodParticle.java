package dev.kratos.client;

import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** A drop of blood. Where it falls it leaves a stain for a while. */
final class BloodParticle extends TextureSheetParticle {
    static final int RED = 0x8E0B0E;
    /** Set when the game loads its pictures. */
    static SpriteSet sprites;

    private boolean stain;
    private int landed;
    private final float wide;
    private final float turned;
    private final float above;

    BloodParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, int colour, float size) {
        super(level, x, y, z);
        xd = dx;
        yd = dy;
        zd = dz;
        gravity = 0.95F;
        friction = 0.985F;
        hasPhysics = true;
        lifetime = 60;
        setSize(0.05F, 0.05F);
        quadSize = size;
        wide = 0.10F + size * (1.8F + 2.4F * random.nextFloat());
        turned = random.nextFloat() * Mth.TWO_PI;
        above = 0.008F + 0.012F * random.nextFloat();
        float dark = 0.75F + 0.35F * random.nextFloat();
        setColor(Math.min(1.0F, (colour >> 16 & 255) / 255.0F * dark), Math.min(1.0F, (colour >> 8 & 255) / 255.0F * dark), Math.min(1.0F, (colour & 255) / 255.0F * dark));
        setSprite(sprites.get(0, 3));
    }

    @Override
    public void tick() {
        if (stain) {
            xo = x;
            yo = y;
            zo = z;
            if (++age >= lifetime) {
                remove();
            }
            return;
        }
        super.tick();
        if (onGround) {
            stain = true;
            landed = age;
            lifetime = age + 150 + random.nextInt(120);
            setSprite(sprites.get(1 + random.nextInt(3), 3));
        }
    }

    @Override
    public void render(VertexConsumer out, Camera camera, float partial) {
        if (!stain) {
            super.render(out, camera, partial);
            return;
        }
        // Flat on the ground.
        Vec3 eye = camera.getPosition();
        float size = wide * Math.min(1.0F, 0.45F + (age + partial - landed) * 0.16F);
        float fade = Math.min(1.0F, (lifetime - age - partial) / 40.0F);
        int light = getLightColor(partial);
        for (int i = 0; i < 4; i++) {
            float a = turned + i * Mth.HALF_PI;
            float u = i == 0 || i == 3 ? getU0() : getU1();
            float v = i < 2 ? getV0() : getV1();
            out.vertex(x - eye.x + Mth.cos(a) * size, y - eye.y + above, z - eye.z - Mth.sin(a) * size).uv(u, v).color(rCol, gCol, bCol, fade * 0.92F).uv2(light).endVertex();
        }
        for (int i = 3; i >= 0; i--) { // and from below, for those who look up through glass
            float a = turned + i * Mth.HALF_PI;
            float u = i == 0 || i == 3 ? getU0() : getU1();
            float v = i < 2 ? getV0() : getV1();
            out.vertex(x - eye.x + Mth.cos(a) * size, y - eye.y + above, z - eye.z - Mth.sin(a) * size).uv(u, v).color(rCol, gCol, bCol, fade * 0.92F).uv2(light).endVertex();
        }
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
    }

    static final class Provider implements ParticleProvider<SimpleParticleType> {
        Provider(SpriteSet set) {
            sprites = set;
        }

        @Nullable
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            RandomSource random = level.random;
            return new BloodParticle(level, x, y, z, dx, dy + 0.06D * random.nextDouble(), dz, RED, 0.035F + 0.05F * random.nextFloat());
        }
    }
}
