package dev.naparnik.job;

import net.minecraft.tags.BlockTags;
import net.minecraft.tags.TagKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

import javax.annotation.Nullable;
import java.util.Locale;

/** Ores the owner can put on the list, with the height at which there is most of each. Only append: the menu counts them. */
public enum OreKind {
    DIAMOND(Items.DIAMOND, BlockTags.DIAMOND_ORES, -54, -64, 1),
    IRON(Items.RAW_IRON, BlockTags.IRON_ORES, 14, -8, 8),
    GOLD(Items.RAW_GOLD, BlockTags.GOLD_ORES, -16, -50, 4),
    COAL(Items.COAL, BlockTags.COAL_ORES, 44, 20, 8),
    COPPER(Items.RAW_COPPER, BlockTags.COPPER_ORES, 44, 24, 8),
    REDSTONE(Items.REDSTONE, BlockTags.REDSTONE_ORES, -54, -64, 8),
    LAPIS(Items.LAPIS_LAZULI, BlockTags.LAPIS_ORES, 0, -14, 8);

    private static final OreKind[] VALUES = values();

    public final Item item;
    private final TagKey<Block> ore;
    /** How deep he goes for it on his way down, and how high he has to come back up from further below. */
    public final int depth;
    public final int low;
    /** How many more one click on the list asks for. */
    public final int step;

    OreKind(Item item, TagKey<Block> ore, int depth, int low, int step) {
        this.item = item;
        this.ore = ore;
        this.depth = depth;
        this.low = low;
        this.step = step;
    }

    @Nullable
    public static OreKind of(BlockState state) {
        for (OreKind kind : VALUES) {
            if (state.is(kind.ore)) {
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

    /** A stone pickaxe is not enough for it. */
    public boolean needsIronPickaxe() {
        return this == DIAMOND || this == GOLD || this == REDSTONE;
    }

    public String key() {
        return "naparnik.ore." + name().toLowerCase(Locale.ROOT);
    }
}
