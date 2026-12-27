package dev.kratos.client;

import dev.kratos.rite.Flight;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/** What the owner sees of the end of the dragon: he goes up to it on his chains, behind them through the towers, along its neck, the sword, the fall, and him on its head. */
final class Riding extends Curtain {
    /** Where one picture ends and the next one begins. */
    private static final int UP = 37, BEHIND = 58, BEFORE = 104, PASSES = 141, ALONG = 171, NEAR = 209, BELOW = 247;

    private final Dragonride ride;
    private final Flight flight;
    private final Vec3 passes;
    private final boolean dark;
    private final java.util.Map<EntityType<?>, net.minecraft.client.renderer.entity.EntityRenderer<?>> before, instead;

    Riding(Minecraft minecraft, Dragonride ride) {
        super(minecraft);
        this.ride = ride;
        flight = ride.flight;
        // Beside its way between two towers, where nothing is in between.
        Vec3 there = flight.dragon(127.0D), way = Flight.way(flight.yaw(127.0D)), right = new Vec3(-way.z, 0.0D, way.x);
        Vec3 one = clear(minecraft.player, there.add(0.0D, 2.0D, 0.0D), there.add(right.scale(8.0D)).add(0.0D, 0.6D, 0.0D)), two = clear(minecraft.player, there.add(0.0D, 2.0D, 0.0D), there.add(right.scale(-8.0D)).add(0.0D, 0.6D, 0.0D));
        passes = one.distanceToSqr(there) >= two.distanceToSqr(there) ? one : two;
        dark = !minecraft.player.hasEffect(MobEffects.NIGHT_VISION);
        if (dark) { // a black dragon under a black sky: his eyes get used to it
            minecraft.player.getActiveEffectsMap().put(MobEffects.NIGHT_VISION, new MobEffectInstance(MobEffects.NIGHT_VISION, 100000, 0, false, false, false));
        }
        var renderers = minecraft.getEntityRenderDispatcher().renderers;
        instead = new java.util.HashMap<>(renderers);
        before = renderers;
        if (renderers.get(EntityType.ENDER_DRAGON) != null) {
            instead.put(EntityType.ENDER_DRAGON, Glare.around(renderers.get(EntityType.ENDER_DRAGON), minecraft));
            minecraft.getEntityRenderDispatcher().renderers = instead;
        }
    }

    @Override
    void over() {
        Minecraft minecraft = Minecraft.getInstance();
        if (dark && minecraft.player != null) {
            minecraft.player.getActiveEffectsMap().remove(MobEffects.NIGHT_VISION);
        }
        if (minecraft.getEntityRenderDispatcher().renderers == instead) {
            minecraft.getEntityRenderDispatcher().renderers = before;
        }
    }

    @Override
    int end() {
        return Flight.END;
    }

    @Override
    String says(float t) {
        return t >= Flight.SPEAKS && t < Flight.SPEAKS + 62 ? "time_end" : null;
    }

    @Override
    float white(float t) {
        float stab = t < Flight.STABS ? 0.0F : 0.40F * (float) Math.exp(-(t - Flight.STABS) * 0.5D);
        float crash = t < Flight.CRASH ? 0.0F : 0.75F * (float) Math.exp(-(t - Flight.CRASH) * 0.40D);
        float gone = t < 376.0F ? 0.0F : t < 382.0F ? 0.75F * (t - 376.0F) / 6.0F : 0.75F * (float) Math.exp(-(t - 382.0F) * 0.22D);
        return Math.max(stab, Math.max(crash, gone));
    }

    @Override
    void step(Minecraft minecraft, LocalPlayer player) {
        if (time == Flight.HOLDS + 1 || time == Flight.MOUNTED || time == 68 || time == 84 || time == 160) {
            Shake.now(1.1F, 9.0F);
        } else if (time == Flight.STABS + 1) {
            Shake.now(2.0F, 14.0F);
        } else if (time == Flight.CRASH + 1) {
            Shake.now(3.4F, 34.0F);
        }
        if (left < 0) {
            turnTo(player, flight.down().add(0.0D, 1.5D, 0.0D));
        }
    }

    private static Vec3 beside(Vec3 middle, double yaw, double far, double high) {
        double a = Math.toRadians(yaw);
        return middle.add(-Math.sin(a) * far, high, Math.cos(a) * far);
    }

