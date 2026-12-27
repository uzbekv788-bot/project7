package dev.kratos.rite;

import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;

/**
 * The last flight of the dragon, tick by tick. Server and client both know it from the beginning, so that nothing jerks: where it is, which
 * way it looks, and where on it he stands. The middle is that of the portal; the towers stand round it in a circle, 36 degrees apart.
 */
public final class Flight {
    /** The clock: it comes over him, the chains fly, they hold, he is up there, the weaving ends and he goes along its neck, he draws the sword, it goes in, the dragon falls, it hits the ground, it dies, he has said it, he is down, and it is over. */
    public static final int THROWS = 14, HOLDS = 19, MOUNTED = 40, OUT = 138, DRAWS = 172, STABS = 188, FALLS = 208, CRASH = 241, DIES = 257, SPEAKS = 279, LEAVES = 366, DOWN = 379, END = 410;
    /** The circle of the towers. */
    private static final double CIRCLE = 42.0D;
    /** From the middle of the dragon to that of its head, and where he stands on its back and on its head; as the picture of it is built. */
    private static final double BACK = 1.75D, BELLY = 1.70D;
    public static final double HEAD = 5.95D, BACK_UP = 3.02D, HEAD_UP = 2.35D;
    /** The end of its neck, right behind the head: from there he strikes. */
    private static final double NAPE = 5.30D, NAPE_UP = 2.35D;
    /** Behind the pillar in the middle it comes to rest: the head on the edge of the portal. */
    private static final double RESTS = 3.4D + HEAD;

    public final Vec3 middle, from, his;
    public final float yaw, end;
    public final int side;
    public final double ground;
    private final Vec3 inwards, last;
    private final double[] when;
    private final Vec3[] key;

    /** Middle: of the portal, at the height of its edge. End: the angle, in degrees, on which it comes in. Side: which way round. Ground: where it will lie. */
    public Flight(Vec3 middle, Vec3 from, float yaw, Vec3 his, float end, int side, double ground) {
        this.middle = middle;
        this.from = from;
        this.yaw = yaw;
        this.his = his;
        this.end = end;
        this.side = side;
        this.ground = ground;
        inwards = round(end, 1.0D, 0.0D).subtract(middle).scale(-1.0D);
        last = middle.add(inwards.scale(-RESTS)).add(0.0D, ground - BELLY - middle.y, 0.0D);
        java.util.List<Double> times = new java.util.ArrayList<>();
        java.util.List<Vec3> places = new java.util.ArrayList<>();
        Vec3 ahead = way(yaw);
        times.add(-8.0D);
        places.add(from.subtract(ahead.scale(5.0D)));
        times.add(0.0D);
        places.add(from);
        times.add(22.0D); // it comes right over him
        places.add(his.add(0.0D, 8.0D, 0.0D));
        for (int i = 0; i <= 12; i++) { // out to the towers, round the one, inside the next
            double u = i / 12.0D;
            times.add(48.0D + (OUT - 48.0D) * u);
            places.add(weave(end - side * 108.0F * (float) (1.0D - u), middle.y + 17.0D + 4.0D * Math.sin(u * 7.0D)));
        }
        double[][] in = {{152, 36, 11, 21}, {168, 31, 10, 26}, {188, 25, 6, 32}, {FALLS, 19.5, 1.5, 34.5}};
        for (double[] each : in) {
            times.add(each[0]);
            places.add(round(end + side * (float) each[2], each[1], each[3]));
        }
        when = times.stream().mapToDouble(Double::doubleValue).toArray();
        key = places.toArray(new Vec3[0]);
    }

    void write(FriendlyByteBuf out) {
        for (Vec3 each : new Vec3[]{middle, from, his}) {
            out.writeDouble(each.x);
            out.writeDouble(each.y);
            out.writeDouble(each.z);
        }
        out.writeFloat(yaw);
        out.writeFloat(end);
        out.writeByte(side);
        out.writeDouble(ground);
    }

    static Flight read(FriendlyByteBuf in) {
        Vec3 middle = new Vec3(in.readDouble(), in.readDouble(), in.readDouble()), from = new Vec3(in.readDouble(), in.readDouble(), in.readDouble()), his = new Vec3(in.readDouble(), in.readDouble(), in.readDouble());
        return new Flight(middle, from, in.readFloat(), his, in.readFloat(), in.readByte(), in.readDouble());
    }

    private Vec3 round(float angle, double far, double high) {
        double a = Math.toRadians(angle);
        return middle.add(Math.cos(a) * far, high, Math.sin(a) * far);
    }

    /** Between two towers it crosses their circle, and at the end it does so on its way in. */
    private Vec3 weave(float angle, double height) {
        double towards = -side * -Math.sin(Math.toRadians(5.0D * end)) * 5.0D;
        double far = CIRCLE + 14.0D * Math.signum(towards) * Math.cos(Math.toRadians(5.0D * angle));
        Vec3 at = round(angle, far, 0.0D);
        return new Vec3(at.x, height, at.z);
    }

