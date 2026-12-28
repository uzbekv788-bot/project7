package dev.naparnik.entity;

import dev.naparnik.job.OreKind;
import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.Set;
import java.util.function.Predicate;

/** Physical skills shared by all jobs: walking up to a block, digging with the right tool, placing blocks. */
public final class Hands {
    public enum Dig { WORKING, DONE, FAILED }

    /** Where he has put rubble. */
    private final java.util.Set<Long> own = new java.util.HashSet<>();

    public enum Walk { ARRIVED, MOVING, STUCK }

    public static final double REACH = 4.5D;
    private int broken;
    private static final int SPARE_USES = 120;
    private static final float SPARED = 1.5F;

    private final CompanionEntity companion;

    @Nullable
    private BlockPos digPos;
    private float digProgress;

    @Nullable
    private BlockPos rubble;

    @Nullable
    private BlockPos walkPos;
    private double walkBest;
    private int walkIdle;

    Hands(CompanionEntity companion) {
        this.companion = companion;
    }

    // ------------------------------------------------------------------ walking

    /** Walks until the block is within reach. Reports STUCK after four seconds without getting any closer. */
    public Walk walkTo(BlockPos pos, double reach) {
        return walkTo(pos, reach, false);
    }

    public Walk walkTo(BlockPos pos, double reach, boolean ignoreHeight) {
        double distance = distanceTo(pos, ignoreHeight);
        if (distance <= reach) {
            companion.getNavigation().stop();
            walkPos = null;
            return Walk.ARRIVED;
        }
        if (!pos.equals(walkPos)) {
            walkPos = pos.immutable();
            walkBest = distance;
            walkIdle = 0;
            navigate(pos);
        } else if (distance < walkBest - 0.4D) {
            walkBest = distance;
            walkIdle = 0;
        } else if (++walkIdle > 80) {
            walkPos = null;
            companion.getNavigation().stop();
            return Walk.STUCK;
        }
        if (companion.getNavigation().isDone() || walkIdle % 20 == 19) {
            navigate(pos);
        }
        return Walk.MOVING;
    }

    private void navigate(BlockPos pos) {
        Path path = pathTo(pos);
        if (path != null) {
            companion.getNavigation().moveTo(path, 1.15D);
        }
    }

    /**
     * The way to a block, or as near as he can get. For a solid block the game itself would look for the nearest free
     * place above it, and send him up to the surface for an ore in the wall of a mine.
     */
    @Nullable
    public Path pathTo(BlockPos pos) {
        boolean solid = !companion.level().getBlockState(pos).getCollisionShape(companion.level(), pos).isEmpty();
        return solid ? companion.getNavigation().createPath(Set.of(pos), 1) : companion.getNavigation().createPath(pos, 1);
    }

    public double distanceTo(BlockPos pos, boolean ignoreHeight) {
        Vec3 center = Vec3.atCenterOf(pos);
        Vec3 from = companion.getEyePosition();
        return ignoreHeight ? Math.hypot(center.x - from.x, center.z - from.z) : Math.sqrt(from.distanceToSqr(center));
    }

    // ------------------------------------------------------------------ digging

    /** The first solid block between his eyes and the target, or null when the target is in plain view. */
    @Nullable
    public BlockPos obstacleTo(BlockPos target) {
        BlockHitResult hit = companion.level().clip(new ClipContext(companion.getEyePosition(), Vec3.atCenterOf(target),
                ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, companion));
        return hit.getType() == HitResult.Type.MISS || hit.getBlockPos().equals(target) ? null : hit.getBlockPos();
    }

    /** One tick of digging. Breaking speed follows the vanilla rules for the tool in hand. */
    public Dig dig(BlockPos pos) {
        return dig(pos, false);
    }

    /** To get out of somewhere: without a pickaxe he beats his way through with his fists. */
    public Dig digThrough(BlockPos pos) {
        return dig(pos, true);
    }

