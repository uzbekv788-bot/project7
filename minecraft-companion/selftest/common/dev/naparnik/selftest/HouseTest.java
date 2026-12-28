package dev.naparnik.selftest;

import dev.naparnik.CommonEvents;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import dev.naparnik.job.OreKind;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Whatever he is told to do, the house of his owner is still there afterwards, down to the last block. */
final class HouseTest {
    private static final int TOP = 24;

    private HouseTest() {
    }

    static void all() {
        list("a cabin of logs under a tree", Blocks.OAK_LOG.defaultBlockState(), true, false);
        list("a cabin of logs he has not been told about", Blocks.SPRUCE_LOG.defaultBlockState(), false, false);
        list("a house of stone", Blocks.STONE.defaultBlockState(), true, false);
        list("a house of terracotta, without a pickaxe", Blocks.WHITE_TERRACOTTA.defaultBlockState(), true, true);
        helping();
        chopping();
        gardenTree();
        everyKindOfTree();
    }

    /** Trees as the game grows them, ten of every kind: he knows them all for what they are. */
    private static void everyKindOfTree() {
        var features = SelfTest.level.registryAccess().registryOrThrow(net.minecraft.core.registries.Registries.CONFIGURED_FEATURE);
        for (String kind : List.of("oak", "fancy_oak", "oak_bees_005", "birch", "super_birch_bees", "spruce", "pine", "mega_spruce", "mega_pine", "jungle_tree", "mega_jungle_tree", "acacia", "dark_oak",
                "cherry", "mangrove", "tall_mangrove", "swamp_oak", "azalea_tree")) {
            BlockPos feet = SelfTest.arena();
            SelfTest.fill(feet.offset(-40, -1, -40), feet.offset(40, -1, 40), Blocks.GRASS_BLOCK.defaultBlockState());
            CompanionEntity companion = SelfTest.hire(SelfTest.player(feet, "botanist" + SelfTest.slot));
            int grown = 0, known = 0;
            var feature = features.getOptional(net.minecraft.resources.ResourceLocation.tryParse(kind));
            for (int i = 0; i < 10 && feature.isPresent(); i++) {
                BlockPos root = feet.offset(-32 + i % 5 * 16, 0, i < 5 ? -20 : 20);
                boolean placed = false;
                for (int attempt = 0; attempt < 20 && !placed; attempt++) {
                    placed = feature.get().place(SelfTest.level, SelfTest.level.getChunkSource().getGenerator(), net.minecraft.util.RandomSource.create(i * 31L + attempt), root);
                }
                BlockPos log = null;
                for (BlockPos pos : BlockPos.betweenClosed(root.offset(-3, 0, -3), root.offset(3, 14, 3))) {
                    if (log == null && SelfTest.level.getBlockState(pos).is(net.minecraft.tags.BlockTags.LOGS)) {
                        log = pos.immutable();
                    }
                }
                grown += placed && log != null ? 1 : 0;
                known += log != null && dev.naparnik.job.ChopJob.isTree(companion, log) ? 1 : 0;
            }
            dev.naparnik.Naparnik.LOG.info("SELFTEST TREES {}: {} of {}", kind, known, grown);
            SelfTest.check("knows a tree when he sees one: " + kind, grown > 0 && known == grown);
            companion.discard();
        }
    }

