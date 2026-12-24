package dev.naparnik.data;

import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The portals an owner has walked through. He uses the same ones, so that he comes after them on his own feet. */
public final class Doors {
    private static final int KNOWN = 12;

    /** One way through a portal: where it stands, and where one comes out. */
    public record Door(String from, BlockPos portal, String to, BlockPos exit) {
        public boolean leadsFrom(Level level) {
            return from.equals(name(level));
        }

        @Nullable
        public ServerLevel target(MinecraftServer server) {
            return level(server, to);
        }
    }

    private record Seen(int entity, String dimension, BlockPos pos) {
    }

    private static final Map<UUID, Seen> LAST = new HashMap<>();

    private final List<Door> doors = new ArrayList<>();

    static String name(Level level) {
        return level.dimension().location().toString();
    }

    @Nullable
    static ServerLevel level(MinecraftServer server, String name) {
        ResourceLocation id = ResourceLocation.tryParse(name);
        return id == null ? null : server.getLevel(ResourceKey.create(Registries.DIMENSION, id));
    }

    static void forgetAll() {
        LAST.clear();
    }

    /** Called often enough to know where the owner stood just before they went through. */
    static void watch(ServerPlayer player, CompanionStore store) {
        String now = name(player.level());
        Seen last = LAST.put(player.getUUID(), new Seen(player.getId(), now, player.blockPosition()));
        if (last == null || last.entity != player.getId() || last.dimension.equals(now)) { // whoever dies and wakes up elsewhere has a new body
            return;
        }
        ServerLevel before = level(player.server, last.dimension);
        BlockPos portal = before == null ? null : findPortal(before, last.pos);
        if (portal == null) {
            return; // brought there by a command
        }
        BlockPos exit = player.blockPosition();
        store.doors(player.getUUID()).add(new Door(last.dimension, portal, now, exit));
        BlockPos back = findPortal(player.serverLevel(), exit);
        if (back != null) {
            store.doors(player.getUUID()).add(new Door(now, back, last.dimension, last.pos));
        }
        store.changed();
    }

    private void add(Door door) {
        doors.removeIf(old -> old.from.equals(door.from) && old.to.equals(door.to) && old.portal.closerThan(door.portal, 8.0D));
        doors.add(door);
        if (doors.size() > KNOWN) {
            doors.remove(0);
        }
    }

    /** The nearest way from here to there. */
    @Nullable
    Door find(Level from, BlockPos pos, Level to) {
        Door best = null;
        for (Door door : doors) {
            if (door.leadsFrom(from) && door.to.equals(name(to)) && (best == null || door.portal.distSqr(pos) < best.portal.distSqr(pos))) {
                best = door;
            }
        }
        return best;
    }

    void forget(Door door) {
        doors.remove(door);
    }

    /** The lowest block of a portal right beside this place. */
    @Nullable
    public static BlockPos findPortal(Level level, BlockPos near) {
        BlockPos best = null;
        for (BlockPos pos : BlockPos.betweenClosed(near.offset(-3, -3, -3), near.offset(3, 3, 3))) {
            if (isPortal(level.getBlockState(pos).getBlock()) && (best == null || pos.distSqr(near) + pos.getY() < best.distSqr(near) + best.getY())) {
                best = pos.immutable();
            }
        }
        while (best != null && isPortal(level.getBlockState(best.below()).getBlock())) {
            best = best.below();
        }
        return best;
    }

    private static boolean isPortal(Block block) {
        return block == Blocks.NETHER_PORTAL || block == Blocks.END_PORTAL || block == Blocks.END_GATEWAY || block.getDescriptionId().endsWith("_portal");
    }

    // ------------------------------------------------------------------ saving

    ListTag save() {
        ListTag list = new ListTag();
        for (Door door : doors) {
            CompoundTag tag = new CompoundTag();
            tag.putString("From", door.from);
            tag.putLong("Portal", door.portal.asLong());
            tag.putString("To", door.to);
            tag.putLong("Exit", door.exit.asLong());
            list.add(tag);
        }
        return list;
    }

    static Doors load(ListTag list) {
        Doors result = new Doors();
        for (Tag entry : list) {
            if (entry instanceof CompoundTag tag) {
                result.doors.add(new Door(tag.getString("From"), BlockPos.of(tag.getLong("Portal")), tag.getString("To"), BlockPos.of(tag.getLong("Exit"))));
            }
        }
        return result;
    }
}
