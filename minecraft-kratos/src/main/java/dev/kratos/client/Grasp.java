package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;

/**
 * How he holds the axe in this very picture. The fist is where the arm has got to; from there the haft goes where the blow wants
 * it, but never through his own body, his legs or the ground, and the left hand takes hold of it where both are needed.
 */
final class Grasp {
    /** From his fist to the point of the haft, and to the head (tools/leviathan.py prints both). */
    private static final float LOW = 6.5F / 16.0F, HEAD = 18.7F / 16.0F;
    private float low = LOW, head = HEAD;
    /** The head of the axe stands off to one side so far. */
    private float wide = 0.42F;
    /** Where the left hand is on the haft, and where it goes if that is too far away. */
    private static final float BELOW = -0.24F, ABOVE = 0.34F;

    boolean held;
    final Vector3f at = new Vector3f();
    final Quaternionf turn = new Quaternionf();
    float firm;

    private record Limb(Vector3f a, Vector3f b, float thick) {
    }

    /** What is not in his hand: it flies, or sticks in somebody. */
    static boolean gone(Move move, float since, KratosEntity kratos) {
        if (move.orbits()) {
            return move.aloft(since) != null;
        }
        return move.release() > 0 && since > move.release() || move.catches() > 0 && since < move.catches();
    }

    void solve(KratosModel model, KratosEntity kratos, Motion motion, float now, float yaw, float drawn) {
        held = false;
        float sword = KratosRenderer.swordShare(kratos, now);
        low = sword > 0.5F ? Olympus.END : LOW;
        head = sword > 0.5F ? Olympus.TIP : HEAD;
        wide = sword > 0.5F ? 0.14F : 0.42F;
        float inHand = Math.max(sword, KratosRenderer.axeShare(kratos, now)) * (1.0F - KratosRenderer.away(kratos, now)) * Move.smooth((drawn - 0.4F) / 0.3F);
        Move move = kratos.clientMove;
        float since = now - kratos.clientStart;
        if (inHand <= 0.0F || gone(move, since, kratos)) {
            motion.past.clear();
            return;
        }
        held = true;
        PoseStack figure = new PoseStack();
        figure.mulPose(Axis.YP.rotationDegrees(180.0F - yaw));
        figure.scale(-KratosEntity.SIZE, -KratosEntity.SIZE, KratosEntity.SIZE);
        figure.translate(0.0F, -1.501F, 0.0F);
        KratosRenderer.Held rest = KratosRenderer.fist(KratosRenderer.at(figure, model.forearm(Move.RIGHT_HAND)));
        at.set(rest.at());
        turn.set(rest.turn());
        // The way of the blow. The one before counts until the new one has got hold of him.
        Move shown = move.fist() ? move : kratos.lastMove.fist() ? kratos.lastMove : null;
        firm = 0.0F;
        float across = 0.0F;
        if (shown != null) {
            KratosEntity.Blade hold = kratos.blade(Move.RIGHT_HAND, now);
            firm = Move.smooth(hold.grip() * 2.2F) * inHand;
            // The head is heavy: it comes after the hand.
            Vector3f before = kratos.blade(Move.RIGHT_HAND, now - 1.1F).way().toVector3f();
            float whirl = Move.smooth((0.45F - before.dot(hold.way().toVector3f())) / 0.45F);
            Vector3f haft = hold.way().toVector3f().lerp(before, 0.5F);
            if (whirl > 0.0F && at.x * at.x + at.z * at.z > 0.04F) { // so fast that there is no middle between the two any more: it is flung straight outwards
                haft.lerp(new Vector3f(at.x, 0.0F, at.z).normalize().add(0.0F, (float) hold.way().y, 0.0F).normalize(), whirl);
            }
            if (haft.lengthSquared() > 1.0E-4F && firm > 0.0F) {
                haft.normalize();
                Vector3f edge = KratosRenderer.plane(shown, kratos.headingAt(now), now - (move.fist() ? kratos.clientStart : kratos.lastStart)).cross(haft);
                Quaternionf aimed = KratosRenderer.turned(haft, edge);
                if (move == Move.THAMUR) { // across, from one fist to the other
                    Vector3f to = new Vector3f(at).sub(KratosRenderer.fist(KratosRenderer.at(figure, model.forearm(Move.LEFT_HAND))).at());
                    across = Move.smooth((since - 6.0F) / 8.0F) * (1.0F - Move.smooth((since - 82.0F) / 4.0F));
                    if (to.lengthSquared() > 0.01F) {
                        aimed.slerp(KratosRenderer.turned(to.normalize(), new Vector3f(0.0F, 1.0F, 0.0F)), across);
                    }
                }
                turn.slerp(aimed, firm);
            }
        }
        float thrust = move == Move.IMPALE ? Move.smooth(since / 4.0F) * (1.0F - Move.smooth((since - 62.0F) / 9.0F)) : 0.0F;
        if (thrust > 0.0F) {
            impale(model, kratos, figure, now, since, thrust);
        }
        float planted = plants(kratos, since);
        if (planted > 0.0F) {
            plant(model, kratos, figure, now, since, planted);
            thrust = planted;
        }
        if (across < 0.5F && thrust < 0.5F) {
            clear(limbs(model, figure));
        }
        float both = (move.both(since) * Move.smooth(since / 3.0F) + (since < 4.0F ? kratos.lastMove.both(now - kratos.lastStart) * (1.0F - Move.smooth(since / 4.0F)) : 0.0F)) * inHand * (1.0F - across);
        if (since < 4.0F && move.both(0.0F) > 0.5F) {
            both = Math.max(both, Math.min(move.both(since), kratos.lastMove.both(now - kratos.lastStart)) * inHand);
        }
        if (both > 0.01F) {
            Vector3f way = new Vector3f(0.0F, 1.0F, 0.0F).rotate(turn);
            Vector3f shoulder = model.leftArm.pivot().div(16.0F).mulPosition(KratosRenderer.at(figure, model.leftArm.parent));
            float far = new Vector3f(way).mul(BELOW).add(at).distance(shoulder);
            float where = sword > 0.5F ? -0.13F : Mth.lerp(Move.smooth((far - 0.76F) / 0.16F), BELOW, ABOVE);
            model.reach(figure, new Vector3f(way).mul(where).add(at), Math.min(1.0F, both), Move.LEFT_HAND, planted > 0.5F ? 0.42F : 0.75F);
        }
        motion.remember(now, kratos.getPosition(1.0F).add(kratos.getPosition(0.0F).subtract(kratos.getPosition(1.0F)).scale(1.0D - Mth.frac(now))), at, turn);
    }

