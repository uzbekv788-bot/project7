package dev.naparnik.entity;

import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;

/** Drives one TaCZ gun: drawing, aiming, short bursts, bolting and reloading. */
public final class GunHandler {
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

    /** Slot of the best gun for this target: -1 for the one in hand, -2 if there is none he could fire. */
    int findUsableGun(LivingEntity target) {
        double distance = companion.distanceTo(target);
        ItemStack held = companion.getMainHandItem();
        int best = -2;
        double bestScore = 0.0D;
        if (isUsable(held)) {
            double score = score(held, distance, target);
            if (score > 0.0D) {
                if (GunBridge.isReloading(companion)) {
                    return -1;
                }
                best = -1;
                bestScore = score + 1.5D; // drawing another gun takes time
            }
        }
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (isUsable(stack)) {
                double score = score(stack, distance, target);
                if (score > bestScore) {
                    best = i;
                    bestScore = score;
                }
            }
        }
        return best;
    }

    /** The gun to carry around when nobody is near: same slot numbers as above. */
    int findSidearm() {
        if (isUsable(companion.getMainHandItem())) {
            return -1;
        }
        int best = -2;
        double bestScore = 0.0D;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (isUsable(stack)) {
                double score = Math.max(0.1D, GunBridge.kind(stack).score(10.0D));
                if (score > bestScore) {
                    best = i;
                    bestScore = score;
                }
            }
        }
        return best;
    }

    private double score(ItemStack gun, double distance, LivingEntity target) {
        GunKind kind = GunBridge.kind(gun);
        if (kind == GunKind.LAUNCHER && !companion.level().getEntitiesOfClass(LivingEntity.class,
                target.getBoundingBox().inflate(8.0D), companion::isFriend).isEmpty()) {
            return -1.0D; // the blast would hit somebody he is protecting
        }
        double score = kind.score(distance);
        return score < 0.0D ? score : score + (GunBridge.isLoaded(gun) ? 1.0D : 0.0D);
    }

    double range() {
        return GunBridge.kind(companion.getMainHandItem()).range;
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
        int burstTicks = GunBridge.kind(companion.getMainHandItem()).burst;
        if (burst > burstTicks) {
            if (burst > burstTicks + PAUSE_TICKS) {
                burst = 0;
            }
            return;
        }
        Vec3 eye = companion.getEyePosition();
        // An experienced shooter goes for the head.
        double height = companion.companionLevel() >= 5 ? 0.88D : 0.7D;
        Vec3 aim = target.position().add(0.0D, target.getBbHeight() * height, 0.0D)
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
