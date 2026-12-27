package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

import java.io.PrintWriter;

/** Writes down where every limb of him is in every picture, so that one can measure whether something jumps. */
public final class Probe {
    private static final String[] BONES = {"head", "body", "right_forearm", "left_forearm", "right_foot", "left_foot"};
    private static PrintWriter out;

    private Probe() {
    }

    public static void write(String file, KratosEntity kratos, float partial) throws Exception {
        if (out == null) {
            out = new PrintWriter(file);
        }
        KratosRenderer renderer = (KratosRenderer) Minecraft.getInstance().getEntityRenderDispatcher().getRenderer(kratos);
        KratosModel model = renderer.getModel();
        float now = kratos.tickCount + partial;
        float yaw = Mth.rotLerp(partial, kratos.yBodyRotO, kratos.yBodyRot);
        Vec3 at = kratos.getPosition(partial);
        StringBuilder line = new StringBuilder(String.format("%.3f,%s,%.2f,%.2f", now, kratos.clientMove, now - kratos.clientStart, yaw));
        PoseStack figure = new PoseStack();
        figure.mulPose(Axis.YP.rotationDegrees(180.0F - yaw));
        figure.scale(-1.0F, -1.0F, 1.0F);
        figure.scale(KratosEntity.SIZE, KratosEntity.SIZE, KratosEntity.SIZE);
        figure.translate(0.0F, -1.501F, 0.0F);
        java.lang.reflect.Field field = KratosModel.class.getDeclaredField("rig");
        field.setAccessible(true);
        Rig rig = (Rig) field.get(model);
        for (String name : BONES) {
            figure.pushPose();
            rig.bone(name).applyAll(figure);
            Vector3f p = new Vector3f(0.0F, name.endsWith("forearm") ? 6.0F / 16.0F : 0.0F, 0.0F).mulPosition(figure.last().pose());
            figure.popPose();
            line.append(String.format(",%.4f,%.4f,%.4f", p.x + at.x, p.y + at.y, p.z + at.z));
        }
        for (int hand = 1; hand >= -1; hand -= 2) {
            KratosEntity.Blade blade = kratos.blade(hand, now);
            Vec3 tip = at.add(blade.way().scale(blade.out() * (kratos.reach() - KratosEntity.BLADE)));
            line.append(String.format(",%.4f,%.4f,%.4f", tip.x, tip.y, tip.z));
        }
        out.println(line);
        out.flush();
    }

    private static final java.util.Map<net.minecraft.client.particle.Particle, Double> HEIGHTS = new java.util.WeakHashMap<>();

    /** How many pieces lie about or fly, how many reach up to the ceiling, and how many hang in the air without moving. */
    public static String hanging(double above) throws Exception {
        int all = 0, high = 0, hang = 0;
        for (java.lang.reflect.Field field : net.minecraft.client.particle.ParticleEngine.class.getDeclaredFields()) {
            if (!java.util.Map.class.isAssignableFrom(field.getType()) || java.lang.reflect.Modifier.isStatic(field.getModifiers())) {
                continue;
            }
            field.setAccessible(true);
            for (Object queue : ((java.util.Map<?, ?>) field.get(Minecraft.getInstance().particleEngine)).values()) {
                if (!(queue instanceof java.util.Queue<?> some)) {
                    continue;
                }
                for (Object each : some) {
                    if (each instanceof GibParticle gib) {
                        double at = gib.getBoundingBox().minY;
                        Double before = HEIGHTS.put(gib, at);
                        all++;
                        high += at > above ? 1 : 0;
                        hang += at > above && before != null && Math.abs(before - at) < 1.0E-4D ? 1 : 0;
                    }
                }
            }
        }
        return all + " high " + high + " hanging " + hang;
    }

    /** Whether the move is one where his feet leave the ground. */
    public static boolean flies(Move move) {
        return move.leap() > 0.0D;
    }
}
