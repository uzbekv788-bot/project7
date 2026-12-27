package dev.kratos.client;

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
            it.setDeltaMovement(at.subtract(before).multiply(0.35D, 0.0D, 0.35D).add(0.0D, time > Flight.STABS && time < Flight.CRASH ? 1.0D : 0.0D, 0.0D)); // its wings beat wildly
            height += flight.rises(time);
            if (it.posPointer >= 0) {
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
        if (time >= Flight.MOUNTED - 6 && minecraft.level.getEntity(dragon) instanceof EnderDragon it) {
            stands(it);
            double part = Math.min(1.0D, (time - Flight.MOUNTED + 6.0D) / 6.0D) * (1.0D - Mth.clamp((time - Flight.LEAVES) / 8.0D, 0.0D, 1.0D));
            seat = seat.add(Flight.way(flight.yaw(time - 7.0D)).scale(ahead * part)).add(0.0D, up * part, 0.0D);
        }
        he.show(seat, flight.looks(time));
        return true;
    }

    /** So much further ahead, and so much higher than the flight has it, is what he stands on: its back goes up and down with its wings, and its neck is never the same. */
    private double ahead, up;

    private void stands(EnderDragon it) {
        double beat = it.flapTime * Math.PI * 2.0D, swing = Math.sin(beat - 1.0D) + 1.0D, sinks = (swing * swing + swing * 2.0D) * 0.05D;
        double y = 20.0D, z = -12.0D;
        for (int i = 0; i < 5; i++) { // as its picture is put together
            double bent = Math.cos(i * 0.45D + beat) * 0.15D;
            y += Math.sin(bent) * 10.0D;
            z -= Math.cos(bent) * 10.0D;
        }
        double walks = Flight.walks(time), back = 3.251D - sinks - Flight.BACK_UP, head = 3.501D - sinks - (y - 8.0D) / 16.0D - Flight.HEAD_UP;
        ahead = Mth.lerp(walks, 0.0D, 2.0D - z / 16.0D - Flight.HEAD);
        up = Mth.lerp(walks, back, head);
    }
}
