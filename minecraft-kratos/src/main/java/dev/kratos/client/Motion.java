package dev.kratos.client;

import dev.kratos.entity.KratosEntity;
import net.minecraft.util.Mth;
import org.joml.Quaternionf;

import java.util.Map;
import java.util.WeakHashMap;

/**
 * What a body remembers from one picture to the next. No joint ever jumps: each of them follows where it should be with a
 * little delay, as a heavy limb does, and the cloth swings on after he has stopped.
 */
final class Motion {
    private static final Map<KratosEntity, Motion> ALL = new WeakHashMap<>();
    private static final int CLOTHS = KratosModel.STRIPS + 3;

    private final float[] joints = new float[64];
    private final Quaternionf[] arms = {new Quaternionf(), new Quaternionf()};
    private final float[] cloth = new float[CLOTHS];
    private final float[] swing = new float[CLOTHS];
    private float before = Float.NaN;
    /** Ticks since the last picture, and whether there was one lately. */
    float passed;
    boolean fresh;
    private int next;
    final Feet feet = new Feet();
    float spin;
    float air;

    /** Where the axe has been in the last pictures: the fist in the world, and the turn of the haft. */
    record Past(float time, net.minecraft.world.phys.Vec3 body, org.joml.Vector3f fist, Quaternionf turn) {
        /** Between this one and an older one, on an arc round his body. */
        net.minecraft.world.phys.Vec3 fist(Past older, float part) {
            float a = (float) Mth.atan2(fist.z, fist.x), b = (float) Mth.atan2(older.fist.z, older.fist.x);
            float turn = b - a;
            while (turn > Mth.PI) {
                turn -= Mth.TWO_PI;
            }
            while (turn < -Mth.PI) {
                turn += Mth.TWO_PI;
            }
            float far = Mth.lerp(part, (float) Math.hypot(fist.x, fist.z), (float) Math.hypot(older.fist.x, older.fist.z));
            float at = a + turn * part;
            return body.lerp(older.body, part).add(Mth.cos(at) * far, Mth.lerp(part, fist.y, older.fist.y), Mth.sin(at) * far);
        }
    }

    final java.util.ArrayDeque<Past> past = new java.util.ArrayDeque<>();

    void remember(float now, net.minecraft.world.phys.Vec3 origin, org.joml.Vector3f fist, Quaternionf turn) {
        if (!past.isEmpty() && now <= past.peekFirst().time) {
            if (now < past.peekFirst().time - 1.0F) {
                past.clear();
            } else {
                return;
            }
        }
        past.addFirst(new Past(now, origin, new org.joml.Vector3f(fist), new Quaternionf(turn)));
        while (past.size() > 3 && past.peekLast().time < now - 14.0F) {
            past.removeLast();
        }
    }

    static Motion of(KratosEntity kratos) {
        return ALL.computeIfAbsent(kratos, k -> new Motion());
    }

    void begin(float now) {
        passed = now - before;
        fresh = Float.isNaN(passed) || passed < 0.0F || passed > 12.0F;
        if (fresh) {
            passed = 0.0F;
        }
        before = now;
        next = 0;
    }

    private float part(float rate) {
        return fresh ? 1.0F : 1.0F - (float) Math.exp(-passed * rate);
    }

    /** Asked for the same joints in the same order in every picture. */
    float follow(float goal, float rate) {
        int i = next++;
        joints[i] += (goal - joints[i]) * part(rate);
        return joints[i];
    }

    Quaternionf arm(int hand, Quaternionf goal, float rate) {
        Quaternionf arm = arms[hand > 0 ? 0 : 1];
        // An arm does not get faster than an arm can: about a quarter of a turn in one tick and a half.
        float dot = Math.min(1.0F, Math.abs(arm.dot(goal)));
        float angle = 2.0F * (float) Math.acos(dot);
        float part = part(rate);
        if (!fresh && angle * part > 1.05F * passed) {
            part = 1.05F * passed / angle;
        }
        arm.slerp(goal, part).normalize();
        return new Quaternionf(arm);
    }

    /** A hanging piece of cloth, a damped pendulum. */
    float hang(int which, float goal, float push) {
        if (fresh) {
            cloth[which] = goal;
            swing[which] = 0.0F;
            return goal;
        }
        float left = passed;
        while (left > 0.0F) {
            float step = Math.min(0.25F, left);
            swing[which] += ((goal - cloth[which]) * 0.34F + push - swing[which] * 0.42F) * step;
            cloth[which] = Mth.clamp(cloth[which] + swing[which] * step, goal - 1.3F, goal + 1.3F);
            left -= step;
        }
        return cloth[which];
    }
}
