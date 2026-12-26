package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.kratos.KratosMod;
import dev.kratos.entity.Doom;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** What the Blade of Olympus has left of somebody: on his knees, open from the heart upwards. He sways, falls on his back, lies there, and is gone. */
final class Fallen extends Particle {
    private static final ResourceLocation FLESH = new ResourceLocation(KratosMod.ID, "textures/entity/flesh.png");
    private static final int FALLS = 17, LIES = 30, LIFE = 88;
    /** The two halves of him, the one with x above 0 first, and the arms that hang on them. */
    private final List<List<Solid>> halves = List.of(new ArrayList<>(), new ArrayList<>()), arms = List.of(new ArrayList<>(), new ArrayList<>());
    private final Vector3f[] shoulders = {new Vector3f(), new Vector3f()};
    /** How far his arms hang forward: when he lies on his back they fall down beside him. */
    private final float[] hang = {0.0F, 0.0F};
    private final List<Solid> low = new ArrayList<>(), legs = new ArrayList<>();
    private final ResourceLocation skin;
    private final int blood;
    private final float yaw;
    private final float heart;
    /** How high his hips are, how high his head was, and how thick his back is. */
    private final float hips, high, back;

    private Fallen(ClientLevel level, LivingEntity victim, Map<String, List<GibParticle.Piece>> parts, ResourceLocation skin, int blood) {
        super(level, victim.getX(), victim.getY(), victim.getZ());
        this.skin = skin;
        this.blood = blood;
        yaw = victim.yBodyRot;
        heart = (float) Doom.heart(victim);
        gravity = 0.0F;
        hasPhysics = false;
        lifetime = LIFE;
        setSize(4.0F, 3.0F);
        setPos(x, y, z);
        xo = x;
        yo = y;
        zo = z;
        float hips = 0.15F, high = heart, back = 0.12F;
        for (Map.Entry<String, List<GibParticle.Piece>> part : parts.entrySet()) {
            for (GibParticle.Piece piece : part.getValue()) {
                Solid solid = Solid.of(piece.cube(), piece.place());
                if (part.getKey().endsWith("leg")) {
                    legs.add(solid);
                    hips = Math.max(hips, solid.top());
                    continue;
                }
                high = Math.max(high, solid.top());
                if (part.getKey().endsWith("arm")) {
                    int side = solid.middle().x > 0.0F ? 0 : 1;
                    arms.get(side).add(solid);
                    ModelPart.Cube cube = piece.cube();
                    shoulders[side].set((cube.minX + cube.maxX) / 32.0F, cube.minY / 16.0F + 0.12F, (cube.minZ + cube.maxZ) / 32.0F).mulPosition(piece.place());
                    Vector3f down = new Vector3f(0.0F, 1.0F, 0.0F).mulDirection(piece.place());
                    hang[side] = (float) Math.atan2(-down.z, -down.y);
                    continue;
                }
                if (part.getKey().equals("body")) {
                    for (Solid.Face face : solid.faces()) {
                        for (Solid.Corner corner : face.corners()) {
                            back = Math.max(back, corner.at().z);
                        }
                    }
                }
                Solid below = solid.cut(new Vector3f(0.0F, -1.0F, 0.0F), -heart);
                if (below != null) {
                    low.add(below);
                }
                Solid above = solid.cut(new Vector3f(0.0F, 1.0F, 0.0F), heart);
                for (int side = 0; above != null && side < 2; side++) {
                    Solid half = above.cut(new Vector3f(side == 0 ? 1.0F : -1.0F, 0.0F, 0.0F), 0.0F);
                    if (half != null) {
                        halves.get(side).add(half);
                    }
                }
            }
        }
        this.hips = hips;
        this.high = high;
        this.back = back;
    }

    static void open(ClientLevel level, LivingEntity victim) {
        KratosEntity kratos = Knees.before(victim);
        if (kratos == null || !(Minecraft.getInstance().getEntityRenderDispatcher().getRenderer(victim) instanceof LivingEntityRenderer<?, ?> renderer)) {
            GibParticle.tear(level, victim, Vec3.ZERO, dev.kratos.entity.GibOptions.LIMBS);
            return;
        }
        Map<String, List<GibParticle.Piece>> parts = GibParticle.parts(victim, renderer, kratos);
        if (parts.isEmpty()) {
            GibParticle.tear(level, victim, Vec3.ZERO, dev.kratos.entity.GibOptions.LIMBS);
            return;
        }
        Knees.gone = victim.getId();
        Minecraft.getInstance().particleEngine.add(new Fallen(level, victim, parts, GibParticle.skin(renderer, victim), GibParticle.blood(victim)));
    }

    /** How far he has fallen on his back, from 0 to 1. */
    private static float fallen(float time) {
        float part = Mth.clamp((time - FALLS) / (LIES - FALLS), 0.0F, 1.0F);
        float bounce = time > LIES ? 0.055F * Math.abs(Mth.sin((time - LIES) * 0.62F)) * (float) Math.exp(-(time - LIES) * 0.28F) : 0.0F;
        return part * part - bounce;
    }

    private Matrix4f torso(float time) {
        float fallen = fallen(time);
        float sway = -3.0F * Move.smooth(time / 5.0F) * (1.0F - Move.smooth((time - 6.0F) / 10.0F));
        return new Matrix4f().translation(0.0F, hips * 0.5F + fallen * Math.max(0.0F, back + 0.06F - hips * 0.5F), 0.0F).rotateX((87.0F * fallen + sway) * Mth.DEG_TO_RAD).translate(0.0F, -hips * 0.5F, 0.0F);
    }

