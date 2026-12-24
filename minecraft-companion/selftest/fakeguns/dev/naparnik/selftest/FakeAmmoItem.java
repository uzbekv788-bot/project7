package dev.naparnik.selftest;

import com.tacz.guns.api.item.IAmmo;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

public class FakeAmmoItem extends Item implements IAmmo {
    public FakeAmmoItem() {
        super(new Properties());
    }

    @Override
    public boolean isAmmoOfGun(ItemStack gun, ItemStack ammo) {
        return true;
    }
}
