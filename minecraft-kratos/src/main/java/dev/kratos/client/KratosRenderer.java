package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.MobRenderer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Draws him, and then the blades: on his back, in his fists, or at the end of a chain. */
final class KratosRenderer extends MobRenderer<KratosEntity, KratosModel> {
    private static final ResourceLocation SKIN = new ResourceLocation(KratosMod.ID, "textures/entity/kratos.png");
    private static final float TURNS = 3.0F;
    private static final int LINE = 26;

    KratosRenderer(EntityRendererProvider.Context context) {
        super(context, new KratosModel(), 0.6F);
    }

    @Override
    protected void scale(KratosEntity kratos, PoseStack pose, float partial) {
        pose.scale(KratosEntity.SIZE, KratosEntity.SIZE, KratosEntity.SIZE);
    }

    @Override
    public ResourceLocation getTextureLocation(KratosEntity kratos) {
        return SKIN;
    }

    @Override
    public void render(KratosEntity kratos, float yaw, float partial, PoseStack pose, MultiBufferSource buffers, int light) {
        super.render(kratos, yaw, partial, pose, buffers, light);
        if (kratos.isInvisible()) {
            return;
        }
        float now = kratos.tickCount + partial;
        // The same way the figure has just been put into the world, but measured from his feet.
        PoseStack figure = new PoseStack();
        setupRotations(kratos, figure, getBob(kratos, partial), Mth.rotLerp(partial, kratos.yBodyRotO, kratos.yBodyRot), partial);
        figure.scale(-1.0F, -1.0F, 1.0F);
        scale(kratos, figure, partial);
        figure.translate(0.0F, -1.501F, 0.0F);
        Vec3 origin = kratos.getPosition(partial);
        float drawn = KratosModel.drawn(kratos, now);
        boolean hooks = kratos.clientMove.chained();
        float away = away(kratos, now);
        for (int hand = -1; hand <= 1; hand += 2) {
            Matrix4f forearm = at(figure, model.forearm(hand));
            Held held = drawn < 0.5F ? sheathed(at(figure, model.body), hand) : fist(forearm);
            if (away > 0.0F && drawn >= 0.5F) {
                Held back = sheathed(at(figure, model.body), hand);
                held = new Held(new Vector3f(held.at).lerp(back.at, away), new Quaternionf(held.turn).slerp(back.turn, away));
            }
            Vector3f wrist = new Vector3f(0.0F, 5.0F / 16.0F, 0.0F).mulPosition(forearm);
            KratosEntity.Blade blade = kratos.blade(hand, now);
            float out = 0.0F;
            if (hooks && (hand == Move.RIGHT_HAND || kratos.clientMove == Move.ZIP)) {
                out = throwIt(kratos, hand, now - kratos.clientStart, now, partial, pose, buffers, origin, held, wrist);
            } else if (blade.out() > 0.004F) {
                out = blade.out();
                swing(kratos, hand, now, blade, pose, buffers, origin, held, wrist);
            } else {
                Smithy.blade(pose, buffers, origin, held.at, held.turn, drawn < 0.5F ? 0.0F : 0.12F + 0.05F * Mth.sin(now * 0.3F + hand));
                if (drawn >= 0.5F && away < 0.3F) {
                    hang(kratos, pose, buffers, origin, wrist, Smithy.pommel(held.at, held.turn), now, hand);
                }
            }
            trail(kratos, hand, now, origin, pose, buffers);
            Smithy.wraps(pose, buffers, forearm, TURNS * (1.0F - 0.55F * Math.min(1.0F, out)), light);
        }
        rings(kratos, now, origin, pose, buffers);
    }

    /** For the moves that need both hands the blades go onto his back for a moment. */
    private static float away(KratosEntity kratos, float now) {
        float since = now - kratos.clientStart;
        float before = kratos.lastMove.bare() ? 1.0F : 0.0F;
        return Mth.lerp(Move.smooth(since / 4.0F), before, kratos.clientMove.bare() && (kratos.clientMove == Move.RAM || since < kratos.clientMove.ticks - 5) ? 1.0F : 0.0F);
    }

    private record Held(Vector3f at, Quaternionf turn) {
    }

    private static Matrix4f at(PoseStack figure, Rig.Bone bone) {
        figure.pushPose();
        bone.applyAll(figure);
        Matrix4f place = new Matrix4f(figure.last().pose());
        figure.popPose();
        return place;
    }

