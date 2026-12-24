package com.tacz.guns.api.item;

import net.minecraft.world.item.ItemStack;

/** Stand-in with the signatures of the real TaCZ API, so that the reflection in GunBridge gets exercised. */
public interface IGun {
    int getCurrentAmmoCount(ItemStack gun);

    boolean hasBulletInBarrel(ItemStack gun);
}
