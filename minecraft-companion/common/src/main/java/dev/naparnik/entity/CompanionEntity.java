package dev.naparnik.entity;

import dev.naparnik.Naparnik;
import dev.naparnik.data.Companions;
import dev.naparnik.job.Blueprint;
import dev.naparnik.job.HelpKind;
import dev.naparnik.job.OreKind;
import dev.naparnik.job.OreList;
import dev.naparnik.platform.Compat;
import dev.naparnik.platform.PlatformCompanion;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ItemParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.game.ClientboundSoundPacket;
import net.minecraft.network.protocol.game.ClientboundStopSoundPacket;
import net.minecraft.server.level.TicketType;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageTypes;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.OpenDoorGoal;
import net.minecraft.world.entity.ai.navigation.GroundPathNavigation;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.Blaze;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.vehicle.Boat;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ShieldItem;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Block;

import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The companion himself: state, survival, inventory and speech. Behaviour lives in goals and jobs. */
public class CompanionEntity extends PlatformCompanion {
    public static final int STORAGE_SIZE = 45;
    private static final TicketType<ChunkPos> FAR_AWAY = TicketType.create("naparnik_prospector", Comparator.comparingLong(ChunkPos::toLong), 200);
    /** Names that come with the looks; the first three are Patrick Jane, Dexter Morgan and Sherlock Holmes. */
    private static final String[] SKIN_NAMES = {"Патрик", "Декстер", "Шерлок", "Лёха", "Макс", "Саня", "Тимур"};
    public static final int SKINS = SKIN_NAMES.length;
    public static final int MAX_LEVEL = 20;
    private static final int DOWNED_TICKS = 400;
    private static final int XP_PER_LEVEL = 60;

    private final SimpleContainer storage = new SimpleContainer(STORAGE_SIZE);
    private final Trailblazer trailblazer = new Trailblazer(this);
    private final LavaGuard lava = new LavaGuard(this);
    private final NetherCare netherCare = new NetherCare(this);
    private final OwnerRescue rescue = new OwnerRescue(this);
    private final Mimic mimic = new Mimic(this);
    private final Advice advice = new Advice(this);
    private int turned;
    /** Whom he is after for the list, as if he had been told to. */
    @Nullable
    private Order hunting;
    /** Powder is still missing on the list: he sets out for it when it gets dark. */
    private boolean waitingForNight;
    /** What the owner has pointed at. */
    private final java.util.ArrayDeque<BlockPos> marks = new java.util.ArrayDeque<>();
    /** What he was doing when the owner pointed at something. */
    @Nullable
    private Runnable afterMarks;
    /** Where he is leading the owner. */
    @Nullable
    private dev.naparnik.job.Place place;
    @Nullable
    private BlockPos destination;
    @Nullable
    private dev.naparnik.job.Quarry quarry;
    /** The portal he is walking to. */
    @Nullable
    private dev.naparnik.data.Doors.Door door;
    private boolean goingBack;
    /** What he has got for the owner, who is in another world. */
    private final java.util.Map<Item, Integer> parcel = new java.util.LinkedHashMap<>();
    private boolean delivering;
    /** The owner has called him back before he was done. */
    private boolean brokenOff;
    /** Set while the superclass is still being built: no initial value here. */
    private WorkGoal work;
    /** The world to go on working in once he has delivered it. */
    private String workplace = "";
    /** What he wants to do there. */
    @Nullable
    private Order purpose;
    private final Hands hands = new Hands(this);
    private final GunHandler gun = new GunHandler(this);
    private final Scout scout = new Scout(this);
    private final Care care = new Care(this);
    private final Wit wit = new Wit(this);
    /** A call that has to wait until he has finished his sentence. */
    @Nullable
    private Voice nextShout;
    private final Beds beds = new Beds(this);
    private final TargetPicker targets = new TargetPicker(this);
    private final HomeTrail trail = new HomeTrail(this);
    private final Map<String, Integer> speechCooldown = new HashMap<>();

    /** Stable identity: the entity UUID changes when he is re-created near the owner, this one does not. */
    private UUID companionId = UUID.randomUUID();
    /** Bumped on every re-creation, so an outdated copy left in an unloaded chunk removes itself. */
    private int generation;
    private int xp;
    private int downedTicks;
    private int restTicks;
    private int eatCooldown;
    private boolean snapshotSuppressed;
    @Nullable
    private ChunkPos loadedAround;

    @Nullable
    private BlockPos home;
    @Nullable
    private String homeDimension;
    private Order resumeOrder = Order.FOLLOW;
    private BlockPos anchor = BlockPos.ZERO;
    private Direction workDirection = Direction.NORTH;
    private int targetY = Integer.MIN_VALUE;
    @Nullable
    private Blueprint blueprint;
    /** The list in the menu. */
    private OreList wishes = new OreList();
    /** What he is out for: that list, one kind of ore, or null if anything will do. */
    @Nullable
    private OreList errand;

    @Nullable
    private HelpKind helpKind;
    private int helpUntil;
    private int ownerMinesUntil;
    /** Whom the owner is attacking. */
    @Nullable
    private LivingEntity orderedTarget;
    private boolean napping;
    private boolean exploring;
    private int quietUntil;
    /** The last thing he said out loud was a line, not a call. */
    private boolean saidLine;
    @Nullable
    private Voice saying;
    private int lastToolUse = -1000;
    private int callingSince;
    /** How far away the owner has been during the call. */
    private float ownerFarthest;
    private int callingUntil;
    /** He was sent to dig, but the owner has gone deeper into the mine: catch up first, then dig on over there. */
    private boolean catchingUp;
    private int leftBehind;
    /** Bumped whenever the current job has to start afresh. */
    private int jobRevision;
    @Nullable
    private BlockPos ownerSpot;
    private int ownerSpotSince;
    /** Where the owner has died and dropped everything. */
    @Nullable
    private BlockPos lootSpot;
    private int lootUntil;
    private final List<ItemStack> ownersThings = new ArrayList<>();
    /** Where he is heading during a running jump, when the path has no say. */
    @Nullable
    private Vec3 steering;
    private static int stumbles;
    /** The height he is diving or rising to on his way out of the water. Null if he may stay at the surface. */
    @Nullable
    private Double swimTo;
    private int lastSwim = -1000;

    public CompanionEntity(EntityType<? extends CompanionEntity> type, Level level) {
        super(type, level);
        moveControl = new Steering(this);
        lookControl = new Eyes(this);
        setPersistenceRequired();
        setCanPickUpLoot(false);
        for (EquipmentSlot slot : EquipmentSlot.values()) {
            setDropChance(slot, 0.0F); // dropEquipment() hands everything over in one go instead
        }
        if (getNavigation() instanceof GroundPathNavigation ground) {
            ground.setCanOpenDoors(true);
            ground.setCanFloat(true);
        }
        Compat.likeWater(this);
        storage.addListener(c -> gun.onInventoryChanged());
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Mob.createMobAttributes()
                .add(Attributes.MAX_HEALTH, 24.0D)
                .add(Attributes.MOVEMENT_SPEED, 0.33D)
                .add(Attributes.ATTACK_DAMAGE, 2.0D)
                .add(Attributes.ARMOR, 2.0D)
                .add(Attributes.FOLLOW_RANGE, 48.0D)
                .add(Attributes.KNOCKBACK_RESISTANCE, 0.2D);
    }

    @Override
    protected void registerGoals() {
        goalSelector.addGoal(0, new SwimGoal(this));
        goalSelector.addGoal(1, new OpenDoorGoal(this, true));
        goalSelector.addGoal(1, new LeaveWaterGoal(this));
        goalSelector.addGoal(2, new CombatGoal(this));
        goalSelector.addGoal(2, new NapGoal(this));
        goalSelector.addGoal(3, new PortalGoal(this));
        goalSelector.addGoal(3, new SaveLootGoal(this));
        goalSelector.addGoal(3, new CallOwnerGoal(this));
        goalSelector.addGoal(4, new PickupGoal(this));
        goalSelector.addGoal(5, new LeadHomeGoal(this));
        work = new WorkGoal(this);
        goalSelector.addGoal(5, work);
        goalSelector.addGoal(6, new FollowOwnerGoal(this));
        goalSelector.addGoal(7, new ExploreGoal(this));
        goalSelector.addGoal(8, new FidgetGoal(this));
        goalSelector.addGoal(9, new GazeGoal(this));
    }

