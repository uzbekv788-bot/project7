package dev.kratos.client;

import dev.kratos.entity.SoulOptions;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.SpriteSet;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/** Hangs in the air for a moment, then flies to him faster and faster. */
final class SoulParticle extends TextureSheetParticle {
    private final SpriteSet sprites;
    private final int target;
    private final int rest;

    private SoulParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, int target, SpriteSet sprites) {
        super(level, x, y, z);
        this.sprites = sprites;
        this.target = target;
        xd = dx;
        yd = dy + 0.10D;
        zd = dz;
        rest = 6 + random.nextInt(8);
        lifetime = 60;
        quadSize = 0.10F + random.nextFloat() * 0.06F;
        hasPhysics = false;
        setSprite(sprites.get(random));
    }

    @Override
    public void tick() {
        super.tick();
        setSprite(sprites.get(age / 2 % 2, 1));
        Entity to = level.getEntity(target);
        if (to == null || age < rest) {
            xd *= 0.86D;
            yd *= 0.86D;
            zd *= 0.86D;
            return;
        }
        Vec3 way = to.position().add(0.0D, to.getBbHeight() * 0.62D, 0.0D).subtract(x, y, z);
        if (way.length() < 0.45D) {
            remove();
            return;
        }
        double speed = Math.min(0.9D, 0.10D + (age - rest) * 0.045D);
        Vec3 pull = way.normalize().scale(speed);
        xd = xd * 0.55D + pull.x * 0.45D;
        yd = yd * 0.55D + pull.y * 0.45D;
        zd = zd * 0.55D + pull.z * 0.45D;
    }

    @Override
    protected int getLightColor(float partial) {
        return LightTexture.FULL_BRIGHT;
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
    }

    record Provider(SpriteSet sprites) implements ParticleProvider<SoulOptions> {
        @Nullable
        @Override
        public Particle createParticle(SoulOptions options, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            return new SoulParticle(level, x, y, z, dx, dy, dz, options.target(), sprites);
        }
    }
}
