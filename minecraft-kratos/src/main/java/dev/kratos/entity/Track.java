package dev.kratos.entity;

/**
 * Something that moves through given values at given moments. Between them it glides: the speed never jumps, and it never
 * swings beyond a value that was meant to be the furthest.
 */
public final class Track {
    private final float[] times;
    private final float[][] values;
    private final float[][] speeds;

    private Track(float[] times, float[][] values) {
        this.times = times;
        this.values = values;
        speeds = new float[times.length][values[0].length];
        for (int i = 1; i < times.length - 1; i++) {
            for (int k = 0; k < speeds[i].length; k++) {
                float before = (values[i][k] - values[i - 1][k]) / (times[i] - times[i - 1]);
                float after = (values[i + 1][k] - values[i][k]) / (times[i + 1] - times[i]);
                if (before * after > 0.0F) {
                    float mean = (values[i + 1][k] - values[i - 1][k]) / (times[i + 1] - times[i - 1]);
                    float limit = 3.0F * Math.min(Math.abs(before), Math.abs(after));
                    speeds[i][k] = Math.copySign(Math.min(Math.abs(mean), limit), mean);
                }
            }
        }
    }

    /** "tick value value ...; tick value value ...". A key may leave out the last values: they stay as they were. */
    static Track of(int width, String keys) {
        String[] parts = keys.trim().split("\\s*;\\s*");
        float[] times = new float[parts.length];
        float[][] values = new float[parts.length][width];
        for (int i = 0; i < parts.length; i++) {
            String[] numbers = parts[i].split("\\s+");
            times[i] = Float.parseFloat(numbers[0]);
            for (int k = 0; k < width; k++) {
                values[i][k] = k + 1 < numbers.length ? Float.parseFloat(numbers[k + 1]) : i == 0 ? 0.0F : values[i - 1][k];
            }
        }
        return new Track(times, values);
    }

    /** The same with the sides swapped, a little later. */
    Track mirrored(float later, int... swapped) {
        float[] at = new float[times.length];
        float[][] to = new float[times.length][];
        for (int i = 0; i < at.length; i++) {
            at[i] = i == 0 ? times[0] : times[i] + later;
            to[i] = values[i].clone();
            for (int k : swapped) {
                to[i][k] = -to[i][k];
            }
        }
        return new Track(at, to);
    }

    public float[] at(float time) {
        int last = times.length - 1;
        if (time <= times[0]) {
            return values[0].clone();
        }
        if (time >= times[last]) {
            return values[last].clone();
        }
        int i = 0;
        while (times[i + 1] < time) {
            i++;
        }
        float span = times[i + 1] - times[i];
        float p = (time - times[i]) / span;
        float p2 = p * p;
        float p3 = p2 * p;
        float[] out = new float[values[i].length];
        for (int k = 0; k < out.length; k++) {
            out[k] = (2.0F * p3 - 3.0F * p2 + 1.0F) * values[i][k] + (p3 - 2.0F * p2 + p) * span * speeds[i][k] + (3.0F * p2 - 2.0F * p3) * values[i + 1][k] + (p3 - p2) * span * speeds[i + 1][k];
        }
        return out;
    }
}
