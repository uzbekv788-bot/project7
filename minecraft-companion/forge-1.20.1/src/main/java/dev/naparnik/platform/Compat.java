package dev.naparnik.platform;

import dev.naparnik.Naparnik;
import dev.naparnik.data.CompanionStore;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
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
import net.minecraftforge.common.Tags;
import net.minecraftforge.network.NetworkHooks;

/** Everything whose API differs between game versions. This is the Minecraft 1.20.1 / Forge flavour. */
public final class Compat {
    public static final TagKey<Block> ORES = Tags.Blocks.ORES;

    private Compat() {
    }

    public static ResourceLocation id(String path) {
        return new ResourceLocation(Naparnik.MOD_ID, path);
    }

    public static CompoundTag saveStack(ItemStack stack, Level level) {
        return stack.save(new CompoundTag());
    }

    public static ItemStack loadStack(CompoundTag tag, Level level) {
        return ItemStack.of(tag);
    }

    public static void damageHeldTool(LivingEntity holder) {
        holder.getMainHandItem().hurtAndBreak(1, holder, entity -> entity.broadcastBreakEvent(EquipmentSlot.MAINHAND));
    }

    public static int efficiency(ItemStack tool, Level level) {
        return EnchantmentHelper.getItemEnchantmentLevel(Enchantments.BLOCK_EFFICIENCY, tool);
    }

    /** Hunger points the item restores, 0 if it is not food. */
    public static int foodValue(ItemStack stack, LivingEntity eater) {
        FoodProperties food = stack.isEmpty() ? null : stack.getFoodProperties(eater);
        return food == null ? 0 : food.getNutrition();
    }

    /** Water is a way like any other for him, not something to walk around. */
    public static void likeWater(net.minecraft.world.entity.Mob mob) {
        mob.setPathfindingMalus(net.minecraft.world.level.pathfinder.BlockPathTypes.WATER, 1.0F);
        mob.setPathfindingMalus(net.minecraft.world.level.pathfinder.BlockPathTypes.WATER_BORDER, 0.0F);
    }

    public static double attackDamage(ItemStack stack) {
        double damage = 0.0D;
        for (AttributeModifier modifier : stack.getAttributeModifiers(EquipmentSlot.MAINHAND).get(Attributes.ATTACK_DAMAGE)) {
            if (modifier.getOperation() == AttributeModifier.Operation.ADDITION) {
                damage += modifier.getAmount();
            }
        }
        return damage;
    }

    public static AbstractArrow createArrow(LivingEntity shooter, ItemStack ammo, float power, ItemStack bow) {
        return ProjectileUtil.getMobArrow(shooter, ammo, power);
    }

    public static void openMenu(ServerPlayer player, CompanionEntity companion) {
        NetworkHooks.openScreen(player, new SimpleMenuProvider((id, inventory, opener) -> new CompanionMenu(id, inventory, companion),
                companion.getDisplayName()), buffer -> buffer.writeVarInt(companion.getId()));
    }

    /** What is in a potion, also in a splash potion. */
    public static java.util.List<net.minecraft.world.effect.MobEffectInstance> potionEffects(ItemStack stack) {
        return net.minecraft.world.item.alchemy.PotionUtils.getMobEffects(stack);
    }

    public static boolean isFireResistance(net.minecraft.world.effect.MobEffectInstance effect) {
        return effect.getEffect() == net.minecraft.world.effect.MobEffects.FIRE_RESISTANCE;
    }

    /** Whether the player has got this advancement of the game itself. */
    public static boolean hasDone(ServerPlayer player, String advancement) {
        net.minecraft.advancements.Advancement found = player.server.getAdvancements().getAdvancement(new ResourceLocation(advancement));
        return found != null && player.getAdvancements().getOrStartProgress(found).isDone();
    }

    /** The structure that begins in this chunk, without generating the whole chunk. */
    @javax.annotation.Nullable
    public static net.minecraft.world.level.levelgen.structure.StructureStart structureStart(net.minecraft.server.level.ServerLevel level, net.minecraft.core.BlockPos pos,
                                                                                           net.minecraft.world.level.levelgen.structure.Structure structure) {
        return level.getChunk(pos.getX() >> 4, pos.getZ() >> 4, net.minecraft.world.level.chunk.ChunkStatus.STRUCTURE_STARTS).getStartForStructure(structure);
    }

    private static final net.minecraft.server.level.TicketType<net.minecraft.world.level.ChunkPos> SEARCH = net.minecraft.server.level.TicketType.create("naparnik_search",
            java.util.Comparator.comparingLong(net.minecraft.world.level.ChunkPos::toLong), 200);

    /** Lets the other threads of the game work out which structures begin in this chunk, and nothing else of it. */
    public static java.util.concurrent.CompletableFuture<net.minecraft.world.level.chunk.ChunkAccess> prepareStructures(net.minecraft.server.level.ServerLevel level, net.minecraft.world.level.ChunkPos chunk) {
        keepPreparing(level, chunk);
        var source = level.getChunkSource();
        // Asked from the main thread, the game would stand still until it is done.
        return java.util.concurrent.CompletableFuture.supplyAsync(() -> source.getChunkFuture(chunk.x, chunk.z, net.minecraft.world.level.chunk.ChunkStatus.STRUCTURE_STARTS, true), net.minecraft.Util.backgroundExecutor())
                .thenCompose(future -> future).thenApply(result -> result.left().orElse(null));
    }

    public static void keepPreparing(net.minecraft.server.level.ServerLevel level, net.minecraft.world.level.ChunkPos chunk) {
        level.getChunkSource().addRegionTicket(SEARCH, chunk, 33 - net.minecraft.server.level.ChunkLevel.byStatus(net.minecraft.world.level.chunk.ChunkStatus.STRUCTURE_STARTS), chunk);
    }

    /** False if this structure certainly does not begin here: the wrong biome, or the chunk is known already. */
    public static boolean mayBegin(net.minecraft.server.level.ServerLevel level, net.minecraft.world.level.ChunkPos chunk, net.minecraft.world.level.levelgen.structure.Structure structure,
                                   net.minecraft.world.level.levelgen.structure.placement.StructurePlacement placement) {
        return level.structureManager().checkStructurePresence(chunk, structure, false) != net.minecraft.world.level.levelgen.structure.StructureCheckResult.START_NOT_PRESENT;
    }

    /** Whether this block is part of an old Nether fortress or bastion. */
    public static boolean isRuin(net.minecraft.server.level.ServerLevel level, net.minecraft.core.BlockPos pos) {
        var structures = level.registryAccess().registryOrThrow(net.minecraft.core.registries.Registries.STRUCTURE);
        for (var key : java.util.List.of(net.minecraft.world.level.levelgen.structure.BuiltinStructures.FORTRESS, net.minecraft.world.level.levelgen.structure.BuiltinStructures.BASTION_REMNANT)) {
            var structure = structures.get(key);
            if (structure != null && level.structureManager().getStructureWithPieceAt(pos, structure).isValid()) {
                return true;
            }
        }
        return false;
    }

    public static CompanionStore store(MinecraftServer server) {
        return server.overworld().getDataStorage().computeIfAbsent(Data::load, Data::new, Naparnik.MOD_ID).store;
    }

    private static final class Data extends SavedData {
        private final CompanionStore store = new CompanionStore(this::setDirty);

        static Data load(CompoundTag tag) {
            Data data = new Data();
            data.store.load(tag);
            return data;
        }

        @Override
        public CompoundTag save(CompoundTag tag) {
            return store.save(tag);
        }
    }
}