    // ------------------------------------------------------------------ accessors

    public SimpleContainer storage() {
        return storage;
    }

    public Hands hands() {
        return hands;
    }

    public GunHandler gun() {
        return gun;
    }

    public Scout scout() {
        return scout;
    }

    public Wit wit() {
        return wit;
    }

    TargetPicker targets() {
        return targets;
    }

    /** The way the owner has come from home. */
    public HomeTrail trail() {
        return trail;
    }

    int jobRevision() {
        return jobRevision;
    }

    /** He goes where the owner goes. */
    public boolean isFollowing() {
        return order() == Order.FOLLOW || delivering || catchingUp && (order() == Order.MINE || order().isTrip());
    }

    /** He is there to look after the owner, so he does not run off after every monster. */
    boolean isWithOwner() {
        return isFollowing() || order() == Order.LEAD || order() == Order.GUIDE;
    }

    boolean isCatchingUp() {
        return catchingUp;
    }

    /** For how long the owner has been in the same place. */
    int ownerIdleTime() {
        return ownerSpot == null ? 0 : tickCount - ownerSpotSince;
    }

    boolean isExploring() {
        return exploring;
    }

    void setExploring(boolean exploring) {
        this.exploring = exploring;
    }

    Beds beds() {
        return beds;
    }

    @Nullable
    LivingEntity orderedTarget() {
        return orderedTarget;
    }

    void setOrderedTarget(LivingEntity target) {
        orderedTarget = target;
    }

    /** The owner has just hit somebody: join in at once. */
    /** The owner has pointed at this one. False if he would not attack it. */
    public boolean assistNow(LivingEntity prey) {
        wakeUp();
        return !isDowned() && distanceToSqr(prey) < 1600.0D && targets.assist(prey);
    }

    public void assist(LivingEntity prey) {
        if (!isDowned() && !isNapping() && distanceToSqr(prey) < 1600.0D) {
            targets.assist(prey);
        }
    }

    public static String skinName(int skin) {
        return SKIN_NAMES[Math.floorMod(skin, SKINS)];
    }

    /** Changes his looks, and his name too unless the owner has given him another one. */
    public void changeSkin(int skin) {
        if (getName().getString().equals(skinName(skin()))) {
            setCustomName(Component.literal(skinName(skin)));
        }
        setSkin(skin);
        wit.introduce();
    }

    public UUID companionId() {
        return companionId;
    }

    public int generation() {
        return generation;
    }

    public void setGeneration(int generation) {
        this.generation = generation;
    }

    public BlockPos anchor() {
        return anchor;
    }

    /** Where the current job is based: the centre of a field or the far end of a tunnel. */
    public void setAnchor(BlockPos anchor) {
        this.anchor = anchor;
    }

    public Direction workDirection() {
        return workDirection;
    }

    public void setWorkDirection(Direction direction) {
        this.workDirection = direction;
    }

    public int targetY() {
        return targetY;
    }

    @Nullable
    public Blueprint blueprint() {
        return blueprint;
    }

    @Nullable
    public BlockPos homeHere() {
        return home != null && level().dimension().location().toString().equals(homeDimension) ? home : null;
    }

    public void setHome(BlockPos pos) {
        this.home = pos.immutable();
        this.homeDimension = level().dimension().location().toString();
        syncHome(home);
    }

    public boolean hasHome() {
        return home != null;
    }

    public Order resumeOrder() {
        return resumeOrder;
    }

    public ServerLevel serverLevel() {
        return (ServerLevel) level();
    }

    @Nullable
    public Player owner() {
        UUID id = ownerId();
        return id == null ? null : level().getPlayerByUUID(id);
    }

    /** Nobody is going to walk behind him. */
    public boolean isAlone() {
        Player owner = owner();
        return owner == null || distanceToSqr(owner) > 64.0D * 64.0D;
    }

    public boolean isOwner(@Nullable Entity entity) {
        return entity != null && entity.getUUID().equals(ownerId());
    }

    /** The owner, the owner's other companions and the owner's pets. */
    public boolean isFriend(@Nullable Entity entity) {
        if (entity == null) {
            return false;
        }
        UUID id = ownerId();
        if (entity == this || isOwner(entity)) {
            return true;
        }
        if (id == null) {
            return false;
        }
        if (entity instanceof CompanionEntity other) {
            return id.equals(other.ownerId());
        }
        return entity instanceof OwnableEntity pet && id.equals(pet.getOwnerUUID());
    }

    /** The portals of the game would move him behind our back. He goes through them his own way, see {@link PortalGoal}. */
    @Override
    public boolean isOnPortalCooldown() {
        return true;
    }

    @Override
    protected Vec3 maybeBackOffFromEdge(Vec3 step, MoverType mover) {
        return level().isClientSide || mover != MoverType.SELF || isPassenger() ? step : EdgeGuard.keepOff(this, step);
    }

    /** Others jump after their enemy from any height. */
    @Override
    public int getMaxFallDistance() {
        return 3;
    }

    public boolean hasInfiniteBlocks() {
        Player owner = owner();
        return owner != null && owner.getAbilities().instabuild;
    }

    // ------------------------------------------------------------------ orders

    public void setOrder(Order order) {
        setOrderRaw(order);
        if (!level().isClientSide) {
            stayLoaded();
        }
        resumeOrder = order;
        marks.clear();
        afterMarks = null;
        place = null;
        destination = null;
        purpose = null;
        door = null;
        goingBack = false;
        parcel.clear();
        delivering = false;
        brokenOff = false;
        anchor = blockPosition();
        targetY = Integer.MIN_VALUE;
        errand = null;
        hunting = null;
        waitingForNight = false;
        helpKind = null;
        jobRevision++;
        catchingUp = false;
        leftBehind = 0;
        setCalling(false);
        hands.stopDigging();
        getNavigation().stop();
        setTarget(null);
        Companions.track(this);
    }

    public void startMining(Direction direction, int targetY) {
        setOrder(Order.MINE);
        this.workDirection = direction;
        this.targetY = targetY;
    }

    /** Off on his own to look for ore. */
    public void startProspecting(Direction direction) {
        setOrder(Order.PROSPECT);
        this.workDirection = direction;
    }

    /** One more thing the owner wants him to get, before he goes on with whatever he is doing. */
    public void fetchMark(BlockPos pos) {
        if (order() != Order.FETCH) {
            Order before = order();
            OreList list = errand;
            Direction direction = workDirection;
            int height = targetY;
            setOrder(Order.FETCH);
            if (before == Order.PROSPECT && list != null) {
                afterMarks = () -> startErrand(direction, list);
            } else if (before == Order.PROSPECT) {
                afterMarks = () -> startProspecting(direction);
            } else if (before == Order.MINE) {
                afterMarks = () -> startMining(direction, height);
            }
        }
        marks.add(pos.immutable());
    }

    public boolean isMarked(BlockPos pos) {
        return marks.contains(pos);
    }

    @Nullable
    public BlockPos nextMark() {
        return marks.poll();
    }

    /** All of it is with the owner. */
    public void finishMarks() {
        Runnable next = afterMarks;
        if (next != null) {
            next.run();
        } else {
            setOrder(Order.FOLLOW);
        }
    }

    public void startGuiding(dev.naparnik.job.Place place, @Nullable Order purpose) {
        setOrder(Order.GUIDE);
        this.place = place;
        this.purpose = purpose;
        Companions.track(this);
    }

    /** He has found out where it is. */
    public void setDestination(BlockPos destination) {
        this.destination = destination;
        Companions.track(this);
    }

    @Nullable
    public Order purpose() {
        return purpose;
    }

