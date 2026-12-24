package com.tacz.guns.api.item;

import net.minecraft.world.item.ItemStack;

public interface IAmmoBox {
    boolean isAmmoBoxOfGun(ItemStack gun, ItemStack ammoBox);
}
