package dev.naparnik.selftest;

import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.GunBridge;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

import java.util.List;
import java.util.Map;
import java.util.function.BiConsumer;

/** Shooting practice with the real TaCZ from the mods folder and its default guns. */
final class GunRange {
    private static final Map<String, String> AMMO = Map.of("glock_17", "9mm", "ak47", "762x39", "ai_awp", "338", "m870", "12g",
            "m249", "556x45", "hk_mp5a5", "9mm", "rpg7", "rpg_rocket");
    static final List<String> GUNS = List.of("glock_17", "ak47", "ai_awp", "m870", "m249", "hk_mp5a5", "rpg7");

    static net.minecraft.core.HolderLookup.Provider registries;

    static void register(BiConsumer<ResourceLocation, Item> registry) {
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    static ItemStack gun(String name) {
        try {
            Class<?> fireMode = Class.forName("com.tacz.guns.api.item.gun.FireMode");
            Class<?> type = Class.forName("com.tacz.guns.api.item.builder.GunItemBuilder");
            Object builder = type.getMethod("create").invoke(null);
            type.getMethod("setId", ResourceLocation.class).invoke(builder, ResourceLocation.tryParse("tacz:" + name));
            boolean auto = List.of("ak47", "m249", "hk_mp5a5").contains(name);
            type.getMethod("setFireMode", fireMode).invoke(builder, Enum.valueOf((Class) fireMode, auto ? "AUTO" : "SEMI"));
            return build(type, builder);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The older 1.21.1 port of TaCZ wants the registries here. */
    private static ItemStack build(Class<?> type, Object builder) throws ReflectiveOperationException {
        for (java.lang.reflect.Method method : type.getMethods()) {
            if (method.getName().equals("build") && method.getParameterCount() == 1) {
                return (ItemStack) method.invoke(builder, registries);
            }
        }
        return (ItemStack) type.getMethod("build").invoke(builder);
    }

    static ItemStack ammo(String gunName) {
        try {
            Class<?> type = Class.forName("com.tacz.guns.api.item.builder.AmmoItemBuilder");
            Object builder = type.getMethod("create").invoke(null);
            type.getMethod("setId", ResourceLocation.class).invoke(builder, ResourceLocation.tryParse("tacz:" + AMMO.get(gunName)));
            type.getMethod("setCount", int.class).invoke(builder, gunName.equals("rpg7") ? 4 : 30);
            return (ItemStack) type.getMethod("build").invoke(builder);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The gun came empty, so if ammo is gone from the bag he must have reloaded it. */
    static boolean used(CompanionEntity companion, String gunName) {
        ItemStack held = companion.getMainHandItem();
        int full = gunName.equals("rpg7") ? 4 : 30;
        return GunBridge.isGun(held) && companion.hands().count(stack -> GunBridge.isAmmoFor(held, stack)) < full;
    }
}
