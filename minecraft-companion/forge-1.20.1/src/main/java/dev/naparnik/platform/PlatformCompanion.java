package dev.naparnik.platform;

import dev.naparnik.entity.Order;
import dev.naparnik.entity.Stance;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.EntityDimensions;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraftforge.common.capabilities.Capability;
import net.minecraftforge.common.capabilities.ForgeCapabilities;
import net.minecraftforge.common.util.LazyOptional;
import net.minecraftforge.items.IItemHandler;
import net.minecraftforge.items.wrapper.InvWrapper;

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
    private static final EntityDataAccessor<Boolean> CALLING = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Optional<BlockPos>> HOME = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.OPTIONAL_BLOCK_POS);
    private static final EntityDataAccessor<String> ORE_LIST = SynchedEntityData.defineId(PlatformCompanion.class, EntityDataSerializers.STRING);

    @Nullable
    private LazyOptional<IItemHandler> bag;

    protected PlatformCompanion(EntityType<? extends PlatformCompanion> type, Level level) {
        super(type, level);
    }

    @Override
    protected void defineSynchedData() {
        super.defineSynchedData();
        entityData.define(OWNER, Optional.empty());
        entityData.define(ORDER, 0);
        entityData.define(STANCE, 0);
        entityData.define(SKIN, 0);
        entityData.define(LEVEL, 1);
        entityData.define(DOWNED, false);
        entityData.define(AIMING, false);
        entityData.define(PICK_UP, true);
        entityData.define(TORCHES, true);
        entityData.define(SHOUTS, true);
        entityData.define(CALLING, false);
        entityData.define(HOME, Optional.empty());
        entityData.define(ORE_LIST, "");
    }

    @Override
    protected float getStandingEyeHeight(Pose pose, EntityDimensions size) {
        return pose == Pose.SLEEPING ? 0.2F : pose == Pose.SWIMMING ? 0.4F : 1.62F;
    }

    @Override
    public double getMyRidingOffset() {
        return -0.35D;
    }

    @Override
    public boolean canBeLeashed(Player player) {
        return false;
    }

    /** Nor does the portal of the End take him along by itself. */
    @Override
    public boolean canChangeDimensions() {
        return false;
    }

    public abstract SimpleContainer storage();

    /** Lets other mods see the bag; this is where TaCZ looks for ammunition. */
    @Override
    public <T> LazyOptional<T> getCapability(Capability<T> capability, @Nullable Direction side) {
        if (capability == ForgeCapabilities.ITEM_HANDLER && isAlive()) {
            if (bag == null) {
                bag = LazyOptional.of(() -> new InvWrapper(storage()));
            }
            return bag.cast();
        }
        return super.getCapability(capability, side);
    }

    @Override
    public void invalidateCaps() {
        super.invalidateCaps();
        if (bag != null) {
            bag.invalidate();
            bag = null;
        }
    }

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

    /** He is waiting for the owner to find him. */
    public boolean isCalling() {
        return entityData.get(CALLING);
    }

    protected void setCalling(boolean value) {
        entityData.set(CALLING, value);
    }

    /** The ore list as text, see OreList. */
    public String oreListText() {
        return entityData.get(ORE_LIST);
    }

    protected void setOreListText(String text) {
        entityData.set(ORE_LIST, text);
    }

    /** Home, if it is in this dimension; known to the client as well. */
    @Nullable
    public BlockPos syncedHome() {
        return entityData.get(HOME).orElse(null);
    }

    protected void syncHome(@Nullable BlockPos pos) {
        entityData.set(HOME, Optional.ofNullable(pos));
    }

    /** Whether he calls the owner out loud when he finds something. */
    public boolean shouts() {
        return entityData.get(SHOUTS);
    }

    public void setShouts(boolean value) {
        entityData.set(SHOUTS, value);
    }

    /** As flat as a swimming player, or he would not fit through a gap one block high. */
    @Override
    public EntityDimensions getDimensions(Pose pose) {
        return pose == Pose.SWIMMING ? EntityDimensions.scalable(0.6F, 0.6F) : super.getDimensions(pose);
    }
}
