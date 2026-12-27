package dev.kratos.client;

import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import dev.kratos.rite.Net;
import dev.kratos.rite.Rite;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;

/** What the one who has called him sees: round the altar, up into the storm, down with him, and into the crater. */
final class Returning extends Curtain {
    private final Vec3 middle;
    /** Which way it is from the altar to the one who has called him, in radians. */
    private final double side;
    private final float rain, thunder;

    Returning(Minecraft minecraft, Net.Begin begin) {
        super(minecraft);
        middle = Vec3.atBottomCenterOf(begin.middle());
        side = Math.toRadians(begin.yaw());
        rain = level.getRainLevel(1.0F);
        thunder = rain > 0.01F ? level.getThunderLevel(1.0F) / rain : 0.0F;
    }

    @Override
    int end() {
        return Rite.END;
    }

    @Override
    void over() {
        level.setRainLevel(rain);
        level.setThunderLevel(thunder);
    }

    @Override
    boolean drowns(String sound) { // while he shouts out of the sky the lightning only flashes: one is to understand him
        return time > Rite.SEEN + 2 && time < Rite.IMPACT - 2 && sound.startsWith("entity.lightning_bolt");
    }

    @Override
    String says(float t) {
        return t >= Rite.SEEN + 2 && t < Rite.IMPACT + 4 ? "from_the_sky" : t >= Rite.RISES && t < Rite.RISES + 66 ? "destruction" : null;
    }

    @Override
    float white(float t) {
        return t < Rite.IMPACT ? 0.0F : t < Rite.BLOW ? 0.30F * (float) Math.exp(-(t - Rite.IMPACT) * 0.7D) : 0.85F * (float) Math.exp(-(t - Rite.BLOW) * 0.42D);
    }

    @Override
    void step(Minecraft minecraft, LocalPlayer player) {
        if (time > Rite.SEEN && left < 0) { // he has been led away from there; in the end he looks at what is left
            turnTo(player, middle.add(0.0D, -0.6D, 0.0D));
        }
        float dark = Move.smooth((time - 36) / 34.0F) * (1.0F - Move.smooth((time - Rite.HORN + 2) / 26.0F));
        if (left >= 0) {
            dark *= 1.0F - (time - left) / 24.0F;
        }
        level.setRainLevel(Math.max(rain, dark));
        level.setThunderLevel(Math.max(thunder, dark));
        if (time == Rite.SEEN + 2 && dev.kratos.entity.Voice.RECORDED) { // it fills the whole sky: from everywhere, and not from a point high above
            minecraft.getSoundManager().play(new net.minecraft.client.resources.sounds.SimpleSoundInstance(KratosMod.VOICES.get(dev.kratos.entity.Voice.FROM_THE_SKY).get().getLocation(), net.minecraft.sounds.SoundSource.NEUTRAL,
                    1.0F, 1.0F, net.minecraft.client.resources.sounds.SoundInstance.createUnseededRandom(), false, 0, net.minecraft.client.resources.sounds.SoundInstance.Attenuation.NONE, 0.0D, 0.0D, 0.0D, true));
        }
        if (time > Rite.SEEN + 2 && time < Rite.SEEN + 8) { // and his mouth goes with it
            KratosEntity he = him();
            if (he != null && !Lips.speaks(he)) {
                Lips.say(he, "sounds/from_the_sky.ogg", time - Rite.SEEN - 2);
            }
        }
        if (time == Rite.IMPACT) {
            Shake.now(1.7F, 11.0F);
        }
        if (time == Rite.BLOW + 1) {
            Shake.now(3.2F, 34.0F);
        }
    }

    /** Round the altar, or him: so far to the side (in degrees) of where the player stands. */
    private Vec3 round(double degrees, double far, double high) {
        double a = side + Math.toRadians(degrees);
        return middle.add(-Math.sin(a) * far, high, Math.cos(a) * far);
    }

    private KratosEntity him() {
        KratosEntity best = null;
        for (Entity entity : Minecraft.getInstance().level.entitiesForRendering()) {
            if (entity instanceof KratosEntity kratos && (kratos.clientMove == Move.FALL || kratos.clientMove == Move.LAND || time > Rite.IMPACT)
                    && Math.hypot(kratos.getX() - middle.x, kratos.getZ() - middle.z) < 3.0D && (best == null || kratos.tickCount < best.tickCount)) {
                best = kratos;
            }
        }
        return best;
    }

