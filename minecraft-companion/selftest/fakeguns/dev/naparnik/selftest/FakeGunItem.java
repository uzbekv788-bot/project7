package dev.naparnik.selftest;

import com.tacz.guns.api.item.IGun;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

public class FakeGunItem extends Item implements IGun {
    public FakeGunItem() {
        super(new Properties().stacksTo(1));
    }

    @Override
    public int getCurrentAmmoCount(ItemStack gun) {
        return 0;
    }

    @Override
    public boolean hasBulletInBarrel(ItemStack gun) {
        return false;
    }
}