    /** So long he takes from one grip of a hand to its next one, on his way along the neck: two steps. */
    private static final float GRIP = 12.0F, PULLS = 0.58F;

    /** Where a hand is between two grips: right out along the chain when it takes hold, at his ribs at PULLS, then out again. */
    private static float grip(float since, int hand) {
        return Mth.frac((since - (hand > 0 ? 10.0F : 4.0F)) / GRIP); // the arm goes with the foot of the other side
    }

    /** How loose the chain is in that hand: not at all as long as he pulls at it. */
    static float slack(float since, int hand) {
        float at = grip(since, hand);
        return at < PULLS ? 0.0F : Mth.sin((at - PULLS) / (1.0F - PULLS) * Mth.PI) * (1.0F - Move.smooth((since - 26.0F) / 5.0F));
    }

    /**
     * The chains that are in the dragon, in both his fists. Everything is reckoned from the shoulder, wherever his body has it at
     * that moment: on its back he hangs on to them with long arms and heaves when it tears at them; along the neck he pulls himself
     * forwards, one hand after the other, out along the chain and back to the ribs; at last he tears the blades out, and the same
     * swing brings his hands together at the hilt of the sword.
     */
    static void reins(KratosModel model, KratosEntity kratos, float now, float yaw, float partial) {
        Dragonride ride = Dragonride.of(kratos);
        Move move = kratos.clientMove;
        float since = now - kratos.clientStart;
        boolean slays = move == Move.SLAY && since < 9.0F;
        if (ride == null || !slays && move != Move.MOUNT && move != Move.RIDE && move != Move.TREAD) {
            return;
        }
        PoseStack figure = new PoseStack();
        figure.mulPose(Axis.YP.rotationDegrees(180.0F - yaw));
        figure.scale(-KratosEntity.SIZE, -KratosEntity.SIZE, KratosEntity.SIZE);
        figure.translate(0.0F, -1.501F, 0.0F);
        float fights = (float) dev.kratos.rite.Flight.fights(ride.clock(partial));
        Vec3 origin = kratos.getPosition(partial);
        for (int hand = -1; hand <= 1; hand += 2) {
            Rig.Bone arm = model.arm(hand);
            org.joml.Matrix4f torso = KratosRenderer.at(figure, arm.parent);
            Vector3f shoulder = arm.pivot().div(16.0F).mulPosition(torso), ribs = arm.pivot().add(-0.7F * hand, 7.0F, -4.4F).div(16.0F).mulPosition(torso);
            Vector3f way = KratosRenderer.pommel(ride, hand, partial, origin).sub(shoulder);
            float length = (model.forearm(hand).pivot().y + 6.7F) / 16.0F * KratosEntity.SIZE, far = way.length();
            way.div(far);
            float most = Math.min(length * 0.96F, Math.max(length * 0.45F, far - 0.05F));
            Vector3f out = new Vector3f(way).mul(most).add(shoulder); // as far as he gets along the chain

            // On its back: the arms are long, and when it tears at them he heaves, now more with the one, now more with the other.
            float tears = Mth.sin(now * 0.62F + hand * 1.1F);
            float bent = move == Move.MOUNT ? 0.16F * Move.smooth((since - 18.0F) / 6.0F) : 0.16F + 0.05F * Mth.sin(now * 0.23F + hand) + fights * (tears > 0.0F ? 0.42F * tears : 0.14F * tears);
            Vector3f to = new Vector3f(out).lerp(ribs, bent);
            float part = move == Move.MOUNT ? Move.smooth(since / 3.0F) : 1.0F;

            if (move == Move.TREAD || slays) {
                float at = grip(since, hand), back = at < PULLS ? Move.smooth(at / PULLS) : 1.0F - Move.smooth((at - PULLS) / (1.0F - PULLS));
                float lifts = slack(since, hand), stops = slays ? 1.0F : Move.smooth((since - 26.0F) / 5.0F);
                back = Mth.lerp(stops, back, 0.12F);
                Vector3f pulls = new Vector3f(out).lerp(ribs, back).add(0.0F, 0.13F * lifts, 0.0F);
                float into = slays ? 1.0F : Move.smooth(since / 4.0F);
                to.lerp(pulls, into);
                bent = Mth.lerp(into, bent, back);
            }
            if (slays) {
                if (hand > 0 && model.grasp.held) {
                    continue; // the sword has it
                }
                Vec3 ahead = Move.direction(Vec3.ZERO, kratos.headingAt(now));
                float[] hilt = Move.plant(move, since, false);
                double up = Math.toRadians(hilt[3]), low = hand > 0 ? 0.0D : -0.13D; // the left one below the right one
                double front = hilt[2] + low * Math.cos(up), high = hilt[1] + low * Math.sin(up);
                to.lerp(new Vector3f((float) (ahead.x * front - ahead.z * hilt[0]), (float) high, (float) (ahead.z * front + ahead.x * hilt[0])), Move.smooth(since / 5.6F));
                part = hand > 0 ? 1.0F : 1.0F - Move.smooth((since - 6.0F) / 3.0F);
                bent *= 1.0F - Move.smooth(since / 4.0F);
            }
            // A long arm hangs through a little at the elbow; one that pulls has it behind him.
            Vector3f elbow = new Vector3f(-0.55F * hand, 1.0F, 0.35F).lerp(new Vector3f(-0.42F * hand, 0.20F, 1.0F), Math.min(1.0F, bent * 1.4F));
            model.reach(figure, to, part, hand, elbow);
        }
    }

