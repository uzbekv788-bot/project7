package dev.naparnik.job;

/** A piece of work done step by step. */
public interface Job {
    /** Does one tick of work. Returns false once there is nothing left to do. */
    boolean tick();
}