    /** One half of him leans away from the other. */
    private Matrix4f half(Matrix4f torso, int side, float time) {
        float open = open(time);
        return new Matrix4f(torso).translate(0.0F, heart, 0.0F).rotateZ((side == 0 ? -1.0F : 1.0F) * open * Mth.DEG_TO_RAD).translate(0.0F, -heart, 0.0F);
    }

    private static float open(float time) {
        float quick = Mth.clamp(time / 7.0F, 0.0F, 1.0F);
        return 30.0F * (1.0F - (1.0F - quick) * (1.0F - quick) * (1.0F - quick)) + 3.0F * Mth.sin(time * 0.6F) * (float) Math.exp(-time * 0.10F) + 9.0F * Move.smooth((time - FALLS) / 14.0F);
    }

    private Vec3 world(Matrix4f place, float px, float py, float pz) {
        Vector3f at = new Vector3f(px, py, pz).mulPosition(place).rotateY((180.0F - yaw) * Mth.DEG_TO_RAD);
        return new Vec3(x + at.x, y + at.y, z + at.z);
    }

    @Override
    public void tick() {
        age++;
        if (blood != 0 && age < 34) { // it wells up out of the cut
            Matrix4f torso = torso(age);
            for (int side = 0; side < 2; side++) {
                Matrix4f half = half(torso, side, age);
                Vec3 at = world(half, 0.0F, Mth.lerp(random.nextFloat(), heart, high), (random.nextFloat() - 0.5F) * back);
                double far = (side == 0 ? 1.0D : -1.0D) * -0.05D;
                Vec3 way = world(half, (float) far, heart, 0.0F).subtract(world(half, 0.0F, heart, 0.0F));
                double wild = age < 9 ? 0.06D : 0.02D;
                Minecraft.getInstance().particleEngine.add(new BloodParticle(level, at.x, at.y, at.z, way.x + random.nextGaussian() * wild, (age < 9 ? 0.16D : 0.03D) + random.nextDouble() * wild, way.z + random.nextGaussian() * wild, blood, 0.04F + 0.07F * random.nextFloat()));
            }
        }
        if (age == LIES) {
            level.playLocalSound(x, y, z, SoundEvents.GENERIC_BIG_FALL, SoundSource.HOSTILE, 1.0F, 0.65F, false);
            for (int i = 0; i < 12; i++) {
                Vec3 at = world(new Matrix4f(), (random.nextFloat() - 0.5F) * 1.6F, 0.08F, random.nextFloat() * high);
                level.addParticle(KratosMod.MIST.get(), at.x, at.y, at.z, random.nextGaussian() * 0.06D, 0.02D, random.nextGaussian() * 0.06D);
            }
        }
        if (age >= lifetime) {
            for (int i = 0; i < 34; i++) { // like everybody else
                Vec3 at = world(new Matrix4f(), (random.nextFloat() - 0.5F) * 1.6F, 0.1F + 0.5F * random.nextFloat(), (random.nextFloat() - 0.2F) * high);
                level.addParticle(ParticleTypes.POOF, at.x, at.y, at.z, random.nextGaussian() * 0.03D, random.nextGaussian() * 0.02D + 0.02D, random.nextGaussian() * 0.03D);
            }
            remove();
        }
    }

    @Override
    public void render(VertexConsumer unused, Camera camera, float partial) {
        Vec3 eye = camera.getPosition();
        float time = age + partial;
        Matrix4f base = new Matrix4f().translation((float) (x - eye.x), (float) (y - eye.y), (float) (z - eye.z)).rotateY((180.0F - yaw) * Mth.DEG_TO_RAD);
        Matrix4f torso = new Matrix4f(base).mul(torso(time));
        int light = getLightColor(partial);
        MultiBufferSource.BufferSource buffers = Minecraft.getInstance().renderBuffers().bufferSource();
        Matrix4f[] sides = {half(torso, 0, time), half(torso, 1, time)};
        for (int pass = 0; pass < 2; pass++) {
            boolean flesh = pass == 1;
            VertexConsumer out = buffers.getBuffer(RenderType.entityCutoutNoCull(flesh ? FLESH : skin));
            legs.forEach(solid -> solid.draw(base, out, flesh, light));
            low.forEach(solid -> solid.draw(torso, out, flesh, light));
            for (int side = 0; side < 2; side++) {
                Matrix4f half = sides[side];
                halves.get(side).forEach(solid -> solid.draw(half, out, flesh, light));
                // The arms go on hanging down.
                Vector3f shoulder = shoulders[side];
                Matrix4f arm = new Matrix4f(half).translate(shoulder).rotateZ((side == 0 ? 0.85F : -0.85F) * open(time) * (1.0F - fallen(time)) * Mth.DEG_TO_RAD).rotateX(arms.get(side).isEmpty() ? 0.0F : -(hang[side] + 0.10F) * Move.smooth((time - FALLS - 5.0F) / 8.0F)).translate(-shoulder.x, -shoulder.y, -shoulder.z);
                arms.get(side).forEach(solid -> solid.draw(arm, out, flesh, light));
            }
            buffers.endBatch();
        }
        float bright = 1.0F - Move.smooth((time - 6.0F) / 26.0F);
        if (bright > 0.01F) { // the edges of the cut still shine
            PoseStack pose = new PoseStack();
            for (int side = 0; side < 2; side++) {
                for (int i = 0; i < 6; i++) {
                    Vector3f spot = new Vector3f(0.0F, Mth.lerp(i / 5.0F, heart, high - 0.08F), 0.0F).mulPosition(sides[side]);
                    Smithy.glow(pose, buffers, spot, camera.rotation(), 0.55F + 0.25F * bright, 0.55F * bright, 0.45F, 0.75F, 1.0F);
                }
            }
            buffers.endBatch();
        }
        IceParticle.ready(); // for the particles that come after it
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.CUSTOM;
    }
}