    /** Whether the sword is turned over, in the ground, or on its way out again. */
    private static float plants(KratosEntity kratos, float since) {
        return Math.max(kratos.clientMove.planted(since), stays(kratos, since) ? 1.0F : 0.0F);
    }

    /** He has got up without it: it goes back into the light where it is, in the ground. */
    private static boolean stays(KratosEntity kratos, float since) {
        return kratos.lastMove == Move.LAND && since < 7.0F && kratos.clientStart - kratos.lastStart < Move.SPEAKS && !kratos.hasSword();
    }

    /** Whether there is a block of the altar where the sword goes in. */
    private static boolean before(KratosEntity kratos, Vec3 ahead) {
        return kratos.level().getBlockState(net.minecraft.core.BlockPos.containing(kratos.position().add(ahead.scale(Move.REACH)).add(0.0D, 0.5D, 0.0D))).is(net.minecraft.world.level.block.Blocks.DIAMOND_BLOCK);
    }

    /** Its point looks down, both hands are on it, and he drives it into the ground. */
    private void plant(KratosModel model, KratosEntity kratos, PoseStack figure, float now, float since, float part) {
        Move move = kratos.clientMove;
        boolean stays = move.planted(since) <= 0.0F;
        Vec3 ahead = Move.direction(Vec3.ZERO, kratos.headingAt(now));
        float[] to = stays ? Move.plant(Move.LAND, kratos.clientStart - kratos.lastStart, false) : Move.plant(move, since, before(kratos, ahead));
        Vector3f fist = new Vector3f((float) (ahead.x * to[2] - ahead.z * to[0]), to[1], (float) (ahead.z * to[2] + ahead.x * to[0]));
        model.reach(figure, fist, stays ? 1.0F - Move.smooth(since / 4.0F) : part, Move.RIGHT_HAND, 0.42F);
        if (stays) {
            at.set(fist);
        } else {
            at.set(KratosRenderer.fist(KratosRenderer.at(figure, model.forearm(Move.RIGHT_HAND))).at());
        }
        double up = Math.toRadians(to[3]);
        Vector3f way = new Vector3f((float) (ahead.x * Math.cos(up)), (float) Math.sin(up), (float) (ahead.z * Math.cos(up)));
        // Its broad side to whoever stands before him; while it is driven in, to whoever stands beside him.
        Vector3f edge = new Vector3f((float) -ahead.z, 0.0F, (float) ahead.x);
        float beside = stays ? 1.0F : move == Move.FALL ? 0.0F : Move.smooth((since + (move == Move.REIGN ? 68.0F : 0.0F)) / 3.5F) * (move == Move.SLAY ? 1.0F : 1.0F - Move.smooth((since + (move == Move.REIGN ? 68.0F : 0.0F) - Move.FREE + 2.0F) / 10.0F));
        edge.lerp(new Vector3f(edge).cross(way).normalize(), beside);
        turn.slerp(KratosRenderer.turned(way, edge), part);
    }

