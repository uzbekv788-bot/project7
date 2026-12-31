package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Voice;
import dev.naparnik.job.Blueprint.Part;
import dev.naparnik.job.Blueprint.Step;
import net.minecraft.core.BlockPos;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.ChestBlock;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.LadderBlock;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BooleanSupplier;
import java.util.function.Predicate;

/**
 * Builds a blueprint block by block from the bag. Crafts planks, stairs, doors and the like himself, takes blocks
 * from the chests at home, and goes to cut trees when he runs out. Finished parts are recognised in the world,
 * so an interrupted building is simply continued.
 */
public final class BuildJob implements Job {
    private static final double BUILD_REACH = 7.0D;
    private static final int PLACE_DELAY = 3;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    @Nullable
    private final Blueprint blueprint;
    private List<Step> steps;
    /** Spots that were occupied by somebody; tried once more at the end. */
    private List<Step> postponed = new ArrayList<>();
    private boolean secondPass;

    private int index;
    private int nextAction;
    private int blockedTime;
    private int waitUntil;
    private boolean closeEnough;
    /** He has tried to get there with bridges and steps, too. */
    private boolean walked;
    @Nullable
    private ChopJob woodRun;
    /** On his way back from the trees. */
    @Nullable
    private Trek wayBack;
    /** The block chosen for a part, so walls do not become a patchwork. */
    private final Map<Part, Item> palette = new HashMap<>();

    public BuildJob(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.blueprint = companion.blueprint();
        this.steps = blueprint == null ? List.of() : blueprint.steps();
    }

    @Override
    public String state() {
        return index + "/" + steps.size() + (woodRun != null ? " fetching wood" : wayBack != null ? " coming " + wayBack : companion.tickCount < waitUntil ? " waiting for blocks" : "") + " postponed " + postponed.size();
    }

    @Override
    public boolean tick() {
        if (blueprint == null) {
            return false;
        }
        if (woodRun != null) {
            if (hands.count(ItemSense::isLog) < 48 && woodRun.tick()) {
                return true;
            }
            woodRun = null;
            wayBack = new Trek(companion);
            if (blocksInBag() < Math.min(32, stepsLeft())) {
                companion.say("need_blocks", 0, stepsLeft());
                companion.wit().quip(Voice.MAYBE_NOT);
                waitUntil = companion.tickCount + 400;
            }
            return true;
        }
        if (wayBack != null) {
            if (hands.distanceTo(blueprint.outside(), true) > 12.0D && wayBack.to(blueprint.outside(), 6.0D) == Hands.Walk.MOVING) {
                return true;
            }
            wayBack = null;
        }
        if (companion.tickCount < waitUntil && blocksInBag() == 0) {
            return true; // standing by until the owner brings blocks
        }
        if (companion.tickCount < nextAction) {
            return true;
        }
        for (int skips = 0; skips < 400 && index < steps.size(); skips++) {
            if (!isDone(steps.get(index))) {
                return work(steps.get(index));
            }
            next();
        }
        if (index < steps.size()) {
            return true;
        }
        if (!postponed.isEmpty() && !secondPass) {
            secondPass = true;
            steps = postponed;
            postponed = new ArrayList<>();
            index = 0;
            return true;
        }
        companion.say("build_done", 0);
        companion.wit().say(companion.wit().turn(Voice.SLANTY, Voice.A_START, Voice.ROCKET_SURGERY));
        companion.addXp(30);
        if (!companion.getNavigation().isInProgress() && !BlockSense.isOpen(level, companion.blockPosition())) {
            Companions.placeNear(companion, blueprint.outside());
        }
        return false;
    }

