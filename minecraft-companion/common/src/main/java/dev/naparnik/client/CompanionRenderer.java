package dev.naparnik.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.GunBridge;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.platform.Compat;
import net.minecraft.client.model.HumanoidArmorModel;
import net.minecraft.client.model.HumanoidModel.ArmPose;
import net.minecraft.client.model.PlayerModel;
import net.minecraft.client.model.geom.ModelLayers;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.HumanoidMobRenderer;
import net.minecraft.client.renderer.entity.layers.HumanoidArmorLayer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;

/** Draws the companion as a player with one of several skins. */
public class CompanionRenderer extends HumanoidMobRenderer<CompanionEntity, PlayerModel<CompanionEntity>> {
    private static final ResourceLocation[] SKINS = new ResourceLocation[CompanionEntity.SKINS];

    static {
        for (int i = 0; i < SKINS.length; i++) {
            SKINS[i] = Compat.id("textures/entity/companion_" + i + ".png");
        }
    }

    public CompanionRenderer(EntityRendererProvider.Context context) {
        super(context, new PlayerModel<>(context.bakeLayer(ModelLayers.PLAYER), false), 0.5F);
        addLayer(new HumanoidArmorLayer<>(this, new HumanoidArmorModel<>(context.bakeLayer(ModelLayers.PLAYER_INNER_ARMOR)),
                new HumanoidArmorModel<>(context.bakeLayer(ModelLayers.PLAYER_OUTER_ARMOR)), context.getModelManager()));
    }

    @Override
    public void render(CompanionEntity companion, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        ItemStack held = companion.getMainHandItem();
        boolean gun = GunBridge.isGun(held);
        boolean drawing = companion.isUsingItem() && ItemSense.isBow(held);
        model.rightArmPose = held.isEmpty() ? ArmPose.EMPTY : gun || drawing ? ArmPose.BOW_AND_ARROW : ArmPose.ITEM;
        model.leftArmPose = companion.getOffhandItem().isEmpty() || gun ? ArmPose.EMPTY : ArmPose.ITEM;
        if (companion.isUsingItem() && companion.getUsedItemHand() == InteractionHand.OFF_HAND) {
            model.leftArmPose = ArmPose.BLOCK;
        }
        model.crouching = companion.isCrouching();
        super.render(companion, yaw, partialTick, pose, buffers, light);
    }

    @Override
    public Vec3 getRenderOffset(CompanionEntity companion, float partialTick) {
        return companion.isCrouching() ? new Vec3(0.0D, -0.125D, 0.0D) : super.getRenderOffset(companion, partialTick);
    }

    @Override
    protected void scale(CompanionEntity companion, PoseStack pose, float partialTick) {
        pose.scale(0.9375F, 0.9375F, 0.9375F);
        float swim = companion.getSwimAmount(partialTick);
        if (swim > 0.0F) { // the same as for players, only mirrored because the model is already upside down here
            float pitch = companion.isInWater() ? 90.0F + companion.getXRot() : 90.0F;
            pose.mulPose(Axis.XP.rotationDegrees(Mth.lerp(swim, 0.0F, pitch)));
            if (companion.isVisuallySwimming()) {
                pose.translate(0.0F, 1.0F, 0.3F);
            }
        }
    }

    @Override
    protected boolean shouldShowName(CompanionEntity companion) {
        return !CompanionScreen.drawingPreview && super.shouldShowName(companion);
    }

    @Override
    public ResourceLocation getTextureLocation(CompanionEntity companion) {
        return SKINS[Math.floorMod(companion.skin(), SKINS.length)];
    }
}
