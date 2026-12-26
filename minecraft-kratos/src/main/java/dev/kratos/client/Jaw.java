package dev.kratos.client;

import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.kratos.entity.Move;
import net.minecraft.util.Mth;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.util.List;

/** The lower half of his face turns round the joint below his ears, the lips part, and between them it is dark. */
final class Jaw implements Rig.Skin {
    private static final float WIDEST = 0.24F, JOINT_Y = -6.7F, JOINT_Z = 0.2F, CORNER = 0.92F;
    private static final int STEPS = 14;
    /** How wide his mouth is open, from 0 to 1. */
    float open;
    /** Points of the line between his lips, on the skin. */
    private final Vector3f[] line = new Vector3f[STEPS + 1];
    private final float[] dark, bright;

    Jaw(List<float[]> skull) {
        for (int i = 0; i <= STEPS; i++) {
            float x = CORNER * (2.0F * i / STEPS - 1.0F);
            float[] on = find(skull, x, lips(x));
            line[i] = new Vector3f(x, lips(x), on[0]);
        }
        dark = find(skull, 0.0F, lips(0.0F));
        bright = find(skull, -0.6F, -9.0F); // pale skin of his forehead
    }

    /** The same arch as in tools/kratos_model.py. */
    private static float lips(float x) {
        float m = Math.min(1.2F, Math.abs(x));
        return -5.98F + 0.27F * m * m;
    }

    /** How far in front the skin of his face is there, and which place of the picture it shows. */
    private static float[] find(List<float[]> skull, float x, float y) {
        float[] best = {-2.5F, 0.0F, 0.0F};
        float front = 0.0F;
        for (float[] quad : skull) {
            for (int half = 0; half < 2; half++) {
                int a = 0, b = half == 0 ? 8 : 16, c = half == 0 ? 16 : 24;
                float x0 = quad[a], y0 = quad[a + 1], x1 = quad[b] - x0, y1 = quad[b + 1] - y0, x2 = quad[c] - x0, y2 = quad[c + 1] - y0;
                float all = x1 * y2 - x2 * y1;
                if (Math.abs(all) < 1.0E-7F) {
                    continue;
                }
                float u = ((x - x0) * y2 - x2 * (y - y0)) / all, v = (x1 * (y - y0) - (x - x0) * y1) / all;
                if (u < -0.001F || v < -0.001F || u + v > 1.001F) {
                    continue;
                }
                float z = quad[a + 2] + u * (quad[b + 2] - quad[a + 2]) + v * (quad[c + 2] - quad[a + 2]);
                if (z < front) {
                    front = z;
                    best = new float[]{z, quad[a + 3] + u * (quad[b + 3] - quad[a + 3]) + v * (quad[c + 3] - quad[a + 3]), quad[a + 4] + u * (quad[b + 4] - quad[a + 4]) + v * (quad[c + 4] - quad[a + 4])};
                }
            }
        }
        return best;
    }

    @Override
    public void move(Vector3f p) {
        if (open <= 0.0F || p.y < -6.4F) {
            return;
        }
        float below = p.y - lips(p.x);
        float side = Math.abs(p.x);
        // Beside the mouth the cheeks are drawn along, the more the lower they are; the corners themselves hardly move.
        float lip = Move.smooth((below + 0.05F) / 0.10F) * (1.0F - Move.smooth(side / 1.02F) * (float) Math.exp(-Math.max(0.0F, below) / 0.28F));
        float cheek = Move.smooth((p.y + 6.2F) / 1.1F);
        float part = Mth.lerp(Move.smooth((side - 0.90F) / 0.35F), lip, cheek) * Move.smooth((0.9F - p.z) / 1.6F);
        turn(p, part);
    }

    private void turn(Vector3f p, float part) {
        float angle = WIDEST * open * part;
        float up = p.y - JOINT_Y, ahead = p.z - JOINT_Z, sin = Mth.sin(angle), cos = Mth.cos(angle);
        p.y = JOINT_Y + up * cos - ahead * sin;
        p.z = JOINT_Z + ahead * cos + up * sin;
    }

    @Override
    public void more(Matrix4f place, Matrix3f turn, VertexConsumer out, int light, int overlay, float r, float g, float b, float a) {
        if (open < 0.04F) {
            return;
        }
        Vector3f n = new Vector3f(0.0F, 0.0F, -1.0F).mul(turn);
        Vector3f[] low = new Vector3f[STEPS + 1];
        for (int i = 0; i <= STEPS; i++) {
            low[i] = new Vector3f(line[i]);
            turn(low[i], 1.0F - Move.smooth(Math.abs(line[i].x) / 1.02F));
        }
        float teeth = Move.smooth((open - 0.16F) / 0.25F) * 0.13F;
        for (int i = 0; i < STEPS; i++) {
            Vector3f a0 = line[i], a1 = line[i + 1], b0 = low[i], b1 = low[i + 1];
            corner(place, out, a0.x, a0.y - 0.02F, a0.z - 0.035F, dark, light, overlay, n, r * 0.85F, g * 0.35F, b * 0.35F, a);
            corner(place, out, a1.x, a1.y - 0.02F, a1.z - 0.035F, dark, light, overlay, n, r * 0.85F, g * 0.35F, b * 0.35F, a);
            corner(place, out, b1.x, b1.y + 0.01F, b1.z - 0.035F, dark, light, overlay, n, r * 0.85F, g * 0.35F, b * 0.35F, a);
            corner(place, out, b0.x, b0.y + 0.01F, b0.z - 0.035F, dark, light, overlay, n, r * 0.85F, g * 0.35F, b * 0.35F, a);
            if (teeth > 0.01F && Math.abs(a0.x) < 0.62F && Math.abs(a1.x) < 0.62F) { // the upper ones, in the shade of the lip
                float shade = 1.0F - 0.45F * Math.abs(a0.x + a1.x) * 0.5F / 0.62F, gap = 0.012F;
                float t0 = Math.min(teeth, (b0.y - a0.y) * 0.6F), t1 = Math.min(teeth, (b1.y - a1.y) * 0.6F);
                corner(place, out, a0.x + gap, a0.y + 0.015F, a0.z - 0.045F, bright, light, overlay, n, r * shade, g * shade * 0.95F, b * shade * 0.84F, a);
                corner(place, out, a1.x - gap, a1.y + 0.015F, a1.z - 0.045F, bright, light, overlay, n, r * shade, g * shade * 0.95F, b * shade * 0.84F, a);
                corner(place, out, a1.x - gap, a1.y + 0.015F + t1, a1.z - 0.045F, bright, light, overlay, n, r * shade, g * shade * 0.95F, b * shade * 0.84F, a);
                corner(place, out, a0.x + gap, a0.y + 0.015F + t0, a0.z - 0.045F, bright, light, overlay, n, r * shade, g * shade * 0.95F, b * shade * 0.84F, a);
            }
        }
    }

    private static void corner(Matrix4f place, VertexConsumer out, float x, float y, float z, float[] spot, int light, int overlay, Vector3f n, float r, float g, float b, float a) {
        Vector3f p = new Vector3f(x, y, z).div(16.0F).mulPosition(place);
        out.vertex(p.x, p.y, p.z, r, g, b, a, spot[1], spot[2], overlay, light, n.x, n.y, n.z);
    }
}