    /** He has led the owner there. Now for what they have come for. */
    public void finishGuiding() {
        Order next = purpose;
        setOrder(next == null ? Order.FOLLOW : next);
        if (next != null) {
            say(next.name().toLowerCase(java.util.Locale.ROOT), 0);
        }
    }

    @Nullable
    public dev.naparnik.job.Place place() {
        return place;
    }

    @Nullable
    public BlockPos destination() {
        return destination;
    }

    /** Off for certain ores. */
    public void startErrand(Direction direction, OreList list) {
        startProspecting(direction);
        errand = list;
        syncOreList();
        Companions.track(this);
    }

    @Nullable
    public OreList errand() {
        return errand;
    }

    public OreList wishes() {
        return wishes;
    }

    public void setHunting(@Nullable Order hunt) {
        hunting = hunt;
    }

    /** Whom he hunts: what he has been told, or what is next on the list. */
    Order hunt() {
        return hunting != null ? hunting : order();
    }

    /** Somebody he is hunting far away from the owner. The game would take them away at once, because there is no player near. */
    public boolean isAfter(Mob mob) {
        return !isDowned() && mob.level() == level() && distanceToSqr(mob) < 64.0D * 64.0D && (hunt() == Order.RODS && mob instanceof Blaze || hunt() == Order.PEARLS && mob instanceof EnderMan);
    }

    /** Whether there is anything left in his bag to get him back on his feet. */
    public boolean findSomethingToEat() {
        return findFood(true) >= 0;
    }

    /** Stays with the owner until it is dark enough for creepers. Any other order calls it off. */
    public void waitForNight() {
        waitingForNight = true;
        Companions.track(this);
    }

    private void goOutAtNight() {
        if (!waitingForNight || order() != Order.FOLLOW || getTarget() != null || isNapping() || owner() == null || level().dimension() != Level.OVERWORLD
                || level().getDayTime() % 24000L < 13500L || level().getDayTime() % 24000L > 20000L || Scout.isUnderground(level(), blockPosition())) {
            return;
        }
        startErrand(workDirection, wishes);
    }

    /** So that the menu shows how far he has got. */
    public void syncOreList() {
        setOreListText(wishes.write(hands));
    }

    /** The owner has got this from him. */
    public void countDelivery(ItemStack stack) {
        OreKind kind = OreKind.of(stack);
        if (errand != null && kind != null) {
            errand.bring(kind, stack.getCount());
        }
    }

    /** Too far to hand them something. */
    public boolean isAwayFrom(Player owner) {
        return distanceTo(owner) > 5.5F || Math.abs(owner.getY() - getY()) > 2.6D && !hasLineOfSight(owner);
    }

    /** Something to hunt that he has not tried in vain. */
    public boolean isGame(Mob mob) {
        return targets.isHuntable(mob);
    }

    public void setMiningDepth(int targetY) {
        this.targetY = targetY;
    }

    /** One tick of cutting and building steps. */
    public void makeWay(Vec3 goal) {
        getNavigation().stop();
        trailblazer.tick(goal, true);
    }

    public String wayState() {
        return trailblazer.toString();
    }

    /** The same straight up a pillar of rubble, or down again. */
    public void climbTo(Vec3 goal) {
        getNavigation().stop();
        trailblazer.tick(goal, false);
    }

    public void stopMakingWay() {
        trailblazer.reset();
    }

    /** What he is doing right now, for the log. */
    public String busyWith() {
        return goalSelector.getAvailableGoals().stream().filter(goal -> goal.isRunning()).map(goal -> goal.getGoal().toString())
                .collect(java.util.stream.Collectors.joining("+")) + (catchingUp ? " catching up" : "");
    }

    /** He has burnt himself over there a moment ago. */
    public boolean leadsIntoHeat(BlockPos from, BlockPos to) {
        return lava.leadsIntoHeat(from, to);
    }

    /** Knows where he can get stones, and how many he is going to need. */
    public dev.naparnik.job.Quarry quarry() {
        if (quarry == null) {
            quarry = new dev.naparnik.job.Quarry(this);
        }
        return quarry;
    }

    /** Interrupts his trip until he stands next to the owner. */
    public void goToOwner() {
        catchingUp = true;
        hands.stopDigging();
    }

    public void startBuilding(Blueprint blueprint) {
        this.blueprint = blueprint;
        setOrder(Order.BUILD);
    }

    /** Runs home to unload, then picks the previous job up again. */
    public void goDeposit() {
        Order before = order() == Order.DEPOSIT ? resumeOrder : order();
        setOrderRaw(Order.DEPOSIT);
        resumeOrder = before;
        hands.stopDigging();
    }

    public void finishDeposit() {
        setOrderRaw(resumeOrder);
    }

    /** The owner started mining, chopping or harvesting nearby, so lend a hand for a while. */
    public void offerHelp(HelpKind kind) {
        if (kind == HelpKind.ORE) {
            ownerMinesUntil = tickCount + 400;
        }
        if (order() == Order.FOLLOW) {
            helpKind = kind;
            helpUntil = tickCount + 600;
        }
    }

    /** They have dug some ore a moment ago. */
    boolean isOwnerMining() {
        return tickCount < ownerMinesUntil;
    }

    @Nullable
    public HelpKind helpKind() {
        return helpKind != null && tickCount < helpUntil ? helpKind : null;
    }

    // ------------------------------------------------------------------ ticking

    /** How often something has gone wrong with any of them since the game was started. */
    public static int stumbles() {
        return stumbles;
    }

    /** A mistake in his head must not take the whole world down with it: he forgets what he was doing and goes back to the owner. */
    private void stumble(RuntimeException e) {
        if (stumbles++ < 20) {
            Naparnik.LOG.error("Companion lost his train of thought: {} {}", order(), busyWith(), e);
        }
        getNavigation().stop();
        steering = null;
        swimTo = null;
        setTarget(null);
        setOrder(Order.FOLLOW);
        say("confused", 200);
    }

