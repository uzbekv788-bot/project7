package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import dev.kratos.KratosMod;
import dev.kratos.entity.GibOptions;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.AgeableListModel;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.HierarchicalModel;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.ListModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.particle.ParticleProvider;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.EntityTypeTags;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.MobType;
import net.minecraft.world.entity.monster.Blaze;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.entity.monster.Endermite;
import net.minecraft.world.entity.monster.MagmaCube;
import net.minecraft.world.entity.monster.Slime;
import net.minecraft.world.entity.monster.Vex;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.fml.util.ObfuscationReflectionHelper;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import javax.annotation.Nullable;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** A piece of somebody: a head, an arm, a leg, as they were on him, with his own skin. It flies, falls, bleeds and lies about for a while. */
final class GibParticle extends Particle {
    record Piece(ModelPart.Cube cube, Matrix4f place) {
    }

    private final List<Piece> pieces;
    private final ResourceLocation skin;
    private final int blood;
    private final Quaternionf turn = new Quaternionf();
    private Quaternionf before = new Quaternionf();
    private final Vector3f axis;
    private float spin;
    private final float half;

    private GibParticle(ClientLevel level, Vec3 at, Vec3 speed, List<Piece> pieces, float half, ResourceLocation skin, int blood) {
        super(level, at.x, at.y - half, at.z);
        this.pieces = pieces;
        this.skin = skin;
        this.blood = blood;
        this.half = half;
        xd = speed.x;
        yd = speed.y;
        zd = speed.z;
        gravity = 1.15F;
        friction = 0.98F;
        hasPhysics = true;
        setSize(half * 2.2F, half * 2.0F);
        setPos(at.x, at.y - half, at.z);
        xo = x;
        yo = y;
        zo = z;
        lifetime = 150 + random.nextInt(50);
        axis = new Vector3f(random.nextFloat() - 0.5F, (random.nextFloat() - 0.5F) * 0.5F, random.nextFloat() - 0.5F).normalize();
        spin = (0.18F + random.nextFloat() * 0.35F) * (random.nextBoolean() ? 1.0F : -1.0F);
    }

    @Override
    public void tick() {
        double falling = yd;
        boolean flew = !onGround;
        super.tick();
        before = new Quaternionf(turn);
        turn.premul(new Quaternionf().rotationAxis(spin, axis));
        if (onGround) {
            spin *= 0.55F;
            if (flew && falling < -0.16D) {
                yd = -falling * 0.28D;
                onGround = false;
                spin += 0.12F * Math.signum(spin);
            }
            if (flew && blood != 0) {
                for (int i = 0; i < 4; i++) {
                    drop(0.07D);
                }
            }
        } else if (blood != 0 && age < 40 && age % 2 == 0) {
            drop(0.02D);
        }
    }

    /** The game lets a particle hang wherever its way up is barred. These are heavy: they come down from the ceiling again, and off the walls. */
    @Override
    public void move(double x, double y, double z) {
        Vec3 way = net.minecraft.world.entity.Entity.collideBoundingBox(null, new Vec3(x, y, z), getBoundingBox(), level, java.util.List.of());
        setBoundingBox(getBoundingBox().move(way));
        setLocationFromBoundingbox();
        onGround = y < 0.0D && way.y != y;
        if (y > 0.0D && way.y != y) {
            yd = -0.02D;
        }
        if (way.x != x) {
            xd *= -0.3D;
        }
        if (way.z != z) {
            zd *= -0.3D;
        }
    }

    private void drop(double wild) {
        Minecraft.getInstance().particleEngine.add(new BloodParticle(level, x, y + half, z, xd * 0.4D + random.nextGaussian() * wild, Math.abs(random.nextGaussian()) * wild, zd * 0.4D + random.nextGaussian() * wild, blood, 0.03F + 0.05F * random.nextFloat()));
    }