    /** Whoever looks along this yaw (as men count it) looks there. */
    public static Vec3 way(float yaw) {
        return new Vec3(-Mth.sin(yaw * Mth.DEG_TO_RAD), 0.0D, Mth.cos(yaw * Mth.DEG_TO_RAD));
    }

    private static float yaw(Vec3 way) {
        return (float) Math.toDegrees(Mth.atan2(-way.x, way.z));
    }

    /** How hard it fights against the chains, from 0 to 1: in fits, the first of them is the worst. */
    public static double fights(double t) {
        double first = smooth((t - HOLDS) / 4.0D) * (1.0D - smooth((t - 52.0D) / 10.0D)), second = 0.70D * smooth((t - 66.0D) / 5.0D) * (1.0D - smooth((t - 92.0D) / 8.0D));
        double third = 0.55D * smooth((t - 106.0D) / 5.0D) * (1.0D - smooth((t - 124.0D) / 8.0D)), neck = 0.42D * smooth((t - OUT) / 6.0D) * (1.0D - smooth((t - DRAWS + 4.0D) / 8.0D));
        double hit = 0.85D * smooth((t - STABS) / 2.0D) * (1.0D - smooth((t - STABS - 6.0D) / 14.0D));
        return Math.max(Math.max(first, second), Math.max(Math.max(third, neck), hit));
    }

    /** So far it throws its head round, in degrees. What the neck does with it the picture of it knows. */
    private static double throwsHead(double t) {
        double slow = t > OUT - 4 && t < STABS ? 19.0D : 13.0D;
        return 17.0D * fights(t) * Math.sin(Math.PI * 2.0D * (t - HOLDS) / slow);
    }

    /** Where the dragon is. */
    public Vec3 dragon(double t) {
        double fights = t < FALLS ? fights(t) : 0.0D;
        Vec3 at = base(t);
        if (fights <= 0.0D) {
            return at;
        }
        Vec3 way = way(base(t, 0.8D)), right = new Vec3(-way.z, 0.0D, way.x);
        return at.add(right.scale(0.8D * fights * Math.sin(Math.PI * 2.0D * (t - HOLDS) / 13.0D + 1.0D))).add(0.0D, 0.6D * fights * Math.sin(Math.PI * 2.0D * (t - HOLDS) / 17.0D), 0.0D);
    }

    /** Without its fits. */
    private Vec3 base(double t) {
        if (t >= CRASH) {
            double since = t - CRASH;
            return last.add(0.0D, 0.55D * Math.exp(-since * 0.35D) * Math.abs(Math.sin(since * 0.55D)), 0.0D);
        }
        if (t >= FALLS) { // the wings do not carry it any more
            double u = (t - FALLS) / (CRASH - FALLS);
            Vec3 top = spline(FALLS), speed = top.subtract(spline(FALLS - 1.0D));
            double away = Mth.lerp(u * u * (3.0D - 2.0D * u), 0.0D, 1.0D);
            Vec3 at = top.lerp(last, 0.62D * u + 0.38D * away);
            return new Vec3(at.x, Mth.lerp(u * u, top.y + Math.min(6.0D, speed.y * (CRASH - FALLS)) * u * (1.0D - u), last.y), at.z);
        }
        return spline(Math.max(-7.9D, t));
    }

    private Vec3 spline(double t) {
        int i = 1;
        while (i < when.length - 2 && t > when[i + 1]) {
            i++;
        }
        if (t < when[1]) {
            i = 0;
        }
        int before = Math.max(0, i - 1), after = Math.min(when.length - 1, i + 2);
        Vec3 a = key[i], b = key[i + 1];
        double long_ = when[i + 1] - when[i], u = Mth.clamp((t - when[i]) / long_, 0.0D, 1.0D);
        Vec3 out = b.subtract(key[before]).scale(long_ / (when[i + 1] - when[before])), in = key[after].subtract(a).scale(long_ / (when[after] - when[i]));
        double u2 = u * u, u3 = u2 * u;
        return a.scale(2.0D * u3 - 3.0D * u2 + 1.0D).add(out.scale(u3 - 2.0D * u2 + u)).add(b.scale(-2.0D * u3 + 3.0D * u2)).add(in.scale(u3 - u2));
    }

    /** Which way it goes there. */
    private float base(double t, double near) {
        Vec3 way = base(t + near).subtract(base(t - near));
        return way.horizontalDistance() < 0.05D ? yaw : yaw(way);
    }

    /** Which way it looks, as men count it; a dragon counts the other way round. */
    public float yaw(double t) {
        float in = yaw(inwards);
        if (t >= FALLS) {
            return in;
        }
        float now = base(t, 0.8D);
        if (t < 10.0D) {
            now = yaw + Mth.wrapDegrees(now - yaw) * (float) smooth(t / 10.0D);
        }
        return now + Mth.wrapDegrees(in - now) * (float) smooth((t - FALLS + 16.0D) / 16.0D) + (float) throwsHead(t);
    }

