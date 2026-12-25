package dev.naparnik.job;

import dev.naparnik.entity.Order;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.TagKey;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.Locale;
import java.util.function.Predicate;

/** Things the owner can put on the list, with the height at which there is most of each. Only append: the menu counts them. */
public enum OreKind {
    DIAMOND(Items.DIAMOND, BlockTags.DIAMOND_ORES, -54, -64, 1),
    IRON(Items.RAW_IRON, BlockTags.IRON_ORES, 14, -8, 8),
    GOLD(Items.RAW_GOLD, state -> state.is(BlockTags.GOLD_ORES) && !state.is(Blocks.NETHER_GOLD_ORE), World.OVERWORLD, -16, -50, 4), // the other one only gives nuggets
    COAL(Items.COAL, BlockTags.COAL_ORES, 44, 20, 8),
    COPPER(Items.RAW_COPPER, BlockTags.COPPER_ORES, 44, 24, 8),
    REDSTONE(Items.REDSTONE, BlockTags.REDSTONE_ORES, -54, -64, 8),
    LAPIS(Items.LAPIS_LAZULI, BlockTags.LAPIS_ORES, 0, -14, 8),
    /** Everywhere in the Nether. */
    QUARTZ(Items.QUARTZ, state -> state.is(Blocks.NETHER_QUARTZ_ORE), World.NETHER, Integer.MIN_VALUE, Integer.MIN_VALUE, 8),
    /** Ancient debris: four pieces make an ingot. */
    NETHERITE(Items.ANCIENT_DEBRIS, state -> state.is(Blocks.ANCIENT_DEBRIS), World.NETHER, 15, 10, 1),
    /** Not in the ground, but in creepers and ghasts. */
    POWDER(Items.GUNPOWDER, state -> false, World.BOTH, Integer.MIN_VALUE, Integer.MIN_VALUE, 8),
    /** For golden carrots. */
    NUGGETS(Items.GOLD_NUGGET, state -> state.is(Blocks.NETHER_GOLD_ORE), World.NETHER, Integer.MIN_VALUE, Integer.MIN_VALUE, 8),
    RODS(Items.BLAZE_ROD, state -> false, World.NETHER, Integer.MIN_VALUE, Integer.MIN_VALUE, 1),
    PEARLS(Items.ENDER_PEARL, state -> false, World.NETHER, Integer.MIN_VALUE, Integer.MIN_VALUE, 1);

    private enum World { OVERWORLD, NETHER, BOTH }

    private static final OreKind[] VALUES = values();

    public final Item item;
    private final Predicate<BlockState> ore;
    private final World world;
    /** How deep he goes for it on his way down, and how high he has to come back up from further below. */
    public final int depth;
    public final int low;
    /** How many more one click on the list asks for. */
    public final int step;

    OreKind(Item item, TagKey<Block> ore, int depth, int low, int step) {
        this(item, state -> state.is(ore), World.OVERWORLD, depth, low, step);
    }

    OreKind(Item item, Predicate<BlockState> ore, World world, int depth, int low, int step) {
        this.item = item;
        this.ore = ore;
        this.world = world;
        this.depth = depth;
        this.low = low;
        this.step = step;
    }

    @Nullable
    public static OreKind of(BlockState state) {
        for (OreKind kind : VALUES) {
            if (kind.ore.test(state)) {
                return kind;
            }
        }
        return null;
    }

    @Nullable
    public static OreKind of(ItemStack stack) {
        for (OreKind kind : VALUES) {
            if (stack.is(kind.item)) {
                return kind;
            }
        }
        return null;
    }

    @Nullable
    public static OreKind byId(int id) {
        return id >= 0 && id < VALUES.length ? VALUES[id] : null;
    }

    /** Whether there is any of it in that world. */
    public boolean isIn(ResourceKey<Level> dimension) {
        return dimension == Level.OVERWORLD ? world != World.NETHER : dimension == Level.NETHER && world != World.OVERWORLD;
    }

    /** The order for those that somebody has to be killed for, or null. */
    @Nullable
    public Order hunt() {
        return switch (this) {
            case POWDER -> Order.POWDER;
            case RODS -> Order.RODS;
            case PEARLS -> Order.PEARLS;
            default -> null;
        };
    }

    /** Nobody walks past those. */
    public boolean isTreasure() {
        return this == DIAMOND || this == NETHERITE;
    }

    /** A stone pickaxe is not enough for it. */
    public boolean needsIronPickaxe() {
        return this == DIAMOND || this == GOLD || this == REDSTONE;
    }

    public String key() {
        return "naparnik.ore." + name().toLowerCase(Locale.ROOT);
    }
}
