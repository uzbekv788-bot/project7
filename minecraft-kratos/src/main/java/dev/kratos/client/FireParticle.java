package dev.kratos.client;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.core.particles.SimpleParticleType;

import javax.annotation.Nullable;

/** Fire that boils up and breaks into flakes: a big ball of it, or a small flame. */
final class FireParticle extends TextureSheetParticle {
    private final SpriteSet sprites;

    private FireParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, SpriteSet sprites, boolean big) {
        super(level, x, y, z);
        this.sprites = sprites;
        xd = dx;
        yd = dy + (big ? 0.03D : 0.015D);
        zd = dz;
        friction = big ? 0.90F : 0.86F;
        gravity = big ? -0.02F : -0.05F;
        hasPhysics = false;
        lifetime = big ? 13 + random.nextInt(9) : 7 + random.nextInt(7);
        quadSize = big ? 0.75F + random.nextFloat() * 0.65F : 0.10F + random.nextFloat() * 0.14F;
        roll = oRoll = random.nextFloat() * 6.28F;
        setSpriteFromAge(sprites);
    }

    @Override
    public void tick() {
        super.tick();
        oRoll = roll;
        setSpriteFromAge(sprites);
    }

    @Override
    protected int getLightColor(float partial) {
        return LightTexture.FULL_BRIGHT;
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
    }

    record Provider(SpriteSet sprites, boolean big) implements ParticleProvider<SimpleParticleType> {
        @Nullable
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            return new FireParticle(level, x, y, z, dx, dy, dz, sprites, big);
        }
    }
}
