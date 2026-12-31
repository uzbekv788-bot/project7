package dev.naparnik.data;

import dev.naparnik.Naparnik;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;

/**
 * Keeps companions and owners together. A companion that is far away, in another dimension or in an unloaded chunk is
 * re-created next to the owner from its last snapshot; the generation number makes the stale copy delete itself.
 */
public final class Companions {
    private static final double CATCH_UP_DISTANCE = 64.0D;
    /** He walks this far to a portal the owner has gone through. */
    private static final double WAY_TO_PORTAL = 400.0D;
    /** The key in his snapshot that says which world he is in. */
    private static final String WORLD = "NaparnikWorld";
    /** Tries to wake him up in another world, one each second. */
    private static final int WAKE_UP_CALLS = 15;

    /** Companions currently in a loaded chunk, by companion id. */
    private static final Map<UUID, CompanionEntity> LIVE = new HashMap<>();

    /** Where the owners have walked lately, oldest first. */
    private static final Map<UUID, ArrayDeque<BlockPos>> FOOTSTEPS = new HashMap<>();
    /** When the owner last called: whoever calls twice does not want to wait. */
    private static final Map<UUID, Integer> CALLS = new HashMap<>();
    /** Players who have just come back to the game and are not greeted yet. */
    private static final Set<UUID> BACK = new HashSet<>();
    private static final Map<UUID, Integer> WAKING = new HashMap<>();
    /** Players who have died with their whistle and get it back. */
    private static final Set<UUID> WHISTLES = new HashSet<>();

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
        entry.following = (companion.order() == Order.FOLLOW || companion.order() == Order.LEAD || companion.order() == Order.GUIDE) && companion.lootSpot() == null;
        entry.snapshot = companion.saveWithoutId(new CompoundTag());
        entry.snapshot.putString(WORLD, Doors.name(companion.level()));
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
        FOOTSTEPS.clear();
        CALLS.clear();
        BACK.clear();
        WAKING.clear();
        WHISTLES.clear();
        Doors.forgetAll();
    }

    @Nullable
    private static CompanionEntity live(CompanionStore.Entry entry) {
        CompanionEntity companion = LIVE.get(entry.id);
        if (companion != null && (companion.isRemoved() || companion.generation() != entry.generation)) {
            LIVE.remove(entry.id);
            if (companion.generation() == entry.generation && companion.getRemovalReason() == Entity.RemovalReason.UNLOADED_TO_CHUNK) {
                track(companion); // the last thing he was given must not get lost
            }
            return null;
        }
        return companion;
    }

    /**
     * He holds on to the world around him himself, but only while he moves. If the next piece of it takes longer to load
     * than that lasts, he would stand there frozen for good.
     */
    public static void keepAwake() {
        for (CompanionEntity companion : List.copyOf(LIVE.values())) {
            if (!companion.isRemoved()) {
                companion.stayLoaded();
            }
        }
    }

    /** Whether any companion is hunting this one right now. */
    public static boolean isHunted(Mob mob) {
        for (CompanionEntity companion : LIVE.values()) {
            if (!companion.isRemoved() && companion.isAfter(mob)) {
                return true;
            }
        }
        return false;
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
        companion.setSkin(0);
        companion.setCustomName(Component.literal(name != null ? name : CompanionEntity.skinName(0)));
        companion.setCustomNameVisible(true);
        companion.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(Items.STONE_SWORD));
        companion.storage().addItem(new ItemStack(Items.STONE_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.STONE_AXE));
        companion.storage().addItem(new ItemStack(Items.STONE_SHOVEL));
        companion.storage().addItem(new ItemStack(Items.BREAD, 16));
        companion.storage().addItem(new ItemStack(Items.TORCH, 32));
        companion.storage().addItem(new ItemStack(Items.RED_BED));
        level.addFreshEntity(companion);
        companion.adopt(player);
        return companion;
    }

    public static void onLogin(ServerPlayer player) {
        if (store(player.server).greet(player.getUUID())) {
            give(player, new ItemStack(Naparnik.contractItem.get()));
            give(player, new ItemStack(Naparnik.whistleItem.get()));
            player.sendSystemMessage(Component.translatable("naparnik.welcome"));
        } else if (count(player) > 0) {
            BACK.add(player.getUUID());
        }
    }

    /** Whatever else is lost when they die, they can still call him. */
    public static void oweWhistle(ServerPlayer player) {
        WHISTLES.add(player.getUUID());
    }

    /** True once after the player has come back to the game. */
    public static boolean isBack(Player player) {
        return BACK.remove(player.getUUID());
    }

    public static void give(ServerPlayer player, ItemStack stack) {
        if (!player.getInventory().add(stack)) {
            player.drop(stack, false);
        }
    }

    /** Puts up to so many of his things into the owner's inventory. What does not fit stays with him. */
    public static int handOver(CompanionEntity companion, ServerPlayer owner, Predicate<ItemStack> filter, int limit) {
        int given = 0;
        for (int i = 0; i < companion.storage().getContainerSize() && given < limit; i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || !filter.test(stack)) {
                continue;
            }
            ItemStack part = companion.storage().removeItem(i, limit - given);
            int count = part.getCount();
            owner.getInventory().add(part);
            given += count - part.getCount();
            if (!part.isEmpty()) {
                companion.stash(part);
                break;
            }
        }
        return given;
    }

    // ------------------------------------------------------------------ staying together

    public static void rememberFootstep(Player player) {
        ArrayDeque<BlockPos> steps = FOOTSTEPS.computeIfAbsent(player.getUUID(), id -> new ArrayDeque<>());
        BlockPos pos = player.blockPosition();
        BlockPos last = steps.peekLast();
        if (last != null && last.distSqr(pos) > 400.0D) {
            steps.clear(); // teleported, or went through a portal
        } else if (last != null && last.distSqr(pos) < 4.0D || !player.onGround() && !player.isInWater()) {
            return;
        }
        steps.addLast(pos);
        if (steps.size() > 64) {
            steps.removeFirst();
        }
    }

    /** Where to go from here to follow the owner's footsteps, or null if they do not pass nearby. */
    @Nullable
    public static BlockPos nextFootstep(Player player, BlockPos from) {
        ArrayDeque<BlockPos> steps = FOOTSTEPS.get(player.getUUID());
        if (steps == null) {
            return null;
        }
        BlockPos next = null;
        int ahead = 0;
        for (BlockPos step : steps) {
            if (step.distSqr(from) < 16.0D) {
                next = step;
                ahead = 0;
            } else if (next != null && ++ahead <= 3) {
                next = step;
            }
        }
        return next;
    }

    /** A place on the owner's own trail a little way back, so that he comes running instead of popping up in front of them. */
    @Nullable
    private static BlockPos arrivalSpot(Player player) {
        ArrayDeque<BlockPos> steps = FOOTSTEPS.get(player.getUUID());
        if (steps != null) {
            Iterator<BlockPos> newestFirst = steps.descendingIterator();
            while (newestFirst.hasNext()) {
                BlockPos step = newestFirst.next();
                double distance = Math.sqrt(step.distSqr(player.blockPosition()));
                if (distance > 40.0D) {
                    break;
                }
                if (distance > 10.0D && !isInView(player, step)) {
                    BlockPos spot = findSpot(player.level(), step);
                    if (spot != null) {
                        return spot;
                    }
                }
            }
        }
        return findSpot(player.level(), player.blockPosition());
    }

    private static boolean isInView(Player player, BlockPos pos) {
        return Vec3.atCenterOf(pos).subtract(player.getEyePosition()).normalize().dot(player.getViewVector(1.0F)) > 0.3D;
    }

    /** The last resort when he cannot find or make a way to the owner. */
    public static void catchUp(CompanionEntity companion, Player owner) {
        BlockPos spot = arrivalSpot(owner);
        if (spot != null) {
            settle(companion, spot);
        }
    }

    public static void tick(MinecraftServer server) {
        if (server.getTickCount() % 5 == 0) {
            server.getPlayerList().getPlayers().forEach(Companions::watch);
        }
        if (server.getTickCount() % 40 == 0) {
            keepAwake();
        }
        if (server.getTickCount() % 20 != 0) {
            return;
        }
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            if (player.tickCount < 60 || !player.isAlive() || player.isSpectator() || player.isPassenger()) {
                continue;
            }
            stayTogether(player);
        }
    }

    public static void stayTogether(ServerPlayer player) {
        if (WHISTLES.remove(player.getUUID())) {
            give(player, new ItemStack(Naparnik.whistleItem.get()));
        }
        for (CompanionStore.Entry entry : store(player.server).ownedBy(player.getUUID())) {
            CompanionEntity companion = live(entry);
            boolean elsewhere = companion != null && companion.level() != player.level();
            if (elsewhere && companion.isAlive() && (companion.door() != null || (entry.following || companion.isDelivering()) && leaveFor(companion, player.serverLevel(), false))) {
                companion.keepAwake(); // on his way to the portal
            } else if (elsewhere && companion.isAlive() && companion.isDelivering() && !companion.isDowned()) {
                companion.keepAwake();
                bring(player, entry, false); // no portal he could walk to, and the owner is waiting for it
            } else if (elsewhere && companion.isWorking()) {
                companion.keepAwake(); // does what he has been told, and comes after them when he is done
            } else if (companion == null && Order.byId(entry.snapshot.getInt("Order")).isTrip()) {
                if (wake(player, entry)) {
                    continue;
                }
                bring(player, entry, false); // was in his mine when the game was closed: nobody would ever load him there again
            } else if (entry.following) {
                if (companion == null || companion.level() != player.level()
                        || companion.distanceToSqr(player) > CATCH_UP_DISTANCE * CATCH_UP_DISTANCE) {
                    bring(player, entry, false);
                }
            }
        }
    }

    /** Every few ticks: where the owner walks, and through which portals. */
    public static void watch(ServerPlayer player) {
        rememberFootstep(player);
        Doors.watch(player, store(player.server));
    }

    @Nullable
    public static ServerLevel world(MinecraftServer server, String name) {
        return Doors.level(server, name);
    }

    /** Sends him to the portal that leads there. False if he knows none, or if it is too far away. */
    public static boolean leaveFor(CompanionEntity companion, ServerLevel target, boolean goingBack) {
        UUID owner = companion.ownerId();
        if (owner == null || companion.isDowned() || companion.level().getServer() == null) {
            return false;
        }
        Doors doors = store(companion.level().getServer()).doors(owner);
        Doors.Door door = doors.find(companion.level(), companion.blockPosition(), target);
        if (door == null) {
            ServerPlayer player = companion.ownerAnywhere();
            door = doors.discover(companion.serverLevel(), companion.blockPosition(), target, player != null && player.level() == target ? player.blockPosition() : null);
        }
        if (door == null || !door.portal().closerThan(companion.blockPosition(), WAY_TO_PORTAL)) {
            return false;
        }
        companion.level().getChunk(door.portal());
        if (Doors.findPortal(companion.level(), door.portal()) == null) {
            doors.forget(door); // somebody has broken it
            return leaveFor(companion, target, goingBack);
        }
        companion.headFor(door, goingBack);
        return true;
    }

    /** He has walked into the portal and comes out on the other side. */
    public static void passThrough(CompanionEntity companion, Doors.Door door) {
        MinecraftServer server = companion.level().getServer();
        ServerLevel target = door.target(server);
        CompanionStore.Entry entry = store(server).get(companion.companionId());
        if (target == null || entry == null) {
            companion.headFor(null, false);
            return;
        }
        ServerLevel here = companion.serverLevel();
        here.playSound(null, companion.blockPosition(), SoundEvents.PORTAL_TRAVEL, SoundSource.NEUTRAL, 0.2F, 1.2F);
        here.sendParticles(ParticleTypes.PORTAL, companion.getX(), companion.getY() + 1.0D, companion.getZ(), 40, 0.4D, 0.8D, 0.4D, 0.2D);
        target.getChunk(door.exit());
        BlockPos spot = findSpot(target, door.exit());
        CompanionEntity copy = move(companion, entry, target, spot == null ? door.exit() : spot);
        if (copy != null) {
            target.sendParticles(ParticleTypes.PORTAL, copy.getX(), copy.getY() + 1.0D, copy.getZ(), 40, 0.4D, 0.8D, 0.4D, 0.2D);
            copy.keepAwake();
            copy.arrive(here);
        }
    }

    /** Nobody has loaded the place where he works in the other world since the game was closed. False if he does not wake up. */
    private static boolean wake(ServerPlayer player, CompanionStore.Entry entry) {
        ServerLevel level = Doors.level(player.server, entry.snapshot.getString(WORLD));
        ListTag pos = entry.snapshot.getList("Pos", Tag.TAG_DOUBLE);
        if (level == null || level == player.level() || pos.size() < 3 || WAKING.merge(entry.id, 1, Integer::sum) > WAKE_UP_CALLS) {
            return false;
        }
        CompanionEntity.keepLoaded(level, new ChunkPos(BlockPos.containing(pos.getDouble(0), pos.getDouble(1), pos.getDouble(2))));
        return true;
    }

    /** Calls every companion to the player: he runs if he is near, a second call brings him at once. Returns how many came. */
    public static int callAll(ServerPlayer player) {
        int came = 0;
        int now = player.server.getTickCount();
        Integer lastCall = CALLS.put(player.getUUID(), now);
        boolean hurry = lastCall != null && now - lastCall < 300;
        for (CompanionStore.Entry entry : store(player.server).ownedBy(player.getUUID())) {
            CompanionEntity near = live(entry);
            boolean onFoot = !hurry && near != null && !near.isDowned() && near.level() == player.level() && near.distanceTo(player) < 48.0F;
            if (!hurry && near != null && near.level() != player.level() && near.isAlive()) {
                near.wakeUp();
                near.breakOff();
                if (leaveFor(near, player.serverLevel(), false)) {
                    near.keepAwake();
                    near.say("through_portal", 0);
                    came++;
                    continue;
                }
            }
            CompanionEntity companion = onFoot ? near : bring(player, entry, true);
            if (companion != null) {
                companion.wakeUp();
                if (companion.order() != Order.FOLLOW) {
                    companion.breakOff();
                }
                came++;
                if (came == 1) {
                    companion.say("called", 0);
                    companion.wit().answer(companion.wit().turn(Voice.HI, Voice.FINDABLE, Voice.DISTRACTED));
                }
            }
        }
        return came;
    }

    /** Moves one companion to the player. Without {@code force} it waits until there is a proper place to stand. */
    @Nullable
    private static CompanionEntity bring(ServerPlayer player, CompanionStore.Entry entry, boolean force) {
        ServerLevel level = player.serverLevel();
        BlockPos spot = force ? findSpot(level, player.blockPosition()) : arrivalSpot(player);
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
        Doors.Door door = companion == null ? null : store(player.server).doors(player.getUUID()).find(companion.level(), companion.blockPosition(), level);
        if (door != null && door.exit().closerThan(player.blockPosition(), 48.0D)) { // no portal within reach for him, but he should still come out of the right one
            BlockPos beside = findSpot(level, door.exit());
            spot = beside == null ? spot : beside;
        }
        return move(companion, entry, level, spot);
    }

    /** Moves him to a place in any world. */
    @Nullable
    public static CompanionEntity putInto(CompanionEntity companion, ServerLevel level, BlockPos spot) {
        track(companion);
        return move(companion, store(level.getServer()).get(companion.companionId()), level, spot);
    }

    /** Everything he is and has, in another world. */
    @Nullable
    private static CompanionEntity move(@Nullable CompanionEntity companion, CompanionStore.Entry entry, ServerLevel level, BlockPos spot) {
        WAKING.remove(entry.id);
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
        copy.moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, companion == null ? 0.0F : companion.getYRot(), 0.0F);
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
