package dev.naparnik.entity;

import dev.naparnik.job.OreKind;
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
            // His diamonds are the owner's, unless they have asked for netherite.
            if (companion.wishes().wanted(OreKind.NETHERITE) == 0 || !new ItemStack(Items.DIAMOND_PICKAXE).isCorrectToolForDrops(target)
                    || !craft(companion, Items.DIAMOND_PICKAXE, 1, stack -> stack.is(Items.DIAMOND), 3, 2)) {
                return false;
            }
            companion.say("made_diamond_pickaxe", 200);
            return true;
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

    /** Raw gold into ingots, eight to a coal, in the same way. False if he has got none, or nothing to smelt it with. */
    public static boolean smeltGold(CompanionEntity companion) {
        Hands hands = companion.hands();
        int raw = Math.min(8, hands.count(stack -> stack.is(Items.RAW_GOLD)));
        if (raw == 0 || hands.count(stack -> stack.is(ItemTags.COALS)) < 1 || hands.count(stack -> stack.is(ItemTags.STONE_CRAFTING_MATERIALS)) < 8) {
            return hands.count(stack -> stack.is(Items.GOLD_NUGGET)) >= 9 && craft(companion, Items.GOLD_INGOT, 1, stack -> stack.is(Items.GOLD_NUGGET), 9, 0);
        }
        take(companion, stack -> stack.is(Items.RAW_GOLD), raw);
        take(companion, stack -> stack.is(ItemTags.COALS), 1);
        companion.stash(new ItemStack(Items.GOLD_INGOT, raw));
        return true;
    }

    /** The other half of a cartridge: all the raw copper he can find coal for. */
    public static void smeltCopper(CompanionEntity companion) {
        Hands hands = companion.hands();
        while (hands.count(stack -> stack.is(Items.RAW_COPPER)) > 0 && hands.count(stack -> stack.is(ItemTags.COALS)) > 2 && hands.count(stack -> stack.is(ItemTags.STONE_CRAFTING_MATERIALS)) >= 8) {
            int raw = Math.min(8, hands.count(stack -> stack.is(Items.RAW_COPPER)));
            take(companion, stack -> stack.is(Items.RAW_COPPER), raw);
            take(companion, stack -> stack.is(ItemTags.COALS), 1);
            companion.stash(new ItemStack(Items.COPPER_INGOT, raw));
        }
    }

    /** Something golden to wear, so that the piglins leave the owner alone. */
    public static boolean craftGoldenBoots(CompanionEntity companion) {
        while (hands(companion).count(stack -> stack.is(Items.GOLD_INGOT)) < 4) {
            if (!smeltGold(companion)) {
                return false;
            }
        }
        return craft(companion, Items.GOLDEN_BOOTS, 1, stack -> stack.is(Items.GOLD_INGOT), 4, 0);
    }

    private static Hands hands(CompanionEntity companion) {
        return companion.hands();
    }

    /** To light a portal. */
    public static boolean craftLighter(CompanionEntity companion) {
        Hands hands = companion.hands();
        if (hands.count(stack -> stack.is(Items.FLINT)) < 1) {
            return false;
        }
        smeltIron(companion, 1);
        if (hands.count(stack -> stack.is(Items.IRON_INGOT)) < 1) {
            return false;
        }
        take(companion, stack -> stack.is(Items.FLINT), 1);
        take(companion, stack -> stack.is(Items.IRON_INGOT), 1);
        companion.stash(new ItemStack(Items.FLINT_AND_STEEL));
        return true;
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

    /** Three pieces of the same wool. */
    @Nullable
    private static Item woolForBed(CompanionEntity companion) {
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.is(ItemTags.WOOL) && companion.hands().count(other -> other.is(stack.getItem())) >= 3) {
                return stack.getItem();
            }
        }
        return null;
    }

    public static boolean canCraftBed(CompanionEntity companion) {
        Hands hands = companion.hands();
        return woolForBed(companion) != null && hands.count(ItemSense::isPlanks) + 4 * hands.count(ItemSense::isLog) >= 3;
    }

    public static boolean craftBed(CompanionEntity companion) {
        Item wool = woolForBed(companion);
        if (wool == null) {
            return false;
        }
        ensurePlanks(companion, 3);
        Item bed = sibling(wool, ItemSense.path(new ItemStack(wool)).replace("_wool", "_bed"));
        if (bed == null || companion.hands().count(ItemSense::isPlanks) < 3) {
            return false;
        }
        take(companion, stack -> stack.is(wool), 3);
        take(companion, ItemSense::isPlanks, 3);
        companion.stash(new ItemStack(bed));
        return true;
    }

    /** Out of six planks and an iron ingot. Nobody who knows what is waiting out there goes without one. */
    public static boolean craftShield(CompanionEntity companion) {
        Hands hands = companion.hands();
        if (hands.count(stack -> stack.is(Items.SHIELD)) > 0) {
            return false;
        }
        smeltIron(companion, 1);
        if (hands.count(stack -> stack.is(Items.IRON_INGOT)) < 1) {
            return false;
        }
        ensurePlanks(companion, 6);
        if (hands.count(ItemSense::isPlanks) < 6) {
            return false;
        }
        take(companion, ItemSense::isPlanks, 6);
        take(companion, stack -> stack.is(Items.IRON_INGOT), 1);
        companion.stash(new ItemStack(Items.SHIELD));
        companion.say("made_shield", 200);
        return true;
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
