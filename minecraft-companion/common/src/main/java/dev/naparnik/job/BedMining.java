package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.BedItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.BedBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BedPart;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;

/**
 * Netherite the way speedrunners get it. Beds blow up in the Nether, harder than TNT, and ancient debris is all that is left
 * standing. So he digs a niche into both walls of his tunnel every few steps, puts a bed at the end of it, and sets it off
 * from round the corner. The tunnel itself runs along the border of two chunks, because each of them has its own two veins.
 */
final class BedMining {
    static final int LONG_LEG = 80;
    /** From one border to the next. */
    static final int SHORT_LEG = 16;
    private static final int EVERY = 7;
    private static final int DEEP = 4;
    private static final float POWER = 5.0F;
    /** Nobody but him may be as close as this. */
    private static final double DANGER = 9.0D;

    private enum Step { TUNNEL, NICHE, HIDE, LOOK }

    private final CompanionEntity companion;
    private final Hands hands;
    private final ServerLevel level;
    private Step step = Step.TUNNEL;
    /** Where the last two niches were. */
    @Nullable
    private BlockPos last;
    private BlockPos cell = BlockPos.ZERO;
    private Direction back = Direction.NORTH;
    private Direction side = Direction.EAST;
    private int niches;
    private int time;
    private int blasts;
    private boolean usedUp;
    private int lastAligned = -10000;
    @Nullable
    private BlockPos bed;

    BedMining(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.serverLevel();
    }

    @Override
    public String toString() {
        return step == Step.TUNNEL ? blasts + " beds" : step + " " + side + " " + time + " bed " + (blasts + 1);
    }

    /** The last bed is the one he sleeps in. */
    static boolean hasBeds(CompanionEntity companion) {
        return companion.hands().count(stack -> stack.getItem() instanceof BedItem) > 1 || Crafter.canCraftBed(companion);
    }

    /** All the wool the owner has given him has gone up in smoke. */
    boolean isUsedUp() {
        return usedUp;
    }

    boolean isBusy() {
        return step != Step.TUNNEL;
    }

    /** One tick. False while he should simply go on with the tunnel, whose far end this is. */
    boolean tick(MineJob tunnel) {
        if (step == Step.TUNNEL) {
            BlockPos end = tunnel.cell();
            if (blasts > 0 && !hasBeds(companion)) {
                usedUp = true;
            }
            if (end.getY() > OreKind.NETHERITE.depth + 2 || end.getY() < OreKind.NETHERITE.low - 2 || !hasBeds(companion)) {
                return false;
            }
            align(tunnel, end);
            if (last != null && last.closerThan(end, EVERY - 0.5D) || !companion.blockPosition().closerThan(end, 2.0D) || !companion.onGround()) {
                return false;
            }
            last = end;
            cell = end;
            back = companion.workDirection().getOpposite();
            side = back.getClockWise();
            niches = 0;
            begin(Step.NICHE);
        }
        time++;
        switch (step) {
            case NICHE -> digNiche();
            case HIDE -> hide();
            case LOOK -> look();
            default -> {
            }
        }
        return step != Step.TUNNEL;
    }

    private void begin(Step next) {
        step = next;
        time = 0;
    }

    /** On to the border of the chunk, unless he has only just tried. */
    private void align(MineJob tunnel, BlockPos end) {
        if (companion.tickCount - lastAligned < 600 || Math.abs(end.getY() - OreKind.NETHERITE.depth) > 3) {
            return;
        }
        lastAligned = companion.tickCount;
        Direction way = companion.workDirection();
        boolean alongX = way.getAxis() == Direction.Axis.X;
        int offset = Math.floorMod(alongX ? end.getZ() : end.getX(), 16);
        int steps = offset < 8 ? offset : 15 - offset;
        if (steps > 0) {
            Direction aside = alongX ? offset < 8 ? Direction.NORTH : Direction.SOUTH : offset < 8 ? Direction.WEST : Direction.EAST;
            tunnel.stepAside(aside, steps);
        }
    }

    // ------------------------------------------------------------------ the niche

    /** At the height of his eyes, so that he reaches the end of it from the tunnel. */
    private BlockPos niche(int depth) {
        return cell.above().relative(side, depth);
    }

    private void digNiche() {
        if (time > 400 || !isInTheMiddle() && time > 120) {
            nextNiche();
            return;
        }
        if (!isInTheMiddle()) {
            companion.getMoveControl().setWantedPosition(cell.getX() + 0.5D, cell.getY(), cell.getZ() + 0.5D, 0.8D);
            if (!companion.blockPosition().closerThan(cell, 2.0D)) {
                hands.walkTo(cell, 0.8D);
            }
            return;
        }
        for (int depth = 1; depth <= DEEP; depth++) {
            BlockPos pos = niche(depth);
            BlockState state = level.getBlockState(pos);
            if (state.isAir()) {
                continue;
            }
            if (!state.getFluidState().isEmpty() || !hands.mayDig(pos) || BlockSense.isRuinWall(state)) {
                hands.placeFiller(niche(Math.max(1, depth - 1))); // lava, or somebody's walls
                nextNiche();
                return;
            }
            Hands.Dig result = hands.dig(pos);
            if (result == Hands.Dig.FAILED || result == Hands.Dig.DONE && !hands.sealLava(pos)) {
                nextNiche();
            }
            return;
        }
        if (!isWild(niche(DEEP)) || !placeBed()) {
            nextNiche();
            return;
        }
        hands.placeFiller(niche(1));
        begin(Step.HIDE);
    }

