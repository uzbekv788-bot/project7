package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.model.EntityModel;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * How he stands, walks and fights. The moves say where the blades, the shoulders, the hips and the feet are; from that the
 * knees and the arms follow by themselves: a foot stays where it is put while the body moves above it.
 */
final class KratosModel extends EntityModel<KratosEntity> {
    // The places in Move.body().
    private static final int LEAN = 0, TWIST = 1, ROLL = 2, SPIN = 3, FLIP = 4, HIPS = 5, AIR = 6, RIGHT_Z = 7, RIGHT_Y = 8, LEFT_Z = 9, LEFT_Y = 10;
    /** From the hip to the knee, from there to the sole, and the height of the hips when he stands up straight, in pixels. */
    private static final float THIGH = 7.5F, SHIN = 8.1F, HIP = 8.4F, GROUND = 24.0F;

    private final Rig rig = Rig.load("/assets/kratos/kratos_model.bin");
    final Rig.Bone root = rig.bone("root"), torso = rig.bone("torso"), body = rig.bone("body"), head = rig.bone("head");
    private final Rig.Bone rightArm = rig.bone("right_arm"), rightForearm = rig.bone("right_forearm"), leftArm = rig.bone("left_arm"), leftForearm = rig.bone("left_forearm");
    private final Rig.Bone rightLeg = rig.bone("right_leg"), rightShin = rig.bone("right_shin"), rightFoot = rig.bone("right_foot");
    private final Rig.Bone leftLeg = rig.bone("left_leg"), leftShin = rig.bone("left_shin"), leftFoot = rig.bone("left_foot");
    private final Rig.Bone front = rig.bone("cloth_front"), back = rig.bone("cloth_back"), rightFlap = rig.bone("cloth_right"), leftFlap = rig.bone("cloth_left");
    private float partial;

    Rig.Bone arm(int hand) {
        return hand == Move.RIGHT_HAND ? rightArm : leftArm;
    }

    Rig.Bone forearm(int hand) {
        return hand == Move.RIGHT_HAND ? rightForearm : leftForearm;
    }

    @Override
    public void prepareMobModel(KratosEntity kratos, float walk, float speed, float partial) {
        this.partial = partial;
    }

    /** 0 on the back, 1 in his hands. */
    static float drawn(KratosEntity kratos, float now) {
        float since = Mth.clamp((now - kratos.drawnAt) / 9.0F, 0.0F, 1.0F);
        return kratos.isDrawn() ? since : 1.0F - since;
    }

    @Override
    public void setupAnim(KratosEntity kratos, float walk, float speed, float age, float headYaw, float headPitch) {
        rig.reset();
        float now = kratos.tickCount + partial;
        float yaw = Mth.rotLerp(partial, kratos.yBodyRotO, kratos.yBodyRot);
        Motion motion = Motion.of(kratos);
        motion.begin(now);
        speed = Math.min(1.0F, speed);
        float drawn = drawn(kratos, now);
        float breath = Mth.sin(age * 0.075F);

        float[] pose = stand(walk, speed, Move.smooth(drawn), breath);
        float busy = fight(kratos, now, pose);
        float down = kneeling(kratos, now);
        if (down > 0.0F) {
            blend(pose, new float[]{30.0F + 2.0F * breath, 0, 0, pose[SPIN], 0, 8.1F, 0, -6.6F, 0, 6.4F, 0}, down);
        }
        float rate = Mth.lerp(busy, 0.55F, 1.7F);

        float hips = motion.follow(pose[HIPS], rate);
        float air = motion.follow(pose[AIR], rate);
        float spin = pose[SPIN];
        float turning = motion.fresh || motion.passed <= 0.0F ? 0.0F : Mth.clamp(Mth.wrapDegrees(spin - motion.spin) / motion.passed, -60.0F, 60.0F);
        motion.spin = spin;
        float rising = motion.fresh || motion.passed <= 0.0F ? 0.0F : (air - motion.air) / motion.passed;
        motion.air = air;

        float flip = pose[FLIP] * Mth.DEG_TO_RAD;
        root.turn(flip, spin * Mth.DEG_TO_RAD, 0.0F);
        root.dy = hips - air + HIP - HIP * Mth.cos(flip); // he turns over round his hips
        float over = -HIP * Mth.sin(flip);
        root.dx = over * Mth.sin(root.y);
        root.dz = over * Mth.cos(root.y);
        torso.turn(motion.follow(pose[LEAN], rate) * Mth.DEG_TO_RAD, motion.follow(pose[TWIST], rate) * Mth.DEG_TO_RAD, motion.follow(pose[ROLL], rate) * Mth.DEG_TO_RAD);
        torso.dz = -torso.x * 1.1F;

        float wide = 2.7F + 0.9F * Move.smooth(drawn) + 0.8F * busy;
        leg(rightLeg, rightShin, rightFoot, -1.0F, motion.follow(pose[RIGHT_Z], rate), motion.follow(pose[RIGHT_Y], rate), wide, hips);
        leg(leftLeg, leftShin, leftFoot, 1.0F, motion.follow(pose[LEFT_Z], rate), motion.follow(pose[LEFT_Y], rate), wide, hips);

        for (int hand = -1; hand <= 1; hand += 2) {
            arm(kratos, motion, hand, now, yaw, walk, speed, drawn, down, breath, busy);
        }

        // The head keeps its eyes on the enemy, whatever the shoulders do.
        float look = Mth.clamp(headYaw, -80.0F, 80.0F) * Mth.DEG_TO_RAD;
        boolean whirls = Math.abs(Mth.wrapDegrees(spin)) > 8.0F || Math.abs(turning) > 4.0F;
        float headX = down > 0.5F ? 0.5F : Mth.clamp(headPitch, -50.0F, 50.0F) * Mth.DEG_TO_RAD - torso.x * 0.9F;
        head.turn(motion.follow(headX, 0.7F), motion.follow(whirls ? -0.25F * Math.signum(turning) : Mth.clamp(look - torso.y, -1.25F, 1.25F), 0.7F), -torso.z);
        cloth(motion, speed, age, turning, rising);
        super.young = false;
    }

