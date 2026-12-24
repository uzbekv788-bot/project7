package dev.naparnik.platform;

import dev.naparnik.entity.Order;
import dev.naparnik.entity.Stance;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.Optional;
import java.util.UUID;

/** Synced state plus the few overrides whose signatures changed between game versions. */
public abstract class PlatformCompanion extends PathfinderMob {
    private static final EntityDataAccessor<Optional<UUID>> OWNER = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.OPTIONAL_UUID);
    private static final EntityDataAccessor<Integer> ORDER = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> STANCE = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> SKIN = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> LEVEL = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Boolean> DOWNED = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> AIMING = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> PICK_UP = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> TORCHES = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> SHOUTS = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);

    protected PlatformCompanion(EntityType<? extends PlatformCompanion> type, Level level) {
        super(type, level);
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        super.defineSynchedData(builder);
        builder.define(OWNER, Optional.empty());
        builder.define(ORDER, 0);
        builder.define(STANCE, 0);
        builder.define(SKIN, 0);
        builder.define(LEVEL, 1);
        builder.define(DOWNED, false);
        builder.define(AIMING, false);
        builder.define(PICK_UP, true);
        builder.define(TORCHES, true);
        builder.define(SHOUTS, true);
    }

    @Override
    public boolean canBeLeashed() {
        return false;
    }

    public abstract SimpleContainer storage();

    @Nullable
    public UUID ownerId() {
        return entityData.get(OWNER).orElse(null);
    }

    protected void setOwnerId(@Nullable UUID id) {
        entityData.set(OWNER, Optional.ofNullable(id));
    }

    public Order order() {
        return Order.byId(entityData.get(ORDER));
    }

    protected void setOrderRaw(Order order) {
        entityData.set(ORDER, order.ordinal());
    }

    public Stance stance() {
        return Stance.byId(entityData.get(STANCE));
    }

    public void setStance(Stance stance) {
        entityData.set(STANCE, stance.ordinal());
    }

    public int skin() {
        return entityData.get(SKIN);
    }

    public void setSkin(int skin) {
        entityData.set(SKIN, skin);
    }

    public int companionLevel() {
        return entityData.get(LEVEL);
    }

    protected void setCompanionLevel(int level) {
        entityData.set(LEVEL, level);
    }

    public boolean isDowned() {
        return entityData.get(DOWNED);
    }

    protected void setDowned(boolean downed) {
        entityData.set(DOWNED, downed);
    }

    public boolean isAiming() {
        return entityData.get(AIMING);
    }

    public void setAiming(boolean aiming) {
        entityData.set(AIMING, aiming);
    }

    public boolean picksUpItems() {
        return entityData.get(PICK_UP);
    }

    public void setPicksUpItems(boolean value) {
        entityData.set(PICK_UP, value);
    }

    public boolean placesTorches() {
        return entityData.get(TORCHES);
    }

    public void setPlacesTorches(boolean value) {
        entityData.set(TORCHES, value);
    }

    /** Whether he calls the owner out loud when he finds something. */
    public boolean shouts() {
        return entityData.get(SHOUTS);
    }

    public void setShouts(boolean value) {
        entityData.set(SHOUTS, value);
    }
}