    @Override
    void picture(Minecraft minecraft, LocalPlayer player, float shown, Vec3 home, Vec3 homeLook) {
        double t = ride.clock(shown - time);
        Vec3 it = flight.dragon(t), he = ride.he(shown - time).add(0.0D, 1.25D, 0.0D);
        Vec3 runs = flight.dragon(t + 8.0D).subtract(flight.dragon(t - 8.0D)); // without its fits, or one gets dizzy
        double goes = Math.toDegrees(Mth.atan2(-runs.x, runs.z));
        if (t < UP) { // from behind him: the chains fly, and he with them
            Vec3 way = flight.from.subtract(flight.his).multiply(1.0D, 0.0D, 1.0D).normalize(), right = new Vec3(-way.z, 0.0D, way.x);
            at = clear(player, flight.his.add(0.0D, 2.2D, 0.0D), flight.his.add(way.scale(-4.2D)).add(right.scale(2.6D)).add(0.0D, 1.0D + 0.03D * t, 0.0D));
            Vec3 comes = it.add(0.0D, 2.0D, 0.0D).subtract(at).normalize(), stands = he.subtract(at).normalize();
            look = at.add(stands.lerp(comes, 0.52D).normalize().scale(6.0D));
            fov = 1.18D;
        } else if (t < BEHIND) { // behind them, higher than they are
            at = clear(player, he.add(0.0D, 1.0D, 0.0D), beside(flight.dragon(t - 5.0D), goes + 180.0F, 7.5D, 6.4D - 1.2D * ease((t - UP) / 30.0D)));
            look = he.add(Flight.way((float) goes).scale(4.0D)).add(0.0D, 0.4D, 0.0D);
            fov = 1.10D;
        } else if (t < BEFORE) { // before them: how it throws its head round, and he does not let go
            at = clear(player, he.add(0.0D, 1.0D, 0.0D), beside(flight.dragon(t + 5.0D), goes - (30.0D - 0.5D * (t - BEHIND)) * flight.side, 7.6D, 4.4D));
            look = he.lerp(it.add(Flight.way((float) goes).scale(4.0D)).add(0.0D, 2.4D, 0.0D), 0.5D);
            fov = 0.92D;
        } else if (t < PASSES) { // it rushes past
            at = passes;
            look = he;
            fov = 1.0D;
        } else if (t < ALONG) { // beside its neck: step by step towards the head
            double since = t - PASSES;
            Vec3 way = Flight.way((float) goes), neck = it.add(way.scale(3.4D + 0.05D * since)).add(0.0D, 3.3D, 0.0D);
            at = beside(neck, goes + (72.0D - 0.5D * since) * flight.side, 5.2D, 0.8D);
            look = neck.lerp(he, 0.55D);
            fov = 1.0D;
        } else if (t < NEAR) { // right before its head: he draws the sword, and it goes in
            double since = t - ALONG;
            Vec3 way = Flight.way((float) goes), head = it.add(way.scale(5.9D)).add(0.0D, 3.3D, 0.0D);
            at = beside(head, goes + (66.0D - 0.55D * since) * flight.side, 5.3D - 0.02D * since, 0.7D);
            look = head.lerp(he, 0.75D).add(0.0D, -0.15D, 0.0D);
            fov = 0.95D;
        } else if (t < BELOW) { // from the ground, beyond the portal: it comes down
            Vec3 in = Flight.way(flight.yaw(Flight.CRASH)), right = new Vec3(-in.z, 0.0D, in.x);
            Vec3 there = flight.middle.add(in.scale(9.5D)).add(right.scale(6.5D * flight.side));
            at = new Vec3(there.x, Math.max(flight.ground, level.getHeight(Heightmap.Types.MOTION_BLOCKING, Mth.floor(there.x), Mth.floor(there.z))) + 1.7D, there.z);
            look = it.add(0.0D, 2.0D, 0.0D);
            fov = 0.95D;
        } else { // and at last he stands on its head
            double since = t - BELOW, out = ease((t - 334.0D) / 44.0D);
            double turn = 104.0D - 0.36D * Math.min(since, 100.0D), far = Mth.lerp(ease(since / 40.0D), 9.0D, 5.4D), high = Mth.lerp(ease(since / 40.0D), 3.0D, 0.55D);
            Vec3 stands = flight.seat(Math.min(t, Flight.LEAVES)).add(0.0D, 1.25D, 0.0D);
            at = beside(stands, flight.looks(Flight.DIES) + turn * flight.side, Mth.lerp(out, far, 16.0D), Mth.lerp(out, high, 5.5D));
            double floor = level.getHeight(Heightmap.Types.MOTION_BLOCKING, Mth.floor(at.x), Mth.floor(at.z)) + 0.9D;
            at = new Vec3(at.x, Math.max(at.y, floor), at.z);
            look = stands.add(0.0D, 0.10D, 0.0D);
            fov = 1.05D;
        }
    }
}