    /** The last thing a portal needs. */
    private boolean light(BlockPos pos) {
        int slot = hands.findSlot(stack -> stack.is(Items.FLINT_AND_STEEL) || stack.is(Items.FIRE_CHARGE));
        if (slot < 0 && !companion.hasInfiniteBlocks() && !Crafter.craftLighter(companion)) {
            companion.say("need_lighter", 0);
            companion.wit().quip(Voice.MAYBE_NOT);
            return false;
        }
        slot = hands.findSlot(stack -> stack.is(Items.FLINT_AND_STEEL) || stack.is(Items.FIRE_CHARGE));
        level.setBlock(pos, net.minecraft.world.level.block.BaseFireBlock.getState(level, pos), Block.UPDATE_ALL);
        level.playSound(null, pos, net.minecraft.sounds.SoundEvents.FLINTANDSTEEL_USE, net.minecraft.sounds.SoundSource.BLOCKS, 1.0F, 1.0F);
        companion.swing(net.minecraft.world.InteractionHand.MAIN_HAND);
        if (slot >= 0 && companion.storage().getItem(slot).is(Items.FIRE_CHARGE)) {
            hands.consume(slot);
        }
        next();
        return true;
    }

    private void next() {
        index++;
        blockedTime = 0;
        closeEnough = false;
    }

    private int stepsLeft() {
        int left = 0;
        for (int i = index; i < steps.size(); i++) {
            Part part = steps.get(i).part();
            if ((part == Part.FLOOR || part == Part.WALL || part == Part.PILLAR || part == Part.ROOF || part == Part.RIDGE)
                    && !isDone(steps.get(i))) {
                left++;
            }
        }
        return left;
    }

    private boolean isDone(Step step) {
        BlockState state = level.getBlockState(step.pos());
        if (step.part() == Part.CLEAR) {
            // Whatever is not natural was put there by someone, leave it.
            return state.isAir() || !BlockSense.isNatural(state) || !state.getFluidState().isEmpty() && state.canBeReplaced();
        }
        if (state.canBeReplaced() || BlockSense.isSmallPlant(state)) {
            return false;
        }
        return switch (step.part()) {
            case OBSIDIAN -> state.is(Blocks.OBSIDIAN);
            case FIRE -> state.is(Blocks.NETHER_PORTAL);
            case FLOOR -> true; // solid ground is as good as a floor
            default -> !BlockSense.isNatural(state);
        };
    }