    @Override
    public void render(VertexConsumer unused, Camera camera, float partial) {
        Vec3 eye = camera.getPosition();
        float left = Mth.clamp((lifetime - age - partial) / 14.0F, 0.0F, 1.0F);
        PoseStack pose = new PoseStack();
        pose.translate(Mth.lerp(partial, xo, x) - eye.x, Mth.lerp(partial, yo, y) + half * left - eye.y, Mth.lerp(partial, zo, z) - eye.z);
        pose.mulPose(new Quaternionf(before).slerp(turn, partial));
        pose.scale(left, left, left);
        MultiBufferSource.BufferSource buffers = Minecraft.getInstance().renderBuffers().bufferSource();
        VertexConsumer out = buffers.getBuffer(RenderType.entityCutoutNoCull(skin));
        int light = getLightColor(partial);
        for (Piece piece : pieces) {
            pose.pushPose();
            pose.last().pose().mul(piece.place);
            pose.last().normal().mul(new Matrix3f(piece.place));
            piece.cube.compile(pose.last(), out, light, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, 1.0F);
            pose.popPose();
        }
        buffers.endBatch();
        IceParticle.ready(); // for the particles that come after it
    }

    @Override
    public ParticleRenderType getRenderType() {
        return ParticleRenderType.CUSTOM;
    }

    // ------------------------------------------------------------------ taking somebody apart

    // What the renderers and the models keep to themselves.
    static final Method SCALE = ObfuscationReflectionHelper.findMethod(LivingEntityRenderer.class, "m_7546_", LivingEntity.class, PoseStack.class, float.class);
    private static final Method HEAD = ObfuscationReflectionHelper.findMethod(AgeableListModel.class, "m_5607_");
    private static final Method BODY = ObfuscationReflectionHelper.findMethod(AgeableListModel.class, "m_5608_");

    static int blood(LivingEntity victim) {
        if (victim instanceof Creeper) {
            return 0x2F5A1C;
        }
        if (victim instanceof EnderMan || victim instanceof Endermite) {
            return 0x5B1E7A;
        }
        if (victim instanceof MagmaCube) {
            return 0xD4581A;
        }
        if (victim instanceof Slime) {
            return 0x58A63E;
        }
        if (victim instanceof Blaze || victim instanceof Vex) {
            return 0;
        }
        return victim.getMobType() == MobType.ARTHROPOD ? 0x4C5A1A : BloodParticle.RED;
    }

