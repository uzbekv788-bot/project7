package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.platform.Compat;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.monster.piglin.Piglin;
import net.minecraft.world.entity.monster.piglin.PiglinAi;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;

/** Looks after the owner in the Nether: gold against the piglins, and a potion when they burn. */
final class NetherCare {
    private final CompanionEntity companion;

    NetherCare(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Twice a second. */
    void tick() {
        if (companion.isDowned() || !(companion.owner() instanceof ServerPlayer owner) || companion.distanceToSqr(owner) > 400.0D || owner.isCreative() || owner.isSpectator()) {
            return;
        }
        if (owner.isInLava() || owner.isOnFire() && owner.getHealth() < 12.0F) {
            quench(owner);
        }
        if (companion.level().dimension() == Level.NETHER && companion.tickCount % 40 < 10 && !PiglinAi.isWearingGold(owner)) {
            gild(owner);
        }
    }

    /** Throws the owner a potion of fire resistance. */
    private void quench(ServerPlayer owner) {
        if (owner.getActiveEffects().stream().anyMatch(Compat::isFireResistance)) {
            return;
        }
        int slot = companion.hands().findSlot(NetherCare::isAgainstFire);
        if (slot < 0) {
            return;
        }
        ItemStack potion = companion.storage().removeItem(slot, 1);
        for (MobEffectInstance effect : Compat.potionEffects(potion)) {
            owner.addEffect(new MobEffectInstance(effect));
        }
        companion.swing(net.minecraft.world.InteractionHand.MAIN_HAND);
        companion.serverLevel().playSound(null, owner.blockPosition(), SoundEvents.SPLASH_POTION_BREAK, SoundSource.PLAYERS, 1.0F, 1.0F);
        companion.serverLevel().sendParticles(ParticleTypes.SPLASH, owner.getX(), owner.getY() + 1.0D, owner.getZ(), 30, 0.5D, 0.8D, 0.5D, 0.1D);
        companion.say("fire_potion", 0);
    }

    static boolean isAgainstFire(ItemStack stack) {
        return (stack.is(Items.POTION) || stack.is(Items.SPLASH_POTION)) && Compat.potionEffects(stack).stream().anyMatch(Compat::isFireResistance);
    }

    /** Piglins attack everybody who does not wear a piece of gold. */
    private void gild(ServerPlayer owner) {
        boolean near = !companion.level().getEntitiesOfClass(Piglin.class, owner.getBoundingBox().inflate(28.0D, 12.0D, 28.0D), piglin -> piglin.isAlive() && !piglin.isBaby()).isEmpty();
        int slot = companion.hands().findSlot(NetherCare::isGolden);
        if (slot < 0 && near && Crafter.craftGoldenBoots(companion)) {
            slot = companion.hands().findSlot(NetherCare::isGolden);
        }
        boolean carries = owner.getInventory().contains(new ItemStack(Items.GOLDEN_BOOTS)) || owner.getInventory().contains(new ItemStack(Items.GOLDEN_HELMET));
        if (slot >= 0 && !carries) {
            ItemStack gold = companion.storage().removeItem(slot, 1);
            EquipmentSlot place = ItemSense.armorSlot(gold);
            if (place != null && owner.getItemBySlot(place).isEmpty()) {
                owner.setItemSlot(place, gold);
            } else {
                Companions.give(owner, gold);
            }
            companion.say("gold_for_you", 0);
        } else if (near) {
            companion.say(carries ? "gold_wear" : "gold_need", 1200);
        }
    }

    private static boolean isGolden(ItemStack stack) {
        return stack.getItem() instanceof ArmorItem && ItemSense.path(stack).startsWith("golden_");
    }
}