    private boolean isInTheMiddle() {
        return Math.abs(companion.getX() - cell.getX() - 0.5D) < 0.4D && Math.abs(companion.getZ() - cell.getZ() - 0.5D) < 0.4D && Math.abs(companion.getY() - cell.getY()) < 0.6D;
    }

    private void nextNiche() {
        hands.stopDigging();
        bed = null;
        side = side.getOpposite();
        begin(++niches >= 2 ? Step.TUNNEL : Step.NICHE);
    }

    /** Nothing that anybody has built stands near enough to be blown up. */
    private boolean isWild(BlockPos center) {
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-7, -6, -7), center.offset(7, 7, 7))) {
            BlockState state = level.getBlockState(pos);
            if (!state.isAir() && state.getFluidState().isEmpty() && !BlockSense.isNatural(state) && !hands.isOwn(pos) && !state.is(Blocks.TORCH) && !state.is(Blocks.WALL_TORCH) && !state.is(Blocks.BEDROCK)
                    && !state.is(Blocks.FIRE)) {
                return false;
            }
        }
        return true;
    }

    private boolean placeBed() {
        BlockPos foot = niche(DEEP - 1);
        BlockPos head = niche(DEEP);
        if (hands.count(stack -> stack.getItem() instanceof BedItem) < 2 && !Crafter.craftBed(companion)) {
            return false;
        }
        int slot = -1;
        for (int i = companion.storage().getContainerSize() - 1; i >= 0 && slot < 0; i--) { // the ones he has got last
            slot = companion.storage().getItem(i).getItem() instanceof BedItem ? i : -1;
        }
        if (slot < 0) {
            return false;
        }
        ItemStack stack = companion.storage().getItem(slot);
        BlockState state = ((BedItem) stack.getItem()).getBlock().defaultBlockState().setValue(BedBlock.FACING, side);
        int quiet = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;
        level.setBlock(foot, state, quiet);
        level.setBlock(head, state.setValue(BedBlock.PART, BedPart.HEAD), quiet);
        hands.consume(slot);
        companion.swing(InteractionHand.MAIN_HAND);
        bed = head;
        return true;
    }

    // ------------------------------------------------------------------ and the bang

    /** A few steps back into the tunnel, where the rock is between him and the bed. */
    private void hide() {
        BlockPos corner = cell.relative(back, 3);
        boolean hidden = companion.position().distanceTo(Vec3.atBottomCenterOf(corner)) < 1.2D || time > 50 && !companion.blockPosition().closerThan(cell, 1.5D);
        if (!hidden && time < 100) {
            hands.walkTo(corner, 0.8D);
            return;
        }
        if (bed == null || !(level.getBlockState(bed).getBlock() instanceof BedBlock)) {
            nextNiche();
            return;
        }
        if (isSomebodyThere()) {
            companion.say("step_back", 100);
            if (time > 300) {
                takeBedAway(true);
                nextNiche();
            }
            return;
        }
        companion.swing(InteractionHand.MAIN_HAND);
        Vec3 center = Vec3.atCenterOf(bed);
        takeBedAway(false);
        level.explode(null, level.damageSources().badRespawnPointExplosion(center), null, center, POWER, false, Level.ExplosionInteraction.BLOCK);
        blasts++;
        begin(Step.LOOK);
    }

    /** People, and animals that belong to them. */
    private boolean isSomebodyThere() {
        return !level.getEntitiesOfClass(LivingEntity.class, new AABB(bed).inflate(DANGER), being -> being != companion && (being instanceof Player player && !player.isSpectator() || companion.isFriend(being))).isEmpty();
    }

    private void takeBedAway(boolean keep) {
        BlockState state = level.getBlockState(bed);
        BlockPos foot = bed.relative(side.getOpposite());
        int quiet = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;
        level.setBlock(bed, Blocks.AIR.defaultBlockState(), quiet);
        if (level.getBlockState(foot).getBlock() instanceof BedBlock) {
            level.setBlock(foot, Blocks.AIR.defaultBlockState(), quiet);
        }
        if (keep) {
            companion.stash(new ItemStack(state.getBlock()));
        }
    }

    /** The smoke clears, lava is stopped, and he has a look at what is left. */
    private void look() {
        if (time < 12) {
            return;
        }
        if (time % 3 == 0) {
            hands.coverLava(4);
        }
        companion.getLookControl().setLookAt(cell.getX() + 0.5D + side.getStepX() * 4.0D, cell.getY() + 1.0D, cell.getZ() + 0.5D + side.getStepZ() * 4.0D);
        hands.walkTo(cell, 1.0D);
        if (time > 45) {
            nextNiche();
        }
    }
}