    private Dig dig(BlockPos pos, boolean withFists) {
        ServerLevel level = companion.serverLevel();
        BlockState state = level.getBlockState(pos);
        if (state.isAir() || (!state.getFluidState().isEmpty() && state.getCollisionShape(level, pos).isEmpty())) {
            stopDigging();
            return Dig.DONE;
        }
        float hardness = state.getDestroySpeed(level, pos);
        if (hardness < 0.0F) {
            stopDigging();
            return Dig.FAILED;
        }
        if (!pos.equals(digPos)) {
            stopDigging();
            if (!wieldToolFor(state) && (!withFists || hardness > 4.5F)) {
                return Dig.FAILED;
            }
            digPos = pos.immutable();
        }
        Vec3 center = Vec3.atCenterOf(pos);
        companion.getLookControl().setLookAt(center.x, center.y, center.z, 30.0F, 30.0F);
        if (companion.tickCount % 5 == 0) {
            companion.swing(InteractionHand.MAIN_HAND);
            SoundType sound = state.getSoundType();
            level.playSound(null, pos, sound.getHitSound(), SoundSource.NEUTRAL, 0.25F, sound.getPitch() * 0.5F);
        }
        companion.usedTool();
        ItemStack tool = companion.getMainHandItem();
        float speed = tool.getDestroySpeed(state);
        int efficiency = Compat.efficiency(tool, level);
        if (speed > 1.0F && efficiency > 0) {
            speed += efficiency * efficiency + 1;
        }
        speed *= 1.0F + (companion.companionLevel() - 1) * 0.04F;
        speed *= isLeading() ? 5.0F : companion.order() == Order.FETCH ? 2.0F : companion.order() == Order.PROSPECT ? 1.5F : 1.0F; // the owner is waiting for him
        boolean harvest = !state.requiresCorrectToolForDrops() || tool.isCorrectToolForDrops(state);
        speed *= harvest ? 1.0F : 2.0F;
        digProgress += hardness == 0.0F ? 1.0F : speed / hardness / (harvest ? 30.0F : 100.0F);
        if (digProgress < 1.0F) {
            level.destroyBlockProgress(companion.getId(), pos, (int) (digProgress * 10.0F));
            return Dig.WORKING;
        }
        breakBlock(level, pos, state, tool, harvest);
        stopDigging();
        return Dig.DONE;
    }

    /** Travelling in the Nether, where an old fortress or bastion may bar his way. */
    private boolean isOnTheWay() {
        return isLeading() || companion.hunt() == Order.RODS || companion.hunt() == Order.PEARLS || companion.order() == Order.FETCH || companion.order() == Order.PROSPECT;
    }

    /** The owner is right behind him and waits for every block. */
    private boolean isLeading() {
        return companion.order() == Order.LEAD || companion.order() == Order.GUIDE;
    }

    /** How many blocks he has broken so far. */
    public int broken() {
        return broken;
    }

    private void breakBlock(ServerLevel level, BlockPos pos, BlockState state, ItemStack tool, boolean harvest) {
        broken++;
        BlockEntity blockEntity = state.hasBlockEntity() ? level.getBlockEntity(pos) : null;
        if (harvest) {
            for (ItemStack drop : Block.getDrops(state, level, pos, blockEntity, companion, tool)) {
                companion.stash(drop);
            }
        }
        boolean ore = BlockSense.isOre(state);
        level.destroyBlock(pos, false, companion);
        // Hundreds of blocks to a fortress: he takes good care of his pickaxe on the way.
        if (tool.isDamageableItem() && state.getDestroySpeed(level, pos) != 0.0F && (!isLeading() || companion.getRandom().nextInt(5) == 0)) {
            Compat.damageHeldTool(companion);
            if (companion.getMainHandItem().isEmpty() && !canHarvest(state)) {
                companion.say("tool_broken", 100);
            }
        }
        companion.addXp(ore ? 5 : companion.getRandom().nextInt(4) == 0 ? 1 : 0);
        if (ore && (state.is(BlockTags.DIAMOND_ORES) || state.is(Blocks.ANCIENT_DEBRIS))) {
            companion.say(state.is(Blocks.ANCIENT_DEBRIS) ? "debris" : "diamond", 100);
        }
    }

    /** The block he has begun to break. */
    @Nullable
    public BlockPos digging() {
        return digPos;
    }

    public void stopDigging() {
        if (digPos != null && companion.level() instanceof ServerLevel level) {
            level.destroyBlockProgress(companion.getId(), digPos, -1);
        }
        digPos = null;
        digProgress = 0.0F;
    }

    /** Whether he owns, or can craft, a tool that makes this block drop something. */
    public boolean canHarvest(BlockState state) {
        if (!state.requiresCorrectToolForDrops() || companion.getMainHandItem().isCorrectToolForDrops(state)) {
            return true;
        }
        if (findSlot(stack -> stack.isCorrectToolForDrops(state)) >= 0) {
            return true;
        }
        return state.is(BlockTags.MINEABLE_WITH_PICKAXE) && Crafter.craftPickaxe(companion, state);
    }

