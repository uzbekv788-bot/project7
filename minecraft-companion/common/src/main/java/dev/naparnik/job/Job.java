package dev.naparnik.job;

/** A piece of work done step by step. */
public interface Job {
    /** Does one tick of work. Returns false once there is nothing left to do. */
    boolean tick();

    /** What he is about, for the log. */
    default String state() {
        return "";
    }

    /** False if there is nothing to do right now, so that he does not even stop walking for it. */
    default boolean hasWork() {
        return true;
    }
}
