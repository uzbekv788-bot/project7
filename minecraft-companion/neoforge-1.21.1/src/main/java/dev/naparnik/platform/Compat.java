package dev.naparnik.platform;

import dev.naparnik.Naparnik;
import dev.naparnik.data.CompanionStore;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.TagKey;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.Enchantments;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.saveddata.SavedData;
import net.neoforged.neoforge.common.Tags;

/** Everything whose API differs between game versions. This is the Minecraft 1.21.1 / NeoForge flavour. */
public final class Compat {
    public static final TagKey<Block> ORES = Tags.Blocks.ORES;

    private Compat() {
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(Naparnik.MOD_ID, path);
    }

    public static CompoundTag saveStack(ItemStack stack, Level level) {
        return (CompoundTag) stack.save(level.registryAccess());
    }

    public static ItemStack loadStack(CompoundTag tag, Level level) {
        return ItemStack.parseOptional(level.registryAccess(), tag);
    }

    public static void damageHeldTool(LivingEntity holder) {
        holder.getMainHandItem().hurtAndBreak(1, holder, EquipmentSlot.MAINHAND);
    }

    public static int efficiency(ItemStack tool, Level level) {
        return EnchantmentHelper.getItemEnchantmentLevel(
                level.registryAccess().lookupOrThrow(Registries.ENCHANTMENT).getOrThrow(Enchantments.EFFICIENCY), tool);
    }

    /** Hunger points the item restores, 0 if it is not food. */
    public static int foodValue(ItemStack stack, LivingEntity eater) {
        FoodProperties food = stack.isEmpty() ? null : stack.getFoodProperties(eater);
        return food == null ? 0 : food.nutrition();
    }

    /** Water is a way like any other for him, not something to walk around. */
    public static void likeWater(net.minecraft.world.entity.Mob mob) {
        mob.setPathfindingMalus(net.minecraft.world.level.pathfinder.PathType.WATER, 1.0F);
        mob.setPathfindingMalus(net.minecraft.world.level.pathfinder.PathType.WATER_BORDER, 0.0F);
    }

    public static double attackDamage(ItemStack stack) {
        double[] damage = {0.0D};
        stack.forEachModifier(EquipmentSlot.MAINHAND, (attribute, modifier) -> {
            if (attribute.is(Attributes.ATTACK_DAMAGE) && modifier.operation() == AttributeModifier.Operation.ADD_VALUE) {
                damage[0] += modifier.amount();
            }
        });
        return damage[0];
    }

    public static AbstractArrow createArrow(LivingEntity shooter, ItemStack ammo, float power, ItemStack bow) {
        return ProjectileUtil.getMobArrow(shooter, ammo, power, bow);
    }

    public static void openMenu(ServerPlayer player, CompanionEntity companion) {
        player.openMenu(new SimpleMenuProvider((id, inventory, opener) -> new CompanionMenu(id, inventory, companion),
                companion.getDisplayName()), buffer -> buffer.writeVarInt(companion.getId()));
    }

    public static CompanionStore store(MinecraftServer server) {
        return server.overworld().getDataStorage().computeIfAbsent(new SavedData.Factory<>(Data::new, Data::load), Naparnik.MOD_ID).store;
    }

    private static final class Data extends SavedData {
        private final CompanionStore store = new CompanionStore(this::setDirty);

        static Data load(CompoundTag tag, HolderLookup.Provider registries) {
            Data data = new Data();
            data.store.load(tag);
            return data;
        }

        @Override
        public CompoundTag save(CompoundTag tag, HolderLookup.Provider registries) {
            return store.save(tag);
        }
    }
}
