package dev.naparnik.entity;

import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.function.Predicate;

/** Simple crafting from the bag, so he does not stop working over a broken pickaxe or missing planks. */
public final class Crafter {
    private Crafter() {
    }

    /** Makes the cheapest pickaxe that can harvest the block. */
    public static boolean craftPickaxe(CompanionEntity companion, BlockState target) {
        if (new ItemStack(Items.STONE_PICKAXE).isCorrectToolForDrops(target)) {
            return craft(companion, Items.STONE_PICKAXE, 1, stack -> stack.is(ItemTags.STONE_TOOL_MATERIALS), 3, 2)
                    || new ItemStack(Items.WOODEN_PICKAXE).isCorrectToolForDrops(target)
                    && craftFromPlanks(companion, Items.WOODEN_PICKAXE, 1, 3, 2);
        }
        if (!new ItemStack(Items.IRON_PICKAXE).isCorrectToolForDrops(target)) {
            return false;
        }
        smeltIron(companion, 3);
        if (!craft(companion, Items.IRON_PICKAXE, 1, stack -> stack.is(Items.IRON_INGOT), 3, 2)) {
            return false;
        }
        companion.say("made_pickaxe", 200);
        return true;
    }

    /** One for plain stone, so that a better one lasts longer. */
    public static boolean craftStonePickaxe(CompanionEntity companion, BlockState target) {
        return new ItemStack(Items.STONE_PICKAXE).isCorrectToolForDrops(target)
                && craft(companion, Items.STONE_PICKAXE, 1, stack -> stack.is(ItemTags.STONE_TOOL_MATERIALS), 3, 2);
    }

    /** Smelts what is missing to so many ingots, with his own coal and in a furnace out of his own cobblestone. */
    private static void smeltIron(CompanionEntity companion, int amount) {
        Hands hands = companion.hands();
        int missing = amount - hands.count(stack -> stack.is(Items.IRON_INGOT));
        if (missing <= 0 || hands.count(stack -> stack.is(Items.RAW_IRON)) < missing || hands.count(stack -> stack.is(ItemTags.COALS)) < 1
                || hands.count(stack -> stack.is(ItemTags.STONE_CRAFTING_MATERIALS)) < 8 || sticks(companion) < 2) {
            return;
        }
        take(companion, stack -> stack.is(Items.RAW_IRON), missing);
        take(companion, stack -> stack.is(ItemTags.COALS), 1);
        companion.stash(new ItemStack(Items.IRON_INGOT, missing));
    }

    /** How many sticks there are in his bag, counting those he could still make. */
    public static int sticks(CompanionEntity companion) {
        Hands hands = companion.hands();
        return hands.count(stack -> stack.is(Items.STICK)) + hands.count(ItemSense::isPlanks) / 2 * 4 + hands.count(ItemSense::isLog) * 8;
    }

    public static boolean craftAxe(CompanionEntity companion) {
        return craft(companion, Items.STONE_AXE, 1, stack -> stack.is(ItemTags.STONE_TOOL_MATERIALS), 3, 2)
                || craftFromPlanks(companion, Items.WOODEN_AXE, 1, 3, 2);
    }

    public static boolean craftSword(CompanionEntity companion) {
        return craft(companion, Items.STONE_SWORD, 1, stack -> stack.is(ItemTags.STONE_TOOL_MATERIALS), 2, 1)
                || craftFromPlanks(companion, Items.WOODEN_SWORD, 1, 2, 1);
    }

    /** Not of the last sticks: he is lost without a pickaxe, but not without a light. */
    public static boolean craftTorches(CompanionEntity companion) {
        return sticks(companion) > 4 && craft(companion, Items.TORCH, 4, stack -> stack.is(ItemTags.COALS), 1, 1);
    }

