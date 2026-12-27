package dev.kratos.data;

import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Every player has one Kratos. What he has become is remembered here, so he can be called from any place and any world. */
public final class KratosStore extends SavedData {
    private static final Map<UUID, KratosEntity> LIVE = new HashMap<>();

    private static final class Entry {
        private int generation;
        private CompoundTag snapshot = new CompoundTag();
    }

    private final Map<UUID, Entry> entries = new HashMap<>();

    private static KratosStore of(MinecraftServer server) {
        return server.overworld().getDataStorage().computeIfAbsent(KratosStore::load, KratosStore::new, KratosMod.ID);
    }

    private static KratosStore load(CompoundTag tag) {
        KratosStore store = new KratosStore();
        for (Tag each : tag.getList("Entries", Tag.TAG_COMPOUND)) {
            CompoundTag one = (CompoundTag) each;
            Entry entry = new Entry();
            entry.generation = one.getInt("Generation");
            entry.snapshot = one.getCompound("Snapshot");
            store.entries.put(one.getUUID("Owner"), entry);
        }
        return store;
    }

    @Override
    public CompoundTag save(CompoundTag tag) {
        ListTag list = new ListTag();
        entries.forEach((owner, entry) -> {
            CompoundTag one = new CompoundTag();
            one.putUUID("Owner", owner);
            one.putInt("Generation", entry.generation);
            one.put("Snapshot", entry.snapshot);
            list.add(one);
        });
        tag.put("Entries", list);
        return tag;
    }

    public static void forgetAll() {
        LIVE.clear();
    }

    /** Writes down how he is, every now and then and when he leaves the loaded world. */
    public static void track(KratosEntity kratos) {
        UUID owner = kratos.getOwnerUUID();
        MinecraftServer server = kratos.level().getServer();
        if (owner == null || server == null) {
            return;
        }
        if (!kratos.isRemoved()) {
            LIVE.put(owner, kratos);
        }
        KratosStore store = of(server);
        Entry entry = store.entries.computeIfAbsent(owner, id -> new Entry());
        entry.generation = kratos.generation();
        entry.snapshot = kratos.saveWithoutId(new CompoundTag());
        entry.snapshot.remove("Passengers"); // whoever he has in his hands stays out of it
        store.setDirty();
    }

    public static boolean isOutdated(KratosEntity kratos) {
        UUID owner = kratos.getOwnerUUID();
        MinecraftServer server = kratos.level().getServer();
        Entry entry = owner == null || server == null ? null : of(server).entries.get(owner);
        return entry != null && entry.generation > kratos.generation();
    }

    /** He was removed by a command. */
    public static void forget(KratosEntity kratos) {
        UUID owner = kratos.getOwnerUUID();
        if (owner != null && kratos.level().getServer() != null) {
            LIVE.remove(owner);
            KratosStore store = of(kratos.level().getServer());
            store.entries.remove(owner);
            store.setDirty();
        }
    }

    @Nullable
    public static KratosEntity live(ServerPlayer owner) {
        KratosEntity kratos = LIVE.get(owner.getUUID());
        return kratos == null || kratos.isRemoved() || isOutdated(kratos) ? null : kratos;
    }

    /** He comes running if he is near, and steps out of the fire beside the owner if he is not. */
    public static KratosEntity call(ServerPlayer owner) {
        KratosEntity kratos = live(owner);
        if (kratos != null && kratos.level() == owner.level() && kratos.distanceTo(owner) < 28.0F) {
            kratos.order(false);
            return kratos;
        }
        return step(owner);
    }

    /** Through the fire, right beside the owner, however near he is: he has got stuck, or it is too far to walk. */
    public static KratosEntity step(ServerPlayer owner) {
        return step(owner, null);
    }

    /** Whether he has ever come to him. */
    public static boolean knows(ServerPlayer owner) {
        Entry entry = of(owner.serverLevel().getServer()).entries.get(owner.getUUID());
        return entry != null && !entry.snapshot.isEmpty();
    }

