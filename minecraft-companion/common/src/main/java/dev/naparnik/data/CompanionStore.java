package dev.naparnik.data;

import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** World-wide memory of all companions, including a full copy of each so that none of them can ever get lost. */
public final class CompanionStore {
    public static final class Entry {
        final UUID id;
        UUID owner;
        int generation;
        boolean following;
        CompoundTag snapshot = new CompoundTag();

        Entry(UUID id) {
            this.id = id;
        }
    }

    private final Map<UUID, Entry> entries = new LinkedHashMap<>();
    private final Set<UUID> greeted = new HashSet<>();
    private final Map<UUID, Doors> doors = new LinkedHashMap<>();
    private final Runnable onChange;

    public CompanionStore(Runnable onChange) {
        this.onChange = onChange;
    }

    Entry get(UUID id) {
        return entries.get(id);
    }

    Entry getOrCreate(UUID id) {
        return entries.computeIfAbsent(id, Entry::new);
    }

    void remove(UUID id) {
        entries.remove(id);
        changed();
    }

    List<Entry> ownedBy(UUID owner) {
        List<Entry> result = new ArrayList<>();
        for (Entry entry : entries.values()) {
            if (owner.equals(entry.owner)) {
                result.add(entry);
            }
        }
        return result;
    }

    Doors doors(UUID owner) {
        return doors.computeIfAbsent(owner, id -> new Doors());
    }

    /** Remembers that the player already got the starter gift. Returns false if they had it before. */
    boolean greet(UUID player) {
        boolean first = greeted.add(player);
        if (first) {
            changed();
        }
        return first;
    }

    void changed() {
        onChange.run();
    }

    public void load(CompoundTag tag) {
        ListTag list = tag.getList("Companions", Tag.TAG_COMPOUND);
        for (int i = 0; i < list.size(); i++) {
            CompoundTag saved = list.getCompound(i);
            Entry entry = getOrCreate(saved.getUUID("Id"));
            entry.owner = saved.getUUID("Owner");
            entry.generation = saved.getInt("Generation");
            entry.following = saved.getBoolean("Following");
            entry.snapshot = saved.getCompound("Snapshot");
        }
        ListTag portals = tag.getList("Portals", Tag.TAG_COMPOUND);
        for (int i = 0; i < portals.size(); i++) {
            doors.put(portals.getCompound(i).getUUID("Owner"), Doors.load(portals.getCompound(i).getList("Doors", Tag.TAG_COMPOUND)));
        }
        ListTag players = tag.getList("Greeted", Tag.TAG_COMPOUND);
        for (int i = 0; i < players.size(); i++) {
            greeted.add(players.getCompound(i).getUUID("Id"));
        }
    }

    public CompoundTag save(CompoundTag tag) {
        ListTag list = new ListTag();
        for (Entry entry : entries.values()) {
            CompoundTag saved = new CompoundTag();
            saved.putUUID("Id", entry.id);
            saved.putUUID("Owner", entry.owner);
            saved.putInt("Generation", entry.generation);
            saved.putBoolean("Following", entry.following);
            saved.put("Snapshot", entry.snapshot);
            list.add(saved);
        }
        tag.put("Companions", list);
        ListTag players = new ListTag();
        for (UUID id : greeted) {
            CompoundTag saved = new CompoundTag();
            saved.putUUID("Id", id);
            players.add(saved);
        }
        tag.put("Greeted", players);
        ListTag portals = new ListTag();
        doors.forEach((owner, known) -> {
            CompoundTag saved = new CompoundTag();
            saved.putUUID("Owner", owner);
            saved.put("Doors", known.save());
            portals.add(saved);
        });
        tag.put("Portals", portals);
        return tag;
    }
}