    /** Fries the raw meat he carries, eight pieces to a coal, if he has got enough stone for a furnace. */
    public static void cookMeat(CompanionEntity companion) {
        Hands hands = companion.hands();
        Predicate<ItemStack> raw = stack -> ItemSense.isMeat(stack) && !ItemSense.path(stack).startsWith("cooked_");
        while (hands.count(raw) > 0 && hands.count(stack -> stack.is(ItemTags.COALS)) > 0 && hands.count(stack -> stack.is(ItemTags.STONE_CRAFTING_MATERIALS)) >= 8) {
            take(companion, stack -> stack.is(ItemTags.COALS), 1);
            for (int i = 0; i < 8 && hands.findSlot(raw) >= 0; i++) {
                ItemStack piece = companion.storage().removeItem(hands.findSlot(raw), 1);
                Item done = sibling(piece.getItem(), "cooked_" + ItemSense.path(piece));
                companion.stash(done == null ? piece : new ItemStack(done));
            }
        }
    }

    public static boolean craftChest(CompanionEntity companion) {
        return craftFromPlanks(companion, Items.CHEST, 1, 8, 0);
    }

    public static boolean craftLadders(CompanionEntity companion) {
        return craft(companion, Items.LADDER, 3, stack -> false, 0, 7);
    }

    public static boolean craftFromPlanks(CompanionEntity companion, Item result, int count, int planks, int sticks) {
        // Sticks may eat two planks, so make sure there are enough for both.
        ensurePlanks(companion, planks + (sticks > 0 ? 2 : 0));
        return craft(companion, result, count, ItemSense::isPlanks, planks, sticks);
    }

    private static boolean craft(CompanionEntity companion, Item result, int count, Predicate<ItemStack> material, int amount, int sticks) {
        Hands hands = companion.hands();
        if (hands.count(material) < amount || !ensureSticks(companion, sticks) || hands.count(material) < amount) {
            return false;
        }
        take(companion, material, amount);
        take(companion, stack -> stack.is(Items.STICK), sticks);
        companion.stash(new ItemStack(result, count));
        return true;
    }

    private static boolean ensureSticks(CompanionEntity companion, int amount) {
        while (companion.hands().count(stack -> stack.is(Items.STICK)) < amount) {
            ensurePlanks(companion, 2);
            if (companion.hands().count(ItemSense::isPlanks) < 2) {
                return false;
            }
            take(companion, ItemSense::isPlanks, 2);
            companion.stash(new ItemStack(Items.STICK, 4));
        }
        return true;
    }

    /** Saws logs into planks until there are enough of them, or no logs left. */
    public static void ensurePlanks(CompanionEntity companion, int amount) {
        while (companion.hands().count(ItemSense::isPlanks) < amount) {
            int slot = companion.hands().findSlot(stack -> ItemSense.isLog(stack) && planksOf(stack) != null);
            if (slot < 0) {
                return;
            }
            Item planks = planksOf(companion.storage().getItem(slot));
            companion.hands().consume(slot);
            companion.stash(new ItemStack(planks, 4));
        }
    }

    @Nullable
    private static Item planksOf(ItemStack log) {
        String path = ItemSense.path(log).replace("stripped_", "");
        for (String suffix : new String[]{"_log", "_wood", "_stem", "_hyphae"}) {
            if (path.endsWith(suffix)) {
                return sibling(log.getItem(), path.substring(0, path.length() - suffix.length()) + "_planks");
            }
        }
        return null;
    }

    /** Another item of the same mod by name, for example oak_planks to oak_stairs. */
    @Nullable
    public static Item sibling(Item item, String path) {
        ResourceLocation id = BuiltInRegistries.ITEM.getKey(item).withPath(path);
        return BuiltInRegistries.ITEM.getOptional(id).orElse(null);
    }

    public static void take(CompanionEntity companion, Predicate<ItemStack> filter, int amount) {
        for (int i = 0; i < companion.storage().getContainerSize() && amount > 0; i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                amount -= companion.storage().removeItem(i, amount).getCount();
            }
        }
    }
}