    /** Where the fist is, is written down for this one, and as long as the sword is in somebody it points through his heart. */
    private void impale(KratosModel model, KratosEntity kratos, PoseStack figure, float now, float since, float part) {
        float yaw = kratos.headingAt(now);
        Vec3 ahead = Move.direction(Vec3.ZERO, yaw);
        float[] fist = Move.fist(since);
        Vector3f to = new Vector3f((float) (ahead.x * fist[2] - ahead.z * fist[0]), fist[1], (float) (ahead.z * fist[2] + ahead.x * fist[0]));
        model.reach(figure, to, part, Move.RIGHT_HAND);
        KratosRenderer.Held rest = KratosRenderer.fist(KratosRenderer.at(figure, model.forearm(Move.RIGHT_HAND)));
        at.set(rest.at());
        Vector3f way = Move.direction(Move.IMPALE.path(Move.RIGHT_HAND, since), yaw).toVector3f();
        float in = Move.smooth((since - 9.0F) / 4.0F) * (1.0F - Move.smooth((since - 33.0F) / 1.6F));
        if (in > 0.0F && kratos.level().getEntity(kratos.doomedId()) instanceof net.minecraft.world.entity.LivingEntity victim) {
            float partial = Mth.frac(now);
            Vec3 heart = victim.getPosition(partial).add(0.0D, dev.kratos.entity.Doom.heart(victim), 0.0D).subtract(kratos.getPosition(partial));
            way.lerp(heart.toVector3f().sub(at).normalize(), in).normalize();
        }
        turn.slerp(KratosRenderer.turned(way, new Vector3f((float) -ahead.z, 0.0F, (float) ahead.x).cross(way)), part); // its edge up
    }

