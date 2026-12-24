package com.tacz.guns.api.entity;

public class ReloadState {
    public enum StateType {
        NOT_RELOADING;

        public boolean isReloading() {
            return false;
        }
    }

    public StateType getStateType() {
        return StateType.NOT_RELOADING;
    }
}
