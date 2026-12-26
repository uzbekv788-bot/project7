package dev.kratos.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.util.Mth;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.List;

/** A box of a model that can really be cut: along any plane, and where the cut goes one sees what is inside. */
record Solid(List<Face> faces) {
    record Corner(Vector3f at, float u, float v) {
    }

    record Face(List<Corner> corners, Vector3f normal, boolean flesh) {
    }

    static Solid of(ModelPart.Cube cube, Matrix4f place) {
        PoseStack pose = new PoseStack();
        pose.last().pose().set(place);
        pose.last().normal().set(new Matrix3f(place));
        List<Face> faces = new ArrayList<>();
        cube.compile(pose.last(), new Reader(faces), LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, 1.0F, 1.0F, 1.0F, 1.0F);
        return new Solid(faces);
    }

    /** What lies on that side of the plane ("way" points to it, "far" from the origin), closed with flesh; null if nothing does. */
    @Nullable
    Solid cut(Vector3f way, float far) {
        List<Face> left = new ArrayList<>();
        List<Vector3f> rim = new ArrayList<>();
        for (Face face : faces) {
            List<Corner> corners = new ArrayList<>();
            int many = face.corners.size();
            for (int i = 0; i < many; i++) {
                Corner a = face.corners.get(i), b = face.corners.get((i + 1) % many);
                float da = a.at.dot(way) - far, db = b.at.dot(way) - far;
                if (da >= 0.0F) {
                    corners.add(a);
                }
                if (da >= 0.0F != db >= 0.0F) {
                    float t = da / (da - db);
                    Corner on = new Corner(new Vector3f(a.at).lerp(b.at, t), Mth.lerp(t, a.u, b.u), Mth.lerp(t, a.v, b.v));
                    corners.add(on);
                    rim.add(on.at);
                }
            }
            if (corners.size() >= 3) {
                left.add(new Face(corners, face.normal, face.flesh));
            }
        }
        if (left.isEmpty()) {
            return null;
        }
        if (rim.size() >= 3) {
            Vector3f middle = new Vector3f();
            rim.forEach(middle::add);
            middle.div(rim.size());
            Vector3f a = new Vector3f(Math.abs(way.y) > 0.5F ? new Vector3f(1.0F, 0.0F, 0.0F) : new Vector3f(0.0F, 0.0F, 1.0F));
            a.sub(new Vector3f(way).mul(a.dot(way))).normalize();
            Vector3f b = new Vector3f(way).cross(a);
            rim.sort(java.util.Comparator.comparingDouble(p -> Math.atan2(new Vector3f(p).sub(middle).dot(b), new Vector3f(p).sub(middle).dot(a))));
            List<Corner> cap = new ArrayList<>();
            for (Vector3f p : rim) {
                Vector3f off = new Vector3f(p).sub(middle);
                cap.add(new Corner(p, Mth.clamp(0.5F + off.dot(a) * 0.7F, 0.01F, 0.99F), Mth.clamp(0.5F + off.dot(b) * 0.7F, 0.01F, 0.99F)));
            }
            left.add(new Face(cap, new Vector3f(way).negate(), true));
        }
        return new Solid(left);
    }

    Vector3f middle() {
        Vector3f sum = new Vector3f();
        int many = 0;
        for (Face face : faces) {
            for (Corner corner : face.corners) {
                sum.add(corner.at);
                many++;
            }
        }
        return sum.div(Math.max(1, many));
    }

    float top() {
        float top = -100.0F;
        for (Face face : faces) {
            for (Corner corner : face.corners) {
                top = Math.max(top, corner.at.y);
            }
        }
        return top;
    }

    /** Only the skin, or only what is inside: each has a picture of its own. */
    void draw(Matrix4f place, VertexConsumer out, boolean flesh, int light) {
        Matrix3f turn = new Matrix3f(place);
        for (Face face : faces) {
            if (face.flesh != flesh) {
                continue;
            }
            Vector3f normal = new Vector3f(face.normal).mul(turn).normalize();
            for (int i = 1; i + 1 < face.corners.size(); i += 2) { // four corners at a time, all from the first
                Corner[] four = {face.corners.get(0), face.corners.get(i), face.corners.get(i + 1), face.corners.get(Math.min(i + 2, face.corners.size() - 1))};
                for (Corner corner : four) {
                    Vector3f at = new Vector3f(corner.at).mulPosition(place);
                    out.vertex(at.x, at.y, at.z, 1.0F, 1.0F, 1.0F, 1.0F, corner.u, corner.v, OverlayTexture.NO_OVERLAY, light, normal.x, normal.y, normal.z);
                }
            }
        }
    }

    /** Takes down what the game would have drawn. */
    private static final class Reader implements VertexConsumer {
        private final List<Face> faces;
        private List<Corner> corners = new ArrayList<>();
        private float x, y, z, u, v;

        private Reader(List<Face> faces) {
            this.faces = faces;
        }

        private void add(float x, float y, float z, float u, float v, float nx, float ny, float nz) {
            corners.add(new Corner(new Vector3f(x, y, z), u, v));
            if (corners.size() == 4) {
                faces.add(new Face(corners, new Vector3f(nx, ny, nz), false));
                corners = new ArrayList<>();
            }
        }

        @Override
        public void vertex(float x, float y, float z, float r, float g, float b, float a, float u, float v, int overlay, int light, float nx, float ny, float nz) {
            add(x, y, z, u, v, nx, ny, nz);
        }

        private float nx, ny, nz;

        @Override
        public VertexConsumer vertex(double x, double y, double z) {
            this.x = (float) x;
            this.y = (float) y;
            this.z = (float) z;
            return this;
        }

        @Override
        public VertexConsumer color(int r, int g, int b, int a) {
            return this;
        }

        @Override
        public VertexConsumer uv(float u, float v) {
            this.u = u;
            this.v = v;
            return this;
        }

        @Override
        public VertexConsumer overlayCoords(int u, int v) {
            return this;
        }

        @Override
        public VertexConsumer uv2(int u, int v) {
            return this;
        }

        @Override
        public VertexConsumer normal(float x, float y, float z) {
            nx = x;
            ny = y;
            nz = z;
            return this;
        }

        @Override
        public void endVertex() {
            add(x, y, z, u, v, nx, ny, nz);
        }

        @Override
        public void defaultColor(int r, int g, int b, int a) {
        }

        @Override
        public void unsetDefaultColor() {
        }
    }
}
