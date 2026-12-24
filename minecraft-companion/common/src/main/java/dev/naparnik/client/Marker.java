package dev.naparnik.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.joml.Vector4f;

import javax.annotation.Nullable;

/**
 * Shows on the screen where the companion is: his name and the distance above his head, visible through rock, or an
 * arrow at the edge of the screen when he is somewhere else. Bright while he calls, faint while he is merely out of sight.
 */
public final class Marker {
    private static final int MARGIN = 26;
    /** Keeps clear of the hearts and the hotbar. */
    private static final int BOTTOM_MARGIN = 66;
    private static final double OUT_OF_SIGHT = 10.0D;
    private static final double FAR_AWAY = 28.0D;

    private static final Matrix4f PROJECTION = new Matrix4f();
    private static boolean ready;
    @Nullable
    private static CompanionEntity companion;
    private static boolean hidden;

    private Marker() {
    }

    /** Remembers how the world was projected in this frame, zoom and bobbing included. */
    public static void onWorldDrawn(Matrix4f projection) {
        PROJECTION.set(projection);
        ready = true;
    }

    public static void onTick() {
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        if (player == null || minecraft.level == null) {
            companion = null;
            return;
        }
        if (player.tickCount % 10 != 0 && companion != null && !companion.isRemoved() && companion.level() == minecraft.level) {
            return;
        }
        companion = null;
        for (Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof CompanionEntity mine && !mine.isRemoved() && player.getUUID().equals(mine.ownerId())) {
                companion = mine;
                hidden = !player.hasLineOfSight(mine);
                break;
            }
        }
    }

    public static void draw(GuiGraphics graphics, float partialTick) {
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        CompanionEntity mine = companion;
        if (!ready || player == null || mine == null || mine.isRemoved() || minecraft.options.hideGui || player.isSpectator()) {
            return;
        }
        double distance = player.distanceTo(mine);
        Vec3 head = mine.getPosition(partialTick).add(0.0D, mine.getBbHeight() + 0.7D, 0.0D);
        if (mine.isDowned()) {
            draw(graphics, minecraft, head.subtract(0.0D, 1.0D, 0.0D), mine.getDisplayName(), distance, 0xFF5555, true);
        } else if (mine.isCalling()) {
            draw(graphics, minecraft, head, mine.getDisplayName(), distance, 0xFFD83D, true);
        } else if (mine.order() == Order.LEAD && (hidden || distance > OUT_OF_SIGHT)) {
            draw(graphics, minecraft, head, mine.getDisplayName(), distance, 0x6BE36B, false);
        } else if (mine.order() != Order.LEAD && distance > FAR_AWAY || hidden && distance > OUT_OF_SIGHT) {
            draw(graphics, minecraft, head, mine.getDisplayName(), distance, 0xC8C8C8, false);
        }
        BlockPos home = mine.syncedHome();
        if (home != null && mine.order() == Order.LEAD) {
            Vec3 door = Vec3.atBottomCenterOf(home).add(0.0D, 2.5D, 0.0D);
            draw(graphics, minecraft, door, Component.translatable("naparnik.marker.home"), door.distanceTo(player.position()), 0x7FC8FF, false);
        }
    }

    private static void draw(GuiGraphics graphics, Minecraft minecraft, Vec3 point, Component name, double distance, int color, boolean urgent) {
        Camera camera = minecraft.gameRenderer.getMainCamera();
        Vec3 way = point.subtract(camera.getPosition());
        Vector4f spot = new Vector4f(-dot(way, camera.getLeftVector()), dot(way, camera.getUpVector()), -dot(way, camera.getLookVector()), 1.0F);
        PROJECTION.transform(spot);
        boolean behind = spot.w <= 0.05F;
        float w = Math.max(Math.abs(spot.w), 0.05F);
        float halfWidth = graphics.guiWidth() / 2.0F;
        float halfHeight = graphics.guiHeight() / 2.0F;
        float x = spot.x / w * halfWidth;
        float y = -spot.y / w * halfHeight;
        float roomX = halfWidth - MARGIN;
        float roomY = halfHeight - MARGIN;
        if (behind) {
            y = Math.max(Math.abs(y), halfHeight); // down means behind you, however high he stands
        }
        if (y > 0.0F) {
            roomY = halfHeight - BOTTOM_MARGIN;
        }
        boolean outside = behind || Math.abs(x) > roomX || Math.abs(y) > roomY;
        if (outside) {
            float shrink = Math.min(roomX / Math.max(Math.abs(x), 0.01F), roomY / Math.max(Math.abs(y), 0.01F));
            x *= shrink;
            y *= shrink;
        }
        int alpha = urgent ? 255 : 170;
        int argb = alpha << 24 | color;
        float beat = urgent ? 1.15F + 0.15F * Mth.sin(System.currentTimeMillis() % 1000L / 1000.0F * Mth.TWO_PI) : 1.0F;
        Font font = minecraft.font;
        PoseStack pose = graphics.pose();

        pose.pushPose();
        pose.translate(halfWidth + x, halfHeight + y, 250.0F); // in front of the chat
        pose.pushPose();
        pose.scale(beat, beat, 1.0F);
        if (outside) {
            pose.mulPose(Axis.ZP.rotation((float) Mth.atan2(y, x)));
            arrow(graphics, argb);
        } else {
            pose.mulPose(Axis.ZP.rotationDegrees(90.0F));
            arrow(graphics, argb);
        }
        pose.popPose();
        Component text = Component.translatable("naparnik.marker", name, (int) Math.round(distance));
        float left = Mth.clamp(-font.width(text) / 2.0F, 4.0F - halfWidth - x, halfWidth - x - 4.0F - font.width(text));
        pose.translate(left, y > 0.0F || !outside ? -20.0F : 11.0F, 0.0F);
        graphics.drawString(font, text, 0, 0, argb, true);
        pose.popPose();
    }

    /** A triangle that points to the right, with a dark rim. */
    private static void arrow(GuiGraphics graphics, int argb) {
        for (int i = 0; i < 9; i++) {
            int half = (9 - i) / 2 + 1;
            graphics.fill(i - 5, -half - 1, i - 4, half + 1, argb & 0xFF000000);
        }
        for (int i = 0; i < 7; i++) {
            int half = (7 - i) / 2 + 1;
            graphics.fill(i - 4, -half, i - 3, half, argb);
        }
    }

    private static float dot(Vec3 way, Vector3f axis) {
        return (float) (way.x * axis.x() + way.y * axis.y() + way.z * axis.z());
    }
}
