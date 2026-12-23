package dev.naparnik.entity;

import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;

/** Drives one TaCZ gun: drawing, aiming, short bursts, bolting and reloading. */
public final class GunHandler {
    private static final int BURST_TICKS = 14;
    private static final int PAUSE_TICKS = 8;

    private final CompanionEntity companion;
    private ItemStack drawn = ItemStack.EMPTY;
    private int burst;
    private int reloadRetry;
    private boolean aiming;

    GunHandler(CompanionEntity companion) {
        this.companion = companion;
    }

    /** New ammo may have arrived, so do not wait with the next reload attempt. */
    void onInventoryChanged() {
        reloadRetry = 0;
    }

    /** Tells TaCZ about a newly held gun. Runs every tick because the held stack can be swapped from the menu. */
    void tick() {
        if (reloadRetry > 0) {
            reloadRetry--;
        }
        ItemStack held = companion.getMainHandItem();
        if (GunBridge.isGun(held)) {
            if (held != drawn) {
                drawn = held;
                aiming = false;
                GunBridge.draw(companion);
            } else if (companion.getTarget() == null) {
                setAiming(false);
                if (companion.tickCount % 40 == 0 && hasAmmoFor(held)) {
                    GunBridge.reload(companion); // TaCZ ignores this when the magazine is already full
                }
            }
        } else if (!drawn.isEmpty()) {
            drawn = ItemStack.EMPTY;
            aiming = false;
            companion.setAiming(false);
            GunBridge.draw(companion);
        }
    }

    /** Slot of a gun that can be fired: -1 for the one in hand, -2 if there is none. */
    public int findUsableGun() {
        if (isUsable(companion.getMainHandItem())) {
            return -1;
        }
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            if (isUsable(companion.storage().getItem(i))) {
                return i;
            }
        }
        return -2;
    }

    private boolean isUsable(ItemStack stack) {
        return GunBridge.isGun(stack) && (GunBridge.isLoaded(stack) || hasAmmoFor(stack));
    }

    private boolean hasAmmoFor(ItemStack gun) {
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            if (GunBridge.isAmmoFor(gun, companion.storage().getItem(i))) {
                return true;
            }
        }
        return false;
    }

    void setAiming(boolean value) {
        if (aiming != value) {
            aiming = value;
            companion.setAiming(value);
            GunBridge.aim(companion, value);
        }
    }

    void fireAt(LivingEntity target) {
        setAiming(true);
        burst++;
        if (burst > BURST_TICKS) {
            if (burst > BURST_TICKS + PAUSE_TICKS) {
                burst = 0;
            }
            return;
        }
        Vec3 eye = companion.getEyePosition();
        Vec3 aim = target.position().add(0.0D, target.getBbHeight() * 0.7D, 0.0D)
                .add(target.getDeltaMovement().multiply(1.0D, 0.0D, 1.0D));
        Vec3 way = aim.subtract(eye);
        float yaw = (float) (Mth.atan2(way.z, way.x) * Mth.RAD_TO_DEG) - 90.0F;
        float pitch = (float) -(Mth.atan2(way.y, way.horizontalDistance()) * Mth.RAD_TO_DEG);
        companion.setYRot(yaw);
        companion.setYHeadRot(yaw);
        companion.setXRot(pitch);
        switch (GunBridge.shoot(companion, pitch, yaw)) {
            case "NEED_BOLT" -> GunBridge.bolt(companion);
            case "NO_AMMO" -> reload();
            case "NOT_DRAW", "NOT_GUN" -> GunBridge.draw(companion);
            default -> {
            }
        }
    }

    private void reload() {
        if (reloadRetry > 0 || GunBridge.isReloading(companion)) {
            return;
        }
        if (hasAmmoFor(companion.getMainHandItem())) {
            GunBridge.reload(companion);
            reloadRetry = 10;
        } else {
            companion.say("no_ammo", 1200);
            reloadRetry = 100;
        }
    }
}
