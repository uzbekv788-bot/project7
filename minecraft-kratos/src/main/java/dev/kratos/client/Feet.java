package dev.kratos.client;

import net.minecraft.util.Mth;

/**
 * Where he puts his feet. A foot that carries him stays on its spot of the ground, whatever the body above it does; if the
 * body gets too far away from it or turns too far, he takes a step, with one foot after the other.
 */
final class Feet {
    /** Right and left. Places in the world, in blocks; ways he looks in degrees. */
    private final double[] x = new double[2], z = new double[2], fromX = new double[2], fromZ = new double[2];
    private final float[] yaw = new float[2], fromYaw = new float[2], step = {1.0F, 1.0F}, length = {4.5F, 4.5F}, high = new float[2];
    private final boolean[] walks = new boolean[2];
    private boolean known;

    /** How high the arc of the step is at this moment, in pixels. */
    float lift(int foot) {
        return walks[foot] ? high[foot] * 4.0F * step[foot] * (1.0F - step[foot]) : 0.0F;
    }

    double x(int foot) {
        return x[foot];
    }

    double z(int foot) {
        return z[foot];
    }

    float yaw(int foot) {
        return yaw[foot];
    }

    void forget() {
        known = false;
    }

    /**
     * Both feet at once: where the pose would like to have them, and whether it has them on the ground.
     *
     * @param loose whether he is in the air or whirls, so that nothing holds a foot
     */
    void move(double[] goalX, double[] goalZ, float[] goalYaw, boolean[] down, boolean loose, float passed) {
        if (!known || passed > 10.0F || Math.hypot(goalX[0] - x[0], goalZ[0] - z[0]) > 3.0D) {
            for (int i = 0; i < 2; i++) {
                x[i] = goalX[i];
                z[i] = goalZ[i];
                yaw[i] = goalYaw[i];
                walks[i] = false;
            }
            known = true;
            return;
        }
        for (int i = 0; i < 2; i++) {
            double off = Math.hypot(goalX[i] - x[i], goalZ[i] - z[i]);
            float turned = Math.abs(Mth.wrapDegrees(goalYaw[i] - yaw[i]));
            if (!walks[i]) {
                boolean other = walks[1 - i] && step[1 - i] < 0.75F && down[1 - i];
                boolean must = loose || !down[i] || off > (other ? 0.50D : 0.17D) || turned > (other ? 60.0F : 26.0F);
                // The one that is further off goes first.
                boolean first = Math.hypot(goalX[1 - i] - x[1 - i], goalZ[1 - i] - z[1 - i]) <= off || walks[1 - i] || !down[i];
                if (must && (first || loose || off > 0.45D)) {
                    walks[i] = true;
                    step[i] = 0.0F;
                    fromX[i] = x[i];
                    fromZ[i] = z[i];
                    fromYaw[i] = yaw[i];
                    length[i] = loose ? 3.6F : Mth.clamp(5.6F - (float) off * 3.0F, 3.0F, 5.2F);
                    high[i] = loose || !down[i] ? 0.0F : Mth.clamp(0.9F + (float) off * 4.5F + turned * 0.012F, 1.0F, 3.4F);
                }
            }
            if (walks[i]) {
                step[i] = Math.min(1.0F, step[i] + passed / length[i]);
                float part = step[i] * step[i] * (3.0F - 2.0F * step[i]);
                x[i] = Mth.lerp(part, fromX[i], goalX[i]);
                z[i] = Mth.lerp(part, fromZ[i], goalZ[i]);
                yaw[i] = fromYaw[i] + Mth.wrapDegrees(goalYaw[i] - fromYaw[i]) * part;
                if (step[i] >= 1.0F && down[i] && !loose) {
                    walks[i] = false;
                }
            }
        }
    }
}