    static void tear(ClientLevel level, LivingEntity victim, Vec3 pull, int cut) {
        if (!(Minecraft.getInstance().getEntityRenderDispatcher().getRenderer(victim) instanceof LivingEntityRenderer<?, ?> renderer)) {
            return;
        }
        int blood = victim.getType().is(EntityTypeTags.SKELETONS) ? 0 : blood(victim);
        Map<String, List<Piece>> parts = parts(victim, renderer, null);
        if (parts.isEmpty()) { // built in a way we do not know: blood is all one sees
            Vec3 at = victim.getBoundingBox().getCenter();
            for (int i = 0; blood != 0 && i < 60; i++) {
                Minecraft.getInstance().particleEngine.add(new BloodParticle(level, at.x, at.y, at.z, level.random.nextGaussian() * 0.12D, 0.08D + level.random.nextDouble() * 0.28D, level.random.nextGaussian() * 0.12D, blood, 0.05F + 0.08F * level.random.nextFloat()));
            }
            return;
        }
        int whole = parts.size();
        parts = cut(parts, cut);
        boolean sliced = parts.size() < whole;
        Vec3 middle = Vec3.ZERO;
        Map<String, Vec3> middles = new LinkedHashMap<>();
        for (Map.Entry<String, List<Piece>> part : parts.entrySet()) {
            Vector3f sum = new Vector3f();
            for (Piece piece : part.getValue()) {
                ModelPart.Cube cube = piece.cube;
                sum.add(new Vector3f((cube.minX + cube.maxX) / 32.0F, (cube.minY + cube.maxY) / 32.0F, (cube.minZ + cube.maxZ) / 32.0F).mulPosition(piece.place));
            }
            Vec3 at = new Vec3(sum.div(part.getValue().size()));
            middles.put(part.getKey(), at);
            middle = middle.add(at.scale(1.0D / parts.size()));
        }
        ResourceLocation skin = skin(renderer, victim);
        for (Map.Entry<String, List<Piece>> part : parts.entrySet()) {
            Vec3 at = middles.get(part.getKey());
            List<Piece> pieces = new ArrayList<>();
            float half = 0.12F;
            for (Piece piece : part.getValue()) {
                ModelPart.Cube cube = piece.cube;
                pieces.add(new Piece(cube, new Matrix4f().translation((float) -at.x, (float) -at.y, (float) -at.z).mul(piece.place)));
                half = Math.max(half, Math.min(cube.maxX - cube.minX, Math.min(cube.maxY - cube.minY, cube.maxZ - cube.minZ)) / 32.0F);
            }
            Vec3 out = at.subtract(middle);
            double side = pull.lengthSqr() < 1.0E-4D ? 0.0D : out.dot(pull.normalize());
            Vec3 speed = pull.scale(Mth.clamp(side * 2.2D, -1.0D, 1.0D)).add(out.scale(0.16D))
                    .add(level.random.nextGaussian() * 0.045D, 0.12D + level.random.nextDouble() * 0.16D, level.random.nextGaussian() * 0.045D);
            if (Math.abs(side) < 0.25D) {
                speed = speed.add(pull.z * 0.5D, 0.0D, -pull.x * 0.5D); // what is left in the middle falls down in front of him
            }
            Vec3 place = victim.position().add(at);
            Minecraft.getInstance().particleEngine.add(new GibParticle(level, place, speed, pieces, Math.min(0.26F, half), skin, blood));
            for (int i = 0; blood != 0 && i < (sliced ? 30 : 13); i++) {
                Minecraft.getInstance().particleEngine.add(new BloodParticle(level, place.x, place.y, place.z, speed.x * level.random.nextDouble() * 1.3D + level.random.nextGaussian() * 0.09D,
                        0.08D + level.random.nextDouble() * 0.24D, speed.z * level.random.nextDouble() * 1.3D + level.random.nextGaussian() * 0.09D, blood, 0.04F + 0.08F * level.random.nextFloat()));
            }
        }
    }

