package dev.naparnik.entity;

import dev.naparnik.Naparnik;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;

import java.lang.reflect.Method;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * Optional link to TaCZ (Timeless and Classics Zero). Everything goes through its public API by reflection, so the
 * mod neither needs TaCZ to start nor breaks when its version changes; without TaCZ there are simply no guns.
 */
public final class GunBridge {
    private static final boolean PRESENT;
    private static Class<?> gunClass;
    private static Class<?> ammoClass;
    private static Class<?> ammoBoxClass;
    private static Method fromLivingEntity;
    private static Method draw;
    private static Method shoot;
    private static Method reload;
    private static Method bolt;
    private static Method aim;
    private static Method reloadState;
    private static Method reloadStateType;
    private static Method reloadIsReloading;
    private static Method ammoCount;
    private static Method bulletInBarrel;
    private static Method ammoOfGun;
    private static Method ammoBoxOfGun;
    private static Method gunId;
    private static Method gunIndex;
    private static Method gunType;
    private static boolean broken;

    static {
        boolean present = false;
        try {
            Class<?> operator = Class.forName("com.tacz.guns.api.entity.IGunOperator");
            gunClass = Class.forName("com.tacz.guns.api.item.IGun");
            ammoClass = Class.forName("com.tacz.guns.api.item.IAmmo");
            ammoBoxClass = Class.forName("com.tacz.guns.api.item.IAmmoBox");
            fromLivingEntity = operator.getMethod("fromLivingEntity", LivingEntity.class);
            draw = operator.getMethod("draw", Supplier.class);
            shoot = operator.getMethod("shoot", Supplier.class, Supplier.class);
            reload = operator.getMethod("reload");
            bolt = operator.getMethod("bolt");
            aim = operator.getMethod("aim", boolean.class);
            reloadState = operator.getMethod("getSynReloadState");
            reloadStateType = reloadState.getReturnType().getMethod("getStateType");
            reloadIsReloading = reloadStateType.getReturnType().getMethod("isReloading");
            ammoCount = gunClass.getMethod("getCurrentAmmoCount", ItemStack.class);
            bulletInBarrel = gunClass.getMethod("hasBulletInBarrel", ItemStack.class);
            ammoOfGun = ammoClass.getMethod("isAmmoOfGun", ItemStack.class, ItemStack.class);
            ammoBoxOfGun = ammoBoxClass.getMethod("isAmmoBoxOfGun", ItemStack.class, ItemStack.class);
            present = true;
            findKinds();
            Naparnik.LOG.info("TaCZ found: the companion can use guns");
        } catch (ClassNotFoundException e) {
            Naparnik.LOG.info("TaCZ is not installed: the companion will fight with ordinary weapons");
        } catch (ReflectiveOperationException | LinkageError e) {
            Naparnik.LOG.warn("This TaCZ version has an unknown API, gun support is off", e);
        }
        PRESENT = present;
    }

    private GunBridge() {
    }

    /** Only a refinement: without it every gun is treated like a rifle. */
    private static void findKinds() {
        try {
            gunId = gunClass.getMethod("getGunId", ItemStack.class);
            gunIndex = Class.forName("com.tacz.guns.api.TimelessAPI").getMethod("getCommonGunIndex", gunId.getReturnType());
            gunType = Class.forName("com.tacz.guns.resource.index.CommonGunIndex").getMethod("getType");
        } catch (ReflectiveOperationException | LinkageError e) {
            gunType = null;
            Naparnik.LOG.info("TaCZ gun types are not available: {}", e.toString());
        }
    }

    public static GunKind kind(ItemStack gun) {
        if (gunType != null && isGun(gun)) {
            try {
                Optional<?> index = (Optional<?>) gunIndex.invoke(null, gunId.invoke(gun.getItem(), gun));
                if (index.isPresent()) {
                    return GunKind.byType((String) gunType.invoke(index.get()));
                }
            } catch (ReflectiveOperationException | RuntimeException e) {
                gunType = null;
                Naparnik.LOG.warn("Cannot read TaCZ gun types", e);
            }
        }
        return GunKind.RIFLE;
    }

    public static boolean isGun(ItemStack stack) {
        return PRESENT && !broken && gunClass.isInstance(stack.getItem());
    }

    public static boolean isAmmo(ItemStack stack) {
        return PRESENT && (ammoClass.isInstance(stack.getItem()) || ammoBoxClass.isInstance(stack.getItem()));
    }

    public static boolean isLoaded(ItemStack gun) {
        return isGun(gun) && (((Integer) call(ammoCount, gun.getItem(), 0, gun)) > 0
                || (Boolean) call(bulletInBarrel, gun.getItem(), false, gun));
    }

    public static boolean isAmmoFor(ItemStack gun, ItemStack ammo) {
        if (!PRESENT || !isGun(gun)) {
            return false;
        }
        if (ammoClass.isInstance(ammo.getItem())) {
            return (Boolean) call(ammoOfGun, ammo.getItem(), false, gun, ammo);
        }
        return ammoBoxClass.isInstance(ammo.getItem()) && (Boolean) call(ammoBoxOfGun, ammo.getItem(), false, gun, ammo);
    }

    public static void draw(LivingEntity shooter) {
        Supplier<ItemStack> held = shooter::getMainHandItem;
        call(draw, operator(shooter), null, held);
    }

    /** Pulls the trigger once and returns the name of TaCZ's ShootResult. */
    public static String shoot(LivingEntity shooter, float pitch, float yaw) {
        Supplier<Float> pitchSupplier = () -> pitch;
        Supplier<Float> yawSupplier = () -> yaw;
        Object result = call(shoot, operator(shooter), null, pitchSupplier, yawSupplier);
        return result == null ? "UNKNOWN_FAIL" : ((Enum<?>) result).name();
    }

    public static void reload(LivingEntity shooter) {
        call(reload, operator(shooter), null);
    }

    public static void bolt(LivingEntity shooter) {
        call(bolt, operator(shooter), null);
    }

    public static void aim(LivingEntity shooter, boolean aiming) {
        call(aim, operator(shooter), null, aiming);
    }

    public static boolean isReloading(LivingEntity shooter) {
        Object state = call(reloadState, operator(shooter), null);
        Object type = state == null ? null : call(reloadStateType, state, null);
        return type != null && (Boolean) call(reloadIsReloading, type, false);
    }

    private static Object operator(LivingEntity shooter) {
        return call(fromLivingEntity, null, null, shooter);
    }

    private static Object call(Method method, Object target, Object fallback, Object... args) {
        if (broken || (target == null && method != fromLivingEntity)) {
            return fallback;
        }
        try {
            return method.invoke(target, args);
        } catch (ReflectiveOperationException | RuntimeException e) {
            broken = true; // one clear log entry instead of an error every tick
            Naparnik.LOG.error("TaCZ call {} failed, gun support is off until restart", method.getName(), e);
            return fallback;
        }
    }
}
