package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.rite.Flight;
import dev.kratos.rite.Net;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.ClientPlayerNetworkEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import org.joml.Quaternionf;
import org.joml.Vector3f;

import javax.annotation.Nullable;

/** The last flight of the dragon as everybody sees it who is there: both of them are put where they are, tick by tick, without waiting for the server. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class Dragonride {
    private static Dragonride now;

    final Flight flight;
    private final int dragon, kratos;
    private int time;
    /** How high it is as far as its neck and its back know. */
    private double height;

    private Dragonride(Net.Fall fall) {
        flight = fall.flight();
        dragon = fall.dragon();
        kratos = fall.kratos();
    }

    public static void begin(Net.Fall fall) {
        now = new Dragonride(fall);
        if (fall.watches()) {
            Dragonride ride = now;
            Curtain.up(minecraft -> new Riding(minecraft, ride));
        }
    }

    @Nullable
    static Dragonride of(KratosEntity one) {
        return now != null && one.getId() == now.kratos ? now : null;
    }

    /** What the picture shows: it is always on its way from the last tick to this one. */
    double clock(float partial) {
        return time - 1.0D + partial;
    }

    @SubscribeEvent
    public static void onLeave(ClientPlayerNetworkEvent.LoggingOut event) {
        now = null;
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ClientTickEvent event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (now == null || event.phase != TickEvent.Phase.END || minecraft.isPaused()) {
            return;
        }
        if (minecraft.level == null || now.time >= Flight.DOWN || !now.tick(minecraft)) {
            now = null;
        }
    }

    private boolean tick(Minecraft minecraft) {
        time++;
        if (minecraft.level.getEntity(dragon) instanceof EnderDragon it) {
            Vec3 at = flight.dragon(time), before = flight.dragon(time - 1.0D);
            it.lerpTo(at.x, at.y, at.z, Mth.wrapDegrees(flight.yaw(time) + 180.0F), 0.0F, 1, false);
            it.setPos(at.x, at.y, at.z);
            it.setYRot(Mth.wrapDegrees(flight.yaw(time) + 180.0F));
            it.setDeltaMovement(at.subtract(before).multiply(0.35D, 0.0D, 0.35D).add(0.0D, time > Flight.STABS && time < Flight.CRASH ? 1.0D : 1.1D * Flight.fights(time), 0.0D)); // its wings beat wildly
            height += flight.rises(time);
            if (it.posPointer >= 0) {
                it.positions[it.posPointer][0] = it.getYRot();
                it.positions[it.posPointer][1] = height;
            }
            if (it.dragonDeathTime > 0 && it.dragonDeathTime < 150) {
                it.dragonDeathTime++;
            }
        } else if (time < Flight.DIES + 60) {
            return false;
        }
        if (!(minecraft.level.getEntity(kratos) instanceof KratosEntity he)) {
            return false;
        }
        Vec3 seat = flight.seat(time);
        float looks = flight.looks(time);
        if (minecraft.level.getEntity(dragon) instanceof EnderDragon it && it.posPointer >= 0) {
            biteBefore[0] = bite[0];
            biteBefore[1] = bite[1];
            bones(it);
            if (time >= Flight.MOUNTED - 6) {
                double part = Math.min(1.0D, (time - Flight.MOUNTED + 6.0D) / 6.0D) * (1.0D - Mth.clamp((time - Flight.LEAVES) / 8.0D, 0.0D, 1.0D));
                seat = seat.add(stands().subtract(flight.stand(time)).scale(part));
                looks += Mth.wrapDegrees(headYaw - looks) * (float) (part * Flight.smooth((Flight.climbs(time) - 0.35D) / 0.5D));
            }
        }
        he.show(time >= Flight.CRASH - 1 && seat.y < flight.ground ? new Vec3(seat.x, flight.ground, seat.z) : seat, looks);
        return true;
    }

    // ------------------------------------------------------------------ the picture of the dragon, bone by bone

    /** What one can stand on: its back, the five pieces of its neck, the place right behind its head, and the head itself. */
    private final Vec3[] tops = new Vec3[8];
    /** Where the blades are in its head, and where they were in the last tick. */
    private final Vec3[] bite = new Vec3[2], biteBefore = new Vec3[2];
    private float headYaw;

    /** The game puts it together only when it draws it; here it is done in the same way, for its neck is never where one expects it. */
    private void bones(EnderDragon it) {
        double[] five = it.getLatencyPos(5, 1.0F), six = it.getLatencyPos(6, 1.0F), ten = it.getLatencyPos(10, 1.0F), none = it.getLatencyPos(0, 1.0F);
        PoseStack pose = new PoseStack();
        pose.mulPose(Axis.YP.rotationDegrees((float) -it.getLatencyPos(7, 1.0F)[0]));
        pose.mulPose(Axis.XP.rotationDegrees((float) (five[1] - ten[1]) * 10.0F));
        pose.translate(0.0F, 0.0F, 1.0F);
        pose.scale(-1.0F, -1.0F, 1.0F);
        pose.translate(0.0F, -1.501F, 0.0F);
        float beat = it.flapTime * Mth.TWO_PI, swing = Mth.sin(beat - 1.0F) + 1.0F, sinks = (swing * swing + swing * 2.0F) * 0.05F;
        pose.translate(0.0F, sinks - 2.0F, -3.0F);
        pose.mulPose(Axis.XP.rotationDegrees(sinks * 2.0F));
        float turn = (float) Mth.wrapDegrees(five[0] - ten[0]), middle = (float) Mth.wrapDegrees(five[0] + turn / 2.0F);
        float x = 0.0F, y = 20.0F, z = -12.0F;
        for (int i = 0; i < 5; i++) {
            double[] one = it.getLatencyPos(5 - i, 1.0F);
            float yaw = (float) Mth.wrapDegrees(one[0] - six[0]) * Mth.DEG_TO_RAD * 1.5F, pitch = Mth.cos(i * 0.45F + beat) * 0.15F + (float) (one[1] - six[1]) * Mth.DEG_TO_RAD * 7.5F;
            float roll = (float) -Mth.wrapDegrees(one[0] - middle) * Mth.DEG_TO_RAD * 1.5F;
            tops[1 + i] = point(it, pose, x, y, z, pitch, yaw, roll, 0.0F, -6.0F, 0.0F);
            y += Mth.sin(pitch) * 10.0F;
            z -= Mth.cos(yaw) * Mth.cos(pitch) * 10.0F;
            x -= Mth.sin(yaw) * Mth.cos(pitch) * 10.0F;
        }
        float yaw = (float) Mth.wrapDegrees(none[0] - six[0]) * Mth.DEG_TO_RAD, roll = (float) -Mth.wrapDegrees(none[0] - middle) * Mth.DEG_TO_RAD;
        tops[6] = point(it, pose, x, y, z, 0.0F, yaw, roll, 0.0F, -7.0F, 9.0F);
        tops[7] = point(it, pose, x, y, z, 0.0F, yaw, roll, 0.0F, -8.0F, -2.0F);
        for (int hand = 0; hand < 2; hand++) {
            bite[hand] = point(it, pose, x, y, z, 0.0F, yaw, roll, hand == 0 ? 7.0F : -7.0F, -7.0F, -4.0F);
            if (biteBefore[hand] == null) {
                biteBefore[hand] = bite[hand];
            }
        }
        Vec3 ahead = point(it, pose, x, y, z, 0.0F, yaw, roll, 0.0F, -8.0F, -20.0F).subtract(tops[6]);
        headYaw = (float) Math.toDegrees(Mth.atan2(-ahead.x, ahead.z));
        pose.translate(0.0F, 1.0F, 0.0F);
        pose.mulPose(Axis.ZP.rotationDegrees(-turn * 1.5F));
        pose.translate(0.0F, -1.0F, 0.0F);
        tops[0] = point(it, pose, 0.0F, 4.0F, 4.0F, 0.0F, 0.0F, 0.0F, 0.0F, 0.0F, 0.0F);
    }

    private static Vec3 point(EnderDragon it, PoseStack pose, float x, float y, float z, float pitch, float yaw, float roll, float px, float py, float pz) {
        pose.pushPose();
        pose.translate(x / 16.0F, y / 16.0F, z / 16.0F);
        pose.mulPose(new Quaternionf().rotationZYX(roll, yaw, pitch));
        Vector3f at = pose.last().pose().transformPosition(new Vector3f(px, py, pz).div(16.0F));
        pose.popPose();
        return it.position().add(at.x, at.y, at.z);
    }

    /** Along the neck, from its back to its head. */
    private Vec3 stands() {
        Vec3[] way = {tops[0], tops[2], tops[3], tops[4], tops[5], tops[6]};
        double far = Flight.climbs(time) * (way.length - 1);
        int i = Math.min(way.length - 2, (int) far);
        return way[i].lerp(way[i + 1], far - i).lerp(tops[7], Flight.walks(time));
    }

    /** Where the blade of that hand is in its head. */
    Vec3 bite(int hand, float partial) {
        int i = hand > 0 ? 0 : 1;
        return bite[i] == null ? flight.skull(clock(partial)) : biteBefore[i].lerp(bite[i], partial);
    }

    /** Where he really is in the picture. */
    Vec3 he(float partial) {
        return Minecraft.getInstance().level.getEntity(kratos) instanceof KratosEntity he ? he.getPosition(partial) : flight.seat(clock(partial));
    }
}