    private boolean work(Step step) {
        if (!approach(step)) {
            return true;
        }
        BlockPos pos = step.pos();
        BlockState state = level.getBlockState(pos);
        if (!state.canBeReplaced() || step.part() == Part.CLEAR) {
            if (hands.dig(pos) == Hands.Dig.FAILED) {
                next();
            }
            return true;
        }
        if (step.part() == Part.FIRE) {
            return light(pos);
        }
        int slot = -1;
        BlockState result;
        if (companion.hasInfiniteBlocks()) {
            result = creativeBlock(step);
        } else {
            slot = findMaterial(step.part());
            if (slot < 0) {
                if (!isEssential(step.part())) {
                    next();
                    return true;
                }
                return fetchMaterial();
            }
            result = stateFor(((BlockItem) companion.storage().getItem(slot).getItem()).getBlock(), step);
        }
        if (!result.canSurvive(level, pos)) {
            next();
            return true;
        }
        if (!hands.place(pos, result)) {
            standAside();
            if (++blockedTime > 40) {
                postponed.add(step); // someone refuses to move, come back later
                next();
            }
            return true;
        }
        if (step.part() == Part.DOOR_LOWER) {
            level.setBlock(pos.above(), result.setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER), Block.UPDATE_ALL);
        } else if (result.getBlock() instanceof IronBarsBlock || result.getBlock() instanceof StairBlock) {
            level.setBlock(pos, Block.updateFromNeighbourShapes(result, level, pos), Block.UPDATE_ALL); // join panes and roof corners
        }
        if (slot >= 0) {
            hands.consume(slot);
        }
        nextAction = companion.tickCount + PLACE_DELAY;
        next();
        return true;
    }

    /** Walks up to the block. If there is no way to it, one hop next to the building site solves it. */
    private boolean approach(Step step) {
        if (closeEnough) {
            return true;
        }
        switch (hands.walkTo(step.pos(), BUILD_REACH, true)) {
            case ARRIVED -> closeEnough = true;
            case STUCK -> {
                if (!walked && hands.distanceTo(step.pos(), true) > 10.0D) { // out of a lake, or over a ditch
                    walked = true;
                    wayBack = new Trek(companion);
                    return false;
                }
                Companions.placeNear(companion, blueprint.type() == Blueprint.Type.BRIDGE ? step.pos() : blueprint.outside());
                closeEnough = true;
            }
            default -> {
            }
        }
        return closeEnough;
    }

    private void standAside() {
        if (blockedTime % 10 == 0) {
            BlockPos aside = blueprint.type() == Blueprint.Type.BRIDGE
                    ? companion.blockPosition().relative(blueprint.facing().getOpposite(), 2) : blueprint.outside();
            companion.getNavigation().moveTo(aside.getX() + 0.5D, aside.getY(), aside.getZ() + 0.5D, 1.2D);
        }
        if (blockedTime == 30) {
            Companions.placeNear(companion, blueprint.outside());
        }
    }

    // ------------------------------------------------------------------ materials

    private static boolean isEssential(Part part) {
        return part == Part.FLOOR || part == Part.WALL || part == Part.PILLAR || part == Part.ROOF || part == Part.RIDGE || part == Part.OBSIDIAN;
    }

    private int blocksInBag() {
        return hands.count(ItemSense::isBuildingBlock) + hands.count(ItemSense::isLog) * 4;
    }

    private int findMaterial(Part part) {
        return switch (part) {
            case FLOOR, WALL, RIDGE -> findBlock(part);
            case PILLAR -> {
                int log = hands.count(ItemSense::isLog) > 0 ? hands.findSlot(ItemSense::isLog) : -1;
                yield log >= 0 ? log : findBlock(Part.WALL);
            }
            case ROOF -> {
                int stairs = findStairs();
                yield stairs >= 0 ? stairs : findBlock(part);
            }
            case WINDOW -> hands.findSlot(stack -> ItemSense.path(stack).endsWith("glass_pane") || ItemSense.path(stack).endsWith("glass")
                    && stack.getItem() instanceof BlockItem);
            case DOOR_LOWER -> orCraft(stack -> stack.is(ItemTags.WOODEN_DOORS), this::craftDoor);
            case LADDER -> orCraft(stack -> stack.is(Items.LADDER), () -> Crafter.craftLadders(companion));
            case OBSIDIAN -> hands.findSlot(stack -> stack.is(Items.OBSIDIAN));
            case TORCH -> orCraft(stack -> stack.is(Items.TORCH), () -> Crafter.craftTorches(companion));
            case CHEST -> orCraft(stack -> stack.is(Items.CHEST), () -> Crafter.craftFromPlanks(companion, Items.CHEST, 1, 8, 0));
            case TABLE -> orCraft(stack -> stack.is(Items.CRAFTING_TABLE), () -> Crafter.craftFromPlanks(companion, Items.CRAFTING_TABLE, 1, 4, 0));
            default -> -1;
        };
    }

    private int orCraft(Predicate<ItemStack> filter, BooleanSupplier craft) {
        int slot = hands.findSlot(filter);
        return slot < 0 && craft.getAsBoolean() ? hands.findSlot(filter) : slot;
    }

    private boolean craftDoor() {
        Item door = woodSibling("_door");
        return door != null && Crafter.craftFromPlanks(companion, door, 3, 6, 0);
    }

    private int findStairs() {
        Predicate<ItemStack> stairs = stack -> stack.getItem() instanceof BlockItem item && item.getBlock() instanceof StairBlock;
        return orCraft(stairs, () -> {
            Item wooden = woodSibling("_stairs");
            return wooden != null && Crafter.craftFromPlanks(companion, wooden, 4, 6, 0);
        });
    }

    /** The door or stairs matching the planks he carries. */
    @Nullable
    private Item woodSibling(String suffix) {
        Crafter.ensurePlanks(companion, 6);
        int slot = hands.findSlot(ItemSense::isPlanks);
        if (slot < 0) {
            return null;
        }
        ItemStack planks = companion.storage().getItem(slot);
        return Crafter.sibling(planks.getItem(), ItemSense.path(planks).replace("_planks", suffix));
    }

    private int findBlock(Part part) {
        Item chosen = palette.get(part);
        if (chosen != null) {
            int slot = hands.findSlot(stack -> stack.is(chosen));
            if (slot >= 0) {
                return slot;
            }
        }
        if (hands.findSlot(ItemSense::isBuildingBlock) < 0 || part != Part.FLOOR && hands.findSlot(ItemSense::isPlanks) < 0) {
            Crafter.ensurePlanks(companion, 4);
        }
        int best = -1;
        int bestScore = 0;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!ItemSense.isBuildingBlock(stack)) {
                continue;
            }
            Item item = stack.getItem();
            int score = Math.min(200, hands.count(other -> other.is(item)));
            if (ItemSense.isPlanks(stack)) {
                score += 300;
            } else if (!stack.is(ItemTags.DIRT)) {
                score += 150; // dirt walls only as a last resort
            }
            if (score > bestScore) {
                bestScore = score;
                best = i;
            }
        }
        if (best >= 0) {
            palette.put(part, companion.storage().getItem(best).getItem());
        }
        return best;
    }

    /** Out of blocks: first the chests at home, then the nearest trees, then ask the owner. */
    private boolean fetchMaterial() {
        if (blueprint.type() == Blueprint.Type.PORTAL) {
            if (DepositJob.withdraw(companion, stack -> stack.is(Items.OBSIDIAN), 10) > 0) {
                return true;
            }
            int missing = (int) steps.stream().filter(step -> step.part() == Part.OBSIDIAN && !isDone(step)).count();
            companion.say("need_obsidian", 0, missing);
            companion.wit().quip(Voice.MAYBE_NOT);
            return false;
        }
        if (DepositJob.withdraw(companion, stack -> ItemSense.isBuildingBlock(stack) || ItemSense.isLog(stack), 128) > 0) {
            return true;
        }
        companion.say("gather_wood", 600, stepsLeft());
        woodRun = ChopJob.trip(companion, Math.min(48, stepsLeft() / 4 + 6)); // four planks each, and some for the door
        return true;
    }

    // ------------------------------------------------------------------ block states

    private static BlockState stateFor(Block block, Step step) {
        BlockState state = block.defaultBlockState();
        if (block instanceof StairBlock) {
            return state.setValue(StairBlock.FACING, step.side());
        }
        if (block instanceof DoorBlock) {
            return state.setValue(DoorBlock.FACING, step.side());
        }
        if (block instanceof LadderBlock) {
            return state.setValue(LadderBlock.FACING, step.side());
        }
        if (block instanceof ChestBlock) {
            return state.setValue(ChestBlock.FACING, step.side());
        }
        return state;
    }

    private static BlockState creativeBlock(Step step) {
        Block block = switch (step.part()) {
            case PILLAR -> Blocks.OAK_LOG;
            case OBSIDIAN -> Blocks.OBSIDIAN;
            case ROOF -> Blocks.SPRUCE_STAIRS;
            case RIDGE -> Blocks.SPRUCE_PLANKS;
            case WINDOW -> Blocks.GLASS_PANE;
            case DOOR_LOWER -> Blocks.OAK_DOOR;
            case LADDER -> Blocks.LADDER;
            case TORCH -> Blocks.TORCH;
            case CHEST -> Blocks.CHEST;
            case TABLE -> Blocks.CRAFTING_TABLE;
            case DOOR_UPPER, CLEAR -> Blocks.AIR;
            default -> Blocks.OAK_PLANKS;
        };
        return stateFor(block, step);
    }
}
