package dev.naparnik.selftest;

import com.tacz.guns.api.entity.IGunOperator;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.platform.Compat;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

import java.util.List;
import java.util.function.BiConsumer;

/** Shooting practice with a stand-in for the TaCZ API. */
final class GunRange {
    static final List<String> GUNS = List.of("fake");
    private static Item gun;
    private static Item ammo;

    static net.minecraft.core.HolderLookup.Provider registries;

    static void register(BiConsumer<ResourceLocation, Item> registry) {
        gun = new FakeGunItem();
        ammo = new FakeAmmoItem();
        registry.accept(Compat.id("test_gun"), gun);
        registry.accept(Compat.id("test_ammo"), ammo);
    }

    static ItemStack gun(String name) {
        return new ItemStack(gun);
    }

    static ItemStack ammo(String gunName) {
        return new ItemStack(ammo, 30);
    }

    static boolean used(CompanionEntity companion, String gunName) {
        IGunOperator.Fake operator = (IGunOperator.Fake) IGunOperator.fromLivingEntity(companion);
        return operator.shots >= 4 && operator.reloads >= 1;
    }
}
