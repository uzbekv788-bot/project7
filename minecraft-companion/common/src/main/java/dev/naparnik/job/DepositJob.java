package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.world.Container;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.BarrelBlock;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.ChestBlock;
import net.minecraft.world.level.block.ShulkerBoxBlock;
import net.minecraft.world.level.block.entity.HopperBlockEntity;
import net.minecraft.world.level.block.state.BlockState;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

/** Carries the loot home and sorts it into the chests and barrels there, keeping his own gear. */
public final class DepositJob implements Job {
    private static final int CHEST_RADIUS = 6;

    private final CompanionEntity companion;

    public DepositJob(CompanionEntity companion) {
        this.companion = companion;
    }

    @Override
    public boolean tick() {
        BlockPos home = companion.homeHere();
        if (home == null) {
            companion.say("no_home", 100);
            companion.wit().quip(Voice.NO_YOU_CANT);
            companion.finishDeposit();
            return false;
        }
        // Too far to walk with a full bag: he makes the trip off-screen and the chests still fill up.
        boolean near = home.distSqr(companion.blockPosition()) < 48.0D * 48.0D && companion.level().isLoaded(home);
        if (near) {
            Hands.Walk walk = companion.hands().walkTo(home, 3.0D);
            if (walk == Hands.Walk.MOVING) {
                return true;
            }
            if (walk == Hands.Walk.STUCK) {
                Companions.placeNear(companion, home);
            }
        }
        boolean stored = unload(home);
        companion.say(stored ? "deposited" : "chests_full", 20);
        companion.finishDeposit();
        if (!stored && companion.isStorageFull() && companion.order().isJob()) {
            companion.setOrder(Order.STAY);
        }
        return false;
    }

    private boolean unload(BlockPos home) {
        smelt(home);
        List<Container> chests = findChests(companion.level(), home);
        boolean stored = false;
        boolean building = companion.resumeOrder() == Order.BUILD;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || ItemSense.isPersonal(stack, companion)
                    || building && (ItemSense.isBuildingBlock(stack) || ItemSense.isLog(stack))) {
                continue;
            }
            for (Container chest : chests) {
                int before = stack.getCount();
                stack = HopperBlockEntity.addItem(null, chest, stack, null);
                stored |= stack.getCount() < before;
                if (stack.isEmpty()) {
                    break;
                }
            }
            companion.storage().setItem(i, stack);
        }
        return stored;
    }

    /** Puts raw ore and coal into the furnaces at home and takes out what is ready. */
    private void smelt(BlockPos home) {
        Level level = companion.level();
        for (BlockPos pos : BlockPos.betweenClosed(home.offset(-CHEST_RADIUS, -3, -CHEST_RADIUS), home.offset(CHEST_RADIUS, 3, CHEST_RADIUS))) {
            BlockState state = level.getBlockState(pos);
            if (!state.is(Blocks.FURNACE) && !state.is(Blocks.BLAST_FURNACE) || !(level.getBlockEntity(pos) instanceof Container furnace)) {
                continue;
            }
            ItemStack ready = furnace.removeItem(2, 64);
            if (!ready.isEmpty()) {
                companion.stash(ready);
                companion.wit().quip(Voice.IF_I_MAY);
            }
            load(furnace, 0, ItemSense::isRawOre, 64);
            if (!furnace.getItem(0).isEmpty()) {
                load(furnace, 1, stack -> stack.is(Items.COAL) || stack.is(Items.CHARCOAL), 8);
            }
            furnace.setChanged();
        }
    }

    private void load(Container furnace, int slot, Predicate<ItemStack> filter, int amount) {
        int from = furnace.getItem(slot).isEmpty() ? companion.hands().findSlot(filter) : -1;
        if (from >= 0) {
            furnace.setItem(slot, companion.storage().removeItem(from, amount));
        }
    }

    private static List<Container> findChests(Level level, BlockPos home) {
        List<Container> chests = new ArrayList<>();
        for (BlockPos pos : BlockPos.betweenClosed(home.offset(-CHEST_RADIUS, -3, -CHEST_RADIUS), home.offset(CHEST_RADIUS, 3, CHEST_RADIUS))) {
            BlockState state = level.getBlockState(pos);
            if (state.getBlock() instanceof ChestBlock || state.getBlock() instanceof BarrelBlock || state.getBlock() instanceof ShulkerBoxBlock) {
                Container container = HopperBlockEntity.getContainerAt(level, pos);
                if (container != null) {
                    chests.add(container);
                }
            }
        }
        return chests;
    }

    /** Takes matching items out of the chests at home if he is in the same place, for example blocks for a building. */
    public static int withdraw(CompanionEntity companion, Predicate<ItemStack> filter, int amount) {
        BlockPos home = companion.homeHere();
        if (home == null || !companion.level().isLoaded(home) || home.distSqr(companion.blockPosition()) > 64.0D * 64.0D) {
            return 0;
        }
        int taken = 0;
        for (Container chest : findChests(companion.level(), home)) {
            for (int i = 0; i < chest.getContainerSize() && taken < amount; i++) {
                ItemStack stack = chest.getItem(i);
                if (stack.isEmpty() || !filter.test(stack) || !companion.storage().canAddItem(stack)) {
                    continue;
                }
                ItemStack part = chest.removeItem(i, Math.min(stack.getCount(), amount - taken));
                taken += part.getCount();
                companion.stash(part);
            }
            chest.setChanged();
        }
        if (taken > 0) {
            companion.wit().quip(Voice.IF_I_MAY);
        }
        return taken;
    }
}