    /** How far he has gone along the neck, up to its head. */
    public static double climbs(double t) {
        double u = Mth.clamp((t - OUT - 1.0D) / (DRAWS - OUT - 4.0D), 0.0D, 1.0D);
        return 0.35D * smooth(u) + 0.65D * u; // step by step, and not as on ice
    }

    /** How far he has gone from there on to the head itself, when it lies on the ground. */
    public static double walks(double t) {
        return smooth((t - DIES - 13.0D) / 12.0D);
    }

    public static double smooth(double u) {
        double p = Mth.clamp(u, 0.0D, 1.0D);
        return p * p * (3.0D - 2.0D * p);
    }

    /** How much it rises in that tick, as far as one is to see it in its neck and its back. */
    public double rises(double t) {
        double fit = t < FALLS ? 0.34D * fights(t) * Math.cos(Math.PI * 2.0D * (t - HOLDS) / 11.0D) : 0.0D;
        double hit = t > STABS && t <= STABS + 5 ? -0.55D : t > STABS + 7 && t <= STABS + 13 ? 0.38D : 0.0D; // the blow drives its head down
        double level = t > CRASH ? 0.0D : 1.0D - smooth((t - CRASH + 19.0D) / 8.0D); // before it hits the ground it lies flat in the air: it falls on its belly, not on its nose
        return Mth.clamp((base(t).y - base(t - 1.0D).y) * 0.34D, -0.42D, 0.30D) * level + fit + hit;
    }

    /** A place on it, so far ahead of its middle and so high above it: as its picture is turned, which is a little behind the times. */
    private Vec3 on(double t, double ahead, double up) {
        double turn = yaw(t - 7.0D), pitch = 0.0D;
        for (int i = 5; i < 10; i++) {
            pitch += rises(t - i);
        }
        double tilt = Math.toRadians(pitch * 10.0D), roll = Math.toRadians(1.5D * Mth.wrapDegrees(yaw(t - 5.0D) - yaw(t - 10.0D)));
        double high = 2.5D + (up - 2.5D) * Math.cos(roll), aside = (up - 2.5D) * Math.sin(roll);
        Vec3 way = way((float) turn), right = new Vec3(-way.z, 0.0D, way.x);
        return dragon(t).add(way.scale(ahead * Math.cos(tilt) - high * Math.sin(tilt))).add(0.0D, ahead * Math.sin(tilt) + high * Math.cos(tilt), 0.0D).add(right.scale(aside));
    }

    /** Where he would stand if it held still. */
    public Vec3 stand(double t) {
        double climbs = climbs(t), walks = walks(t);
        return on(t, Mth.lerp(walks, Mth.lerp(climbs, BACK, NAPE), HEAD), Mth.lerp(walks, Mth.lerp(climbs, BACK_UP, NAPE_UP), HEAD_UP));
    }

    /** Where he stands. */
    public Vec3 seat(double t) {
        if (t <= HOLDS) {
            return his;
        }
        if (t < MOUNTED) { // the chains pull him up
            double u = (t - HOLDS) / (MOUNTED - HOLDS), part = u * u * (2.0D - u);
            return his.lerp(on(t, BACK, BACK_UP), part).add(0.0D, 2.2D * Math.sin(Math.PI * u) * (1.0D - 0.4D * u), 0.0D);
        }
        Vec3 at = stand(t);
        if (t > LEAVES) {
            double u = Math.min(1.0D, (t - LEAVES) / (DOWN - LEAVES));
            at = at.lerp(down(), u).add(0.0D, 2.4D * Math.sin(Math.PI * u), 0.0D);
        }
        return at;
    }

    /** Beside it, away from the portal. */
    public Vec3 down() {
        Vec3 right = new Vec3(-inwards.z, 0.0D, inwards.x);
        return new Vec3(last.x + right.x * 5.5D * side + inwards.x * 1.5D, ground, last.z + right.z * 5.5D * side + inwards.z * 1.5D);
    }

    public float looks(double t) {
        if (t < MOUNTED) {
            Vec3 way = dragon(Math.min(t, 12.0D)).subtract(his); // he sees it come, and it takes him with it
            float to = way.horizontalDistance() < 0.5D ? yaw + 180.0F : yaw(way), then = yaw(t - 7.0D);
            return to + Mth.wrapDegrees(then - to) * (float) smooth((t - HOLDS) / 12.0D);
        }
        return yaw(t - 7.0D);
    }

    /** About where its head is, and the hole in it. Whoever wants to know it exactly has to look at the picture. */
    public Vec3 skull(double t) {
        return on(t, HEAD + 0.25D, HEAD_UP - 0.1D);
    }
}
