package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.platform.Compat;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biomes;

import java.util.function.Predicate;

/** Small things a friend does without being asked: shares food and torches, warns, and comments on what is going on. */
final class Care {
    private static final int INTERVAL = 40;

    private final CompanionEntity companion;
    private int nextGift;

    Care(CompanionEntity companion) {
        this.companion = companion;
    }

    void tick() {
        if (companion.tickCount % INTERVAL != 0 || companion.order() != Order.FOLLOW || companion.isDowned() || companion.isNapping()
                || !(companion.owner() instanceof ServerPlayer owner) || companion.distanceToSqr(owner) > 100.0D || owner.isSleeping()) {
            return;
        }
        if (companion.tickCount >= nextGift && !owner.getAbilities().instabuild && share(owner)) {
            nextGift = companion.tickCount + 1200;
            return;
        }
        ItemStack tool = owner.getMainHandItem();
        int left = tool.getMaxDamage() - tool.getDamageValue();
        if (tool.isDamageableItem() && left <= 15 && left * 5 < tool.getMaxDamage()) {
            companion.say("tool_low", 1200, tool.getHoverName(), left);
        }
        if (companion.getTarget() == null) {
            remark(owner);
        }
    }

    private boolean share(ServerPlayer owner) {
        if (owner.getHealth() <= 7.0F) {
            if (give(owner, ItemSense::isPreciousFood, 1, "heal_up")) {
                return true;
            }
            companion.say("careful", 1200);
        }
        if (owner.getFoodData().getFoodLevel() <= 10 && !carries(owner, stack -> Compat.foodValue(stack, owner) > 0)
                && give(owner, stack -> Compat.foodValue(stack, companion) > 0 && ItemSense.isSafeFood(stack) && !ItemSense.isPreciousFood(stack), 4, "eat_this")) {
            return true;
        }
        boolean shoots = carries(owner, GunBridge::isGun) || carries(owner, GunBridge::isAmmo);
        if (shoots && companion.order() == Order.FOLLOW && companion.hands().count(stack -> stack.is(Items.GUNPOWDER)) >= 6 && give(owner, stack -> stack.is(Items.GUNPOWDER), 64, "take_powder")) {
            return true;
        }
        boolean dark = companion.level().getMaxLocalRawBrightness(owner.blockPosition()) < 5 && !companion.level().canSeeSky(owner.blockPosition());
        return dark && companion.hands().count(stack -> stack.is(Items.TORCH)) >= 16 && !carries(owner, stack -> stack.is(Items.TORCH))
                && give(owner, stack -> stack.is(Items.TORCH), 8, "take_torches");
    }

    private static boolean carries(ServerPlayer owner, Predicate<ItemStack> filter) {
        Inventory inventory = owner.getInventory();
        for (int i = 0; i < inventory.getContainerSize(); i++) {
            if (filter.test(inventory.getItem(i))) {
                return true;
            }
        }
        return false;
    }

    private boolean give(ServerPlayer owner, Predicate<ItemStack> filter, int amount, String phrase) {
        int slot = companion.hands().findSlot(filter);
        if (slot < 0) {
            return false;
        }
        Companions.give(owner, companion.storage().removeItem(slot, amount));
        companion.say(phrase, 0);
        return true;
    }

    private void remark(ServerPlayer owner) {
        Level level = companion.level();
        if (level.getBiome(companion.blockPosition()).is(Biomes.DEEP_DARK)) {
            companion.say("deep_dark", 6000);
            return;
        }
        if (level.dimension() == Level.NETHER) {
            companion.say("nether", 24000);
        } else if (level.dimension() == Level.OVERWORLD) {
            long time = level.getDayTime() % 24000L;
            if (time > 12300L && time < 13500L && level.canSeeSky(owner.blockPosition())) {
                companion.say("evening", 6000);
            }
        }
        if (companion.getRandom().nextInt(150) == 0) {
            companion.say("idle", 6000);
        }
    }
}
