package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.model.EntityModel;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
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
    static final float THIGH = 7.5F, SHIN = 8.1F, HIP = 8.4F, GROUND = 24.0F;

    private final Rig rig = Rig.load("/assets/kratos/kratos_model.bin");
    final Rig.Bone root = rig.bone("root"), torso = rig.bone("torso"), hips = rig.bone("hips"), body = rig.bone("body"), head = rig.bone("head");
    final Rig.Bone rightArm = rig.bone("right_arm"), rightForearm = rig.bone("right_forearm"), leftArm = rig.bone("left_arm"), leftForearm = rig.bone("left_forearm");
    final Rig.Bone rightLeg = rig.bone("right_leg"), rightShin = rig.bone("right_shin"), rightFoot = rig.bone("right_foot");
    final Rig.Bone leftLeg = rig.bone("left_leg"), leftShin = rig.bone("left_shin"), leftFoot = rig.bone("left_foot");
    private final Rig.Bone front = rig.bone("cloth_front"), back = rig.bone("cloth_back"), rightFlap = rig.bone("cloth_right"), leftFlap = rig.bone("cloth_left");
    /** So many pixels of the figure are a block of the world. */
    private static final double PIXELS = 16.0D / KratosEntity.SIZE;
    private float partial;
    final Grasp grasp = new Grasp();
    private final Jaw jaw = new Jaw(rig.bone("skull").quads);

    {
        rig.bone("skull").skin = jaw;
    }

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
        float busy = motion.follow(fight(kratos, now, pose), 0.55F);
        float down = kneeling(kratos, now);
        if (down > 0.0F) {
            blend(pose, new float[]{30.0F + 2.0F * breath, 0, 0, pose[SPIN], 0, 8.1F, 0, -6.6F, 0, 6.4F, 0}, down);
        }
        float rate = Mth.lerp(busy, 0.55F, 1.7F);

        pose[HIPS] = Math.max(pose[HIPS], duck(kratos));
        float low = motion.follow(pose[HIPS], rate);
        float air = motion.follow(pose[AIR], rate);
        float spin = pose[SPIN];
        float turning = motion.fresh || motion.passed <= 0.0F ? 0.0F : Mth.clamp(Mth.wrapDegrees(spin - motion.spin) / motion.passed, -60.0F, 60.0F);
        motion.spin = spin;
        float rising = motion.fresh || motion.passed <= 0.0F ? 0.0F : (air - motion.air) / motion.passed;
        motion.air = air;

        float flip = pose[FLIP] * Mth.DEG_TO_RAD;
        root.turn(flip, spin * Mth.DEG_TO_RAD, 0.0F);
        root.dy = low - air + HIP - HIP * Mth.cos(flip); // he turns over round his hips
        float over = -HIP * Mth.sin(flip);
        root.dx = over * Mth.sin(root.y);
        root.dz = over * Mth.cos(root.y);
        // A blow begins in the hips; the shoulders come after them, and further.
        float lean = motion.follow(pose[LEAN], rate) * Mth.DEG_TO_RAD;
        float swing = pose[TWIST] * Mth.DEG_TO_RAD;
        float hipTurn = motion.follow(swing * 0.44F, rate * 1.25F);
        torso.turn(lean, motion.follow(swing, rate * 0.85F), motion.follow(pose[ROLL], rate) * Mth.DEG_TO_RAD);
        torso.dz = -torso.x * 1.1F;
        hips.turn(Mth.clamp(lean * 0.34F, -0.22F, 0.42F), hipTurn, torso.z * 0.4F);

        float wide = 2.7F + 0.9F * Move.smooth(drawn) + 0.8F * busy;
        float[] ahead = {motion.follow(pose[RIGHT_Z], rate), motion.follow(pose[LEFT_Z], rate)};
        float[] up = {motion.follow(pose[RIGHT_Y], rate), motion.follow(pose[LEFT_Y], rate)};
        boolean loose = air > 0.8F || Math.abs(turning) > 13.0F || Math.abs(Mth.wrapDegrees(pose[FLIP])) > 4.0F || down > 0.02F;
        legs(kratos, motion, yaw, ahead, up, wide, low, loose, Math.max(busy, 1.0F - Move.smooth((speed - 0.12F) / 0.25F)));

        for (int hand = 1; hand >= -1; hand -= 2) {
            arm(kratos, motion, hand, now, yaw, walk, speed, drawn, down, breath, busy);
        }

        // The head keeps its eyes on the enemy, whatever the shoulders do.
        float look = Mth.clamp(headYaw, -80.0F, 80.0F) * Mth.DEG_TO_RAD;
        boolean whirls = Math.abs(Mth.wrapDegrees(spin)) > 8.0F || Math.abs(turning) > 4.0F;
        float headX = down > 0.5F ? 0.5F : Mth.clamp(headPitch, -50.0F, 50.0F) * Mth.DEG_TO_RAD - torso.x * 0.9F;
        head.turn(motion.follow(headX, 0.7F), motion.follow(whirls ? -0.25F * Math.signum(turning) : Mth.clamp(look - torso.y, -1.25F, 1.25F), 0.7F), -torso.z);
        jaw.open = Lips.open(kratos, now);
        head.x -= 0.09F * jaw.open; // he throws his words at them
        grasp.solve(this, kratos, motion, now, yaw, drawn);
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

    /** Under a low ceiling he bends his knees, so many pixels deep. */
    private static float duck(KratosEntity kratos) {
        BlockPos above = BlockPos.containing(kratos.getX(), kratos.getY() + 2.05D, kratos.getZ());
        return kratos.level().getBlockState(above).isSuffocating(kratos.level(), above) ? 6.4F : 0.0F;
    }

    /** The feet go where the pose wants them, but not through the ground and not along it: Feet makes steps out of that. */
    private void legs(KratosEntity kratos, Motion motion, float yaw, float[] ahead, float[] up, float wide, float low, boolean loose, float stick) {
        Vec3 at = kratos.getPosition(partial);
        double turn = Math.toRadians(180.0F - yaw);
        double cos = Math.cos(turn), sin = Math.sin(turn), spinCos = Math.cos(root.y), spinSin = Math.sin(root.y);
        double[] x = new double[2], z = new double[2];
        float[] toes = new float[2];
        boolean[] down = new boolean[2];
        for (int i = 0; i < 2; i++) {
            int side = i == 0 ? -1 : 1;
            double fx = side * wide, fz = -ahead[i];
            double mx = -(fx * spinCos + fz * spinSin + root.dx) / PIXELS, mz = (-fx * spinSin + fz * spinCos + root.dz) / PIXELS;
            x[i] = at.x + mx * cos + mz * sin;
            z[i] = at.z - mx * sin + mz * cos;
            toes[i] = yaw + root.y * Mth.RAD_TO_DEG - side * 11.0F;
            down[i] = up[i] < 0.55F;
        }
        if (stick < 0.04F) {
            motion.feet.forget();
        }
        motion.feet.move(x, z, toes, down, loose, motion.passed);
        for (int i = 0; i < 2; i++) {
            int side = i == 0 ? -1 : 1;
            // Back from the world into the figure.
            double wx = motion.feet.x(i) - at.x, wz = motion.feet.z(i) - at.z;
            double mx = -(wx * cos - wz * sin) * PIXELS - root.dx, mz = (wx * sin + wz * cos) * PIXELS - root.dz;
            float fx = Mth.lerp(stick, side * wide, (float) (mx * spinCos - mz * spinSin));
            float fz = Mth.lerp(stick, -ahead[i], (float) (mx * spinSin + mz * spinCos));
            float toe = Mth.lerp(stick, side * 11.0F, Mth.wrapDegrees(yaw + root.y * Mth.RAD_TO_DEG - motion.feet.yaw(i)));
            leg(i == 0 ? rightLeg : leftLeg, i == 0 ? rightShin : leftShin, i == 0 ? rightFoot : leftFoot, side, fx, fz, up[i] + motion.feet.lift(i) * stick, -toe * Mth.DEG_TO_RAD, low);
        }
    }

    /** Bends the knee so that the foot gets to where it belongs, wherever the hips have gone. */
    private void leg(Rig.Bone thigh, Rig.Bone shin, Rig.Bone foot, int side, float x, float z, float up, float toe, float low) {
        Quaternionf pelvis = hips.turned();
        Vector3f joint = new Vector3f(side * 2.15F, 1.4F, 0.0F).rotate(pelvis).add(0.0F, 7.0F, 0.0F);
        Vector3f way = new Vector3f(x, Math.max(joint.y + 3.5F, GROUND - up - low - 1.6F), z).sub(joint);
        Quaternionf back = new Quaternionf(pelvis).conjugate();
        way.rotate(back);
        // The knee points about where the toes point.
        float open = Mth.clamp((toe - hips.y) * 0.65F, -0.9F, 0.9F);
        way.rotateY(-open);
        float across = (float) Math.sqrt(way.x * way.x + way.y * way.y);
        float far = Mth.clamp(way.length(), 5.0F, THIGH + SHIN - 0.05F);
        float bend = (float) Math.acos(Mth.clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2.0F * THIGH * far), -1.0F, 1.0F));
        float knee = (float) Math.acos(Mth.clamp((THIGH * THIGH + SHIN * SHIN - far * far) / (2.0F * THIGH * SHIN), -1.0F, 1.0F));
        float line = (float) Mth.atan2(-way.z, across);
        thigh.turn(-(line + bend), 0.0F, (float) Mth.atan2(-way.x, way.y));
        thigh.aim = new Quaternionf().rotationY(open).mul(new Quaternionf().rotationZYX(thigh.z, 0.0F, thigh.x));
        shin.turn(Mth.PI - knee, 0.0F, 0.0F);
        // The sole lies flat; the heel comes up when the leg is far behind him or in the air.
        float behind = Math.max(0.0F, z - 4.0F);
        float heel = behind * 0.075F + Math.min(0.9F, up * 0.13F);
        foot.aim = new Quaternionf(pelvis).mul(thigh.aim).mul(shin.turned()).conjugate().mul(new Quaternionf().rotationYXZ(toe, heel, 0.0F));
        foot.dy = -behind * 0.12F;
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
            float since = now - kratos.clientStart;
            float over = kratos.clientMove.over(since);
            if (since < 4.0F) {
                over = Mth.lerp(Move.smooth(since / 4.0F), kratos.lastMove.over(now - kratos.lastStart), over);
            }
            goal.slerp(aimed(way, yaw, hand, over, hand > 0 && blade.grip() > 0.0F ? 0.42F : 0.0F), hold);
            boolean pulling = hook > 0.0F && (kratos.hookBackAt >= 0 || now - kratos.clientStart > kratos.hookFlight() + 1);
            float bent = pulling ? -1.45F : blade.grip() > 0.0F ? -0.12F - 2.2F * (1.0F - blade.grip()) : -0.10F - 0.95F * (1.0F - Move.smooth(blade.out() * 1.7F));
            elbow = Mth.lerp(hold, elbow, hook > 0.0F && !pulling ? -0.10F : bent);
        }
        float rate = Mth.lerp(Math.max(busy, hold), 0.6F, 2.4F);
        arm.aim = motion.arm(hand, goal, rate);
        forearm(hand).x = motion.follow(elbow, Mth.lerp(busy, 0.6F, 1.5F));
    }

    /** A hand takes hold of something: shoulder and elbow bend so that the fist is there. */
    void reach(PoseStack figure, Vector3f target, float part, int side) {
        Rig.Bone arm = arm(side), forearm = forearm(side);
        Matrix4f back = new Matrix4f(KratosRenderer.at(figure, arm.parent)).invert();
        Vector3f way = new Vector3f(target).mulPosition(back).mul(16.0F).sub(arm.pivot());
        float upper = forearm.pivot().y, lower = 6.7F;
        float far = Mth.clamp(way.length(), Math.abs(upper - lower) + 0.8F, upper + lower - 0.04F);
        way.normalize();
        float inner = (float) Math.acos(Mth.clamp((upper * upper + lower * lower - far * far) / (2.0F * upper * lower), -1.0F, 1.0F));
        float bend = -(Mth.PI - inner);
        Vector3f hand = new Vector3f(0.0F, upper + lower * Mth.cos(bend), lower * Mth.sin(bend)).normalize();
        Quaternionf turn = new Quaternionf().rotationTo(hand, way);
        // The elbow hangs down and a little outwards.
        Vector3f elbow = new Vector3f(0.0F, 1.0F, 0.0F).rotate(turn);
        elbow.sub(new Vector3f(way).mul(elbow.dot(way)));
        Vector3f wanted = new Vector3f(-side * 0.75F, 1.0F, 0.35F);
        wanted.sub(new Vector3f(way).mul(wanted.dot(way)));
        if (elbow.lengthSquared() > 1.0E-4F && wanted.lengthSquared() > 1.0E-4F) {
            elbow.normalize();
            wanted.normalize();
            float angle = (float) Math.atan2(new Vector3f(elbow).cross(wanted).dot(way), elbow.dot(wanted));
            turn.premul(new Quaternionf().rotationAxis(angle, way));
        }
        arm.aim = new Quaternionf(arm.turned()).slerp(turn, part);
        forearm.x = Mth.lerp(part, forearm.x, bend);
    }

    private static float hooking(KratosEntity kratos, float now) {
        if (!kratos.clientMove.chained()) {
            return 0.0F;
        }
        float in = Move.smooth((now - kratos.clientStart) / 3.0F);
        return kratos.hookBackAt < 0 ? in : in * (1.0F - Move.smooth((now - kratos.hookBackAt - 2.0F) / 5.0F));
    }

    /** The turn that makes an arm on this body point that way, as far as a shoulder allows. */
    private Quaternionf aimed(Vec3 way, float yaw, int hand, float over, float sink) {
        double a = Math.toRadians(yaw);
        double ahead = -way.x * Math.sin(a) + way.z * Math.cos(a);
        double aside = -way.x * Math.cos(a) - way.z * Math.sin(a);
        Vector3f to = new Vector3f((float) -aside, (float) -way.y, (float) -ahead);
        // Haft and arm are not one stick: the hand is lower than the axe is long.
        to.y += sink * (1.0F - Math.abs(to.y));
        to.normalize();
        to.rotate(new Quaternionf(root.turned()).mul(torso.turned()).conjugate());
        if (over > 0.0F) {
            to.lerp(new Vector3f(-0.16F * hand, -1.0F, -0.26F).normalize(), over).normalize();
        }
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
        float tilt = hips.x; // it hangs down, however he bends
        front.x = motion.hang(0, Math.min(forward * 0.60F, -tilt) - 0.04F + wind - whirl - fall, 0.0F);
        back.x = motion.hang(1, Math.max(backward * 0.85F, 0.05F - tilt) + 0.35F * speed + wind + whirl + fall, 0.0F);
        rightFlap.z = motion.hang(2, 0.10F + 0.10F * speed + whirl + fall * 0.6F + Math.max(0.0F, rightLeg.z), 0.0F);
        leftFlap.z = motion.hang(3, -0.10F - 0.10F * speed - whirl - fall * 0.6F + Math.min(0.0F, leftLeg.z), 0.0F);
        front.x = Math.min(front.x, forward * 0.52F + 0.02F);
        back.x = Math.max(back.x, backward * 0.80F);
        rightFlap.x = rightLeg.x * 0.55F;
        leftFlap.x = leftLeg.x * 0.55F;
    }

    @Override
    public void renderToBuffer(PoseStack pose, VertexConsumer out, int light, int overlay, float r, float g, float b, float a) {
        rig.render(pose, out, light, overlay, r, g, b, a);
    }
}