    /** Standing about, walking and running, and the low stance with one foot in front once the blades are out. */
    private static float[] stand(float walk, float speed, float armed, float breath) {
        float run = Move.smooth((speed - 0.5F) / 0.4F);
        float phase = walk * 0.62F;
        float stride = Mth.lerp(run, 5.2F, 9.5F) * Math.min(1.0F, speed * 1.5F);
        float raise = Mth.lerp(run, 2.0F, 5.0F) * Math.min(1.0F, speed * 1.6F);
        float swing = Mth.cos(phase);
        float bob = Mth.cos(phase * 2.0F);
        float[] go = {4.0F + 5.0F * speed + 15.0F * run, -swing * 9.0F * speed, 0.0F, 0.0F, 0.0F, 0.7F + speed * (0.7F + 0.6F * bob) + 1.1F * run, run * Math.max(0.0F, -bob) * 1.1F,
                swing * stride - 2.0F * run, Math.max(0.0F, -Mth.sin(phase)) * raise, -swing * stride - 2.0F * run, Math.max(0.0F, Mth.sin(phase)) * raise};
        float still = 1.0F - Move.smooth(speed * 2.6F);
        blend(go, new float[]{2.0F + breath * 0.8F, 0, 0, 0, 0, 0.45F + 0.1F * breath, 0, -0.8F, 0, 0.8F, 0}, still);
        float[] ready = Move.NONE.body(0.0F);
        ready[LEAN] += breath * 1.4F;
        ready[HIPS] += breath * 0.22F;
        blend(go, ready, armed * still);
        go[LEAN] += 8.0F * armed * (1.0F - still);
        return go;
    }

    private static void blend(float[] pose, float[] to, float part) {
        for (int i = 0; i < pose.length; i++) {
            pose[i] += (to[i] - pose[i]) * part;
        }
    }

    /** Puts the move into the pose, and what is left of the one before. Returns how busy he is with it. */
    private static float fight(KratosEntity kratos, float now, float[] pose) {
        float since = now - kratos.clientStart;
        float before = now - kratos.lastStart;
        float[] rest = pose.clone();
        if (kratos.lastMove != Move.NONE && since < 5.0F && before < kratos.lastMove.ticks) {
            put(pose, kratos.lastMove, before);
        }
        if (kratos.clientMove == Move.NONE) {
            blend(pose, rest, Move.smooth(since / 5.0F));
            return 1.0F - Move.smooth(since / 5.0F);
        }
        if (since >= kratos.clientMove.ticks) {
            return 0.0F;
        }
        float[] fresh = rest.clone();
        put(fresh, kratos.clientMove, since);
        // Whole turns do not count when one move goes over into another.
        pose[SPIN] = fresh[SPIN] + Mth.wrapDegrees(pose[SPIN] - fresh[SPIN]);
        pose[FLIP] = fresh[FLIP] + Mth.wrapDegrees(pose[FLIP] - fresh[FLIP]);
        blend(pose, fresh, Move.smooth(since / 4.0F));
        return 1.0F;
    }