    /** Slot of the best blade in the bag, or -1 if the one in his hand is as good. A sword always beats an axe. */
    int bestBlade() {
        int best = -1;
        double bestScore = bladeScore(companion.getMainHandItem());
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            double score = bladeScore(companion.storage().getItem(i));
            if (score > bestScore) {
                bestScore = score;
                best = i;
            }
        }
        return best;
    }

    private static double bladeScore(ItemStack stack) {
        if (stack.isEmpty() || GunBridge.isGun(stack)) {
            return 0.0D;
        }
        double damage = Compat.attackDamage(stack);
        return stack.getItem() instanceof SwordItem ? damage + 200.0D : ItemSense.isMeleeWeapon(stack) ? damage + 100.0D : damage;
    }

    private boolean wieldToolFor(BlockState state) {
        if (!canHarvest(state)) {
            return false;
        }
        SimpleContainer storage = companion.storage();
        int best = -1;
        float bestScore = toolScore(companion.getMainHandItem(), state);
        for (int i = 0; i < storage.getContainerSize(); i++) {
            float score = toolScore(storage.getItem(i), state);
            if (score > bestScore) {
                bestScore = score;
                best = i;
            }
        }
        if (bestScore <= SPARED && state.is(BlockTags.MINEABLE_WITH_PICKAXE) && Crafter.craftStonePickaxe(companion, state)) {
            return wieldToolFor(state);
        }
        if (best >= 0) {
            companion.wield(best);
        } else if (bestScore <= 1.0F && state.is(BlockTags.MINEABLE_WITH_AXE) && Crafter.craftAxe(companion)) {
            return wieldToolFor(state);
        }
        return true;
    }

    /** His last good pickaxe is for the ores nothing else can break, not for the stone on the way there. */
    private boolean isSpared(ItemStack stack, BlockState state) {
        return ItemSense.isPickaxe(stack) && stack.isDamageableItem()
                && (stack.getMaxDamage() - stack.getDamageValue() <= SPARE_USES || isForNetherite(stack))
                && stack.isCorrectToolForDrops(Blocks.DIAMOND_ORE.defaultBlockState())
                && new ItemStack(Items.STONE_PICKAXE).isCorrectToolForDrops(state);
    }

    /** While he is after ancient debris every use of such a pickaxe counts. */
    private boolean isForNetherite(ItemStack stack) {
        return companion.errand() != null && companion.level().dimension() == Level.NETHER && companion.errand().missing(OreKind.NETHERITE, this) > 0
                && stack.isCorrectToolForDrops(Blocks.ANCIENT_DEBRIS.defaultBlockState());
    }

    private float toolScore(ItemStack stack, BlockState state) {
        if (stack.isEmpty() || GunBridge.isGun(stack)) {
            return 1.0F;
        }
        if (isSpared(stack, state)) {
            return SPARED;
        }
        float speed = stack.getDestroySpeed(state);
        return state.requiresCorrectToolForDrops() && stack.isCorrectToolForDrops(state) ? speed + 100.0F : speed;
    }

    // ------------------------------------------------------------------ placing

    public int findSlot(Predicate<ItemStack> filter) {
        SimpleContainer storage = companion.storage();
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                return i;
            }
        }
        return -1;
    }

    /** What he carries of this, but for so many that he keeps to himself. */
    public java.util.Map<net.minecraft.world.item.Item, Integer> pack(Predicate<ItemStack> filter, int keep) {
        java.util.Map<net.minecraft.world.item.Item, Integer> things = new java.util.LinkedHashMap<>();
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                int kept = Math.min(keep, stack.getCount());
                keep -= kept;
                if (stack.getCount() > kept) {
                    things.merge(stack.getItem(), stack.getCount() - kept, Integer::sum);
                }
            }
        }
        return things;
    }

    public int count(Predicate<ItemStack> filter) {
        SimpleContainer storage = companion.storage();
        int total = 0;
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                total += stack.getCount();
            }
        }
        return total;
    }

    public int freeSlots() {
        int free = 0;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            free += companion.storage().getItem(i).isEmpty() ? 1 : 0;
        }
        return free;
    }

    public void consume(int slot) {
        companion.storage().removeItem(slot, 1);
    }

    /** Puts a block down; false if something is standing there. */
    public boolean place(BlockPos pos, BlockState state) {
        ServerLevel level = companion.serverLevel();
        if (!state.getCollisionShape(level, pos).isEmpty()
                && !level.getEntitiesOfClass(LivingEntity.class, new AABB(pos), LivingEntity::isAlive).isEmpty()) {
            return false;
        }
        if (!level.setBlock(pos, state, Block.UPDATE_ALL)) {
            return false;
        }
        SoundType sound = state.getSoundType();
        level.playSound(null, pos, sound.getPlaceSound(), SoundSource.BLOCKS, (sound.getVolume() + 1.0F) / 2.0F, sound.getPitch() * 0.8F);
        Vec3 center = Vec3.atCenterOf(pos);
        companion.getLookControl().setLookAt(center.x, center.y, center.z, 30.0F, 30.0F);
        companion.swing(InteractionHand.MAIN_HAND);
        return true;
    }

    public boolean placeTorch(BlockPos pos) {
        ServerLevel level = companion.serverLevel();
        BlockState torch = Blocks.TORCH.defaultBlockState();
        if (!level.getBlockState(pos).isAir() || !torch.canSurvive(level, pos)) {
            return false;
        }
        int slot = findSlot(stack -> stack.is(Items.TORCH));
        if (slot < 0 && Crafter.craftTorches(companion)) {
            slot = findSlot(stack -> stack.is(Items.TORCH));
        }
        if (slot < 0 || !place(pos, torch)) {
            return false;
        }
        consume(slot);
        return true;
    }

    /** Fills a hole, or a lava pocket, with rubble from the bag. */
    public boolean placeFiller(BlockPos pos) {
        int slot = findSlot(ItemSense::isFiller);
        if (slot < 0) {
            return false;
        }
        Block block = ((BlockItem) companion.storage().getItem(slot).getItem()).getBlock();
        if (!place(pos, block.defaultBlockState())) {
            return false;
        }
        consume(slot);
        if (own.size() > 4000) {
            own.clear();
        }
        own.add(pos.asLong());
        return true;
    }

    /** Whether he may break it to get on: rock, earth and the like, or rubble he has put there himself. */
    public boolean mayDig(BlockPos pos) {
        BlockState state = companion.level().getBlockState(pos);
        return isOwn(pos) || BlockSense.isNatural(state) && !Houses.isPartOf(companion, pos)
                || BlockSense.isRuinWall(state) && isOnTheWay() && companion.level() instanceof ServerLevel level && level.dimension() == Level.NETHER && Compat.isRuin(level, pos);
    }

    /** Rubble he has put there himself. */
    public boolean isOwn(BlockPos pos) {
        return own.contains(pos.asLong()) && ItemSense.isFiller(new ItemStack(companion.level().getBlockState(pos).getBlock()));
    }

    /** One tick of breaking stones out of the walls around him, for bridges and steps. False if there is nothing within reach. */
    public boolean gatherRubble() {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        if (rubble == null || !isRubble(level.getBlockState(rubble)) || distanceTo(rubble, false) > REACH) {
            rubble = null;
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-3, 0, -3), feet.offset(3, 3, 3))) {
                BlockState state = level.getBlockState(pos);
                if (isRubble(state) && !isOwn(pos) && canHarvest(state) && distanceTo(pos, false) < REACH && obstacleTo(pos) == null
                        && (rubble == null || pos.distSqr(feet) < rubble.distSqr(feet)) && !Houses.isPartOf(companion, pos)) {
                    rubble = pos.immutable();
                }
            }
        }
        if (rubble == null) {
            return false;
        }
        companion.getNavigation().stop();
        Dig result = dig(rubble);
        if (result != Dig.WORKING) {
            if (result == Dig.DONE) {
                sealLava(rubble);
                sealWater(rubble);
            }
            rubble = null;
        }
        return result != Dig.FAILED;
    }

    private static boolean isRubble(BlockState state) {
        return state.is(BlockTags.BASE_STONE_OVERWORLD) || state.is(BlockTags.BASE_STONE_NETHER) || state.is(BlockTags.NYLIUM);
    }

    /** Stops water from running in where he has just dug. */
    public void sealWater(BlockPos pos) {
        for (Direction side : Direction.values()) {
            BlockPos next = pos.relative(side);
            if (BlockSense.isOpenWater(companion.level(), next) && !companion.getBoundingBox().intersects(new net.minecraft.world.phys.AABB(next))) {
                placeFiller(next);
            }
        }
    }

    /** Puts a stone on the nearest lava he sees within so many blocks, as everybody does who wants to get past it. */
    public void coverLava(int range) {
        Level level = companion.level();
        BlockPos feet = companion.blockPosition();
        BlockPos nearest = null;
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-range, -2, -range), feet.offset(range, Math.min(4, range), range))) {
            if (BlockSense.isLava(level, pos) && (nearest == null || pos.distSqr(feet) < nearest.distSqr(feet)) && distanceTo(pos, false) < REACH && obstacleTo(pos) == null) {
                nearest = pos.immutable();
            }
        }
        if (nearest != null) {
            placeFiller(nearest);
        }
    }

    /** Plugs lava touching a freshly dug spot. Returns false if some of it could not be stopped. */
    public boolean sealLava(BlockPos pos) {
        boolean safe = true;
        for (Direction side : Direction.values()) {
            BlockPos next = pos.relative(side);
            if (BlockSense.isLava(companion.level(), next) && !placeFiller(next)) {
                safe = false;
            }
        }
        return safe;
    }

}