    @Override
    void picture(Minecraft minecraft, LocalPlayer player, float t, Vec3 home, Vec3 homeLook) {
        float partial = t - time;
        KratosEntity he = time >= Rite.SEEN ? him() : null;
        Vec3 his = he == null ? middle.add(0.0D, time < Rite.IMPACT ? Rite.high(middle.y) : -1.0D, 0.0D) : he.getPosition(partial);
        // Round the altar while the torches go out.
        double out = ease(t / 34.0D);
        double turn = Mth.lerp(ease(t / 70.0D), 0.0D, 52.0D);
        Vec3 a = home.lerp(round(turn, 4.9D, 2.1D), out), b = homeLook.lerp(middle.add(0.0D, 1.1D, 0.0D), out);
        // Down to the ground, and up to the sky.
        double low = ease((t - 50.0D) / 36.0D);
        a = a.lerp(round(turn, 7.6D, 0.75D), low);
        double up = ease((t - 60.0D) / 34.0D);
        b = b.lerp(middle.add(0.0D, 26.0D, 0.0D), up);
        fov = 1.0D;
        if (t > Rite.SEEN - 6) { // him, all the way down
            double catches = ease((t - Rite.SEEN + 6) / 16.0D);
            b = b.lerp(his.add(0.0D, 1.4D, 0.0D), catches);
            if (t > Rite.SEEN + 13 && t < Rite.IMPACT - 19 && he != null) { // for a moment one falls beside him
                double since = t - Rite.SEEN - 13;
                double round = side + Math.toRadians(48.0D - 0.9D * since);
                at = his.add(-Math.sin(round) * (5.4D - 0.03D * since), 2.3D - 0.05D * since, Math.cos(round) * (5.4D - 0.03D * since));
                look = his.add(-Math.sin(side) * 0.6D, -0.35D, Math.cos(side) * 0.6D); // and the ground comes nearer
                fov = 1.0D;
                return;
            }
            double far = Mth.clamp((his.y - middle.y) / 90.0D, 0.0D, 1.0D);
            fov = Mth.lerp(catches, 1.0D, Mth.lerp(ease(far), 1.08D, 0.36D));
        }
        if (t > Rite.IMPACT - 5) { // from near by: he comes down on his feet and drives it into the diamond
            double since = t - Rite.IMPACT + 5;
            at = round(84.0D - 0.55D * since, 5.6D - 0.05D * since, 2.75D); // from the side, so that one sees how he stands and how it goes in
            look = middle.add(Math.sin(side) * 0.55D, 2.30D - 0.012D * since, -Math.cos(side) * 0.55D);
            fov = 0.78D - 0.006D * since;
            if (t <= Rite.BLOW) {
                return;
            }
        }
        if (t > Rite.BLOW) { // the blow throws one back; when the dust settles one goes up to him
            double since = t - Rite.BLOW;
            a = round(turn, 7.8D + 1.3D * (1.0D - Math.exp(-since * 0.35D)), 3.3D + 0.9D * ease(since / 16.0D));
            Vec3 blade = his.add(new Vec3(middle.x - his.x, 0.0D, middle.z - his.z).scale(0.7D)); // between him and the sword
            b = blade.add(0.0D, 1.0D, 0.0D);
            double near = ease((since - 16.0D) / 26.0D), sinks = ease((since - 31.0D) / 16.0D); // over the edge first, and then down
            double round = 82.0D - 52.0D * ease((since - 30.0D) / 80.0D); // from the side one sees the blade in the ground
            Vec3 close = round(round, 3.5D, 0.0D);
            double high = Math.max(his.y + 1.6D, middle.y - 0.5D);
            a = new Vec3(Mth.lerp(near, a.x, close.x), Mth.lerp(sinks, a.y, high), Mth.lerp(near, a.z, close.z));
            b = b.lerp(blade.add(0.0D, 0.95D + 0.75D * ease((since - 48.0D) / 16.0D), 0.0D), near);
            fov = Mth.lerp(ease(since / 6.0D), 1.08D, 1.0D);
            double down = ease((t - Rite.HORN + 4.0D) / 16.0D); // and at last from below, face to face
            a = a.lerp(round(-24.0D + 0.35D * (t - Rite.HORN), 2.5D, 0.0D).multiply(1.0D, 0.0D, 1.0D).add(0.0D, his.y + 0.85D, 0.0D), down);
            b = b.lerp(his.add(0.0D, 1.45D, 0.0D), down);
        }
        if (time >= 34) {
            a = clear(player, time < Rite.BLOW ? middle.add(0.0D, 2.7D, 0.0D) : b.add(0.0D, 0.5D, 0.0D), a); // not from within the altar
        }
        at = a;
        look = b;
    }
}
