package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Bones and the mesh that hangs on them, as tools/kratos_model.py has written them. */
final class Rig {
    static final class Bone {
        final String name;
        final Bone parent;
        final List<Bone> children = new ArrayList<>();
        final List<float[]> quads = new ArrayList<>();
        /** What moves the skin by itself, without a bone, or null. */
        Skin skin;
        private final float px, py, pz, rx, ry, rz;
        /** The pose: turned by that, in radians, and moved by that, in pixels. */
        float x, y, z, dx, dy, dz;
        /** If it is set, it counts instead of the three angles. */
        Quaternionf aim;

        private Bone(String name, Bone parent, float[] at) {
            this.name = name;
            this.parent = parent;
            px = at[0];
            py = at[1];
            pz = at[2];
            rx = at[3];
            ry = at[4];
            rz = at[5];
        }

        /** Where it is fastened to the one it hangs on, in pixels. */
        org.joml.Vector3f pivot() {
            return new org.joml.Vector3f(px, py, pz);
        }

        /** Which way it is turned round by itself. */
        float yaw() {
            return ry;
        }

        void reset() {
            x = y = z = dx = dy = dz = 0.0F;
            aim = null;
        }

        void turn(float x, float y, float z) {
            this.x = x;
            this.y = y;
            this.z = z;
        }

        void apply(PoseStack pose) {
            pose.translate((px + dx) / 16.0F, (py + dy) / 16.0F, (pz + dz) / 16.0F);
            pose.mulPose(turned());
        }

        Quaternionf turned() {
            return aim != null ? aim : new Quaternionf().rotationZYX(rz + z, ry + y, rx + x);
        }

        /** From the figure as a whole down to this bone. */
        void applyAll(PoseStack pose) {
            if (parent != null) {
                parent.applyAll(pose);
            }
            apply(pose);
        }
    }

    /** Moves the points of a surface before they are drawn: "p" is where one of them is, in pixels. */
    interface Skin {
        void move(Vector3f p);

        /** Something that is drawn on top of it. */
        void more(Matrix4f place, Matrix3f turn, VertexConsumer out, int light, int overlay, float r, float g, float b, float a);
    }

    private final Map<String, Bone> bones = new HashMap<>();
    private final List<Bone> roots = new ArrayList<>();

    static Rig load(String path) {
        try (InputStream file = Rig.class.getResourceAsStream(path); DataInputStream in = new DataInputStream(new BufferedInputStream(file))) {
            Rig rig = new Rig();
            Bone[] all = new Bone[in.readInt()];
            for (int i = 0; i < all.length; i++) {
                byte[] name = new byte[in.readUnsignedShort()];
                in.readFully(name);
                int parent = in.readInt();
                float[] at = new float[6];
                for (int k = 0; k < 6; k++) {
                    at[k] = in.readFloat();
                }
                all[i] = new Bone(new String(name, java.nio.charset.StandardCharsets.UTF_8), parent < 0 ? null : all[parent], at);
                (parent < 0 ? rig.roots : all[parent].children).add(all[i]);
                rig.bones.put(all[i].name, all[i]);
            }
            int quads = in.readInt();
            for (int i = 0; i < quads; i++) {
                Bone bone = all[in.readShort()];
                float[] quad = new float[32];
                for (int k = 0; k < 32; k++) {
                    quad[k] = in.readFloat();
                }
                bone.quads.add(quad);
            }
            return rig;
        } catch (IOException e) {
            throw new IllegalStateException("cannot read " + path, e);
        }
    }

    Bone bone(String name) {
        Bone bone = bones.get(name);
        if (bone == null) {
            throw new IllegalArgumentException("no bone " + name);
        }
        return bone;
    }

    void reset() {
        bones.values().forEach(Bone::reset);
    }

    void render(PoseStack pose, VertexConsumer out, int light, int overlay, float r, float g, float b, float a) {
        for (Bone root : roots) {
            render(root, pose, out, light, overlay, r, g, b, a);
        }
    }

    private static void render(Bone bone, PoseStack pose, VertexConsumer out, int light, int overlay, float r, float g, float b, float a) {
        pose.pushPose();
        bone.apply(pose);
        Matrix4f place = pose.last().pose();
        Matrix3f turn = pose.last().normal();
        Vector3f p = new Vector3f();
        Vector3f n = new Vector3f();
        for (float[] quad : bone.quads) {
            for (int i = 0; i < 32; i += 8) {
                p.set(quad[i], quad[i + 1], quad[i + 2]);
                if (bone.skin != null) {
                    bone.skin.move(p);
                }
                p.div(16.0F).mulPosition(place);
                n.set(quad[i + 5], quad[i + 6], quad[i + 7]).mul(turn);
                out.vertex(p.x, p.y, p.z, r, g, b, a, quad[i + 3], quad[i + 4], overlay, light, n.x, n.y, n.z);
            }
        }
        if (bone.skin != null) {
            bone.skin.more(place, turn, out, light, overlay, r, g, b, a);
        }
        for (Bone child : bone.children) {
            render(child, pose, out, light, overlay, r, g, b, a);
        }
        pose.popPose();
    }
}
