package dev.naparnik.job;

import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.piglin.Piglin;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Set;

/** Throws gold to the piglins, one ingot at a time, and collects what they throw back. */
public final class BarterJob extends TripJob {
    /** He must not pick up what he has just offered. */
    public static final String OFFER = "naparnik.offer";
    private static final double SIGHT = 40.0D;
    private static final int WALKS = 5;
    private static final Set<net.minecraft.world.item.Item> GOODS = Set.of(Items.ENDER_PEARL, Items.OBSIDIAN, Items.CRYING_OBSIDIAN, Items.QUARTZ, Items.STRING, Items.LEATHER,
            Items.IRON_NUGGET, Items.FIRE_CHARGE, Items.ENCHANTED_BOOK, Items.IRON_BOOTS, Items.POTION, Items.SPLASH_POTION, Items.SPECTRAL_ARROW, Items.NETHER_BRICK, Items.SOUL_SAND);

    @Nullable
    private Piglin trader;
    @Nullable
    private BlockPos walk;
    private int wait;
    private int walks;
    private int offered;
    private final Set<Integer> unwilling = new HashSet<>();

    public BarterJob(CompanionEntity companion) {
        super(companion);
    }

    @Override
    protected String doing() {
        return "offered " + offered + " wait " + wait + " trader " + (trader == null ? "none" : trader.blockPosition().toShortString());
    }

    @Override
    protected boolean isPrize(ItemStack stack) {
        return GOODS.contains(stack.getItem());
    }

    @Override
    protected String phrase() {
        return "barter_brought";
    }

    @Override
    protected boolean work() {
        if (companion.getTarget() != null) {
            return true;
        }
        if (wait > 0) {
            wait--;
            if (trader != null) {
                companion.getLookControl().setLookAt(trader, 30.0F, 30.0F);
            }
            return true;
        }
        if (hands.count(stack -> stack.is(Items.GOLD_INGOT)) == 0 && !Crafter.smeltGold(companion)) {
            return giveUp("barter_no_gold");
        }
        if (companion.isStorageFull()) {
            return giveUp("full");
        }
        if (trader == null || !trader.isAlive() || !isTrading(trader) || companion.distanceTo(trader) > SIGHT) {
            trader = companion.tickCount % 20 != 0 && trader == null && walk != null ? null : findTrader();
        }
        if (trader == null) {
            return lookAround();
        }
        walk = null;
        if (companion.distanceTo(trader) > 5.0F || !companion.hasLineOfSight(trader)) {
            if (hands.walkTo(trader.blockPosition(), 4.0D) == Hands.Walk.STUCK) {
                unwilling.add(trader.getId());
                trader = null;
                wait = 20;
            }
            return true;
        }
        companion.getNavigation().stop();
        offer(trader);
        return true;
    }

    /** The nearest one he can simply walk up to. */
    @Nullable
    private Piglin findTrader() {
        return level.getEntitiesOfClass(Piglin.class, companion.getBoundingBox().inflate(SIGHT, 16.0D, SIGHT), piglin -> isTrading(piglin) && !unwilling.contains(piglin.getId())).stream()
                .sorted(Comparator.comparingDouble(companion::distanceToSqr)).limit(6).filter(piglin -> {
                    Path path = hands.pathTo(piglin.blockPosition());
                    return path != null && path.canReach();
                }).findFirst().orElse(null);
    }

    private boolean lookAround() {
        if (walk == null) {
            if (++walks > WALKS) {
                return giveUp("barter_no_piglins");
            }
            Vec3 pos = DefaultRandomPos.getPos(companion, 26, 8);
            walk = pos == null ? null : BlockPos.containing(pos);
            wait = walk == null ? 10 : 0;
            return true;
        }
        if (hands.walkTo(walk, 2.5D) != Hands.Walk.MOVING) {
            walk = null;
            wait = 20;
        }
        return true;
    }

    /** Grown up, in a good mood, and with a free hand. */
    private static boolean isTrading(Piglin piglin) {
        return piglin.isAlive() && !piglin.isBaby() && piglin.getTarget() == null && piglin.getOffhandItem().isEmpty();
    }

    private void offer(Piglin piglin) {
        Crafter.take(companion, stack -> stack.is(Items.GOLD_INGOT), 1);
        ItemEntity gold = new ItemEntity(level, companion.getX(), companion.getEyeY() - 0.3D, companion.getZ(), new ItemStack(Items.GOLD_INGOT));
        Vec3 way = piglin.position().subtract(companion.position());
        gold.setDeltaMovement(way.x * 0.09D, 0.18D, way.z * 0.09D);
        gold.setPickUpDelay(8);
        gold.addTag(OFFER);
        level.addFreshEntity(gold);
        companion.getLookControl().setLookAt(piglin, 60.0F, 60.0F);
        companion.swing(InteractionHand.MAIN_HAND);
        companion.playSound(SoundEvents.SNOWBALL_THROW, 0.5F, 0.6F);
        offered++;
        wait = 150; // it takes them six seconds to admire it
    }
}