    /** Nine by seven, three high, a roof of planks, a door to the south, two windows, a bed, a chest and a torch. The floor is in the ground. */
    private static Map<BlockPos, Block> house(BlockPos corner, BlockState wall) {
        for (BlockPos pos : BlockPos.betweenClosed(corner, corner.offset(8, 2, 6))) {
            boolean edge = pos.getX() == corner.getX() || pos.getX() == corner.getX() + 8 || pos.getZ() == corner.getZ() || pos.getZ() == corner.getZ() + 6;
            SelfTest.level.setBlock(pos, edge ? wall : Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS);
        }
        SelfTest.fill(corner.offset(0, -1, 0), corner.offset(8, -1, 6), Blocks.OAK_PLANKS.defaultBlockState());
        SelfTest.fill(corner.offset(0, 3, 0), corner.offset(8, 3, 6), Blocks.OAK_PLANKS.defaultBlockState());
        BlockPos door = corner.offset(4, 0, 6);
        BlockState leaf = Blocks.OAK_DOOR.defaultBlockState().setValue(DoorBlock.FACING, Direction.NORTH);
        SelfTest.level.setBlock(door, leaf, Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(door.above(), leaf.setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER), Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(corner.offset(0, 1, 3), Blocks.GLASS.defaultBlockState(), Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(corner.offset(8, 1, 3), Blocks.GLASS.defaultBlockState(), Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(corner.offset(1, 0, 1), Blocks.CHEST.defaultBlockState(), Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(corner.offset(7, 0, 1), Blocks.CRAFTING_TABLE.defaultBlockState(), Block.UPDATE_CLIENTS);
        SelfTest.level.setBlock(corner.offset(4, 0, 1), Blocks.TORCH.defaultBlockState(), Block.UPDATE_CLIENTS);
        Map<BlockPos, Block> blocks = new HashMap<>();
        for (BlockPos pos : BlockPos.betweenClosed(corner.offset(0, -1, 0), corner.offset(8, 3, 6))) {
            BlockState state = SelfTest.level.getBlockState(pos);
            if (!state.isAir()) {
                blocks.put(pos.immutable(), state.getBlock());
            }
        }
        return blocks;
    }

    private static List<String> missing(Map<BlockPos, Block> house) {
        List<String> missing = new ArrayList<>();
        house.forEach((pos, block) -> {
            if (!SelfTest.level.getBlockState(pos).is(block)) {
                missing.add(net.minecraft.core.registries.BuiltInRegistries.BLOCK.getKey(block).getPath() + "@" + pos.toShortString());
            }
        });
        return missing;
    }

    /** Rock with ore in it, earth on top. */
    private static BlockPos country() {
        BlockPos feet = SelfTest.arena();
        SelfTest.fill(feet.offset(-44, 0, -44), feet.offset(44, TOP - 2, 44), Blocks.STONE.defaultBlockState());
        SelfTest.fill(feet.offset(-44, TOP - 1, -44), feet.offset(44, TOP - 1, 44), Blocks.GRASS_BLOCK.defaultBlockState());
        java.util.Random random = new java.util.Random(5);
        for (int i = 0; i < 500; i++) {
            BlockPos vein = feet.offset(random.nextInt(86) - 43, random.nextInt(TOP - 6), random.nextInt(86) - 43);
            SelfTest.fill(vein, vein.offset(1, 1, 1), (random.nextBoolean() ? Blocks.COAL_ORE : Blocks.IRON_ORE).defaultBlockState());
        }
        return feet.above(TOP);
    }

    /** He is in the house with his owner and gets the list, and has no wood for tools. */
    private static void list(String name, BlockState wall, boolean known, boolean pickless) {
        BlockPos feet = country();
        Map<BlockPos, Block> house = house(feet.offset(-4, 0, -3), wall);
        SelfTest.tree(feet.offset(-7, 0, 0)); // its leaves lie on the wall
        SelfTest.tree(feet.offset(7, 0, 1));
        SelfTest.tree(feet.offset(24, 0, 20)); // and these stand on their own
        SelfTest.tree(feet.offset(-22, 0, 26));
        SelfTest.tree(feet.offset(30, 0, -14));
        ServerPlayer owner = SelfTest.player(feet, "landlord" + SelfTest.slot);
        CompanionEntity companion = SelfTest.hire(owner);
        if (known) {
            Actions.perform(companion, owner, Action.SET_HOME);
        }
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.is(Items.STICK) || stack.is(net.minecraft.tags.ItemTags.LOGS) || stack.is(net.minecraft.tags.ItemTags.PLANKS) || pickless && stack.is(net.minecraft.tags.ItemTags.PICKAXES)) {
                companion.storage().setItem(i, ItemStack.EMPTY);
            }
        }
        SelfTest.check("a wall is no rock, and rock is no wall: " + name, !companion.hands().mayDig(feet.offset(-4, 1, 2)) && !companion.hands().mayDig(feet.offset(5, -1, 0))
                && companion.hands().mayDig(feet.offset(20, -8, 20)) && companion.hands().mayDig(feet.offset(0, -10, 0)) && companion.hands().mayDig(feet.offset(24, -1, 10)));
        companion.wishes().want(OreKind.COAL, 6);
        companion.wishes().want(OreKind.IRON, 4);
        Actions.perform(companion, owner, Action.COLLECT);
        int[] wood = {0};
        List<String> lost = new ArrayList<>();
        SelfTest.CASES.add(new SelfTest.Case("leaves the house alone, works through the list: " + name, 9000, () -> {
            SelfTest.dbg("CABIN " + name.replace(' ', '_') + " " + companion.wishes().write(companion.hands()), companion);
            wood[0] = Math.max(wood[0], companion.hands().count(stack -> stack.is(net.minecraft.tags.ItemTags.LOGS)));
            if (SelfTest.time % 10 == 0 && lost.isEmpty()) {
                lost.addAll(missing(house));
                if (!lost.isEmpty()) {
                    dev.naparnik.Naparnik.LOG.info("SELFTEST HOUSE {} at {}: {} blocks gone {} {}", name, SelfTest.time, lost.size(), lost, SelfTest.describe(companion));
                }
            }
            return lost.isEmpty() && companion.order() == Order.FOLLOW && owner.getInventory().countItem(Items.COAL) >= 6;
        }, () -> "wood " + wood[0] + " missing " + missing(house).size() + " " + missing(house) + " first " + lost + " " + SelfTest.describe(companion)));
    }

    /** The owner takes a log out of his own wall: that is no invitation. */
    private static void helping() {
        BlockPos feet = country();
        Map<BlockPos, Block> house = house(feet.offset(-4, 0, -3), Blocks.OAK_LOG.defaultBlockState());
        SelfTest.tree(feet.offset(-7, 0, 0));
        ServerPlayer owner = SelfTest.player(feet, "rebuilder");
        CompanionEntity companion = SelfTest.hire(owner);
        int start = 60;
        SelfTest.CASES.add(new SelfTest.Case("does not help to pull the house down", 700, () -> {
            if (SelfTest.time == start) {
                BlockPos log = feet.offset(-4, 1, 0);
                SelfTest.level.setBlock(log, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
                house.remove(log);
                CommonEvents.onBlockBroken(owner, Blocks.OAK_LOG.defaultBlockState());
            }
            return SelfTest.time > 600 && missing(house).isEmpty();
        }, () -> "missing " + missing(house) + " " + SelfTest.describe(companion)));
    }

    /** Told to cut wood while they stand in the house. */
    private static void chopping() {
        BlockPos feet = country();
        Map<BlockPos, Block> house = house(feet.offset(-4, 0, -3), Blocks.OAK_LOG.defaultBlockState());
        SelfTest.tree(feet.offset(-7, 0, 0));
        SelfTest.tree(feet.offset(26, 0, 12));
        SelfTest.tree(feet.offset(30, 0, 20));
        ServerPlayer owner = SelfTest.player(feet, "woodman");
        CompanionEntity companion = SelfTest.hire(owner);
        Actions.perform(companion, owner, Action.CHOP);
        SelfTest.CASES.add(new SelfTest.Case("cuts wood, but not the house", 4000, () -> missing(house).isEmpty() && companion.order() == Order.FOLLOW && owner.getInventory().countItem(Items.OAK_LOG) >= 6,
                () -> "missing " + missing(house) + " logs " + owner.getInventory().countItem(Items.OAK_LOG) + " " + SelfTest.describe(companion)));
    }

    /** A tree in the garden, close to the house but not touching it: he may have it if he is told to cut wood, but he does not help himself to it. */
    private static void gardenTree() {
        BlockPos feet = country();
        Map<BlockPos, Block> house = house(feet.offset(-4, 0, -3), Blocks.OAK_PLANKS.defaultBlockState());
        BlockPos garden = feet.offset(-10, 0, 0);
        SelfTest.tree(garden);
        SelfTest.tree(feet.offset(28, 0, 10));
        SelfTest.tree(feet.offset(30, 0, -12));
        ServerPlayer owner = SelfTest.player(feet, "gardener");
        CompanionEntity companion = SelfTest.hire(owner);
        Actions.perform(companion, owner, Action.SET_HOME);
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.is(Items.STICK) || stack.is(net.minecraft.tags.ItemTags.LOGS) || stack.is(net.minecraft.tags.ItemTags.PLANKS)) {
                companion.storage().setItem(i, ItemStack.EMPTY);
            }
        }
        companion.wishes().want(OreKind.COAL, 4);
        Actions.perform(companion, owner, Action.COLLECT);
        SelfTest.CASES.add(new SelfTest.Case("leaves the tree in the garden standing", 9000, () -> missing(house).isEmpty() && SelfTest.level.getBlockState(garden).is(Blocks.OAK_LOG)
                && companion.order() == Order.FOLLOW && owner.getInventory().countItem(Items.COAL) >= 4,
                () -> "missing " + missing(house) + " garden " + SelfTest.level.getBlockState(garden) + " " + SelfTest.describe(companion)));
    }
}
