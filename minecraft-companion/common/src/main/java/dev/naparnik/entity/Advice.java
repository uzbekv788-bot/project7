package dev.naparnik.entity;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Predicate;

/** What somebody who has beaten the game a hundred times would point out to a friend who plays it for the first time, at the moment it is of use. */
final class Advice {
    private static final int EVERY = 200;
    /** At most one piece of advice in four minutes, and the same one not again for an hour. */
    private static final int REST = 4800;
    private static final int FORGOTTEN = 72000;

    private final CompanionEntity companion;
    private final Map<String, Integer> given = new HashMap<>();
    private int next = 1200;

    Advice(CompanionEntity companion) {
        this.companion = companion;
    }

    void tick() {
        if (companion.tickCount % EVERY != 0 || companion.tickCount < next || companion.order() != Order.FOLLOW || companion.getTarget() != null || companion.isDowned()
                || !(companion.owner() instanceof ServerPlayer owner) || owner.isCreative() || owner.isSpectator() || companion.distanceToSqr(owner) > 144.0D) {
            return;
        }
        String topic = topic(owner);
        if (topic != null) {
            given.put(topic, companion.tickCount);
            next = companion.tickCount + REST;
            companion.say("tip_" + topic, 0);
        }
    }

    /** The most pressing one that he has not mentioned lately. */
    @Nullable
    private String topic(ServerPlayer owner) {
        boolean nether = owner.level().dimension() == Level.NETHER;
        int iron = count(owner, Items.IRON_INGOT);
        int diamonds = count(owner, Items.DIAMOND);
        boolean shield = count(owner, Items.SHIELD) > 0;
        Map<String, Boolean> all = new LinkedHashMap<>(); // the most important first
        all.put("food", foods(owner) < 3 && owner.getFoodData().getFoodLevel() < 15);
        all.put("nether_food", nether && foods(owner) < 6);
        all.put("armor", iron >= 24 && armor(owner) < 4);
        all.put("chestplate", iron >= 8 && owner.getItemBySlot(EquipmentSlot.CHEST).isEmpty());
        all.put("shield", !shield && iron >= 1);
        all.put("diamond_armor", diamonds >= 8 && !isDiamond(owner, EquipmentSlot.CHEST));
        all.put("diamond_pickaxe", diamonds >= 3 && count(owner, Items.DIAMOND_PICKAXE) + count(owner, Items.NETHERITE_PICKAXE) == 0);
        all.put("bucket", !nether && iron >= 3 && count(owner, Items.BUCKET) + count(owner, Items.WATER_BUCKET) == 0);
        all.put("golden_carrot", count(owner, Items.GOLD_NUGGET) >= 8 && count(owner, Items.CARROT) > 0);
        all.put("golden_apple", count(owner, Items.GOLD_INGOT) >= 8 && count(owner, Items.APPLE) > 0);
        all.put("enchant", !nether && owner.experienceLevel >= 30 && count(owner, Items.LAPIS_LAZULI) >= 3);
        all.put("brewing", count(owner, Items.BLAZE_ROD) >= 8);
        all.put("netherite", count(owner, Items.NETHERITE_SCRAP) >= 4 || count(owner, Items.ANCIENT_DEBRIS) >= 4);
        all.put("blocks", nether && carries(owner, stack -> ItemSense.isFiller(stack)) < 32);
        for (Map.Entry<String, Boolean> advice : all.entrySet()) {
            Integer last = given.get(advice.getKey());
            if (advice.getValue() && (last == null || companion.tickCount - last > FORGOTTEN)) {
                return advice.getKey();
            }
        }
        return null;
    }

    private static int armor(ServerPlayer owner) {
        int pieces = 0;
        for (EquipmentSlot slot : new EquipmentSlot[]{EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET}) {
            pieces += owner.getItemBySlot(slot).getItem() instanceof ArmorItem ? 1 : 0;
        }
        return pieces;
    }

    private static boolean isDiamond(ServerPlayer owner, EquipmentSlot slot) {
        String path = ItemSense.path(owner.getItemBySlot(slot));
        return path.startsWith("diamond_") || path.startsWith("netherite_");
    }

    private int foods(ServerPlayer owner) {
        return carries(owner, stack -> dev.naparnik.platform.Compat.foodValue(stack, companion) > 0 && ItemSense.isSafeFood(stack));
    }

    private static int count(ServerPlayer owner, Item item) {
        return owner.getInventory().countItem(item);
    }

    private static int carries(ServerPlayer owner, Predicate<ItemStack> filter) {
        Inventory inventory = owner.getInventory();
        int total = 0;
        for (int i = 0; i < inventory.getContainerSize(); i++) {
            total += filter.test(inventory.getItem(i)) ? inventory.getItem(i).getCount() : 0;
        }
        return total;
    }
}
