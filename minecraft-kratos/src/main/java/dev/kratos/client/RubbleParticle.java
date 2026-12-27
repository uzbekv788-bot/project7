package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.client.model.data.ModelData;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.List;

/** A block that has been torn out of the ground: it tumbles through the air, falls down, rolls a little and is gone after a while. */
final class RubbleParticle extends Particle {
    private final BlockState state;
    private final float size;
    private final Quaternionf turn;
    private Quaternionf before;
    private final Vector3f axis;
    private float spin;

    private RubbleParticle(ClientLevel level, double x, double y, double z, double dx, double dy, double dz, BlockState state) {
        super(level, x, y, z);
        this.state = state;
        size = 0.30F + 0.55F * random.nextFloat() * random.nextFloat();
        xd = dx;
        yd = dy;
        zd = dz;
        gravity = 1.0F;
        friction = 0.985F;
        hasPhysics = true;
        setSize(size * 0.8F, size * 0.8F);
        lifetime = 110 + random.nextInt(70);
        axis = new Vector3f(random.nextFloat() - 0.5F, random.nextFloat() - 0.5F, random.nextFloat() - 0.5F).normalize();
        turn = new Quaternionf().rotationAxis(random.nextFloat() * 6.0F, axis);
        before = new Quaternionf(turn);
        spin = (0.12F + 0.30F * random.nextFloat()) * (random.nextBoolean() ? 1.0F : -1.0F);
    }

    @Override
    public void tick() {
        double falling = yd;
        super.tick();
        before = new Quaternionf(turn);
        turn.premul(new Quaternionf().rotationAxis(spin, axis));
        if (onGround) {
            spin *= 0.5F;
            if (falling < -0.18D) {
                yd = -falling * 0.24D;
                onGround = false;
            }
        }
    }

    @Override
    public void move(double x, double y, double z) {
        Vec3 way = Entity.collideBoundingBox(null, new Vec3(x, y, z), getBoundingBox(), level, List.of());
        setBoundingBox(getBoundingBox().move(way));
        setLocationFromBoundingbox();
        onGround = y < 0.0D && way.y != y;
        if (way.x != x) {
            xd *= -0.3D;
        }
        if (way.z != z) {
            zd *= -0.3D;
        }
    }

    @Override
    public void render(VertexConsumer unused, Camera camera, float partial) {
        Vec3 eye = camera.getPosition();
        float left = size * Mth.clamp((lifetime - age - partial) / 16.0F, 0.0F, 1.0F);
        PoseStack pose = new PoseStack();
        pose.translate(Mth.lerp(partial, xo, x) - eye.x, Mth.lerp(partial, yo, y) + size * 0.4F - eye.y, Mth.lerp(partial, zo, z) - eye.z);
        pose.mulPose(new Quaternionf(before).slerp(turn, partial));
        pose.scale(left, left, left);
        pose.translate(-0.5F, -0.5F, -0.5F);
        MultiBufferSource.BufferSource buffers = Minecraft.getInstance().renderBuffers().bufferSource();
        Minecraft.getInstance().getBlockRenderer().renderSingleBlock(state, pose, buffers, getLightColor(partial), OverlayTexture.NO_OVERLAY, ModelData.EMPTY, null);
        buffers.endBatch();
        IceParticle.ready(); // for the particles that come after it
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.CUSTOM;
    }

    static final class Provider implements ParticleProvider<BlockParticleOption> {
        @Override
        public Particle createParticle(BlockParticleOption what, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            return new RubbleParticle(level, x, y, z, dx, dy, dz, what.getState());
        }
    }
}