    /** What stays together when an axe has gone through him. Somebody who has no waist falls into all his parts. */
    private static Map<String, List<Piece>> cut(Map<String, List<Piece>> parts, int cut) {
        if (cut == GibOptions.LIMBS || !parts.containsKey("head") || !parts.containsKey("body") || !parts.containsKey("right_leg")) {
            return parts;
        }
        Map<String, List<Piece>> halves = new LinkedHashMap<>();
        parts.forEach((name, pieces) -> {
            String half = switch (cut) {
                case GibOptions.WAIST -> name.endsWith("_leg") ? "below" : "above";
                case GibOptions.DOWN -> name.startsWith("right_") ? "right" : name.startsWith("left_") ? "left" : "middle";
                default -> name.equals("head") ? "head" : "below";
            };
            halves.computeIfAbsent(half, n -> new ArrayList<>()).addAll(pieces);
        });
        return halves;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    static ResourceLocation skin(LivingEntityRenderer renderer, LivingEntity victim) {
        return renderer.getTextureLocation(victim);
    }

    /** All the boxes he is made of, by limbs, each where it is on him now, measured from his feet. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static Map<String, List<Piece>> parts(LivingEntity victim, LivingEntityRenderer renderer, @Nullable KratosEntity before) {
        EntityModel model = renderer.getModel();
        Map<String, List<Piece>> parts = new LinkedHashMap<>();
        PoseStack pose = new PoseStack();
        Knees.Limbs limbs = before == null ? null : Knees.Limbs.of(model);
        if (limbs != null) { // on his knees, and seen along his own way, not yet turned as he is in the world
            Knees.pose(renderer, model, limbs, victim, before, before.tickCount, victim.tickCount, pose);
            limbs(parts, model, pose);
            return parts;
        }
        model.attackTime = 0.0F;
        model.riding = false;
        model.young = false;
        model.prepareMobModel(victim, 0.0F, 0.0F, 1.0F);
        model.setupAnim(victim, 0.0F, 0.0F, victim.tickCount, 0.0F, 0.0F);
        if (victim.getVehicle() instanceof KratosEntity kratos) {
            HeldPose.turn(pose, kratos, victim, 1.0F);
        }
        pose.mulPose(Axis.YP.rotationDegrees(180.0F - victim.yBodyRot));
        pose.scale(-1.0F, -1.0F, 1.0F);
        try {
            SCALE.invoke(renderer, victim, pose, 1.0F); // big and small slimes, cave spiders, wither skeletons
        } catch (ReflectiveOperationException e) {
            KratosMod.LOG.debug("no size for {}", victim, e);
        }
        if (victim.isBaby()) {
            pose.scale(0.5F, 0.5F, 0.5F);
        }
        pose.translate(0.0F, -1.501F, 0.0F);
        limbs(parts, model, pose);
        return parts;
    }

    private static void limbs(Map<String, List<Piece>> parts, EntityModel<?> model, PoseStack pose) {
        if (model instanceof HumanoidModel<?> body) {
            collect(parts, "head", body.head, pose);
            collect(parts, "body", body.body, pose);
            collect(parts, "right_arm", body.rightArm, pose);
            collect(parts, "left_arm", body.leftArm, pose);
            collect(parts, "right_leg", body.rightLeg, pose);
            collect(parts, "left_leg", body.leftLeg, pose);
        } else if (model instanceof HierarchicalModel<?> tree) {
            collect(parts, null, tree.root(), pose);
        } else if (model instanceof ListModel<?> list) {
            int number = 0;
            for (ModelPart part : list.parts()) {
                collect(parts, "part" + number++, part, pose);
            }
        } else if (model instanceof AgeableListModel<?>) { // hoglins
            try {
                int number = 0;
                for (Method some : List.of(HEAD, BODY)) {
                    for (ModelPart part : (Iterable<ModelPart>) some.invoke(model)) {
                        collect(parts, "part" + number++, part, pose);
                    }
                }
            } catch (ReflectiveOperationException e) {
                KratosMod.LOG.debug("no limbs of {}", model, e);
            }
        }
    }

    /** To which limb a box belongs. Some models are one tree with everything on the trunk, like the Warden's. */
    private static String named(String[] path) {
        for (String name : path) {
            if (name.equals("head") || name.equals("arms") || name.endsWith("_arm") || name.endsWith("_leg") || name.endsWith("_wing") || name.equals("tail")) {
                return name;
            }
        }
        return path[1].equals("bone") || path[1].equals("root") || path[1].equals("main") ? "body" : path[1];
    }

    private static void collect(Map<String, List<Piece>> parts, @Nullable String limb, ModelPart part, PoseStack pose) {
        part.visit(pose, (place, path, index, cube) -> {
            String[] names = path.split("/");
            String name = limb != null ? limb : names.length > 1 ? named(names) : "body";
            if (!path.endsWith("hat") && !name.equals("arms")) { // folded arms: he has the other two as well
                parts.computeIfAbsent(name, n -> new ArrayList<>()).add(new Piece(cube, new Matrix4f(place.pose())));
            }
        });
    }

    record Provider() implements ParticleProvider<GibOptions> {
        @Nullable
        @Override
        public Particle createParticle(GibOptions options, ClientLevel level, double x, double y, double z, double dx, double dy, double dz) {
            if (level.getEntity(options.victim()) instanceof LivingEntity victim && BloodParticle.sprites != null) {
                try {
                    if (options.cut() == GibOptions.OPEN) {
                        Fallen.open(level, victim);
                    } else {
                        tear(level, victim, new Vec3(dx, dy, dz), options.cut());
                    }
                } catch (RuntimeException e) {
                    KratosMod.LOG.warn("{} does not come apart", victim, e); // a model of another mod that is built in another way
                }
            }
            return null;
        }
    }
}
