package dev.naparnik.entity;

/** The ways he calls the owner: across the mine, for something really big, up close, asking where they are, or just under his breath. */
public enum Voice {
    FAR(4.0F, "shout_far"), TERESA(4.0F, "shout_teresa"), NEAR(1.5F, "shout_near"), ASK(1.5F, "shout_ask"), SOFT(1.0F, "shout_soft");

    /** Sound volume; every whole unit carries 16 blocks. */
    public final float volume;
    /** Name of the sound event and of the chat line. */
    public final String key;

    Voice(float volume, String key) {
        this.volume = volume;
        this.key = key;
    }
}