    /** Down there, out of the sky, looking that way. */
    public static KratosEntity fall(ServerPlayer owner, ServerLevel level, Vec3 spot, double high, int ticks, float yaw, boolean great) {
        KratosEntity kratos = step(owner, spot.add(0.0D, high, 0.0D)); // up there from the first moment
        kratos.moveTo(spot.x, spot.y + high, spot.z, yaw, 0.0F);
        kratos.yBodyRot = yaw;
        kratos.setYHeadRot(yaw);
        if (great) {
            kratos.refresh();
        }
        kratos.fall(spot.y, ticks, great);
        track(kratos);
        return kratos;
    }

    /** Where he would stand beside his owner. */
    public static Vec3 spotNear(ServerPlayer owner) {
        return spotNear(owner, KratosMod.KRATOS.get().create(owner.serverLevel()));
    }

    /** He goes wherever his owner goes, into another world as well, unless he has been told to stay. */
    public static void follow(ServerPlayer owner) {
        if (!owner.isAlive() || owner.isSpectator() || !owner.onGround() || dev.kratos.rite.Rite.isCalling(owner)) {
            return;
        }
        KratosEntity kratos = live(owner);
        if (kratos != null && kratos.level() != owner.level() && !kratos.isStaying() && !kratos.isFalling()) {
            step(owner);
        }
    }

    /** Exactly there, and as good as new. */
    public static KratosEntity place(ServerPlayer owner, @Nullable Vec3 spot) {
        KratosEntity kratos = step(owner, spot);
        kratos.refresh();
        track(kratos);
        return kratos;
    }

    private static KratosEntity step(ServerPlayer owner, @Nullable Vec3 where) {
        KratosEntity kratos = live(owner);
        MinecraftServer server = owner.serverLevel().getServer();
        KratosStore store = of(server);
        if (kratos != null) {
            track(kratos); // the latest state goes along
        }
        Entry entry = store.entries.computeIfAbsent(owner.getUUID(), id -> new Entry());
        boolean known = !entry.snapshot.isEmpty();
        entry.generation++;
        if (kratos != null) {
            kratos.leave();
        }
        ServerLevel level = owner.serverLevel();
        KratosEntity fresh = KratosMod.KRATOS.get().create(level);
        if (known) {
            CompoundTag state = entry.snapshot.copy();
            state.remove("UUID");
            fresh.load(state);
        }
        fresh.setGeneration(entry.generation);
        fresh.tame(owner);
        Vec3 spot = where != null ? where : spotNear(owner, fresh);
        fresh.moveTo(spot.x, spot.y, spot.z, owner.getYRot() + 180.0F, 0.0F);
        fresh.setDeltaMovement(Vec3.ZERO);
        fresh.order(false);
        level.addFreshEntity(fresh);
        if (where == null) {
            fresh.arrive(!known);
        }
        track(fresh);
        return fresh;
    }

    private static Vec3 spotNear(ServerPlayer owner, KratosEntity kratos) {
        Vec3 look = Vec3.directionFromRotation(0.0F, owner.getYRot());
        for (double far = 3.0D; far >= 1.0D; far -= 1.0D) {
            for (int turn = 0; turn < 8; turn++) {
                Vec3 way = look.yRot((float) (Math.PI / 4.0D * (turn % 2 == 0 ? turn / 2 : -(turn + 1) / 2)));
                BlockPos base = BlockPos.containing(owner.position().add(way.scale(far)));
                for (int up = 1; up >= -2; up--) {
                    BlockPos pos = base.above(up);
                    Vec3 spot = Vec3.atBottomCenterOf(pos);
                    if (owner.level().getBlockState(pos.below()).isFaceSturdy(owner.level(), pos.below(), net.minecraft.core.Direction.UP)
                            && owner.level().noCollision(kratos, kratos.getDimensions(kratos.getPose()).makeBoundingBox(spot))) {
                        return spot;
                    }
                }
            }
        }
        return owner.position();
    }
}
