package dev.naparnik.entity;

/** The ways he calls the owner: shouting across the mine, calling somebody who is close, asking where they are. */
public enum Voice {
    FAR(4.0F, "shout_far"), NEAR(1.5F, "shout_near"), ASK(1.5F, "shout_ask");

    /** Sound volume; every whole unit carries 16 blocks. */
    public final float volume;
    /** Name of the sound event and of the chat line. */
    public final String key;

    Voice(float volume, String key) {
        this.volume = volume;
        this.key = key;
    }
}
