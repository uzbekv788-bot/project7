package dev.naparnik.data;

import dev.naparnik.Naparnik;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Keeps companions and owners together. A companion that is far away, in another dimension or in an unloaded chunk is
 * re-created next to the owner from its last snapshot; the generation number makes the stale copy delete itself.
 */
public final class Companions {
    private static final double CATCH_UP_DISTANCE = 40.0D;
    /** The first companions are named after the characters on skins 0, 1 and 2. */
    private static final String[] HEROES = {"Патрик", "Декстер", "Шерлок"};
    private static final String[] NAMES = {"Лёха", "Саня", "Димон", "Макс", "Кирюха", "Тимур", "Артём", "Вован", "Серый", "Рус", "Никитос", "Егор"};

    /** Companions currently in a loaded chunk, by companion id. */
    private static final Map<UUID, CompanionEntity> LIVE = new HashMap<>();

    private Companions() {
    }

    private static CompanionStore store(MinecraftServer server) {
        return Compat.store(server);
    }

    // ------------------------------------------------------------------ bookkeeping

    /** Records the current state of a loaded companion. */
    public static void track(CompanionEntity companion) {
        MinecraftServer server = companion.level().getServer();
        if (server == null || companion.ownerId() == null) {
            return;
        }
        if (!companion.isRemoved()) {
            LIVE.put(companion.companionId(), companion);
        }
        CompanionStore store = store(server);
        CompanionStore.Entry entry = store.getOrCreate(companion.companionId());
        entry.owner = companion.ownerId();
        entry.generation = companion.generation();
        entry.following = companion.order() == Order.FOLLOW;
        entry.snapshot = companion.saveWithoutId(new CompoundTag());
        store.changed();
    }

    /** True for a copy that was replaced while its chunk was unloaded. */
    public static boolean isOutdated(CompanionEntity companion) {
        MinecraftServer server = companion.level().getServer();
        if (server == null || companion.ownerId() == null) {
            return false;
        }
        CompanionStore.Entry entry = store(server).get(companion.companionId());
        return entry != null && entry.generation > companion.generation();
    }

    /** He is really gone (killed by a command), stop remembering him. */
    public static void forget(CompanionEntity companion) {
        LIVE.remove(companion.companionId());
        if (companion.level().getServer() != null) {
            store(companion.level().getServer()).remove(companion.companionId());
        }
    }

    public static void onServerStopped() {
        LIVE.clear();
    }

    @Nullable
    private static CompanionEntity live(CompanionStore.Entry entry) {
        CompanionEntity companion = LIVE.get(entry.id);
        if (companion != null && (companion.isRemoved() || companion.generation() != entry.generation)) {
            LIVE.remove(entry.id);
            return null;
        }
        return companion;
    }

    /** The player's companions in loaded chunks, nearest first. */
    public static List<CompanionEntity> loaded(ServerPlayer player) {
        List<CompanionEntity> result = new ArrayList<>();
        for (CompanionStore.Entry entry : store(player.server).ownedBy(player.getUUID())) {
            CompanionEntity companion = live(entry);
            if (companion != null) {
                result.add(companion);
            }
        }
        result.sort((a, b) -> Double.compare(rank(a, player), rank(b, player)));
        return result;
    }

    private static double rank(CompanionEntity companion, ServerPlayer player) {
        return companion.level() == player.level() ? companion.distanceToSqr(player) : Double.MAX_VALUE;
    }

    public static int count(ServerPlayer player) {
        return store(player.server).ownedBy(player.getUUID()).size();
    }

    // ------------------------------------------------------------------ meeting

