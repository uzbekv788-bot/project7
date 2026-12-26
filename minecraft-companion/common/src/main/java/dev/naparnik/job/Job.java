package dev.naparnik.job;

/** A piece of work done step by step. */
public interface Job {
    /** Does one tick of work. Returns false once there is nothing left to do. */
    boolean tick();

    /** What he is about, for the log. */
    default String state() {
        return "";
    }

    /** What he has got for the owner so far. */
    default java.util.Map<net.minecraft.world.item.Item, Integer> spoils() {
        return java.util.Map.of();
    }

    /** False if there is nothing to do right now, so that he does not even stop walking for it. */
    default boolean hasWork() {
        return true;
    }
}