    private static void put(float[] pose, Move move, float tick) {
        float part = 1.0F - Move.smooth((tick - move.ticks + 5.0F) / 5.0F);
        float[] at = move.body(tick);
        pose[SPIN] = at[SPIN] + Mth.wrapDegrees(pose[SPIN] - at[SPIN]);
        pose[FLIP] = at[FLIP] + Mth.wrapDegrees(pose[FLIP] - at[FLIP]);
        blend(pose, at, part);
    }

    private static float kneeling(KratosEntity kratos, float now) {
        float since = Move.smooth((now - kratos.kneltAt) / 12.0F);
        return kratos.isKneeling() ? since : 1.0F - since;
    }

    /** Bends the knee so that the foot gets to where it belongs: so far in front, so high, and so far to the side. */
    private static void leg(Rig.Bone thigh, Rig.Bone shin, Rig.Bone foot, float side, float ahead, float up, float wide, float hips) {
        float x = side * (wide - 2.15F);
        float y = Math.max(3.5F, GROUND - up - hips - HIP);
        float across = (float) Math.sqrt(x * x + y * y);
        float far = Mth.clamp((float) Math.sqrt(across * across + ahead * ahead), 5.0F, THIGH + SHIN - 0.05F);
        float open = (float) Math.acos(Mth.clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2.0F * THIGH * far), -1.0F, 1.0F));
        float knee = (float) Math.acos(Mth.clamp((THIGH * THIGH + SHIN * SHIN - far * far) / (2.0F * THIGH * SHIN), -1.0F, 1.0F));
        float line = (float) Mth.atan2(ahead, across);
        thigh.turn(-(line + open), 0.0F, (float) Mth.atan2(-x, y));
        shin.turn(Mth.PI - knee, 0.0F, 0.0F);
        // The sole lies flat; the heel comes up when the leg is far behind him or in the air.
        float heel = Math.max(0.0F, -ahead - 4.0F) * 0.075F + Math.min(0.9F, up * 0.13F);
        foot.turn(-(thigh.x + shin.x) + heel, -side * 0.18F, -thigh.z);
        foot.dy = -Math.max(0.0F, -ahead - 4.0F) * 0.12F;
    }

    /** At rest it hangs or holds the blade ready; in a fight it points to where the blade is, and the elbow gives way. */
    private void arm(KratosEntity kratos, Motion motion, int hand, float now, float yaw, float walk, float speed, float drawn, float down, float breath, float busy) {
        Rig.Bone arm = arm(hand);
        float armed = Move.smooth(drawn);
        float run = Move.smooth((speed - 0.5F) / 0.4F);
        float swing = Mth.cos(walk * 0.62F) * hand * -0.62F * Math.min(1.0F, speed * 1.4F) * (1.0F + 0.35F * run);
        float x = Mth.lerp(armed, swing + 0.02F, (hand > 0 ? -0.95F : 0.42F) + swing * 0.55F);
        float z = Mth.lerp(armed, 0.21F + breath * 0.02F, hand > 0 ? 0.30F : 0.62F) * hand;
        float elbow = Mth.lerp(armed, -0.30F - 0.9F * run, hand > 0 ? -0.34F : -0.72F) - breath * 0.02F;
        float reach = Mth.sin(drawn * Mth.PI);
        if (reach > 0.01F) { // for the handles over his shoulders
            x = Mth.lerp(reach, x, -2.75F);
            z = Mth.lerp(reach, z, 0.34F * hand);
            elbow = Mth.lerp(reach, elbow, -1.35F);
        }
        x = Mth.lerp(down, x, hand > 0 ? -0.62F : -1.02F);
        z = Mth.lerp(down, z, (hand > 0 ? 0.26F : 0.02F) * hand);
        elbow = Mth.lerp(down, elbow, hand > 0 ? -0.30F : -0.95F);
        Quaternionf goal = new Quaternionf().rotationZYX(z, 0.0F, x);

        float hook = hand > 0 || kratos.clientMove == Move.ZIP ? hooking(kratos, now) : 0.0F;
        KratosEntity.Blade blade = kratos.blade(hand, now + 0.7F); // the hand is ahead of the blade
        float hold = hook > 0.0F ? hook : Math.max(Move.smooth((blade.out() - 0.015F) / 0.13F), Move.smooth(blade.grip() * 2.0F));
        if (hold > 0.0F) {
            Vec3 way = hook > 0.0F ? kratos.hookWay(partial) : blade.way();
            goal.slerp(aimed(way, yaw, hand), hold);
            boolean pulling = hook > 0.0F && (kratos.hookBackAt >= 0 || now - kratos.clientStart > kratos.hookFlight() + 1);
            float bent = pulling ? -1.45F : blade.grip() > 0.0F ? -0.12F - 2.2F * (1.0F - blade.grip()) : -0.10F - 0.95F * (1.0F - Move.smooth(blade.out() * 1.7F));
            elbow = Mth.lerp(hold, elbow, hook > 0.0F && !pulling ? -0.10F : bent);
        }
        float rate = Mth.lerp(Math.max(busy, hold), 0.6F, 2.4F);
        arm.aim = motion.arm(hand, goal, rate);
        forearm(hand).x = motion.follow(elbow, Mth.lerp(busy, 0.6F, 1.5F));
    }

    private static float hooking(KratosEntity kratos, float now) {
        if (!kratos.clientMove.chained()) {
            return 0.0F;
        }
        float in = Move.smooth((now - kratos.clientStart) / 3.0F);
        return kratos.hookBackAt < 0 ? in : in * (1.0F - Move.smooth((now - kratos.hookBackAt - 2.0F) / 5.0F));
    }

    /** The turn that makes an arm on this body point that way, as far as a shoulder allows. */
    private Quaternionf aimed(Vec3 way, float yaw, int hand) {
        double a = Math.toRadians(yaw);
        double ahead = -way.x * Math.sin(a) + way.z * Math.cos(a);
        double aside = -way.x * Math.cos(a) - way.z * Math.sin(a);
        Vector3f to = new Vector3f((float) -aside, (float) -way.y, (float) -ahead);
        to.rotate(new Quaternionf(root.turned()).mul(torso.turned()).conjugate());
        // Not through his own chest, and not further back than the joint goes.
        float outwards = -to.x * hand;
        if (outwards < -0.72F) {
            to.x = 0.72F * hand;
        }
        if (to.z > 0.55F) {
            to.z = 0.55F;
        }
        to.normalize();
        return new Quaternionf().rotationTo(0.0F, 0.0F, -1.0F, to.x, to.y, to.z).rotateX(-Mth.HALF_PI);
    }

    /** The cloth lies on the thighs that push it, flies when he runs or whirls, and swings on when he stops. */
    private void cloth(Motion motion, float speed, float age, float turning, float rising) {
        float forward = Math.min(0.0F, Math.min(rightLeg.x, leftLeg.x));
        float backward = Math.max(0.0F, Math.max(rightLeg.x, leftLeg.x));
        float wind = Mth.sin(age * 0.11F) * 0.03F + Mth.sin(age * 0.55F) * 0.05F * speed;
        float whirl = Math.min(1.05F, Math.abs(turning) * 0.032F);
        float fall = Mth.clamp(-rising * 0.10F, -0.12F, 0.5F);
        front.x = motion.hang(0, forward * 0.93F - 0.04F + wind - whirl - fall, 0.0F);
        back.x = motion.hang(1, Math.max(backward * 0.85F, 0.05F) + 0.35F * speed + wind + whirl + fall, 0.0F);
        rightFlap.z = motion.hang(2, 0.10F + 0.10F * speed + whirl + fall * 0.6F + Math.max(0.0F, rightLeg.z), 0.0F);
        leftFlap.z = motion.hang(3, -0.10F - 0.10F * speed - whirl - fall * 0.6F + Math.min(0.0F, leftLeg.z), 0.0F);
        front.x = Math.min(front.x, forward * 0.85F + 0.02F);
        back.x = Math.max(back.x, backward * 0.80F);
        rightFlap.x = rightLeg.x * 0.55F;
        leftFlap.x = leftLeg.x * 0.55F;
    }

    @Override
    public void renderToBuffer(PoseStack pose, VertexConsumer out, int light, int overlay, float r, float g, float b, float a) {
        rig.render(pose, out, light, overlay, r, g, b, a);
    }
}