    /** His body as a few round bars. */
    private static List<Limb> limbs(KratosModel model, PoseStack figure) {
        List<Limb> limbs = new ArrayList<>();
        Matrix4f torso = KratosRenderer.at(figure, model.torso), hips = KratosRenderer.at(figure, model.hips), head = KratosRenderer.at(figure, model.head);
        for (int side = -1; side <= 1; side += 2) {
            limbs.add(limb(torso, side * 1.9F, -1.0F, 0.0F, side * 2.6F, -8.4F, 0.0F, 3.1F));
        }
        limbs.add(limb(hips, -2.2F, 1.2F, 0.0F, 2.2F, 1.2F, 0.0F, 3.2F));
        limbs.add(limb(head, 0.0F, -1.5F, 0.0F, 0.0F, -4.6F, 0.0F, 2.9F));
        for (Rig.Bone thigh : new Rig.Bone[]{model.rightLeg, model.leftLeg}) {
            limbs.add(limb(KratosRenderer.at(figure, thigh), 0.0F, 0.5F, 0.0F, 0.0F, KratosModel.THIGH, 0.0F, 2.5F));
        }
        for (Rig.Bone shin : new Rig.Bone[]{model.rightShin, model.leftShin}) {
            limbs.add(limb(KratosRenderer.at(figure, shin), 0.0F, 0.0F, 0.0F, 0.0F, 6.6F, 0.0F, 2.0F));
        }
        return limbs;
    }

    private static Limb limb(Matrix4f bone, float ax, float ay, float az, float bx, float by, float bz, float thick) {
        return new Limb(new Vector3f(ax, ay, az).div(16.0F).mulPosition(bone), new Vector3f(bx, by, bz).div(16.0F).mulPosition(bone), thick / 16.0F * KratosEntity.SIZE);
    }

    /** Turns the haft round the fist until it is clear of everything. */
    private void clear(List<Limb> limbs) {
        Vector3f way = new Vector3f(0.0F, 1.0F, 0.0F).rotate(turn);
        Vector3f before = new Vector3f(way);
        Vector3f edge = new Vector3f(-1.0F, 0.0F, 0.0F).rotate(turn);
        for (int round = 0; round < 5; round++) {
            for (Limb limb : limbs) {
                push(way, limb, new Vector3f(way).mul(-low).add(at), new Vector3f(way).mul(head).add(at), 0.03F);
                // The blade itself, that stands off to one side.
                push(way, limb, new Vector3f(way).mul(head - 0.30F).add(new Vector3f(edge).mul(wide * 0.5F)).add(at), new Vector3f(way).mul(head).add(new Vector3f(edge).mul(wide)).add(at), 0.02F);
            }
            // Not through the ground either; only the edge may bite into it.
            float down = at.y + way.y * head + Math.min(0.0F, edge.y * wide);
            if (down < -0.10F) {
                way.y += (-0.10F - down) / head;
                way.normalize();
            }
            float end = at.y - way.y * low;
            if (end < 0.05F) {
                way.y -= (0.05F - end) / low;
                way.normalize();
            }
        }
        turn.premul(new Quaternionf().rotationTo(before, way));
    }

    private void push(Vector3f way, Limb limb, Vector3f p, Vector3f q, float room) {
        // The nearest points of two lines that have an end.
        Vector3f d1 = new Vector3f(q).sub(p), d2 = new Vector3f(limb.b).sub(limb.a), r = new Vector3f(p).sub(limb.a);
        float a = d1.dot(d1), e = Math.max(1.0E-5F, d2.dot(d2)), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2);
        float s = Mth.clamp((b * f - c * e) / Math.max(1.0E-5F, a * e - b * b), 0.0F, 1.0F);
        float t = (b * s + f) / e;
        if (t < 0.0F || t > 1.0F) {
            t = Mth.clamp(t, 0.0F, 1.0F);
            s = Mth.clamp((b * t - c) / a, 0.0F, 1.0F);
        }
        Vector3f on = new Vector3f(d1).mul(s).add(p);
        Vector3f off = new Vector3f(on).sub(new Vector3f(d2).mul(t).add(limb.a));
        float gap = off.length();
        float in = limb.thick + room - gap;
        if (in <= 0.0F || gap < 1.0E-4F) {
            return;
        }
        float along = new Vector3f(on).sub(at).dot(way);
        if (Math.abs(along) < 0.14F) {
            return; // that is the hand itself
        }
        way.add(off.mul(Math.min(in, 0.12F) / gap / along)).normalize();
    }
}
