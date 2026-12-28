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
    private static boolean fine;
    private static final float TURNS = 3.0F;
    private static final int LINE = 26;

    KratosRenderer(EntityRendererProvider.Context context) {
        super(context, new KratosModel(), 0.6F);
        addLayer(new Fury(this));
    }

    /**
     * How the red on his skin burns at this moment, from 0 to 1. Before the rage it flashes, faster and faster; in the rage it burns
     * all the time and beats like a heart.
     */
    static float beat(KratosEntity kratos, float now) {
        float since = now - kratos.ragedAt;
        if (kratos.isRaging()) {
            float pulse = 0.5F + 0.5F * Mth.sin(now * 0.72F);
            return Move.smooth(since / 3.0F) * (0.76F + 0.24F * pulse);
        }
        float before = 0.0F;
        if (kratos.isStirred()) {
            float age = now - kratos.stirredAt;
            float run = Math.min(age, 120.0F);
            float flash = 0.5F - 0.5F * Mth.cos(age * 0.42F + run * run * 0.0045F);
            before = flash * flash * (0.45F + 0.55F * Math.min(1.0F, age / 70.0F));
        }
        return Math.max(before, 1.0F - Move.smooth(since / 14.0F));
    }

    /** And when it is dark it glows like embers, slowly up and down, as long as there is no rage in him. */
    static float ember(KratosEntity kratos, float now) {
        float part = Move.smooth((now - kratos.shoneAt) / 30.0F);
        return (kratos.shines() ? part : 1.0F - part) * (0.60F + 0.10F * Mth.sin(now * 0.07F));
    }

    /** In his rage the red on his skin glows and beats like a heart, and so do his eyes. */
    private static final class Fury extends net.minecraft.client.renderer.entity.layers.RenderLayer<KratosEntity, KratosModel> {
        private static final ResourceLocation BURNING = new ResourceLocation(KratosMod.ID, "textures/entity/kratos_rage.png");

        private Fury(KratosRenderer renderer) {
            super(renderer);
        }

        @Override
        public void render(PoseStack pose, MultiBufferSource buffers, int light, KratosEntity kratos, float walk, float speed, float partial, float age, float headYaw, float headPitch) {
            float beat = Math.max(beat(kratos, kratos.tickCount + partial), ember(kratos, kratos.tickCount + partial));
            if (beat > 0.01F && !kratos.isInvisible()) {
                getParentModel().renderToBuffer(pose, buffers.getBuffer(net.minecraft.client.renderer.RenderType.entityTranslucentEmissive(BURNING)), net.minecraft.client.renderer.LightTexture.FULL_BRIGHT,
                        net.minecraft.client.renderer.texture.OverlayTexture.NO_OVERLAY, 1.0F, 0.45F, 0.40F, Math.min(1.0F, 1.3F * beat));
                // And once more as light upon it: redder than any paint.
                getParentModel().renderToBuffer(pose, buffers.getBuffer(net.minecraft.client.renderer.RenderType.eyes(BURNING)), net.minecraft.client.renderer.LightTexture.FULL_BRIGHT,
                        net.minecraft.client.renderer.texture.OverlayTexture.NO_OVERLAY, beat, 0.16F * beat, 0.10F * beat, 1.0F);
            }
        }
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
        if (!fine) { // his skin is painted finely: it takes smaller copies of the picture for whoever stands further away
            fine = true;
            var textures = net.minecraft.client.Minecraft.getInstance().getTextureManager();
            textures.register(SKIN, new Leviathan.Fine(SKIN));
            textures.register(Fury.BURNING, new Leviathan.Fine(Fury.BURNING));
        }
        super.render(kratos, yaw, partial, pose, buffers, light);
        if (kratos.isInvisible()) {
            return;
        }
        float now = kratos.tickCount + partial;
        if (kratos.clientMove == dev.kratos.entity.Move.FALL) { // the further away, the more he is only a light in the sky
            double far = entityRenderDispatcher.distanceToSqr(kratos);
            float size = 0.095F * (float) Math.sqrt(far);
            float shine = Mth.clamp((float) Math.sqrt(far) / 24.0F - 0.35F, 0.0F, 1.0F); // from near by one sees him, and no light
            Vector3f heart = new Vector3f(0.0F, 1.6F, 0.0F);
            Smithy.glow(pose, buffers, heart, entityRenderDispatcher.cameraOrientation(), size * (1.0F + 0.08F * Mth.sin(now * 2.7F)), 0.75F * shine, 1.0F, 0.56F, 0.20F);
            Smithy.glow(pose, buffers, heart, entityRenderDispatcher.cameraOrientation(), size * 0.45F, 0.95F * shine, 1.0F, 0.92F, 0.72F);
        }
        // The same way the figure has just been put into the world, but measured from his feet.
        PoseStack figure = new PoseStack();
        setupRotations(kratos, figure, getBob(kratos, partial), Mth.rotLerp(partial, kratos.yBodyRotO, kratos.yBodyRot), partial);
        figure.scale(-1.0F, -1.0F, 1.0F);
        scale(kratos, figure, partial);
        figure.translate(0.0F, -1.501F, 0.0F);
        Vec3 origin = kratos.getPosition(partial);
        float drawn = KratosModel.drawn(kratos, now);
        boolean hooks = kratos.clientMove.chained();
        float sword = swordShare(kratos, now);
        float axe = axeShare(kratos, now) * (1.0F - sword);
        boolean slays = kratos.clientMove == Move.SLAY; // then his hands are for the Blade of Olympus alone, also before it is there
        float away = slays ? 1.0F : Math.max(away(kratos, now), Math.max(axe, sword));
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
            Dragonride ride = Dragonride.of(kratos);
            float back = (now - kratos.clientStart) / 6.0F;
            if (ride != null && slays && back < 1.0F) { // out of the head of the dragon they fly behind his back, without his hands
                Held stuck = stuck(ride, hand, partial, origin);
                float part = Move.smooth(back), wide = Mth.sin(part * Mth.PI); // low and in a wide curve round his hips, far from his hands
                Vec3 ahead = Move.direction(Vec3.ZERO, kratos.headingAt(now));
                held = new Held(new Vector3f(stuck.at).lerp(held.at, part).add((float) -ahead.z * 0.85F * wide * hand, -0.30F * wide, (float) ahead.x * 0.85F * wide * hand), new Quaternionf(stuck.turn).slerp(held.turn, part));
                float tail = 1.0F - 1.5F * back; // the chain runs after them
                if (tail > 0.05F) {
                    Vector3f pommel = new Vector3f(Smithy.pommel(held.at, held.turn)), end = new Vector3f(pommel).lerp(wrist, tail);
                    Vector3f[] line = new Vector3f[LINE];
                    for (int i = 0; i < line.length; i++) {
                        float u = i / (line.length - 1.0F);
                        line[i] = new Vector3f(end).lerp(pommel, u).add(0.0F, -0.4F * u * (1.0F - u) * tail, 0.0F);
                    }
                    Smithy.chain(pose, buffers, origin, line, 0.9F, 1.0F);
                }
            }
            if (ride != null && (kratos.clientMove == Move.MOUNT || kratos.clientMove == Move.RIDE || kratos.clientMove == Move.TREAD)) {
                rein(kratos, hand, ride, partial, pose, buffers, origin, held, wrist);
                out = 1.0F;
            } else if (hooks && (hand == Move.RIGHT_HAND || kratos.clientMove == Move.ZIP)) {
                out = throwIt(kratos, hand, now - kratos.clientStart, now, partial, pose, buffers, origin, held, wrist);
            } else if (blade.out() > 0.004F) {
                out = blade.out();
                swing(kratos, hand, now, blade, pose, buffers, origin, held, wrist);
            } else {
                Smithy.blade(pose, buffers, origin, held.at, held.turn, 1.0F - 0.26F * (drawn < 0.5F ? 1.0F : Math.min(1.0F, away)), drawn < 0.5F ? 0.0F : 0.12F + 0.05F * Mth.sin(now * 0.3F + hand));
                if (drawn >= 0.5F && away < 0.3F) {
                    hang(kratos, pose, buffers, origin, wrist, Smithy.pommel(held.at, held.turn), now, hand);
                }
            }
            trail(kratos, hand, now, origin, pose, buffers);
            Smithy.wraps(pose, buffers, forearm, TURNS * (1.0F - 0.55F * Math.min(1.0F, out)), light);
        }
        float beat = beat(kratos, now), ember = ember(kratos, now) * (1.0F - beat);
        if (ember > 0.01F) {
            Quaternionf camera = entityRenderDispatcher.cameraOrientation();
            Smithy.glow(pose, buffers, at(figure, model.torso).transformPosition(new Vector3f(0.0F, -0.30F, 0.0F)), camera, 1.9F, 0.26F * ember, 1.0F, 0.22F, 0.10F);
            Smithy.glow(pose, buffers, at(figure, model.head).transformPosition(new Vector3f(0.0F, -0.22F, 0.0F)), camera, 0.8F, 0.20F * ember, 1.0F, 0.20F, 0.09F);
        }
        if (beat > 0.01F) {
            Quaternionf camera = entityRenderDispatcher.cameraOrientation();
            Smithy.glow(pose, buffers, at(figure, model.torso).transformPosition(new Vector3f(0.0F, -0.30F, 0.0F)), camera, 1.7F + 0.3F * beat, 0.42F * beat, 1.0F, 0.10F, 0.05F);
            Smithy.glow(pose, buffers, at(figure, model.head).transformPosition(new Vector3f(0.0F, -0.22F, 0.0F)), camera, 0.85F, 0.40F * beat, 1.0F, 0.12F, 0.06F);
            if (kratos.isRaging()) {
                Smithy.glow(pose, buffers, new Vector3f(0.0F, 1.2F, 0.0F), camera, 3.4F, 0.16F, true);
                arcs(kratos, now, camera, pose, buffers);
            }
        }
        axe(kratos, now, partial, axe * (1.0F - away(kratos, now)) * Move.smooth((drawn - 0.4F) / 0.3F), figure, origin, pose, buffers);
        sword(kratos, now, sword, origin, pose, buffers);
        rings(kratos, now, origin, pose, buffers);
    }

    /** Lightning that creeps over him and leaps off him, somewhere else every moment. */
    private static void arcs(KratosEntity kratos, float now, Quaternionf camera, PoseStack pose, MultiBufferSource buffers) {
        Vector3f eye = new Vector3f(0.0F, 0.0F, 1.0F).rotate(camera);
        for (int i = 0; i < 5; i++) {
            float time = now / 3.0F + i * 0.37F;
            java.util.Random random = new java.util.Random(kratos.getId() * 7919L + (long) Math.floor(time) * 31L + i * 104729L);
            float left = 1.0F - Mth.frac(time);
            float turn = random.nextFloat() * Mth.TWO_PI;
            float high = 0.25F + 1.6F * random.nextFloat();
            Vector3f at = new Vector3f(Mth.cos(turn) * 0.34F, high, Mth.sin(turn) * 0.34F);
            Vector3f way = new Vector3f(Mth.cos(turn), random.nextFloat() - 0.3F, Mth.sin(turn)).mul(0.16F);
            Vector3f[] line = new Vector3f[6];
            for (int k = 0; k < line.length; k++) {
                line[k] = new Vector3f(at);
                at.add(way).add((random.nextFloat() - 0.5F) * 0.24F, (random.nextFloat() - 0.5F) * 0.24F, (random.nextFloat() - 0.5F) * 0.24F);
            }
            Smithy.lightning(pose, buffers, line, eye, 0.035F, left);
        }
    }

    /** Out of the sky, or from the top of a cave, down to that place: three of them, and each looks different every other moment. */
    private static void thunder(Vector3f to, float since, float until, long seed, Quaternionf camera, PoseStack pose, MultiBufferSource buffers) {
        if (since < 0.0F || since > until) {
            return;
        }
        Vector3f eye = new Vector3f(0.0F, 0.0F, 1.0F).rotate(camera);
        eye.y = 0.0F;
        eye.normalize();
        float fade = 1.0F - Move.smooth(since / until);
        for (int i = 0; i < 3; i++) {
            java.util.Random random = new java.util.Random(seed + (long) (since / 1.6F) * 131L + i * 977L);
            Vector3f from = new Vector3f(to).add((random.nextFloat() - 0.5F) * 6.0F, 13.0F, (random.nextFloat() - 0.5F) * 6.0F);
            Vector3f[] line = new Vector3f[14];
            for (int k = 0; k < line.length; k++) {
                float p = k / (line.length - 1.0F);
                float wild = 0.75F * Mth.sin(p * Mth.PI) + 0.10F * (1.0F - p);
                line[k] = new Vector3f(from).lerp(to, p).add((random.nextFloat() - 0.5F) * wild, (random.nextFloat() - 0.5F) * 0.4F * wild, (random.nextFloat() - 0.5F) * wild);
            }
            Smithy.lightning(pose, buffers, line, eye, i == 0 ? 0.13F : 0.07F, fade * (0.55F + 0.45F * random.nextFloat()));
            // A branch of it that ends in the air.
            Vector3f[] twig = new Vector3f[5];
            Vector3f at = new Vector3f(line[4 + random.nextInt(6)]);
            Vector3f way = new Vector3f(random.nextFloat() - 0.5F, -0.45F, random.nextFloat() - 0.5F).mul(1.3F);
            for (int k = 0; k < twig.length; k++) {
                twig[k] = new Vector3f(at);
                at.add(way).add((random.nextFloat() - 0.5F) * 0.5F, 0.0F, (random.nextFloat() - 0.5F) * 0.5F);
            }
            Smithy.lightning(pose, buffers, twig, eye, 0.045F, fade * 0.7F);
        }
    }

    /** How much of the Blade of Olympus is there: it comes out of the light when he breaks out in rage, and goes with it. */
    static float swordShare(KratosEntity kratos, float now) {
        float since = now - kratos.swordAt;
        return kratos.hasSword() ? Move.smooth((since - 6.0F) / 3.0F) : 1.0F - Move.smooth(since / 7.0F);
    }

    private void sword(KratosEntity kratos, float now, float share, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        if (share <= 0.01F || !model.grasp.held) {
            return;
        }
        Move move = kratos.clientMove;
        Vector3f at = model.grasp.at;
        Quaternionf turn = model.grasp.turn;
        if (model.grasp.firm > 0.0F) {
            trail(kratos, move, now, origin, pose, buffers);
        }
        float blow = strength(kratos, now);
        float young = kratos.hasSword() ? 1.0F - Move.smooth((now - kratos.swordAt - 9.0F) / 14.0F) : 1.0F;
        float bright = Math.max(blow, young);
        Smithy.sword(pose, buffers, origin, at, turn, 0.25F + 0.75F * share, bright);
        if (move == Move.SUMMON) { // the sky itself strikes into it
            Vector3f tip = new Vector3f(0.0F, Olympus.TIP * share, 0.0F).rotate(turn).add(at);
            thunder(tip, now - kratos.clientStart - 10.0F, 11.0F, kratos.getId() * 31L + kratos.clientStart, entityRenderDispatcher.cameraOrientation(), pose, buffers);
        }
        for (int i = 0; i < 4; i++) { // the light stands round the whole blade
            Vector3f spot = new Vector3f(0.0F, Mth.lerp(i / 3.0F, Olympus.ROOT, Olympus.TIP - 0.25F) * share, 0.0F).rotate(turn).add(at);
            Smithy.glow(pose, buffers, spot, entityRenderDispatcher.cameraOrientation(), 0.95F + 0.5F * bright + 0.08F * Mth.sin(now * 0.5F + i * 1.9F), share * (0.20F + 0.45F * bright), true);
        }
    }

    /** 1 while he fights with the axe, 0 while he fights with the blades, and in between for a moment. */
    static float axeShare(KratosEntity kratos, float now) {
        float since = Move.smooth((now - kratos.axeSince) / 5.0F);
        return kratos.hasAxe() ? since : 1.0F - since;
    }

    /** For the moves that need both hands the blades go onto his back for a moment. */
    static float away(KratosEntity kratos, float now) {
        float since = now - kratos.clientStart;
        float before = kratos.lastMove.bare() ? 1.0F : 0.0F;
        return Mth.lerp(Move.smooth(since / 4.0F), before, kratos.clientMove.bare() && (kratos.clientMove == Move.RAM || since < kratos.clientMove.ticks - 5) ? 1.0F : 0.0F);
    }

    record Held(Vector3f at, Quaternionf turn) {
    }

    static Matrix4f at(PoseStack figure, Rig.Bone bone) {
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
    static Held fist(Matrix4f forearm) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(forearm);
        pose.translate(0.0F, 6.7F / 16.0F, -0.1F / 16.0F);
        pose.mulPose(Axis.XP.rotationDegrees(-72.0F));
        pose.mulPose(Axis.YP.rotationDegrees(90.0F));
        return held(pose);
    }

    /** Crossed over his belt, the handles at his hips; the axe has the upper part of the back, and there is some air between all three. */
    private static Held sheathed(Matrix4f body, int hand) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(body);
        pose.translate(-hand * 4.7F / 16.0F, 4.3F / 16.0F, (hand > 0 ? 4.55F : 3.65F) / 16.0F);
        pose.mulPose(Axis.ZP.rotationDegrees(-hand * 52.0F));
        pose.mulPose(Axis.XP.rotationDegrees(3.0F));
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
    static Quaternionf turned(Vector3f along, Vector3f moving) {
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

    /** How a blade is in the head of the dragon. */
    private static Held stuck(Dragonride ride, int hand, float partial, Vec3 origin) {
        Vec3 ahead = dev.kratos.rite.Flight.way(ride.flight.yaw(ride.clock(partial) - 7.0D));
        Vector3f into = new Vector3f((float) ahead.x * 0.45F, -0.89F, (float) ahead.z * 0.45F).normalize();
        return new Held(new Vector3f(into).mul(-0.62F).add(ride.bite(hand, partial).subtract(origin).toVector3f()), turned(into, new Vector3f((float) ahead.x * 0.3F, -1.0F, (float) ahead.z * 0.3F)));
    }

    /** Where the chain is fastened to it. */
    static Vector3f pommel(Dragonride ride, int hand, float partial, Vec3 origin) {
        Held stuck = stuck(ride, hand, partial, origin);
        return new Vector3f(Smithy.pommel(stuck.at, stuck.turn));
    }

    /** One of the blades is in the head of the dragon, and the chain goes from it into his fist. */
    private void rein(KratosEntity kratos, int hand, Dragonride ride, float partial, PoseStack pose, MultiBufferSource buffers, Vec3 origin, Held held, Vector3f wrist) {
        double t = ride.clock(partial);
        float gone = (float) Mth.clamp((t - dev.kratos.rite.Flight.THROWS - 0.6D) / (dev.kratos.rite.Flight.HOLDS - dev.kratos.rite.Flight.THROWS - 0.6D), 0.0D, 1.0D), sticks = Move.smooth((float) (t - dev.kratos.rite.Flight.HOLDS + 1.0D) / 2.5F);
        Vec3 ahead = dev.kratos.rite.Flight.way(ride.flight.yaw(t - 7.0D));
        Vector3f bite = ride.bite(hand, partial).subtract(origin).toVector3f(), way = new Vector3f(bite).sub(wrist);
        float length = Math.max(0.2F, way.length());
        way.div(length);
        Vector3f into = new Vector3f((float) ahead.x * 0.45F, -0.89F, (float) ahead.z * 0.45F).normalize();
        Vector3f end = new Vector3f(way).mul(Math.max(0.0F, length - 0.7F) * gone).add(wrist).lerp(new Vector3f(into).mul(-0.62F).add(bite), sticks);
        float free = Move.smooth(gone * 5.0F);
        Vector3f at = new Vector3f(held.at).lerp(end, free);
        Vector3f points = new Vector3f(way).lerp(into, sticks).normalize();
        Quaternionf facing = new Quaternionf(held.turn).slerp(turned(points, new Vector3f(0.0F, -1.0F, 0.0F).add((float) ahead.x * 0.3F, 0.0F, (float) ahead.z * 0.3F)), free);
        Smithy.blade(pose, buffers, origin, at, facing, 0.9F * free);
        Vector3f pommel = Smithy.pommel(at, facing), side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize(), up = new Vector3f(side).cross(way);
        Vector3f[] line = new Vector3f[LINE * 2];
        float wave = 0.16F * (1.0F - sticks), hangs = Mth.lerp(sticks, 0.20F, kratos.clientMove == Move.MOUNT ? 0.04F : kratos.clientMove == Move.TREAD ? 0.03F + 0.22F * Grasp.slack((float) t - dev.kratos.rite.Flight.OUT, hand) : (0.14F + 0.05F * Mth.sin((float) t * 0.5F + hand)) * (1.0F - 0.8F * (float) dev.kratos.rite.Flight.fights(t)));
        for (int i = 0; i < line.length; i++) {
            float u = i / (line.length - 1.0F), fade = 4.0F * u * (1.0F - u), turn = u * length * 1.9F - (float) t * 1.5F;
            line[i] = new Vector3f(wrist).lerp(pommel, u).add(new Vector3f(side).mul(Mth.cos(turn) * wave * fade)).add(new Vector3f(up).mul(Mth.sin(turn) * wave * fade)).add(0.0F, -hangs * fade, 0.0F);
        }
        Smithy.chain(pose, buffers, origin, line, 0.9F, 1.0F);
    }

    // ------------------------------------------------------------------ the Leviathan Axe

    /** Slanting over his back, the head at the right shoulder and below his own, the end of the haft beyond the blades. */
    private static Held onBack(Matrix4f body) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(body);
        pose.translate(-2.0F / 16.0F, 5.2F / 16.0F, 5.45F / 16.0F);
        pose.mulPose(Axis.XP.rotationDegrees(9.0F)); // the head close to him, the end over the blades
        pose.mulPose(Axis.ZP.rotationDegrees(180.0F - 33.0F));
        pose.translate(0.0F, -4.8F / 16.0F, 0.0F);
        return held(pose);
    }

    /** The plane in which a blow goes: whatever the arm does, the edge looks along it. If there are several, each counts in its time. */
    static Vector3f plane(Move move, float yaw, float tick) {
        Vector3f sum = new Vector3f();
        if (move.release() > 0 && !move.orbits()) {
            return normal(move, yaw, move.release());
        }
        for (Move.Strike strike : move.strikes) {
            if (strike.from() >= 0) {
                float middle = (strike.from() + strike.to()) / 2.0F;
                float off = (tick - middle) / 4.0F;
                sum.add(normal(move, yaw, middle).mul((float) Math.exp(-off * off) + 1.0E-4F));
            }
        }
        return sum.lengthSquared() < 1.0E-9F ? normal(move, yaw, move == Move.WRATH ? 21.5F : move == Move.LAND ? 3.3F : 8.0F) : sum.normalize();
    }

    private static Vector3f normal(Move move, float yaw, float tick) {
        Vector3f a = Move.direction(move.path(Move.RIGHT_HAND, tick - 1.0F), yaw).toVector3f();
        Vector3f b = Move.direction(move.path(Move.RIGHT_HAND, tick + 1.0F), yaw).toVector3f();
        Vector3f plane = a.cross(b);
        if (plane.lengthSquared() < 1.0E-10F) { // it is held still: then its edge looks ahead, as before a blow straight down
            float turn = yaw * Mth.DEG_TO_RAD;
            return new Vector3f(Mth.cos(turn), 0.0F, Mth.sin(turn));
        }
        return plane.normalize();
    }

    /** How much cold he has gathered in the axe, 0 to 1. */
    private static float charge(Move move, float since) {
        float until = switch (move) {
            case SKADI -> 28.0F;
            case LANCE -> 22.0F;
            case BITE -> 23.0F;
            case ASCENT -> 26.0F;
            case WRATH -> 23.0F;
            default -> 0.0F;
        };
        return until == 0.0F ? 0.0F : Move.smooth((since - 3.0F) / 9.0F) * (1.0F - Move.smooth((since - until) / 5.0F));
    }

    /** In his hand, in the air, in somebody, or on his back. */
    private void axe(KratosEntity kratos, float now, float partial, float inHand, PoseStack figure, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        Move move = kratos.clientMove;
        float since = now - kratos.clientStart;
        float yaw = kratos.headingAt(now);
        Vector3f fist = fist(at(figure, model.forearm(Move.RIGHT_HAND))).at;
        Move.Flight flight = move.aloft(since);
        if (flight != null) {
            float faced = kratos.headingAt(kratos.clientStart + move.release());
            if (move == Move.ROAR) {
                circle(move, flight, since, faced, fist, pose, buffers, origin);
            } else {
                disc(kratos, flight, since, faced, fist, pose, buffers, origin);
            }
            return;
        }
        if ((move.release() > 0 || move.catches() > 0) && !move.orbits()) {
            boolean away = move.release() > 0;
            Entity target = kratos.hooked();
            if (move == Move.SKADI) {
                kratos.hookEnd = kratos.getPosition(partial).add(0.0D, 1.35D, 0.0D).add(kratos.skadi(100.0F));
            } else if (away && target != null) {
                kratos.hookEnd = KratosEntity.mark(target, partial);
            } else if (away && since < move.release()) {
                kratos.hookEnd = kratos.getPosition(partial).add(0.0D, 1.2D, 0.0D).add(Move.direction(Vec3.ZERO, yaw).scale(9.0D));
            }
            Vector3f end = kratos.hookEnd.subtract(origin).toVector3f();
            float gone = away ? (since - move.release()) / Math.max(1.0F, kratos.hookFlight()) : 1.0F - since / move.catches();
            if (move == Move.LANCE && gone > 0.0F) {
                bolt(fist, end, Math.min(1.0F, gone), since - move.release() - kratos.hookFlight(), pose, buffers);
            }
            if (gone > 0.0F) {
                fly(kratos, move, Math.min(1.0F, gone), since, now, yaw, end, fist, pose, buffers, origin);
                return;
            }
        }
        Held back = onBack(at(figure, model.body));
        boolean held = model.grasp.held;
        Vector3f at = held ? new Vector3f(back.at).lerp(model.grasp.at, inHand) : back.at;
        Quaternionf turn = held ? new Quaternionf(back.turn).slerp(model.grasp.turn, inHand) : back.turn;
        float firm = held && inHand > 0.5F ? model.grasp.firm : 0.0F;
        float ice = Math.max(move.ice(since), since < 3.0F ? kratos.lastMove.ice(now - kratos.lastStart) * (1.0F - Move.smooth(since / 3.0F)) : 0.0F) * inHand;
        float cold = Math.max(charge(move, since), 0.8F * ice);
        if (firm > 0.0F) {
            trail(kratos, move, now, origin, pose, buffers);
        }
        boolean blue = move.blue() || ice > 0.3F;
        float shine = (0.12F + (blue ? 0.40F : 0.10F) * firm + 0.5F * cold) * inHand;
        Smithy.axe(pose, buffers, origin, at, turn, 0.8F + 0.2F * inHand, inHand < 0.01F ? 0.0F : Math.min(1.0F, (blue ? 0.45F : 0.15F) * inHand + 1.2F * cold), ice);
        Vector3f head = new Vector3f(-0.24F, Smithy.AXE_HEAD, 0.0F).rotate(turn).add(at);
        if (inHand > 0.5F) {
            kratos.axeHead(origin.add(head.x, head.y, head.z));
        }
        if (shine > 0.02F && inHand > 0.0F) {
            Smithy.glow(pose, buffers, head, entityRenderDispatcher.cameraOrientation(), 1.1F + 0.5F * cold, Math.min(1.0F, shine), true);
        }
        if (move == Move.WRATH) {
            beam(kratos, now, partial, since, yaw, head, origin, pose, buffers);
        } else if (move == Move.THAMUR) {
            storm(since, pose, buffers);
        } else if (move == Move.TEMPEST) {
            whirl(since, pose, buffers);
        }
    }

    /** It leaves his hand, goes round him, and comes home. */
    private void circle(Move move, Move.Flight flight, float tick, float yaw, Vector3f hand, PoseStack pose, MultiBufferSource buffers, Vec3 origin) {
        float since = tick - flight.from();
        float part = Move.smooth(since / 3.5F) * Move.smooth((flight.to() - tick) / 4.0F);
        Vector3f at = new Vector3f(hand).lerp(KratosEntity.orbit(flight, tick, yaw).toVector3f(), part);
        Vector3f way = KratosEntity.orbit(flight, tick + 0.4F, yaw).subtract(KratosEntity.orbit(flight, tick, yaw)).toVector3f().normalize();
        float angle = -since * 1.55F;
        Vector3f side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize();
        Vector3f haft = new Vector3f(way).mul(Mth.cos(angle)).add(new Vector3f(side).mul(Mth.sin(angle))).normalize();
        Vector3f middle = new Vector3f(at);
        at.sub(new Vector3f(haft).mul(Smithy.AXE_HEAD * 0.55F));
        boolean blue = move.blue();
        Smithy.axe(pose, buffers, origin, at, turned(haft, new Vector3f(0.0F, -1.0F, 0.0F).cross(haft)), blue ? 1.0F : 0.4F, 0.0F);
        Smithy.glow(pose, buffers, middle, entityRenderDispatcher.cameraOrientation(), blue ? 2.0F : 1.3F, blue ? 0.75F : 0.3F, true);
        // What it leaves in the air, most of the way round, in two bands.
        int pieces = 34;
        for (int band = 0; band < (blue ? 3 : 2); band++) {
            Vector3f lastIn = null;
            Vector3f lastOut = null;
            for (int i = 0; i <= pieces; i++) {
                Vector3f past = new Vector3f(hand).lerp(KratosEntity.orbit(flight, Math.max(flight.from(), tick - 8.6F * i / pieces), yaw).toVector3f(), part);
                float flat = band == 0 ? 0.62F : 0.10F;
                float high = band == 0 ? 0.03F : band == 1 ? 0.26F : 0.44F;
                Vector3f out = new Vector3f(past.x, 0.0F, past.z).normalize();
                Vector3f a = new Vector3f(past).sub(new Vector3f(out).mul(flat)).add(0.0F, -high, 0.0F);
                Vector3f b = new Vector3f(past).add(new Vector3f(out).mul(flat)).add(0.0F, high, 0.0F);
                if (lastIn != null) {
                    Smithy.frost(pose, buffers, lastIn, lastOut, (i - 1.0F) / pieces, a, b, (float) i / pieces, (band == 0 ? 0.95F : 0.55F) * part, blue);
                }
                lastIn = a;
                lastOut = b;
            }
        }
    }

    /** How the haft lies in the air: it turns over and over in a plane that leans a little, and comes out of his hand and back into it as he holds it. */
    private static Vector3f haft(KratosEntity kratos, Move.Flight flight, float tick, float yaw) {
        double turn = Math.toRadians(yaw + flight.angle(tick) + flight.spin(tick));
        float out = 1.0F - Move.smooth((tick - flight.from()) / 1.5F);
        float home = Move.smooth((tick - flight.to() + 1.4F) / 1.4F);
        float up = 0.24F * (float) Math.sin(turn + 0.8D);
        if (out > 0.0F || home > 0.0F) {
            Vec3 held = kratos.blade(Move.RIGHT_HAND, kratos.clientStart + (out > 0.0F ? flight.from() : flight.to())).way();
            up = Mth.lerp(Math.max(out, home), up, (float) (held.y / Math.max(0.3D, held.horizontalDistance())));
        }
        return new Vector3f((float) -Math.sin(turn), up, (float) Math.cos(turn)).normalize();
    }

    private static final float BALANCE = Smithy.AXE_HEAD * 0.55F;

    /** Where the middle of the flying axe is; in the end it is his hand that comes to meet it. */
    private static Vector3f middle(KratosEntity kratos, Move.Flight flight, float tick, float yaw, Vector3f hand, Vector3f haft) {
        Vector3f at = KratosEntity.orbit(flight, tick, yaw).toVector3f();
        float out = 1.0F - Move.smooth((tick - flight.from()) / 5.0F);
        if (out > 0.0F) { // as high as it was when he let go
            float time = kratos.clientStart + flight.from();
            at.y = Mth.lerp(out, at.y, shoulder(kratos, time) + 1.3F * (float) kratos.blade(Move.RIGHT_HAND, time).way().y);
        }
        float home = Move.smooth((tick - flight.to() + 3.0F) / 3.0F);
        return home > 0.0F ? at.lerp(new Vector3f(haft).mul(BALANCE).add(hand), home) : at;
    }

    /** Thrown so that it goes round him, turning like a disc: what one sees of it is the way its head takes, loop after loop. */
    private void disc(KratosEntity kratos, Move.Flight flight, float tick, float yaw, Vector3f hand, PoseStack pose, MultiBufferSource buffers, Vec3 origin) {
        float sign = Math.signum(flight.ends() - flight.begins());
        Vector3f haft = haft(kratos, flight, tick, yaw);
        Vector3f middle = middle(kratos, flight, tick, yaw, hand, haft);
        Vector3f edge = new Vector3f(-haft.z, 0.0F, haft.x).mul(sign);
        Smithy.axe(pose, buffers, origin, new Vector3f(middle).sub(new Vector3f(haft).mul(BALANCE)), turned(haft, edge), 1.0F, 0.35F, 0.0F);
        Smithy.glow(pose, buffers, new Vector3f(haft).mul(0.5F).add(middle), entityRenderDispatcher.cameraOrientation(), 1.2F, 0.3F, true);
        float life = 4.6F;
        int pieces = 72;
        Vector3f lastIn = null;
        Vector3f lastOut = null;
        Vector3f lastLow = null;
        Vector3f lastHigh = null;
        for (int i = 0; i <= pieces; i++) {
            float age = (float) i / pieces;
            float then = tick - life * age;
            Vector3f in;
            Vector3f out;
            if (then >= flight.from()) {
                Vector3f way = haft(kratos, flight, then, yaw);
                Vector3f was = middle(kratos, flight, then, yaw, hand, way);
                in = new Vector3f(way).mul(0.20F).add(was);
                out = new Vector3f(way).mul(0.70F).add(was);
            } else { // still in his hand
                float time = kratos.clientStart + then;
                Vector3f way = kratos.blade(Move.RIGHT_HAND, time).way().toVector3f();
                Vector3f from = kratos.been(time).subtract(origin).toVector3f().add(0.0F, shoulder(kratos, time), 0.0F);
                in = new Vector3f(way).mul(1.30F).add(from);
                out = new Vector3f(way).mul(1.95F).add(from);
            }
            if (lastIn != null) {
                Smithy.frost(pose, buffers, lastIn, lastOut, (i - 1.0F) / pieces, in, out, age, 1.0F - age * age, false);
            }
            // The cold hangs in the air above and below it as well, or it could not be seen from the side.
            Vector3f rim = new Vector3f(in).lerp(out, 0.72F);
            float thick = 0.10F + 0.10F * age;
            Vector3f low = new Vector3f(rim).sub(0.0F, thick, 0.0F);
            Vector3f high = rim.add(0.0F, thick, 0.0F);
            if (lastLow != null) {
                Smithy.frost(pose, buffers, lastLow, lastHigh, (i - 1.0F) / pieces, low, high, age, 0.75F * (1.0F - age * age), false);
            }
            lastLow = low;
            lastHigh = high;
            lastIn = in;
            lastOut = out;
        }
    }

    /** Njord's Tempest: bands of cold that go round with him, one above the other, wider and wider. */
    private static void whirl(float since, PoseStack pose, MultiBufferSource buffers) {
        float power = Move.smooth((since - 6.0F) / 5.0F) * (1.0F - Move.smooth((since - 58.0F) / 6.0F));
        if (power <= 0.01F) {
            return;
        }
        int pieces = 22;
        for (int k = 0; k < 9; k++) {
            float high = 0.15F + 0.36F * k;
            float radius = 1.7F + 0.22F * k + 0.25F * Mth.sin(since * 0.31F + k);
            float wide = 0.10F + 0.05F * Mth.sin(k * 2.0F + since * 0.2F);
            Vector3f lastIn = null;
            Vector3f lastOut = null;
            for (int i = 0; i <= pieces; i++) {
                float turn = -since * 0.80F - k * 2.2F + 2.4F * i / pieces;
                Vector3f at = new Vector3f(Mth.cos(turn) * radius, high - 0.25F * i / pieces, Mth.sin(turn) * radius);
                float thin = wide * Move.smooth(4.0F * i / pieces);
                Vector3f in = new Vector3f(at).add(0.0F, -thin, 0.0F);
                Vector3f out = new Vector3f(at).add(0.0F, thin, 0.0F);
                if (lastIn != null) {
                    Smithy.frost(pose, buffers, lastIn, lastOut, 0.12F + 0.88F * (i - 1.0F) / pieces, in, out, 0.12F + 0.88F * i / pieces, 0.8F * power, true);
                }
                lastIn = in;
                lastOut = out;
            }
        }
    }

    /** The beam of the Frost Ancient: a hard white core, and cold that twists round it. */
    private void beam(KratosEntity kratos, float now, float partial, float since, float yaw, Vector3f head, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        float power = Move.smooth((since - 22.0F) / 3.0F) * (1.0F - Move.smooth((since - 85.0F) / 3.0F));
        if (power <= 0.01F) {
            return;
        }
        Vec3 ahead = Move.direction(Vec3.ZERO, yaw);
        Vec3 from = kratos.getPosition(partial).add(0.0D, 1.35D, 0.0D).add(ahead.scale(1.4D));
        Vector3f end = kratos.level().clip(new net.minecraft.world.level.ClipContext(from, from.add(ahead.scale(KratosEntity.BEAM)), net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, kratos))
                .getLocation().subtract(origin).toVector3f();
        Vector3f way = new Vector3f(end).sub(head);
        float length = way.length() * Move.smooth((since - 22.0F) / 5.0F);
        way.normalize();
        Vector3f side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize();
        Vector3f up = new Vector3f(side).cross(way).normalize();
        int pieces = Math.max(2, Math.round(length * 2.0F));
        for (int layer = 0; layer < 5; layer++) {
            Vector3f lastIn = null;
            Vector3f lastOut = null;
            for (int i = 0; i <= pieces; i++) {
                float far = length * i / pieces;
                float wide = layer < 2 ? 0.15F + 0.03F * Mth.sin(now * 2.1F + far * 3.0F) : 0.09F;
                Vector3f across = new Vector3f(layer % 2 == 0 ? side : up);
                Vector3f at = new Vector3f(way).mul(far).add(head);
                if (layer >= 2) { // these wind round the core
                    float turn = far * 1.7F - now * 1.1F + layer * 2.1F;
                    float off = Math.min(0.34F, 0.08F + far * 0.12F);
                    at.add(new Vector3f(side).mul(Mth.cos(turn) * off)).add(new Vector3f(up).mul(Mth.sin(turn) * off));
                    across = new Vector3f(side).mul(-Mth.sin(turn)).add(new Vector3f(up).mul(Mth.cos(turn)));
                }
                across.mul(wide);
                Vector3f in = new Vector3f(at).sub(across);
                Vector3f out = new Vector3f(at).add(across);
                if (lastIn != null) {
                    float u0 = i % 2 == 0 ? 0.04F : 0.20F;
                    Smithy.frost(pose, buffers, lastIn, lastOut, u0, in, out, 0.24F - u0, power, true);
                }
                lastIn = in;
                lastOut = out;
            }
        }
        Smithy.glow(pose, buffers, head, entityRenderDispatcher.cameraOrientation(), 2.3F + 0.3F * Mth.sin(now * 1.9F), power, true);
        Smithy.glow(pose, buffers, new Vector3f(way).mul(length).add(head), entityRenderDispatcher.cameraOrientation(), 2.0F + 0.4F * Mth.sin(now * 2.3F), 0.8F * power, true);
    }

    /** The breath of Thamur: a storm that goes round him, low and wide at the ground, high and narrow above his head, faster and faster. */
    private static void storm(float since, PoseStack pose, MultiBufferSource buffers) {
        float power = Move.smooth((since - 12.0F) / 10.0F) * (1.0F - Move.smooth((since - 88.0F) / 4.0F));
        if (power <= 0.01F) {
            return;
        }
        float run = since + since * since * 0.004F;
        int pieces = 24;
        for (int k = 0; k < 30; k++) {
            float share = k / 30.0F;
            boolean funnel = k % 3 == 0;
            float high = funnel ? 0.3F + 5.6F * ((share * 7.0F + since * 0.012F) % 1.0F) : 0.12F + 2.6F * Mth.abs(Mth.sin(k * 0.93F + 0.4F));
            float radius = funnel ? 1.5F + 0.42F * high : 2.2F + 4.8F * Mth.abs(Mth.sin(k * 1.71F));
            float speed = funnel ? 0.34F : 0.17F + 0.07F * Mth.sin(k * 2.3F);
            float wide = (funnel ? 0.12F : 0.09F) + 0.10F * Mth.abs(Mth.sin(k * 3.1F));
            float length = funnel ? 2.9F : 2.0F;
            float show = power * (funnel ? 0.95F : 0.75F) * (high > 5.0F ? (5.9F - high) / 0.9F : 1.0F);
            Vector3f lastIn = null;
            Vector3f lastOut = null;
            for (int i = 0; i <= pieces; i++) {
                float turn = run * speed + k * 1.9F - length * i / pieces;
                float y = high + 0.30F * Mth.sin(turn * 1.6F + k);
                Vector3f at = new Vector3f(Mth.cos(turn) * radius, y, Mth.sin(turn) * radius);
                float thin = wide * Move.smooth(4.0F * i / pieces); // it begins in a point
                Vector3f in = new Vector3f(at).add(0.0F, -thin, 0.0F);
                Vector3f out = new Vector3f(at).add(0.0F, thin, 0.0F);
                if (lastIn != null) {
                    Smithy.frost(pose, buffers, lastIn, lastOut, 0.10F + 0.90F * (i - 1.0F) / pieces, in, out, 0.10F + 0.90F * i / pieces, Math.max(0.0F, show), true);
                }
                lastIn = in;
                lastOut = out;
            }
        }
    }

    /** The Frozen Lance leaves a bolt of lightning in the air. */
    private static void bolt(Vector3f hand, Vector3f end, float gone, float after, PoseStack pose, MultiBufferSource buffers) {
        float power = 1.0F - Move.smooth(after / 7.0F);
        if (power <= 0.01F) {
            return;
        }
        Vector3f way = new Vector3f(end).sub(hand);
        float length = way.length();
        way.normalize();
        Vector3f side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize();
        Vector3f up = new Vector3f(side).cross(way).normalize();
        int corners = Math.max(3, Math.round(length / 1.3F));
        Vector3f last = new Vector3f(hand);
        for (int i = 1; i <= corners; i++) {
            float part = (float) i / corners;
            if (part > gone + 0.5F / corners) {
                break;
            }
            float off = i == corners ? 0.0F : (i % 2 == 0 ? 0.55F : -0.55F);
            Vector3f next = new Vector3f(way).mul(length * part).add(hand).add(new Vector3f(side).mul(off)).add(new Vector3f(up).mul(off * 0.6F * Mth.sin(i * 2.4F)));
            for (int k = 0; k < 2; k++) {
                Vector3f across = new Vector3f(k == 0 ? up : side).mul(0.11F);
                Smithy.frost(pose, buffers, new Vector3f(last).sub(across), new Vector3f(last).add(across), 0.05F, new Vector3f(next).sub(across), new Vector3f(next).add(across), 0.18F, power, true);
            }
            last = next;
        }
    }

    /** Head over heels through the air; on the way home in a curve. */
    private void fly(KratosEntity kratos, Move move, float gone, float since, float now, float yaw, Vector3f end, Vector3f hand, PoseStack pose, MultiBufferSource buffers, Vec3 origin) {
        Vector3f way = new Vector3f(end).sub(hand);
        float length = Math.max(0.3F, way.length());
        way.div(length);
        Vector3f side = new Vector3f(way).cross(0.0F, 1.0F, 0.0F).normalize();
        Vector3f up = new Vector3f(side).cross(way).normalize();
        boolean home = move.catches() > 0;
        boolean stuck = !home && gone >= 1.0F;
        Vector3f at = new Vector3f(hand).lerp(end, home ? Move.smooth(gone) : gone);
        if (home) {
            at.add(new Vector3f(side).mul(Mth.sin(gone * Mth.PI) * Math.min(1.8F, length * 0.18F)));
        } else if (!stuck) {
            at.add(0.0F, Mth.sin(gone * Mth.PI) * length * 0.03F, 0.0F);
        }
        float angle = stuck ? 0.95F : (home ? -1.0F : 1.0F) * -now * 1.45F;
        Vector3f haft = new Vector3f(way).mul(-Mth.cos(angle)).add(new Vector3f(up).mul(Mth.sin(angle)));
        if (stuck) { // the edge in him, the handle out of him
            haft = new Vector3f(way).mul(0.74F).add(new Vector3f(up).mul(-0.67F)).normalize();
            at.sub(new Vector3f(way).mul(0.42F)); // not so deep that the ice hides it
        }
        Vector3f edge = stuck ? new Vector3f(way) : new Vector3f(side).cross(haft).mul(home ? 1.0F : -1.0F);
        Quaternionf turn = turned(haft, edge);
        Vector3f middle = new Vector3f(at);
        // It turns round its middle, not round the end of the haft.
        at.sub(new Vector3f(haft).mul(stuck ? Smithy.AXE_HEAD : Smithy.AXE_HEAD * 0.7F));
        Smithy.axe(pose, buffers, origin, at, turn, 1.0F, 0.0F);
        Smithy.glow(pose, buffers, middle, entityRenderDispatcher.cameraOrientation(), 1.7F, stuck ? 0.35F : 0.6F, true);
        if (!stuck) {
            Vector3f back = new Vector3f(way).mul((home ? 1.0F : -1.0F) * Math.min(3.0F, length * (home ? 1.0F - gone : gone)));
            for (int i = 0; i < 2; i++) {
                Vector3f across = new Vector3f(i == 0 ? side : up).mul(0.34F);
                Smithy.frost(pose, buffers, new Vector3f(middle).sub(across), new Vector3f(middle).add(across), 0.0F, new Vector3f(middle).add(back).sub(across), new Vector3f(middle).add(back).add(across), 1.0F, 0.8F, move.blue() || move == Move.STORM);
            }
        }
    }

    /** The cold the edge has left in the air: white powder after a plain blow, blue light after a great one. */
    private static void trail(KratosEntity kratos, Move move, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        java.util.List<Motion.Past> past = new java.util.ArrayList<>(Motion.of(kratos).past);
        boolean sword = move.sword() || swordShare(kratos, now) > 0.5F;
        boolean blue = move.blue() || sword;
        float life = move == Move.TEMPEST ? 9.0F : blue ? 7.0F : 5.5F;
        Vector3f lastIn = null;
        Vector3f lastOut = null;
        float lastStrength = 0.0F;
        float lastAge = 0.0F;
        for (int i = 0; i + 1 < past.size(); i++) {
            Motion.Past a = past.get(i);
            Motion.Past b = past.get(i + 1);
            if (now - a.time() > life) {
                break;
            }
            int steps = Mth.clamp((int) ((a.time() - b.time()) * 9.0F) + 1, 1, 14);
            for (int k = 0; k < steps; k++) {
                float part = (float) k / steps;
                float time = Mth.lerp(part, a.time(), b.time());
                float age = (now - time) / life;
                if (age > 1.0F) {
                    break;
                }
                float strength = strength(kratos, time) * (1.0F - age * age);
                Quaternionf turn = new Quaternionf(a.turn()).slerp(b.turn(), part);
                Vector3f fist = a.fist(b, part).subtract(origin).toVector3f();
                Vector3f in = (sword ? new Vector3f(0.0F, 0.95F, 0.0F) : new Vector3f(-0.06F, Smithy.AXE_HEAD - 0.42F, 0.0F)).rotate(turn).add(fist);
                Vector3f out = (sword ? new Vector3f(0.0F, Olympus.TIP + 0.05F, 0.0F) : new Vector3f(-0.40F, Smithy.AXE_HEAD + 0.14F, 0.0F)).rotate(turn).add(fist);
                if (lastIn != null && Math.min(strength, lastStrength) > 0.02F) {
                    Smithy.frost(pose, buffers, lastIn, lastOut, lastAge, in, out, age, Math.min(strength, lastStrength), blue);
                }
                lastIn = in;
                lastOut = out;
                lastStrength = strength;
                lastAge = age;
            }
        }
    }

    /** How much the axe was in a blow at that moment. */
    private static float strength(KratosEntity kratos, float time) {
        boolean now = time >= kratos.clientStart;
        Move move = now ? kratos.clientMove : kratos.lastMove;
        float tick = time - (now ? kratos.clientStart : kratos.lastStart);
        if (!move.fist()) {
            return 0.0F;
        }
        float strength = 0.0F;
        for (Move.Strike strike : move.strikes) {
            if (strike.from() >= 0 && !(move == Move.ROAR && tick < move.catches())) {
                strength = Math.max(strength, Move.smooth((tick - strike.from() + 1.8F) / 1.6F) * (1.0F - Move.smooth((tick - strike.to() - 0.3F) / 1.5F)));
            }
        }
        return strength;
    }

    /** The ground burns where the blades have come down. */
    private void rings(KratosEntity kratos, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        ring(kratos, kratos.clientMove, kratos.clientStart, now, origin, pose, buffers);
        ring(kratos, kratos.lastMove, kratos.lastStart, now, origin, pose, buffers);
    }

    /** Where the Blade of Olympus has struck the ground: everything is white for a moment, and rays shoot out of it. */
    private void light(Vector3f spot, float since, int seed, PoseStack pose, MultiBufferSource buffers) {
        float fade = 1.0F - Move.smooth((since - 1.5F) / 9.0F);
        Quaternionf camera = entityRenderDispatcher.cameraOrientation();
        Vector3f middle = new Vector3f(spot).add(0.0F, 0.55F, 0.0F);
        for (int i = 0; i < 3; i++) {
            Smithy.glow(pose, buffers, middle, camera, (2.4F + 2.0F * i) * (0.7F + 0.5F * Move.smooth(since / 5.0F)), fade * (1.0F - 0.22F * i), true);
        }
        float grown = 1.0F - (float) Math.pow(1.0F - Math.min(1.0F, (since + 0.6F) / 6.0F), 3.0D);
        for (int i = 0; i < 15; i++) {
            float turn = i * 2.399F + seed;
            float up = 0.12F + 0.95F * Mth.frac(i * 0.618F + seed * 0.37F);
            Vector3f way = new Vector3f(Mth.cos(turn), up, Mth.sin(turn)).normalize();
            Vector3f side = new Vector3f(way).cross(new Vector3f(0.0F, 0.0F, 1.0F).rotate(camera)).normalize();
            float far = (2.4F + 2.6F * Mth.frac(i * 0.38F + 0.2F)) * grown;
            Vector3f from = new Vector3f(way).mul(far * 0.25F * Math.min(1.0F, since / 6.0F)).add(middle);
            Vector3f to = new Vector3f(way).mul(far).add(middle);
            Vector3f wide = side.mul(0.16F);
            Vector3f half = new Vector3f(from).lerp(to, 0.35F);
            Smithy.frost(pose, buffers, from, from, 0.0F, new Vector3f(half).sub(wide), new Vector3f(half).add(wide), 0.15F, fade, true);
            Smithy.frost(pose, buffers, new Vector3f(half).sub(wide), new Vector3f(half).add(wide), 0.15F, to, to, 0.8F, fade, true);
        }
    }

    private void ring(KratosEntity kratos, Move move, int start, float now, Vec3 origin, PoseStack pose, MultiBufferSource buffers) {
        for (Move.Strike strike : move.strikes) {
            float since = now - start - strike.impact();
            if (strike.impact() < 0 || since < 0.0F || since > 14.0F) {
                continue;
            }
            Vector3f spot = kratos.impact(move, strike, start).add(kratos.been(start + strike.impact())).subtract(origin).toVector3f();
            float p = since / 14.0F;
            if (move.sword()) {
                light(spot, since, start, pose, buffers);
                thunder(spot, since, 8.0F, kratos.getId() * 17L + start, entityRenderDispatcher.cameraOrientation(), pose, buffers);
                Shake.at(origin.add(spot.x, spot.y, spot.z), move == Move.DOWNFALL ? 1.25F : 1.0F, kratos.getId() * 100000L + start);
            }
            for (int i = 0; i < 3; i++) {
                float late = Mth.clamp(p * 1.25F - i * 0.12F, 0.0F, 1.0F);
                if (late > 0.0F) {
                    Smithy.ring(pose, buffers, new Vector3f(spot.x, spot.y + 0.05F + 0.03F * i, spot.z), 0.8F + (1.2F + 1.3F * strike.power()) * (1.0F - (1.0F - late) * (1.0F - late)), i * 1.7F + start, (1.0F - late) * (1.0F - 0.2F * i) * (move.axe() && !move.blue() ? 0.3F : 1.0F), move.fist());
                }
            }
        }
    }
}