    private static Held held(PoseStack pose) {
        Matrix4f place = pose.last().pose();
        return new Held(place.getTranslation(new Vector3f()), place.getNormalizedRotation(new Quaternionf()));
    }

    /** The handle lies in the fist, the blade points away from him, its edge down. */
    private static Held fist(Matrix4f forearm) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(forearm);
        pose.translate(0.0F, 6.7F / 16.0F, -0.1F / 16.0F);
        pose.mulPose(Axis.XP.rotationDegrees(-72.0F));
        pose.mulPose(Axis.YP.rotationDegrees(90.0F));
        return held(pose);
    }

    /** Crossed on his back, the handles over his shoulders. */
    private static Held sheathed(Matrix4f body, int hand) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(body);
        pose.translate(-hand * 5.3F / 16.0F, -4.6F / 16.0F, (3.75F + (hand > 0 ? 0.75F : 0.0F)) / 16.0F);
        pose.mulPose(Axis.ZP.rotationDegrees(-hand * 37.0F));
        pose.mulPose(Axis.YP.rotationDegrees(hand > 0 ? 0.0F : 180.0F));
        return held(pose);
    }

    /** A short loop from the wrist to the end of the handle that swings when he moves. */
    private static void hang(KratosEntity kratos, PoseStack pose, MultiBufferSource buffers, Vec3 origin, Vector3f from, Vector3f to, float now, int hand) {
        Vec3 speed = kratos.getDeltaMovement();
        Vector3f low = new Vector3f((float) -speed.x * 1.6F + 0.02F * Mth.sin(now * 0.13F + hand), -0.34F, (float) -speed.z * 1.6F + 0.02F * Mth.cos(now * 0.11F));
        Vector3f[] line = new Vector3f[12];
        for (int i = 0; i < line.length; i++) {
            float u = i / (line.length - 1.0F);
            line[i] = new Vector3f(from).lerp(to, u).add(new Vector3f(low).mul(4.0F * u * (1.0F - u)));
        }
        Smithy.chain(pose, buffers, origin, line, 0.0F, 1.0F);
    }

    /** Where the chains turn round: his shoulders, wherever the move has taken them. */
    private static float shoulder(KratosEntity kratos, float now) {
        float[] body = kratos.clientMove.body(now - kratos.clientStart);
        return (float) KratosEntity.SHOULDER + (body[6] * 0.85F - (body[5] - 4.5F) * 0.55F) / 16.0F * KratosEntity.SIZE;
    }

    /** A blade on its way. */
    private void swing(KratosEntity kratos, int hand, float now, KratosEntity.Blade blade, PoseStack pose, MultiBufferSource buffers, Vec3 origin, Held held, Vector3f wrist) {
        float reach = (float) (kratos.reach() - KratosEntity.BLADE);
        float out = blade.out();
        float free = Move.smooth(out / 0.20F);
        Vector3f shoulder = new Vector3f(0.0F, shoulder(kratos, now), 0.0F);
        // The chain is a whip: the hand is ahead, the far end follows.
        Vector3f[] line = new Vector3f[LINE];
        for (int i = 0; i < LINE; i++) {
            float u = i / (LINE - 1.0F);
            KratosEntity.Blade ahead = kratos.blade(hand, now + 0.9F * (1.0F - u));
            float slack = 4.0F * u * (1.0F - u) * (0.05F + 0.45F * Math.max(0.0F, 1.0F - out)) * Math.min(1.0F, out * 2.0F);
            line[i] = new Vector3f(wrist).lerp(shoulder, u).add(ahead.way().toVector3f().mul(ahead.out() * reach * u)).add(0.0F, -slack, 0.0F);
            line[i].y = Math.max(line[i].y, 0.05F);
        }
        Vector3f end = line[LINE - 1];
        Vector3f along = blade.way().toVector3f();
        Vector3f moving = kratos.blade(hand, now + 0.25F).way().subtract(kratos.blade(hand, now - 0.25F).way()).toVector3f();
        Quaternionf turn = turned(along, moving);
        Vector3f grip = new Vector3f(along).mul(0.12F).add(end);
        Vector3f at = new Vector3f(held.at).lerp(grip, free);
        Quaternionf facing = new Quaternionf(held.turn).slerp(turn, free);
        float heat = Math.min(1.0F, 0.25F + out);
        Smithy.blade(pose, buffers, origin, at, facing, heat);
        Vector3f middle = new Vector3f(0.0F, 0.55F, 0.0F).rotate(facing).add(at);
        float yellow = kratos.heat(now);
        Smithy.glow(pose, buffers, middle, entityRenderDispatcher.cameraOrientation(), 1.3F + 0.9F * yellow, free * (0.40F + 0.25F * yellow));
        Vector3f pommel = Smithy.pommel(at, facing);
        for (int i = 0; i < LINE; i++) {
            float u = i / (LINE - 1.0F);
            line[i].lerp(new Vector3f(wrist).lerp(pommel, u).add(0.0F, -0.8F * u * (1.0F - u), 0.0F), 1.0F - free);
        }
        line[LINE - 1].set(pommel);
        Smithy.chain(pose, buffers, origin, line, heat, 1.0F);
    }

    /** The tip points along, the edge goes first. */
    private static Quaternionf turned(Vector3f along, Vector3f moving) {
        Vector3f y = new Vector3f(along).normalize();
        Vector3f x = new Vector3f(moving).negate();
        x.sub(new Vector3f(y).mul(x.dot(y)));
        if (x.lengthSquared() < 1.0E-6F) {
            x.set(0.0F, 1.0F, 0.0F).sub(new Vector3f(y).mul(y.y));
            if (x.lengthSquared() < 1.0E-6F) {
                x.set(1.0F, 0.0F, 0.0F);
            }
        }
        x.normalize();
        Vector3f z = new Vector3f(x).cross(y);
        return new Quaternionf().setFromNormalized(new Matrix3f(x, y, z));
    }

    /** The fire a blade has left in the air during the last quarter of a second. It stays where it is when he moves on. */
    private static void trail(KratosEntity kratos, int hand, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        int pieces = 34;
        float yellow = kratos.heat(now);
        float ticks = Mth.lerp(yellow, 5.2F, 6.6F);
        float reach = (float) (kratos.reach() - KratosEntity.BLADE);
        Vector3f lastIn = null;
        Vector3f lastOut = null;
        float lastStrength = 0.0F;
        for (int i = 0; i <= pieces; i++) {
            float time = now - ticks * i / pieces;
            KratosEntity.Blade blade = kratos.blade(hand, time);
            Vector3f from = kratos.been(time).subtract(origin).toVector3f();
            float ground = from.y + 0.08F;
            from.y += shoulder(kratos, time);
            Vector3f way = blade.way().toVector3f();
            Vector3f in = new Vector3f(way).mul(Math.max(0.1F, blade.out() * reach - 0.25F * yellow)).add(from);
            Vector3f tip = new Vector3f(way).mul(blade.out() * reach + (float) KratosEntity.BLADE + 0.25F).add(from);
            in.y = Math.max(in.y, ground);
            tip.y = Math.max(tip.y, ground);
            float strength = Move.smooth((blade.out() - 0.10F) / 0.28F);
            float both = Math.min(strength, lastStrength);
            if (lastIn != null && both > 0.02F) {
                float age0 = (i - 1.0F) / pieces;
                float age1 = (float) i / pieces;
                if (yellow < 0.98F) {
                    Smithy.ribbon(pose, buffers, lastIn, lastOut, age0, in, tip, age1, both * (1.0F - yellow), false);
                }
                if (yellow > 0.02F) {
                    Smithy.ribbon(pose, buffers, lastIn, lastOut, age0, in, tip, age1, both * yellow, true);
                }
            }
            lastIn = in;
            lastOut = tip;
            lastStrength = strength;
        }
    }

    /** The hook: straight at the enemy with a wave in the chain, taut while he pulls, and loose on the way home. */
    private float throwIt(KratosEntity kratos, int hand, float since, float now, float partial, PoseStack pose, MultiBufferSource buffers, Vec3 origin, Held held, Vector3f wrist) {
        Entity target = kratos.hooked();
        if (kratos.hookBackAt < 0 && target != null) {
            Vec3 middle = target.getPosition(partial).add(0.0D, target.getBbHeight() * 0.6D, 0.0D);
            kratos.hookEnd = middle;
        }
        Vector3f goal = kratos.hookEnd.subtract(origin).toVector3f();
        boolean both = kratos.clientMove == Move.ZIP;
        if (both) { // one on each side
            Vec3 look = Move.direction(Vec3.ZERO, kratos.headingAt(now));
            goal.add((float) -look.z * 0.3F * hand, 0.12F * hand, (float) look.x * 0.3F * hand);
        }
        float home = kratos.hookBackAt < 0 ? 0.0F : Move.smooth((now - kratos.hookBackAt) / 6.0F);
        float gone = kratos.hookBackAt < 0 ? Mth.clamp((since - 0.6F) / Math.max(1.0F, kratos.hookFlight() - 0.6F), 0.0F, 1.0F) : 1.0F - home;
        boolean taut = kratos.hookBackAt < 0 && gone >= 1.0F;
        Vector3f way = new Vector3f(goal).sub(wrist);
        float length = Math.max(0.2F, way.length());
        way.div(length);
        Vector3f end = new Vector3f(way).mul(Math.max(0.0F, length - 0.75F) * gone).add(wrist);
        if (home > 0.0F) {
            end.y += Mth.sin(home * Mth.PI) * 0.7F;
        }
        float free = Move.smooth(gone * 5.0F);
        Vector3f at = new Vector3f(held.at).lerp(new Vector3f(way).mul(0.12F).add(end), free);
        Quaternionf facing = new Quaternionf(held.turn).slerp(turned(way, new Vector3f(0.0F, -1.0F, 0.0F)), free);
        Smithy.blade(pose, buffers, origin, at, facing, 0.9F * free);
        Vector3f pommel = Smithy.pommel(at, facing);
        Vector3f side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize();
        Vector3f up = new Vector3f(side).cross(way);
        Vector3f[] line = new Vector3f[LINE * 2];
        float wave = taut ? 0.0F : 0.20F * (home > 0.0F ? 1.6F : 1.0F - 0.5F * gone);
        for (int i = 0; i < line.length; i++) {
            float u = i / (line.length - 1.0F);
            float fade = 4.0F * u * (1.0F - u);
            float turn = u * length * gone * 1.9F - now * 1.5F;
            line[i] = new Vector3f(wrist).lerp(pommel, u).add(new Vector3f(side).mul(Mth.cos(turn) * wave * fade)).add(new Vector3f(up).mul(Mth.sin(turn) * wave * fade))
                    .add(0.0F, taut ? -0.05F * fade : -0.22F * fade * (home > 0.0F ? 2.0F : 1.0F), 0.0F);
        }
        Smithy.chain(pose, buffers, origin, line, 0.9F, 1.0F);
        if (!taut && home == 0.0F) {
            // A streak of fire behind the blade.
            for (int i = 0; i < 2; i++) {
                Vector3f across = new Vector3f(i == 0 ? side : up).mul(0.20F);
                Vector3f tip = new Vector3f(way).mul(0.9F).add(at);
                Vector3f rear = new Vector3f(way).mul(-Math.min(3.2F, length * gone)).add(at);
                Smithy.ribbon(pose, buffers, new Vector3f(tip).sub(across), new Vector3f(tip).add(across), 0.0F, new Vector3f(rear).sub(across), new Vector3f(rear).add(across), 1.0F, free, both);
            }
        }
        return Math.min(1.0F, length * gone / 5.0F);
    }

    /** The ground burns where the blades have come down. */
    private static void rings(KratosEntity kratos, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        ring(kratos, kratos.clientMove, kratos.clientStart, now, origin, pose, buffers);
        ring(kratos, kratos.lastMove, kratos.lastStart, now, origin, pose, buffers);
    }

    private static void ring(KratosEntity kratos, Move move, int start, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        for (Move.Strike strike : move.strikes) {
            float since = now - start - strike.impact();
            if (strike.impact() < 0 || since < 0.0F || since > 14.0F) {
                continue;
            }
            Vector3f spot = kratos.impact(move, strike, start).add(kratos.been(start + strike.impact())).subtract(origin).toVector3f();
            float p = since / 14.0F;
            for (int i = 0; i < 3; i++) {
                float late = Mth.clamp(p * 1.25F - i * 0.12F, 0.0F, 1.0F);
                if (late > 0.0F) {
                    Smithy.ring(pose, buffers, new Vector3f(spot.x, spot.y + 0.05F + 0.03F * i, spot.z), 0.8F + (1.2F + 1.3F * strike.power()) * (1.0F - (1.0F - late) * (1.0F - late)), i * 1.7F + start, (1.0F - late) * (1.0F - 0.2F * i));
                }
            }
        }
    }
}
