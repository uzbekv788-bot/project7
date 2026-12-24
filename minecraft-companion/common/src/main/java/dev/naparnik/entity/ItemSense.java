package dev.naparnik.entity;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.AxeItem;
import net.minecraft.world.item.BedItem;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.DiggerItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.PickaxeItem;
import net.minecraft.world.item.ShieldItem;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.FallingBlock;
import net.minecraft.world.level.block.TntBlock;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.Set;

/** What the companion knows about items: what is food, armour, a weapon, a building block or just loot. */
public final class ItemSense {
    private static final Set<String> BAD_FOOD = Set.of("rotten_flesh", "spider_eye", "poisonous_potato", "pufferfish",
            "chicken", "suspicious_stew", "chorus_fruit", "ominous_bottle");

    private ItemSense() {
    }

    public static String path(ItemStack stack) {
        return BuiltInRegistries.ITEM.getKey(stack.getItem()).getPath();
    }

    public static boolean isSafeFood(ItemStack stack) {
        return !BAD_FOOD.contains(path(stack));
    }

    public static boolean isPreciousFood(ItemStack stack) {
        return stack.is(Items.GOLDEN_APPLE) || stack.is(Items.ENCHANTED_GOLDEN_APPLE);
    }

    @Nullable
    public static EquipmentSlot armorSlot(ItemStack stack) {
        return stack.getItem() instanceof ArmorItem armor && armor.getEquipmentSlot().isArmor() ? armor.getEquipmentSlot() : null;
    }

    public static float armorValue(ItemStack stack) {
        return stack.getItem() instanceof ArmorItem armor ? armor.getDefense() + armor.getToughness() : 0.0F;
    }

    public static boolean isMeleeWeapon(ItemStack stack) {
        return stack.getItem() instanceof SwordItem || stack.getItem() instanceof AxeItem;
    }

    public static boolean isBow(ItemStack stack) {
        return stack.getItem() instanceof BowItem;
    }

    public static boolean isArrow(ItemStack stack) {
        return stack.is(ItemTags.ARROWS);
    }

    public static boolean isLog(ItemStack stack) {
        return stack.is(ItemTags.LOGS);
    }

    public static boolean isPlanks(ItemStack stack) {
        return stack.is(ItemTags.PLANKS);
    }

    /** A plain full cube that is fine to use up on a building. */
    public static boolean isBuildingBlock(ItemStack stack) {
        if (!(stack.getItem() instanceof BlockItem item)) {
            return false;
        }
        Block block = item.getBlock();
        BlockState state = block.defaultBlockState();
        if (block instanceof FallingBlock || block instanceof EntityBlock || block instanceof TntBlock
                || state.is(BlockTags.BEACON_BASE_BLOCKS) || state.is(BlockTags.LEAVES) || state.is(BlockTags.LOGS)
                || state.is(BlockTags.ICE) || BlockSense.isOre(state) || state.getLightEmission() > 0) {
            return false;
        }
        String path = path(stack);
        if (path.startsWith("raw_") || path.equals("lapis_block") || path.equals("redstone_block") || path.equals("coal_block")
                || path.equals("obsidian") || path.equals("crying_obsidian") || path.equals("sponge") || path.equals("hay_block")) {
            return false;
        }
        return state.isCollisionShapeFullBlock(EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
    }

    /** Cheap rubble for plugging lava and bridging gaps. */
    public static boolean isFiller(ItemStack stack) {
        if (!isBuildingBlock(stack)) {
            return false;
        }
        BlockState state = ((BlockItem) stack.getItem()).getBlock().defaultBlockState();
        return stack.is(ItemTags.STONE_CRAFTING_MATERIALS) || BlockSense.isNatural(state);
    }

    /** Things he keeps for himself when unloading into a chest or handing loot over. */
    public static boolean isPersonal(ItemStack stack, CompanionEntity companion) {
        return stack.getItem() instanceof DiggerItem || stack.getItem() instanceof SwordItem || isBow(stack) || isArrow(stack)
                || armorSlot(stack) != null || stack.is(Items.TORCH) || stack.getItem() instanceof BedItem || stack.getItem() instanceof ShieldItem
                || (Compat.foodValue(stack, companion) > 0 && isSafeFood(stack))
                || GunBridge.isGun(stack) || GunBridge.isAmmo(stack);
    }

    public static boolean isRawOre(ItemStack stack) {
        return stack.is(Items.RAW_IRON) || stack.is(Items.RAW_GOLD) || stack.is(Items.RAW_COPPER) || stack.is(Items.ANCIENT_DEBRIS);
    }

    /** What piles up when somebody digs a tunnel and nobody wants to have. */
    public static boolean isRubble(ItemStack stack) {
        return isFiller(stack) || stack.is(Items.GRAVEL) || stack.is(Items.FLINT) || stack.is(Items.SAND) || stack.is(Items.RED_SAND)
                || stack.is(Items.CLAY_BALL) || stack.is(Items.SNOWBALL) || stack.is(Items.POINTED_DRIPSTONE) || stack.is(Items.DRIPSTONE_BLOCK)
                || stack.is(Items.WHEAT_SEEDS) || stack.is(Items.MOSS_BLOCK) || stack.is(Items.MOSS_CARPET);
    }

    /** What comes out of ores. */
    public static boolean isMined(ItemStack stack) {
        return isRawOre(stack) || stack.is(Items.DIAMOND) || stack.is(Items.COAL) || stack.is(Items.EMERALD) || stack.is(Items.LAPIS_LAZULI)
                || stack.is(Items.REDSTONE) || stack.is(Items.QUARTZ) || stack.is(Items.GOLD_NUGGET);
    }

    /** Raw or done. */
    public static boolean isMeat(ItemStack stack) {
        String path = path(stack).replace("cooked_", "");
        return path.equals("beef") || path.equals("porkchop") || path.equals("mutton") || path.equals("chicken") || path.equals("rabbit");
    }

    public static boolean isPickaxe(ItemStack stack) {
        return stack.getItem() instanceof PickaxeItem;
    }
}