    @Override
    public void aiStep() {
        updateSwingTime();
        if (level().isClientSide) {
            super.aiStep();
            return;
        }
        try {
            super.aiStep();
        } catch (RuntimeException e) {
            stumble(e);
        }
        if (tickCount % 5 == 0 && !isDowned()) {
            absorbNearbyItems();
        }
    }

    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        if (isInWater()) {
            lastSwim = tickCount;
        }
        if (steering != null) {
            getMoveControl().setWantedPosition(steering.x, steering.y, steering.z, 0.95D);
        }
        tickRide();
        lava.tick();
        rescue.tick();
        if (tickCount % 5 == 0) {
            targets.update();
        }
        if (tickCount % 10 == 0) {
            watchOwner();
            if (delivering) {
                deliver();
            }
            tickCalling();
            wit.tick();
            netherCare.tick();
            setSharedFlag(FLAG_GLOWING, isCurrentlyGlowing()); // the game itself only looks when an effect changes
        }
        if (nextShout != null && tickCount >= quietUntil) {
            shout(nextShout);
            nextShout = null;
        }
        gun.tick();
        scout.tick();
        care.tick();
        advice.tick();
        mimic.tick();
        tickRecovery();
        if (tickCount % 10 == 0) {
            armHimself();
        }
        if (tickCount % 5 == 0 && owner() != null) {
            Companions.rememberFootstep(owner());
            trail.record(owner());
        }
        if (tickCount % 40 == 0) {
            wearBestArmor();
            lightTheWay();
            warnOwner();
            goOutAtNight();
        }
        if (getY() < level().getMinBuildHeight() - 8) {
            Companions.rescue(this);
        }
    }

    /** Far from every player, but at work or knocked out there. */
    public void stayLoaded() {
        loadedAround = chunkPosition();
        // When the owner walks into a portal everything around it is gone the next moment, unless he holds on to it himself.
        if ((isWorking() || isFollowing() || order() == Order.LEAD) && ownerAnywhere() != null) {
            keepAwake();
        }
    }

    /** Busy with something that must go on though the owner may be far away or in another world. */
    public boolean isWorking() {
        return order().isJob() || door != null || delivering;
    }

    public void keepAwake() {
        keepLoaded(serverLevel(), chunkPosition());
    }

    /** The game stops a world soon after the last player has left it. */
    public static void keepLoaded(ServerLevel level, ChunkPos chunk) {
        keepLoaded(level, chunk, 3);
    }

    /** So many chunks to each side. All but the outer two are fully awake. */
    public static void keepLoaded(ServerLevel level, ChunkPos chunk, int radius) {
        level.getChunkSource().addRegionTicket(FAR_AWAY, chunk, radius, chunk);
        level.resetEmptyTime();
    }

    // ------------------------------------------------------------------ through portals

    @Nullable
    public dev.naparnik.data.Doors.Door door() {
        return door;
    }

    /** Whether he goes back to his work rather than after the owner. */
    public boolean isGoingBack() {
        return goingBack;
    }

    public boolean isDelivering() {
        return delivering;
    }

    public void headFor(@Nullable dev.naparnik.data.Doors.Door door, boolean goingBack) {
        this.door = door;
        this.goingBack = door != null && goingBack;
        if (door != null) {
            wakeUp();
            catchingUp = false;
        }
    }

    /** He has got something for the owner, who has gone to another world in the meantime. False if they are out of the game, or if he does not know the way. */
    public boolean bringAcross(Map<Item, Integer> things) {
        ServerPlayer owner = ownerAnywhere();
        if (owner == null || owner.level() == level() || delivering) {
            return delivering;
        }
        boolean onFoot = Companions.leaveFor(this, owner.serverLevel(), false);
        carry(things);
        if (onFoot) {
            say("bring_across", 0);
        }
        return true; // if there is no portal he could walk to, he is fetched, see Companions.stayTogether
    }

    private void carry(Map<Item, Integer> things) {
        parcel.clear();
        parcel.putAll(things);
        delivering = true;
        workplace = level().dimension().location().toString();
        Companions.track(this);
    }

    /** The owner wants him back right now: he comes with whatever he has got until then, or says that it is nothing. */
    public void breakOff() {
        boolean errand = order().isTrip() && order() != Order.GUIDE;
        Map<Item, Integer> things = delivering ? new java.util.LinkedHashMap<>(parcel) : errand ? work.spoils() : Map.of();
        boolean hunting = order() == Order.PEARLS || order() == Order.RODS || order() == Order.POWDER || order() == Order.PROSPECT;
        setOrder(Order.FOLLOW);
        if (!things.isEmpty()) {
            carry(things);
            brokenOff = true;
        } else if (hunting) {
            say("nothing_yet", 0);
        }
    }

    /** Just out of a portal. */
    public void arrive(ServerLevel from) {
        door = null;
        goingBack = false;
        anchor = blockPosition();
        Companions.track(this);
    }

    /** Hands over what he has brought from the other world, and goes back there if he is not done yet. */
    private void deliver() {
        if (!(owner() instanceof ServerPlayer owner) || isAwayFrom(owner)) {
            return;
        }
        delivering = false;
        String phrase = brokenOff ? "so_far" : "prospect_brought";
        brokenOff = false;
        net.minecraft.network.chat.MutableComponent list = Component.empty();
        parcel.forEach((item, count) -> {
            int given = Companions.handOver(this, owner, stack -> stack.is(item), count);
            if (given > 0) {
                countDelivery(new ItemStack(item, given));
                list.append(list.getSiblings().isEmpty() ? "" : ", ").append(given + " × ").append(item.getDescription());
            }
        });
        parcel.clear();
        say(list.getSiblings().isEmpty() ? "prospect_no_room" : phrase, 0, list);
        wit.present();
        boolean more = order() == Order.PROSPECT && (errand == null || errand.isEndless() || !errand.isComplete(hands));
        if (order() == Order.PROSPECT && errand != null && !errand.isEndless() && !more) {
            say("list_done", 0, errand.describe());
        }
        ServerLevel back = Companions.world(level().getServer(), workplace);
        if (more && back != null && Companions.leaveFor(this, back, true)) {
            say("back_to_work", 0);
        } else {
            setOrder(Order.FOLLOW);
        }
    }

    @Override
    public void tick() {
        if (!level().isClientSide && tickCount % 100 == 1) {
            if (Companions.isOutdated(this)) {
                snapshotSuppressed = true;
                discard();
                return;
            }
            Companions.track(this);
        }
        if (!level().isClientSide && (tickCount % 80 == 0 || !chunkPosition().equals(loadedAround))) {
            stayLoaded(); // at once in every new chunk: running he would be out of the loaded part in no time, and stand still there forever
        }
        super.tick();
        if (!level().isClientSide && isDowned()) {
            tickDowned();
        }
        if (!level().isClientSide && isNapping()) {
            tickNap();
        } else if (!level().isClientSide && tickCount % 40 == 0) {
            beds.pack(); // in case the game was closed at night
        }
    }

    // ------------------------------------------------------------------ keeping an eye on the owner

    private void watchOwner() {
        if (lootSpot != null && tickCount > lootUntil) {
            finishSavingLoot();
        }
        Player owner = owner();
        if (owner == null || !owner.isAlive()) {
            catchingUp = false;
            return;
        }
        BlockPos spot = owner.blockPosition();
        if (ownerSpot == null || ownerSpot.distSqr(spot) > 9.0D) {
            ownerSpot = spot;
            ownerSpotSince = tickCount;
        }
        if (!ownersThings.isEmpty() && distanceToSqr(owner) < 36.0D && owner instanceof ServerPlayer player) {
            ownersThings.forEach(stack -> Companions.give(player, stack));
            ownersThings.clear();
            say("your_things", 0);
            shout(Voice.SOFT);
        }
        if (order().isTrip()) {
            if (catchingUp && distanceToSqr(owner) > 100.0D * 100.0D && ++leftBehind > 20) { // they have gone far away in the meantime
                leftBehind = 0;
                Companions.catchUp(this, owner);
            }
            catchingUp &= isAwayFrom(owner);
        } else if (order() != Order.MINE) {
            catchingUp = false;
        } else if (catchingUp) {
            if (!isAwayFrom(owner)) {
                catchingUp = false;
                anchor = blockPosition();
                jobRevision++;
            }
        } else {
            boolean left = distanceToSqr(owner) > 22.0D * 22.0D && Scout.isUnderground(level(), spot) && Scout.isUnderground(level(), blockPosition());
            leftBehind = left ? leftBehind + 1 : 0;
            if (leftBehind >= 10) {
                leftBehind = 0;
                catchingUp = true;
                hands.stopDigging();
                say("with_you", 600);
            }
        }
    }

    /** The owner has died nearby. */
    public void saveLoot(BlockPos spot) {
        if (!isDowned() && distanceToSqr(Vec3.atCenterOf(spot)) < 48.0D * 48.0D) {
            lootSpot = spot;
            lootUntil = tickCount + 900;
            Companions.track(this);
        }
    }

    @Nullable
    public BlockPos lootSpot() {
        return lootSpot;
    }

    void keepForOwner(ItemStack stack) {
        ownersThings.add(stack);
    }

    /** The owner has died where everything they had on them would burn: he snatches it away at once. */
    public void snatch(Collection<ItemEntity> things) {
        things.forEach(thing -> ownersThings.add(thing.getItem().copy()));
        finishSavingLoot();
    }

    void finishSavingLoot() {
        lootSpot = null;
        if (!ownersThings.isEmpty()) {
            say("saved_loot", 0);
            if (order().isTrip()) {
                setOrder(Order.FOLLOW); // the owner needs that more than a few ores
            }
        }
        Companions.track(this);
    }

    /** Glows and gets a marker on the owner's screen until they have found him. */
    void call(int ticks) {
        callingSince = tickCount;
        ownerFarthest = 0.0F;
        callingUntil = tickCount + ticks;
        setCalling(true);
    }

    /** They were some way off when he called. */
    boolean hasOwnerComeFromAfar() {
        return ownerFarthest > 10.0F;
    }

    private void tickCalling() {
        if (!isCalling()) {
            return;
        }
        Player owner = owner();
        if (owner != null && owner.level() == level()) {
            ownerFarthest = Math.max(ownerFarthest, distanceTo(owner));
        }
        boolean found = owner != null && tickCount - callingSince > 60 && distanceToSqr(owner) < 25.0D && hasLineOfSight(owner);
        if (found || tickCount > callingUntil) {
            if (found && order().isJob() && hasOwnerComeFromAfar()) { // he has stayed, so it is the owner who has come
                wit.say(Voice.FINALLY);
            }
            setCalling(false);
        }
    }

    @Override
    public boolean isCurrentlyGlowing() {
        return isCalling() || isDowned() || super.isCurrentlyGlowing();
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double distance) {
        return isCurrentlyGlowing() || order() == Order.LEAD ? distance < 160.0D * 160.0D : super.shouldRenderAtSqrDistance(distance);
    }

    /** Tells where something is the way people do: on the left, 15 m, 6 m below. */
    public Component where(BlockPos pos) {
        Player owner = owner();
        if (owner == null) {
            return Component.literal(pos.toShortString());
        }
        Vec3 way = Vec3.atCenterOf(pos).subtract(owner.position());
        int meters = (int) Math.round(way.horizontalDistance());
        int height = (int) Math.round(way.y - 0.5D);
        double angle = Math.toDegrees(Math.atan2(-way.x, way.z)) - owner.getYRot();
        String[] sides = {"ahead", "ahead_right", "right", "behind_right", "behind", "behind_left", "left", "ahead_left"};
        Component side = Component.translatable("naparnik.side." + (meters < 3 ? "here" : sides[Math.floorMod((int) Math.round(angle / 45.0D), 8)]));
        if (Math.abs(height) < 3) {
            return Component.translatable("naparnik.where", side, meters);
        }
        return Component.translatable(height > 0 ? "naparnik.where.up" : "naparnik.where.down", side, meters, Math.abs(height));
    }

    // ------------------------------------------------------------------ sleeping

    public boolean isNapping() {
        return napping;
    }

    /** Lies down in the bed whose head is at {@code bed}, or right where he stands. */
    void fallAsleep(@Nullable BlockPos bed) {
        getNavigation().stop();
        napping = true;
        if (bed != null) {
            startSleeping(bed);
        } else {
            setPose(Pose.SLEEPING);
        }
    }

    private void tickNap() {
        Player owner = owner();
        if (owner != null && owner.isSleeping() && getTarget() == null) {
            return;
        }
        boolean morning = owner != null && level().isDay();
        wakeUp();
        if (morning) {
            heal(getMaxHealth());
            say("good_morning", 200);
            if (!wit.say(wit.turn(Voice.NO_IDEA, Voice.COME_ON))) {
                shout(Voice.SOFT);
            }
        }
    }

    public void wakeUp() {
        if (!napping) {
            return;
        }
        napping = false;
        if (isSleeping()) {
            stopSleeping();
        }
        setPose(Pose.STANDING);
        beds.pack();
    }

    // ------------------------------------------------------------------ swimming

    /** {@link SwimGoal} decides when he lies down to swim; the vanilla rules are for players who hold a key. */
    @Override
    public void updateSwimming() {
        if (!level().isClientSide && isSwimming() && !isInWater()) {
            setSwimming(false);
            if (getPose() == Pose.SWIMMING) {
                standUp();
            }
        }
    }

    /** Mobs barely move in water, he swims as fast as a player. */
    @Override
    public void travel(Vec3 input) {
        if (!level().isClientSide && isInWater() && !isPassenger() && input.z > 0.0D && !isImmobile()) {
            moveRelative(0.02F, new Vec3(0.0D, 0.0D, 1.0D));
        }
        super.travel(input);
    }

    /** The game lets anything that grows sink by half a block, which takes him back into the water he is just climbing out of. */
    void standUp() {
        Vec3 pos = position();
        setPose(Pose.STANDING);
        if (level().noCollision(this, getDimensions(Pose.STANDING).makeBoundingBox(pos).deflate(1.0E-3D))) {
            setPos(pos.x, pos.y, pos.z);
        }
    }

    /** One tick backwards or sideways, whichever way he is looking. */
    void step(float forward, float sideways, double speed) {
        ((Steering) getMoveControl()).step(forward, sideways, speed);
    }

    Mimic mimic() {
        return mimic;
    }

    /** The owner looks him in the face. */
    boolean isLookedAt(Player owner) {
        return mimic.isLookedAt(owner);
    }

    /** The body follows the feet as smoothly as a player's, and not with a jerk like a monster's. */
    @Override
    protected float tickHeadTurn(float way, float step) {
        yBodyRot += Mth.wrapDegrees(way - yBodyRot) * 0.3F;
        float head = Mth.wrapDegrees(yHeadRot - yBodyRot);
        boolean still = getX() == xo && getZ() == zo;
        turned = still && Math.abs(head) > 12.0F ? turned + 1 : 0;
        if (turned > 14) { // nobody keeps looking over his shoulder for long
            yBodyRot += head * 0.12F;
        } else if (Math.abs(head) > 50.0F) {
            yBodyRot += head - Math.signum(head) * 50.0F;
        }
        return Math.abs(head) >= 90.0F ? -step : step;
    }

    @Override
    protected boolean isImmobile() {
        return super.isImmobile() || isDowned() || isNapping();
    }

    private void tickDowned() {
        downedTicks--;
        if (tickCount % 20 == 0) {
            serverLevel().sendParticles(ParticleTypes.DAMAGE_INDICATOR, getX(), getY() + 0.5, getZ(), 2, 0.3, 0.1, 0.3, 0);
        }
        if (downedTicks <= 0) {
            revive(0.4F);
            wit.say(Voice.WALK_IT_OFF);
        }
    }

    private void tickRecovery() {
        restTicks++;
        if (eatCooldown > 0) {
            eatCooldown--;
        }
        float health = getHealth();
        float max = getMaxHealth();
        if (health >= max) {
            return;
        }
        if (restTicks > 200 && tickCount % 80 == 0) {
            heal(1.0F);
        }
        boolean hurtBadly = health < max * 0.35F;
        if (eatCooldown == 0 && (hurtBadly || (health < max * 0.75F && getTarget() == null))) {
            int slot = findFood(hurtBadly);
            if (slot >= 0) {
                eat(storage.getItem(slot));
                storage.setChanged();
            } else if (hurtBadly) {
                say("low_health", 600);
            }
        }
    }

    private int findFood(boolean allowPrecious) {
        int best = -1;
        int bestValue = 0;
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.getItem(i);
            int value = Compat.foodValue(stack, this);
            if (value <= 0 || !ItemSense.isSafeFood(stack) || (!allowPrecious && ItemSense.isPreciousFood(stack))) {
                continue;
            }
            if (allowPrecious && ItemSense.isPreciousFood(stack)) {
                value += 100;
            }
            if (value > bestValue) {
                bestValue = value;
                best = i;
            }
        }
        return best;
    }

    private void eat(ItemStack stack) {
        boolean precious = ItemSense.isPreciousFood(stack);
        float value = Compat.foodValue(stack, this);
        serverLevel().sendParticles(new ItemParticleOption(ParticleTypes.ITEM, stack.copy()),
                getX(), getEyeY() - 0.2, getZ(), 8, 0.15, 0.1, 0.15, 0.05);
        playSound(SoundEvents.PLAYER_BURP, 0.5F, 1.0F);
        swing(InteractionHand.MAIN_HAND);
        heal(precious ? Math.max(value, 12.0F) : value);
        stack.shrink(1);
        eatCooldown = 60;
    }

    private void tickRide() {
        Player owner = owner();
        if (isPassenger()) {
            if (owner == null || owner.getVehicle() != getVehicle()) {
                stopRiding();
            }
        } else if (owner != null && order() == Order.FOLLOW && !isDowned() && owner.getVehicle() instanceof Boat boat
                && distanceToSqr(boat) < 36.0D) {
            startRiding(boat);
        }
    }

    /** Drops a torch when following the owner through a dark cave. */
    private void lightTheWay() {
        if (!placesTorches() || !isWithOwner() || !onGround() || owner() == null) {
            return;
        }
        BlockPos pos = blockPosition();
        if (level().getBrightness(LightLayer.BLOCK, pos) > 3 || level().canSeeSky(pos) || getY() > level().getSeaLevel() + 20) {
            return;
        }
        hands.placeTorch(pos);
    }

    private void warnOwner() {
        Player owner = owner();
        if (owner == null || !isWithOwner()) {
            return;
        }
        List<Creeper> creepers = level().getEntitiesOfClass(Creeper.class, owner.getBoundingBox().inflate(7.0D),
                creeper -> creeper.isAlive() && creeper.hasLineOfSight(owner));
        if (!creepers.isEmpty()) {
            if (say("creeper", 600)) {
                wit.warned(creepers.get(0));
                shout(Voice.NEAR);
            }
            return;
        }
        if (stance() == Stance.PASSIVE) {
            if (owner.getLastHurtByMob() instanceof Mob && owner.tickCount - owner.getLastHurtByMobTimestamp() < 60) {
                say("peaceful", 600);
                return;
            }
        }
        Vec3 view = owner.getViewVector(1.0F);
        for (Mob mob : level().getEntitiesOfClass(Mob.class, owner.getBoundingBox().inflate(9.0D, 4.0D, 9.0D), mob -> mob.isAlive() && mob.getTarget() == owner)) {
            if (mob.position().subtract(owner.position()).normalize().dot(view) < -0.2D && mob.hasLineOfSight(owner) && say("behind_you", 500, mob.getName())) {
                wit.warned(mob);
                shout(Voice.NEAR);
                return;
            }
        }
    }

    // ------------------------------------------------------------------ items

    private void absorbNearbyItems() {
        if (!picksUpItems() || lootSpot != null) {
            return;
        }
        for (ItemEntity item : level().getEntitiesOfClass(ItemEntity.class, getBoundingBox().inflate(1.6D, 0.8D, 1.6D))) {
            if (!wantsItem(item)) {
                continue;
            }
            ItemStack before = item.getItem();
            ItemStack rest = storage.addItem(before.copy());
            int taken = before.getCount() - rest.getCount();
            if (taken <= 0) {
                continue;
            }
            take(item, taken);
            if (isGift(item)) {
                admire(before);
            }
            if (rest.isEmpty()) {
                item.discard();
            } else {
                item.setItem(rest);
            }
        }
    }

    public boolean wantsItem(ItemEntity item) {
        // While walking with the owner let them grab their own loot first.
        int patience = isGift(item) ? 0 : order() == Order.FOLLOW ? 100 : 10;
        if (order() == Order.PROSPECT && !isGift(item) && ItemSense.isRubble(item.getItem()) && hands.count(ItemSense::isFiller) >= 96) {
            return false; // he has got enough stones, and there is netherite to be found
        }
        return item.isAlive() && !item.getTags().contains(dev.naparnik.job.BarterJob.OFFER) && !item.hasPickUpDelay() && item.tickCount >= patience && storage.canAddItem(item.getItem());
    }

    /** The owner tossed it to him. */
    private boolean isGift(ItemEntity item) {
        return isOwner(item.getOwner()) && item.tickCount < 200 && distanceToSqr(item) < 9.0D;
    }

    private void admire(ItemStack gift) {
        wit.say(Voice.THANKS);
        if (GunBridge.isGun(gift)) {
            say("got_gun", 100);
        } else if (GunBridge.isAmmo(gift)) {
            say("got_ammo", 200);
        } else if (ItemSense.isMeleeWeapon(gift) || ItemSense.isBow(gift) || ItemSense.armorSlot(gift) != null || ItemSense.isPickaxe(gift)) {
            say("got_gear", 200);
        } else {
            say("got_item", 600);
        }
    }

    /** Puts a stack away, dropping on the ground whatever does not fit. */
    public void stash(ItemStack stack) {
        if (stack.isEmpty()) {
            return;
        }
        ItemStack rest = storage.addItem(stack);
        if (!rest.isEmpty()) {
            Block.popResource(level(), blockPosition(), rest);
        }
    }

    public boolean isStorageFull() {
        for (int i = 0; i < storage.getContainerSize(); i++) {
            if (storage.getItem(i).isEmpty()) {
                return false;
            }
        }
        return true;
    }

    /** Swaps a storage slot with the main hand. */
    public void wield(int slot) {
        ItemStack held = getMainHandItem();
        ItemStack next = storage.getItem(slot);
        storage.setItem(slot, held);
        setItemInHand(InteractionHand.MAIN_HAND, next);
    }

    /** He only fights with the main hand, so a weapon the owner put into the other one goes where he can draw it. */
    void freeOffhand() {
        ItemStack stack = getOffhandItem();
        if (!GunBridge.isGun(stack) && !GunBridge.isAmmo(stack) && !ItemSense.isBow(stack) && !ItemSense.isMeleeWeapon(stack)) {
            return;
        }
        if (storage.canAddItem(stack)) {
            setItemInHand(InteractionHand.OFF_HAND, storage.addItem(stack));
        } else if (!GunBridge.isAmmo(stack) && !GunBridge.isGun(getMainHandItem())) {
            setItemInHand(InteractionHand.OFF_HAND, getMainHandItem());
            setItemInHand(InteractionHand.MAIN_HAND, stack);
        }
    }

    void steer(@Nullable Vec3 target) {
        steering = target;
    }

    @Nullable
    Vec3 steering() {
        return steering;
    }

    void swimTo(@Nullable Double height) {
        swimTo = height;
    }

    @Nullable
    Double swimTo() {
        return swimTo;
    }

    /** When he was last in the water. */
    int lastSwim() {
        return lastSwim;
    }

    boolean isUsingTool() {
        return tickCount - lastToolUse < 40;
    }

    void usedTool() {
        lastToolUse = tickCount;
    }

    /** Tools are for work only: a moment later he has his gun or sword in hand again, like a player walking around. */
    private void armHimself() {
        if (getTarget() != null || isUsingItem() || isDowned() || isNapping() || tickCount - lastToolUse < 40) {
            return;
        }
        freeOffhand();
        int slot = gun.findSidearm();
        if (slot == -2) {
            slot = hands.bestBlade();
        }
        if (slot >= 0) {
            wield(slot);
        }
    }

    private void wearBestArmor() {
        freeOffhand();
        int shield = getOffhandItem().isEmpty() ? hands.findSlot(stack -> stack.getItem() instanceof ShieldItem) : -1;
        if (shield >= 0) {
            setItemInHand(InteractionHand.OFF_HAND, storage.removeItemNoUpdate(shield));
        }
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.getItem(i);
            EquipmentSlot slot = ItemSense.armorSlot(stack);
            if (slot != null && ItemSense.armorValue(stack) > ItemSense.armorValue(getItemBySlot(slot))) {
                ItemStack old = getItemBySlot(slot);
                storage.setItem(i, old);
                setItemSlot(slot, stack);
            }
        }
    }

    @Override
    protected void dropEquipment() {
        super.dropEquipment();
        for (EquipmentSlot slot : EquipmentSlot.values()) {
            ItemStack stack = getItemBySlot(slot);
            if (!stack.isEmpty()) {
                spawnAtLocation(stack.copy());
                setItemSlot(slot, ItemStack.EMPTY);
            }
        }
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.removeItemNoUpdate(i);
            if (!stack.isEmpty()) {
                spawnAtLocation(stack);
            }
        }
        ownersThings.forEach(this::spawnAtLocation);
        ownersThings.clear();
    }

    // ------------------------------------------------------------------ experience

    public void addXp(int amount) {
        int before = companionLevel();
        xp += amount;
        int after = Math.min(MAX_LEVEL, 1 + xp / XP_PER_LEVEL);
        if (after != before) {
            setCompanionLevel(after);
            applyLevel();
            heal(getMaxHealth());
            say("level_up", 0, after);
            playSound(SoundEvents.PLAYER_LEVELUP, 0.7F, 1.0F);
        }
    }

    private void applyLevel() {
        int bonus = companionLevel() - 1;
        setBase(getAttribute(Attributes.MAX_HEALTH), 24.0D + bonus);
        setBase(getAttribute(Attributes.ATTACK_DAMAGE), 2.0D + bonus * 0.15D);
    }

    private static void setBase(@Nullable AttributeInstance attribute, double value) {
        if (attribute != null) {
            attribute.setBaseValue(value);
        }
    }

    // ------------------------------------------------------------------ damage

    @Override
    public boolean hurt(DamageSource source, float amount) {
        if (level().isClientSide) {
            return false;
        }
        boolean absolute = source.is(DamageTypeTags.BYPASSES_INVULNERABILITY);
        if (!absolute && (isDowned() || isFriend(source.getEntity()))) {
            if (source.getEntity() instanceof Player player && isOwner(player)) {
                wit.say(wit.turn(Voice.HUG_OR_HIT, Voice.TAKE_IT_EASY, Voice.SORRY));
            }
            return false;
        }
        if (source.is(DamageTypes.IN_WALL)) {
            Companions.unstick(this);
            return false;
        }
        if (source.is(DamageTypeTags.IS_FIRE)) {
            amount = lava.soften(amount);
            if (amount <= 0.0F) {
                return false;
            }
        }
        restTicks = 0;
        wakeUp();
        wit.onHurt(source);
        return super.hurt(source, amount);
    }

    @Override
    public void die(DamageSource source) {
        boolean absolute = source.is(DamageTypeTags.BYPASSES_INVULNERABILITY);
        if (level().isClientSide || (absolute && !source.is(DamageTypes.FELL_OUT_OF_WORLD))) {
            if (!level().isClientSide) {
                snapshotSuppressed = true;
                Companions.forget(this);
            }
            super.die(source);
            return;
        }
        goDown();
    }

    /** Instead of dying he falls unconscious for a while; nothing is lost. */
    private void goDown() {
        wakeUp();
        setHealth(1.0F);
        clearFire();
        removeAllEffects();
        fallDistance = 0.0F;
        setTarget(null);
        getNavigation().stop();
        stopRiding();
        hands.stopDigging();
        downedTicks = DOWNED_TICKS;
        setDowned(true);
        setPose(Pose.SLEEPING);
        for (Mob mob : level().getEntitiesOfClass(Mob.class, getBoundingBox().inflate(24.0D), m -> m.getTarget() == this)) {
            mob.setTarget(null);
        }
        say("downed", 0);
        shout(Voice.FAR);
        if (isInLava() || isInWater() || getY() < level().getMinBuildHeight()) {
            Companions.rescue(this);
        }
    }

    private void revive(float healthShare) {
        setDowned(false);
        setPose(Pose.STANDING);
        refreshDimensions();
        setHealth(getMaxHealth() * healthShare);
        restTicks = 0;
        serverLevel().sendParticles(ParticleTypes.HEART, getX(), getY() + 1.0, getZ(), 6, 0.4, 0.4, 0.4, 0);
        say("revived", 0);
    }

    @Override
    public boolean canBeSeenAsEnemy() {
        return !isDowned() && super.canBeSeenAsEnemy();
    }

    @Override
    public boolean canAttack(LivingEntity target) {
        return !isFriend(target) && super.canAttack(target);
    }

    @Override
    public boolean isPushable() {
        return !isDowned() && super.isPushable();
    }

    @Override
    public boolean removeWhenFarAway(double distance) {
        return false;
    }

    // ------------------------------------------------------------------ interaction

    @Override
    protected InteractionResult mobInteract(Player player, InteractionHand hand) {
        if (hand != InteractionHand.MAIN_HAND) {
            return InteractionResult.PASS;
        }
        if (level().isClientSide) {
            return InteractionResult.SUCCESS;
        }
        if (!isOwner(player)) {
            if (ownerId() == null) {
                adopt((ServerPlayer) player);
            } else {
                player.displayClientMessage(Component.translatable("naparnik.not_yours").withStyle(ChatFormatting.RED), true);
            }
            return InteractionResult.CONSUME;
        }
        ItemStack held = player.getItemInHand(hand);
        boolean food = Compat.foodValue(held, this) > 0 && ItemSense.isSafeFood(held);
        if (isDowned()) {
            float share = 0.5F;
            if (food) {
                share = ItemSense.isPreciousFood(held) ? 1.0F : 0.75F;
                if (!player.getAbilities().instabuild) {
                    held.shrink(1);
                }
            }
            revive(share);
            wit.say(wit.turn(Voice.THANKS, Voice.WALK_IT_OFF));
            return InteractionResult.CONSUME;
        }
        wakeUp();
        if (food && getHealth() < getMaxHealth()) {
            ItemStack bite = held.copy();
            bite.setCount(1);
            eat(bite);
            wit.say(Voice.THANKS);
            if (!player.getAbilities().instabuild) {
                held.shrink(1);
            }
            return InteractionResult.CONSUME;
        }
        if (player.isSecondaryUseActive()) {
            Actions.perform(this, (ServerPlayer) player, order() == Order.FOLLOW ? Action.STAY : Action.FOLLOW);
        } else {
            Compat.openMenu((ServerPlayer) player, this);
        }
        return InteractionResult.CONSUME;
    }

    /** First meeting: binds him to the player and hands him his starter kit. */
    public void adopt(ServerPlayer player) {
        setOwnerId(player.getUUID());
        anchor = blockPosition();
        Companions.track(this);
        say("hello", 0);
        wit.say(Voice.MY_NAME);
    }

    // ------------------------------------------------------------------ speech

    /** Calls the owner out loud, so that they hear where he is. */
    public void shout(Voice voice) {
        if (!shouts()) {
            return;
        }
        if (tickCount >= quietUntil) {
            shoutNow(voice);
        } else if (saidLine) {
            nextShout = voice;
        }
    }

    public boolean isShouting() {
        return tickCount < quietUntil;
    }

    /** The owner wants to hear him. */
    public void shoutOnDemand() {
        shoutNow(random.nextInt(3) == 0 ? Voice.TERESA : Voice.FAR);
        call(300);
    }

    /** Says it out loud in any case, even if he is not to call by himself. */
    public void shoutNow(Voice voice) {
        saidLine = voice.isLine();
        saying = voice;
        quietUntil = tickCount + voice.length;
        SoundEvent sound = Naparnik.voices.get(voice).get();
        level().playSound(null, getX(), getEyeY(), getZ(), sound, SoundSource.NEUTRAL, voice.volume, 1.0F);
        if (voice.isLine()) {
            ServerPlayer owner = ownerAnywhere();
            double range = voice.volume * 16.0D - 6.0D;
            if (owner != null && (owner.level() != level() || distanceToSqr(owner) > range * range)) { // out of earshot: as if over a radio
                Vec3 from = owner.getEyePosition().add(owner.level() != level() ? Vec3.ZERO : position().subtract(owner.position()).normalize().scale(6.0D));
                owner.connection.send(new ClientboundSoundPacket(BuiltInRegistries.SOUND_EVENT.wrapAsHolder(sound), SoundSource.NEUTRAL,
                        from.x, from.y, from.z, voice.volume, 1.0F, random.nextLong()));
            }
        }
        say(voice.key, 0);
    }

    /** Breaks off in the middle of the sentence. */
    void hush() {
        if (isShouting() && saying != null) {
            ClientboundStopSoundPacket stop = new ClientboundStopSoundPacket(Naparnik.voices.get(saying).get().getLocation(), SoundSource.NEUTRAL);
            for (Player player : level().players()) {
                if (player instanceof ServerPlayer listener && (isOwner(player) || distanceToSqr(player) < 96.0D * 96.0D)) {
                    listener.connection.send(stop);
                }
            }
        }
        quietUntil = tickCount;
        nextShout = null;
    }

    /** Also if they are in another dimension. */
    @Nullable
    public ServerPlayer ownerAnywhere() {
        if (owner() instanceof ServerPlayer here) {
            return here;
        }
        return level().getServer() == null || ownerId() == null ? null : level().getServer().getPlayerList().getPlayer(ownerId());
    }

    /** Says a random variant of a phrase to the owner, at most once per cooldown. Returns false while it is on cooldown. */
    public boolean say(String key, int cooldownTicks, Object... args) {
        Integer until = speechCooldown.get(key);
        if (until != null && tickCount < until) {
            return false;
        }
        speechCooldown.put(key, tickCount + cooldownTicks);
        ServerPlayer owner = ownerAnywhere();
        if (owner != null) {
            int variant = random.nextInt(Speech.variants(key));
            owner.sendSystemMessage(Component.literal("<").append(getDisplayName().copy().withStyle(ChatFormatting.GREEN)).append("> ")
                    .append(Component.translatable("naparnik.say." + key + "." + variant, args)));
        }
        return true;
    }

    /** The same as often as the owner asks. */
    public void tell(String key, Object... args) {
        say(key, 0, args);
    }

    // ------------------------------------------------------------------ saving

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        tag.putUUID("CompanionId", companionId);
        tag.putInt("Generation", generation);
        if (ownerId() != null) {
            tag.putUUID("OwnerId", ownerId());
        }
        tag.putInt("Order", order().ordinal());
        tag.putInt("ResumeOrder", resumeOrder.ordinal());
        tag.putInt("Stance", stance().ordinal());
        tag.putInt("Skin", skin());
        tag.putInt("Xp", xp);
        tag.putInt("Downed", isDowned() ? Math.max(1, downedTicks) : 0);
        tag.putBoolean("PickUp", picksUpItems());
        tag.putBoolean("Torches", placesTorches());
        tag.putBoolean("Shouts", shouts());
        tag.put("Lines", wit.save());
        if (beds.own() != null) {
            tag.putLong("OwnBed", beds.own().asLong());
        }
        tag.put("Trail", trail.save());
        ListTag kept = new ListTag();
        for (ItemStack stack : ownersThings) {
            kept.add(Compat.saveStack(stack, level()));
        }
        tag.put("OwnersThings", kept);
        tag.putBoolean("WaitingForNight", waitingForNight);
        tag.putInt("TargetY", targetY);
        tag.putInt("Direction", workDirection.get2DDataValue());
        tag.putLong("Anchor", anchor.asLong());
        if (home != null) {
            tag.putLong("Home", home.asLong());
            tag.putString("HomeDimension", homeDimension);
        }
        if (blueprint != null) {
            tag.put("Blueprint", blueprint.save());
        }
        tag.putString("OreList", wishes.write(null));
        if (place != null) {
            tag.putString("Place", place.name());
            if (destination != null) {
                tag.putLong("Destination", destination.asLong());
            }
            if (purpose != null) {
                tag.putString("Purpose", purpose.name());
            }
        }
        if (delivering) {
            tag.putBoolean("BrokenOff", brokenOff);
            CompoundTag things = new CompoundTag();
            parcel.forEach((item, count) -> things.putInt(net.minecraft.core.registries.BuiltInRegistries.ITEM.getKey(item).toString(), count));
            tag.put("Parcel", things);
            tag.putString("Workplace", workplace);
        }
        if (errand != null) {
            tag.putString("Errand", errand == wishes ? "" : errand.write(null));
        }
        ListTag items = new ListTag();
        for (int i = 0; i < storage.getContainerSize(); i++) {
            ItemStack stack = storage.getItem(i);
            if (!stack.isEmpty()) {
                CompoundTag entry = new CompoundTag();
                entry.putInt("Slot", i);
                entry.put("Item", Compat.saveStack(stack, level()));
                items.add(entry);
            }
        }
        tag.put("Storage", items);
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        if (tag.hasUUID("CompanionId")) {
            companionId = tag.getUUID("CompanionId");
        }
        generation = tag.getInt("Generation");
        setOwnerId(tag.hasUUID("OwnerId") ? tag.getUUID("OwnerId") : null);
        setOrderRaw(Order.byId(tag.getInt("Order")));
        resumeOrder = Order.byId(tag.getInt("ResumeOrder"));
        Stance stance = Stance.byId(tag.getInt("Stance"));
        setStance(stance == Stance.PASSIVE ? Stance.AGGRESSIVE : stance); // holding fire is for the moment only
        setSkin(tag.getInt("Skin"));
        xp = tag.getInt("Xp");
        setCompanionLevel(Math.min(MAX_LEVEL, 1 + xp / XP_PER_LEVEL));
        applyLevel();
        if (tag.contains("Health", Tag.TAG_ANY_NUMERIC)) {
            setHealth(tag.getFloat("Health")); // read once more: the level bonus raises the cap
        }
        downedTicks = tag.getInt("Downed");
        setDowned(downedTicks > 0);
        setPose(downedTicks > 0 ? Pose.SLEEPING : Pose.STANDING);
        setPicksUpItems(!tag.contains("PickUp") || tag.getBoolean("PickUp"));
        setPlacesTorches(!tag.contains("Torches") || tag.getBoolean("Torches"));
        setShouts(!tag.contains("Shouts") || tag.getBoolean("Shouts"));
        wit.load(tag.getCompound("Lines"));
        beds.setOwn(tag.contains("OwnBed") ? BlockPos.of(tag.getLong("OwnBed")) : null);
        clearSleepingPos();
        targetY = tag.contains("TargetY") ? tag.getInt("TargetY") : Integer.MIN_VALUE;
        workDirection = Direction.from2DDataValue(tag.getInt("Direction"));
        anchor = BlockPos.of(tag.getLong("Anchor"));
        home = tag.contains("Home") ? BlockPos.of(tag.getLong("Home")) : null;
        homeDimension = tag.getString("HomeDimension");
        syncHome(homeHere());
        trail.load(tag.getCompound("Trail"));
        ownersThings.clear();
        for (Tag stack : tag.getList("OwnersThings", Tag.TAG_COMPOUND)) {
            ownersThings.add(Compat.loadStack((CompoundTag) stack, level()));
        }
        waitingForNight = tag.getBoolean("WaitingForNight");
        blueprint = tag.contains("Blueprint") ? Blueprint.load(tag.getCompound("Blueprint")) : null;
        storage.clearContent();
        ListTag items = tag.getList("Storage", Tag.TAG_COMPOUND);
        for (int i = 0; i < items.size(); i++) {
            CompoundTag entry = items.getCompound(i);
            int slot = entry.getInt("Slot");
            if (slot >= 0 && slot < storage.getContainerSize()) {
                storage.setItem(slot, Compat.loadStack(entry.getCompound("Item"), level()));
            }
        }
        wishes = OreList.read(tag.getString("OreList"));
        place = dev.naparnik.job.Place.byName(tag.getString("Place"));
        destination = place == null || !tag.contains("Destination") ? null : BlockPos.of(tag.getLong("Destination"));
        delivering = tag.contains("Parcel");
        brokenOff = tag.getBoolean("BrokenOff");
        parcel.clear();
        if (delivering) {
            CompoundTag things = tag.getCompound("Parcel");
            things.getAllKeys().forEach(id -> parcel.put(net.minecraft.core.registries.BuiltInRegistries.ITEM.get(net.minecraft.resources.ResourceLocation.tryParse(id)), things.getInt(id)));
            workplace = tag.getString("Workplace");
        }
        purpose = place == null ? null : java.util.Arrays.stream(Order.values()).filter(o -> o.name().equals(tag.getString("Purpose"))).findFirst().orElse(null);
        errand = !tag.contains("Errand") ? null : tag.getString("Errand").isEmpty() ? wishes : OreList.readEndless(tag.getString("Errand"));
        syncOreList();
    }

    @Override
    public void remove(RemovalReason reason) {
        if (!level().isClientSide && !snapshotSuppressed && reason == RemovalReason.UNLOADED_TO_CHUNK) {
            Companions.track(this);
        }
        super.remove(reason);
    }
}
