package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.HierarchicalModel;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RenderLivingEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.util.ObfuscationReflectionHelper;

import javax.annotation.Nullable;
import java.lang.reflect.Field;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

/** Somebody on his knees before Kratos: no model of the game can do that by itself. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class Knees {
    private static final Field LAYERS = ObfuscationReflectionHelper.findField(LivingEntityRenderer.class, "f_115291_");
    /** The last one who was cut open: he is not drawn any more, even if he is still there for a moment. */
    static int gone = -1;

    private Knees() {
    }

    @Nullable
    static KratosEntity before(LivingEntity victim) {
        KratosEntity kratos = KratosEntity.KNEES.get(victim.getId());
        return kratos == null || kratos.isRemoved() || kratos.level() != victim.level() || kratos.doomedId() != victim.getId() ? null : kratos;
    }

    @SubscribeEvent(priority = EventPriority.HIGHEST)
    public static void onRender(RenderLivingEvent.Pre<?, ?> event) {
        if (KratosEntity.KNEES.isEmpty()) {
            return;
        }
        KratosEntity kratos = before(event.getEntity());
        if (kratos == null) {
            return;
        }
        if (gone == event.getEntity().getId()) {
            event.setCanceled(true);
        } else if (draw(event.getRenderer(), event.getEntity(), kratos, event.getPartialTick(), event.getPoseStack(), event.getMultiBufferSource(), event.getPackedLight())) {
            event.setCanceled(true);
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static boolean draw(LivingEntityRenderer renderer, LivingEntity victim, KratosEntity kratos, float partial, PoseStack pose, MultiBufferSource buffers, int light) {
        EntityModel model = renderer.getModel();
        Limbs limbs = Limbs.of(model);
        if (limbs == null) {
            return false;
        }
        pose.pushPose();
        pose.mulPose(Axis.YP.rotationDegrees(180.0F - Mth.rotLerp(partial, victim.yBodyRotO, victim.yBodyRot)));
        float now = kratos.tickCount + partial;
        pose(renderer, model, limbs, victim, kratos, now, victim.tickCount + partial, pose);
        int overlay = LivingEntityRenderer.getOverlayCoords(victim, 0.0F);
        model.renderToBuffer(pose, buffers.getBuffer(model.renderType(renderer.getTextureLocation(victim))), light, overlay, 1.0F, 1.0F, 1.0F, 1.0F);
        try {
            for (RenderLayer layer : (List<RenderLayer>) LAYERS.get(renderer)) {
                layer.render(pose, buffers, light, victim, 0.0F, 0.0F, partial, victim.tickCount + partial, 0.0F, 0.0F);
            }
        } catch (IllegalAccessException e) {
            KratosMod.LOG.debug("nothing but his skin", e);
        }
        pose.popPose();
        return true;
    }

    /** What a model has to have to kneel. */
    record Limbs(ModelPart head, ModelPart rightArm, ModelPart leftArm, ModelPart rightLeg, ModelPart leftLeg) {
        @Nullable
        static Limbs of(EntityModel<?> model) {
            if (model instanceof HumanoidModel<?> body) {
                return new Limbs(body.head, body.rightArm, body.leftArm, body.rightLeg, body.leftLeg);
            }
            if (model instanceof HierarchicalModel<?> tree) {
                ModelPart right = tree.getAnyDescendantWithName("right_leg").orElse(null), left = tree.getAnyDescendantWithName("left_leg").orElse(null);
                if (right != null && left != null) {
                    return new Limbs(tree.getAnyDescendantWithName("head").orElse(null), tree.getAnyDescendantWithName("right_arm").orElse(null), tree.getAnyDescendantWithName("left_arm").orElse(null), right, left);
                }
            }
            return null;
        }
    }

    /** Puts the model into that pose, and the stack where the model has to be drawn. It looks along -z. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static void pose(LivingEntityRenderer renderer, EntityModel model, Limbs limbs, LivingEntity victim, KratosEntity kratos, float now, float age, PoseStack pose) {
        pose.scale(-1.0F, -1.0F, 1.0F);
        try {
            GibParticle.SCALE.invoke(renderer, victim, pose, 1.0F);
        } catch (ReflectiveOperationException e) {
            KratosMod.LOG.debug("no size for {}", victim, e);
        }
        model.attackTime = 0.0F;
        model.riding = false;
        model.young = false;
        model.prepareMobModel(victim, 0.0F, 0.0F, 1.0F);
        model.setupAnim(victim, 0.0F, 0.0F, age, 0.0F, 0.0F);

        float since = now - kratos.doomedAt;
        float down = (float) Math.pow(Mth.clamp(since / 7.0F, 0.0F, 1.0F), 1.7D);
        float jolt = since < 7.0F ? 0.0F : Mth.sin((since - 7.0F) * 0.75F) * (float) Math.exp(-(since - 7.0F) * 0.34F);
        float blow = kratos.clientMove == Move.IMPALE ? now - kratos.clientStart : -1.0F;
        float in = Move.smooth((blow - Move.IN + 0.6F) / 1.8F);
        float deeper = Move.smooth((blow - Move.DEEPER + 0.8F) / 1.6F);
        float out = Move.smooth((blow - Move.OUT + 2.6F) / 2.2F);
        float flail = in * ((float) Math.exp(-Math.max(0.0F, blow - Move.IN - 1.0F) * 0.17F) + deeper * 0.7F * (float) Math.exp(-Math.max(0.0F, blow - Move.DEEPER - 1.0F) * 0.17F));
        float tremble = in * Mth.sin(now * 2.9F);

        // Leaning forward, towards the one who has beaten him, until the sword throws him back.
        float tilt = down * 13.0F + jolt * 8.0F + 1.2F * Mth.sin(now * 0.13F) * down;
        tilt = Mth.lerp(in, tilt, -5.0F) - 4.0F * deeper - 5.0F * out + 0.9F * tremble;
        float bent = down * Mth.HALF_PI;
        float[] leg = size(limbs.rightLeg);
        float drop = leg[0] - (leg[0] * Mth.cos(bent) + leg[1] * Mth.sin(bent));
        limbs.rightLeg.xRot = limbs.leftLeg.xRot = bent;
        limbs.rightLeg.yRot = 0.10F * down;
        limbs.leftLeg.yRot = -0.10F * down;
        limbs.rightLeg.zRot = limbs.leftLeg.zRot = 0.0F;
        if (limbs.head != null) {
            limbs.head.xRot = Mth.lerp(in, 0.55F * down + 0.25F * jolt, -0.50F + 0.42F * Move.smooth((blow - 18.0F) / 6.0F) - 0.30F * deeper) + 0.05F * tremble;
            limbs.head.yRot = 0.0F;
            limbs.head.zRot = 0.10F * down * Mth.sin(now * 0.09F);
        }
        if (limbs.rightArm != null && limbs.leftArm != null) {
            float[] arm = size(limbs.rightArm);
            float hang = arm[0] > 20.0F ? 0.52F : 0.08F; // long arms rest on the ground before him
            for (int side = -1; side <= 1; side += 2) {
                ModelPart part = side > 0 ? limbs.leftArm : limbs.rightArm;
                part.xRot = Mth.lerp(down, part.xRot, -hang + 0.12F * jolt) - 0.75F * flail + 0.05F * tremble * side;
                part.yRot = Mth.lerp(down, part.yRot, 0.0F);
                part.zRot = Mth.lerp(down, part.zRot, -side * 0.12F) - side * 0.75F * flail;
            }
        }
        if (model instanceof HumanoidModel<?> body) {
            body.hat.copyFrom(body.head);
        }
        pose.mulPose(Axis.XP.rotationDegrees(tilt));
        pose.translate(0.0F, -1.501F + drop / 16.0F, 0.0F);
    }

    /** How long a limb is, and how far it reaches forward from its middle, in pixels. */
    private static float[] size(ModelPart part) {
        AtomicReference<float[]> size = new AtomicReference<>(new float[]{12.0F, 2.0F});
        part.visit(new PoseStack(), (place, path, index, cube) -> {
            if (path.isEmpty() && index == 0) {
                size.set(new float[]{cube.maxY, -cube.minZ});
            }
        });
        return size.get();
    }
}
