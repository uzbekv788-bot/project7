package dev.kratos.client;

import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.util.Mth;

import javax.annotation.Nullable;

/** A cloud of frozen mist that creeps over the ground, grows and thins out. */
final class MistParticle extends TextureSheetParticle {
    private final float wide;

    private MistParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, SpriteSet sprites) {
        super(level, x, y, z);
        xd = dx;
        yd = dy;
        zd = dz;
        friction = 0.94F;
        gravity = 0.0F;
        hasPhysics = false;
        lifetime = 22 + random.nextInt(16);
        wide = 0.55F + random.nextFloat() * 0.75F;
        quadSize = wide * 0.5F;
        roll = oRoll = random.nextFloat() * Mth.TWO_PI;
        alpha = 0.0F;
        setSprite(sprites.get(random));
    }

    @Override
    public void tick() {
        super.tick();
        oRoll = roll;
        roll += 0.012F;
        float part = (float) age / lifetime;
        quadSize = wide * (0.5F + 0.9F * part);
        alpha = 0.62F * Math.min(1.0F, part * 6.0F) * (1.0F - part);
    }

    @Override
    protected int getLightColor(float partial) {
        int light = super.getLightColor(partial);
        return Math.max(light & 0xFFFF, 0xB0) | light & 0xFFFF0000; // it shines a little by itself
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
    }

    record Provider(SpriteSet sprites) implements ParticleProvider<SimpleParticleType> {
        @Nullable
        @Override
        public Particle createParticle(SimpleParticleType type, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            return new MistParticle(level, x, y, z, dx, dy, dz, sprites);
        }
    }
}