    /** Creates a brand-new companion for the player. */
    @Nullable
    public static CompanionEntity hire(ServerPlayer player, @Nullable String name) {
        if (count(player) >= Naparnik.MAX_COMPANIONS) {
            player.displayClientMessage(Component.translatable("naparnik.too_many", Naparnik.MAX_COMPANIONS), true);
            return null;
        }
        ServerLevel level = player.serverLevel();
        CompanionEntity companion = Naparnik.companionType.get().create(level);
        if (companion == null) {
            return null;
        }
        BlockPos spot = findSpot(level, player.blockPosition());
        if (spot == null) {
            spot = player.blockPosition();
        }
        companion.moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, player.getYRot() + 180.0F, 0.0F);
        int number = count(player);
        boolean hero = number < HEROES.length;
        companion.setSkin(hero ? number : player.getRandom().nextInt(CompanionEntity.SKINS));
        String ownName = hero ? HEROES[number] : NAMES[player.getRandom().nextInt(NAMES.length)];
        companion.setCustomName(Component.literal(name != null ? name : ownName));
        companion.setCustomNameVisible(true);
        companion.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(Items.STONE_SWORD));
        companion.storage().addItem(new ItemStack(Items.STONE_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.STONE_AXE));
        companion.storage().addItem(new ItemStack(Items.STONE_SHOVEL));
        companion.storage().addItem(new ItemStack(Items.BREAD, 16));
        companion.storage().addItem(new ItemStack(Items.TORCH, 32));
        level.addFreshEntity(companion);
        companion.adopt(player);
        return companion;
    }

    public static void onLogin(ServerPlayer player) {
        if (store(player.server).greet(player.getUUID())) {
            give(player, new ItemStack(Naparnik.contractItem.get()));
            give(player, new ItemStack(Naparnik.whistleItem.get()));
            player.sendSystemMessage(Component.translatable("naparnik.welcome"));
        }
    }

    public static void give(ServerPlayer player, ItemStack stack) {
        if (!player.getInventory().add(stack)) {
            player.drop(stack, false);
        }
    }

    // ------------------------------------------------------------------ staying together

    public static void tick(MinecraftServer server) {
        if (server.getTickCount() % 20 != 0) {
            return;
        }
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            if (player.tickCount < 60 || !player.isAlive() || player.isSpectator() || player.isPassenger()) {
                continue;
            }
            for (CompanionStore.Entry entry : store(server).ownedBy(player.getUUID())) {
                if (!entry.following) {
                    continue;
                }
                CompanionEntity companion = live(entry);
                if (companion == null || companion.level() != player.level()
                        || companion.distanceToSqr(player) > CATCH_UP_DISTANCE * CATCH_UP_DISTANCE) {
                    bring(player, entry, false);
                }
            }
        }
    }

    /** Calls every companion to the player, wherever they are. Returns how many came. */
    public static int callAll(ServerPlayer player) {
        int came = 0;
        for (CompanionStore.Entry entry : store(player.server).ownedBy(player.getUUID())) {
            CompanionEntity companion = bring(player, entry, true);
            if (companion != null) {
                if (companion.order() != Order.FOLLOW) {
                    companion.setOrder(Order.FOLLOW);
                }
                came++;
                if (came == 1) {
                    companion.say("called", 0);
                }
            }
        }
        return came;
    }

    /** Moves one companion to the player. Without {@code force} it waits until there is a proper place to stand. */
    @Nullable
    private static CompanionEntity bring(ServerPlayer player, CompanionStore.Entry entry, boolean force) {
        ServerLevel level = player.serverLevel();
        BlockPos spot = findSpot(level, player.blockPosition());
        if (spot == null) {
            if (!force) {
                return null;
            }
            spot = player.blockPosition();
        }
        CompanionEntity companion = live(entry);
        if (companion != null && companion.level() == level) {
            settle(companion, spot);
            return companion;
        }
        if (companion != null) {
            track(companion);
            companion.discard();
        }
        CompanionEntity copy = Naparnik.companionType.get().create(level);
        if (copy == null) {
            return null;
        }
        UUID freshId = copy.getUUID();
        copy.load(entry.snapshot.copy());
        copy.setUUID(freshId);
        copy.setGeneration(entry.generation + 1);
        copy.moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, player.getYRot(), 0.0F);
        copy.setDeltaMovement(0.0D, 0.0D, 0.0D);
        copy.fallDistance = 0.0F;
        if (!level.addFreshEntity(copy)) {
            return null;
        }
        track(copy);
        return copy;
    }

    private static void settle(CompanionEntity companion, BlockPos spot) {
        companion.stopRiding();
        companion.getNavigation().stop();
        companion.fallDistance = 0.0F;
        companion.setDeltaMovement(0.0D, 0.0D, 0.0D);
        companion.teleportTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D);
    }

    public static boolean teleportNear(CompanionEntity companion, Entity target) {
        return placeNear(companion, target.blockPosition());
    }

    public static boolean placeNear(CompanionEntity companion, BlockPos pos) {
        BlockPos spot = findSpot(companion.level(), pos);
        if (spot == null) {
            return false;
        }
        settle(companion, spot);
        return true;
    }

    /** He is stuck inside a block: move to the closest free place. */
    public static void unstick(CompanionEntity companion) {
        if (!placeNear(companion, companion.blockPosition()) && companion.owner() != null) {
            teleportNear(companion, companion.owner());
        }
    }

    /** Void, lava or deep water: back to the owner, or to the world spawn if the owner is away. */
    public static void rescue(CompanionEntity companion) {
        if (companion.owner() != null && !companion.owner().isInLava() && teleportNear(companion, companion.owner())) {
            return;
        }
        if (companion.getY() < companion.level().getMinBuildHeight()) {
            BlockPos spawn = companion.level().getSharedSpawnPos();
            companion.level().getChunk(spawn);
            BlockPos top = companion.level().getHeightmapPos(Heightmap.Types.MOTION_BLOCKING, spawn);
            settle(companion, top);
        } else {
            placeNear(companion, companion.blockPosition());
        }
    }

    /** A place to stand within a few blocks: solid floor and two free blocks. Prefers not to land on the player. */
    @Nullable
    public static BlockPos findSpot(Level level, BlockPos center) {
        BlockPos best = null;
        double bestScore = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-3, -3, -3), center.offset(3, 3, 3))) {
            if (!BlockSense.isFloor(level, pos.below()) || !BlockSense.isOpen(level, pos) || !BlockSense.isOpen(level, pos.above())) {
                continue;
            }
            double score = pos.distSqr(center);
            if (score < 2.0D) {
                score += 20.0D;
            }
            score += Math.abs(pos.getY() - center.getY()) * 4.0D;
            if (score < bestScore) {
                bestScore = score;
                best = pos.immutable();
            }
        }
        return best;
    }
}
