package dev.kratos.entity;

import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.AgeableMob;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.RandomLookAroundGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.ai.goal.target.OwnerHurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.OwnerHurtTargetGoal;
import net.minecraft.world.entity.animal.AbstractGolem;
import net.minecraft.world.entity.boss.enderdragon.EndCrystal;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.npc.AbstractVillager;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.BlockPathTypes;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.registries.ForgeRegistries;

import javax.annotation.Nullable;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Kratos of the third war against the gods. He fights, he follows, and he does not die: he goes down on one knee and gets up again. */
public class KratosEntity extends TamableAnimal {
    /** Which move, how short the chains are, and a number that makes every one of them new. */
    private static final EntityDataAccessor<Integer> MOVE = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    /** The way he faces while he fights, in degrees, without a jump at the full circle. */
    private static final EntityDataAccessor<Float> HEADING = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.FLOAT);
    /** The one on the hook, how many ticks the blade needs to get there, and whether it is on its way back. */
    private static final EntityDataAccessor<Integer> HOOKED = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> FLIGHT = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Boolean> BACK = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> DRAWN = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    /** Whether he fights with the axe, and not with the blades. */
    private static final EntityDataAccessor<Boolean> AXE = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> RAGING = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    /** The rage is near: the red on his skin begins to flash. */
    private static final EntityDataAccessor<Boolean> STIRRED = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    /** The Blade of Olympus is in his hand: as long as he rages, and for the end of somebody who is on his knees. */
    private static final EntityDataAccessor<Boolean> SWORD = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    /** Who is on his knees before him (0: nobody). */
    private static final EntityDataAccessor<Integer> DOOMED = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    /** It is dark around him, and the red on his skin burns. */
    private static final EntityDataAccessor<Boolean> SHINES = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private final Torch torch = new Torch();
    /** When it has begun or ended, as his picture counts. */
    public int shoneAt = -100;
    private static final EntityDataAccessor<Boolean> KNEELING = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> STAY = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Integer> LEVEL = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> SOULS = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);

    public static final int MAX_LEVEL = 5;
    /** Souls it takes to get from one level of the blades to the next. */
    private static final int[] PRICE = {0, 60, 160, 340, 640};
    /** He is a little taller than other men. */
    public static final float SIZE = 1.08F;
    /** From his feet up to the shoulders, where the chains turn round. */
    public static final double SHOULDER = 1.55D * SIZE;
    /** From his shoulder to the head of the axe. */
    public static final double AXE_REACH = 2.6D;
    /** Which move it is, how short he takes the chains (five bits), and how many there have been. */
    private static final int SHIFT = Move.BITS + 5;
    public static final double THROW_RANGE = 22.0D;
    /** More than snow alone can do: whoever has so many ticks of frost in him is a block of ice. */
    public static final int ICE = 200;
    /** Length of a blade in his hand. */
    public static final double BLADE = 1.0D;
    public static final double HOOK_RANGE = 16.0D;
    private static final double HOOK_SPEED = 2.4D;
    private static final int KNEEL_TICKS = 110;
    private static final int SHEATHE_AFTER = 120;

    /** How many combinations he has begun, and how many of them he has gone through to the end. */
    public final int[] tally = new int[2];
    /** A hundred and fifty hearts. */
    public static final double HEALTH = 300.0D;
    /** So much of it boils over. */
    public static final int FULL = 1000;
    /** So long he is in a rage. */
    public static final int RAGE_TICKS = 300;
    private int fury;
    private int rageLeft;
    private int blowAt;
    /** For the client: since when he has been raging, or has not any more. */
    public int ragedAt = -100;
    private int moveTick;
    private final Set<Integer> struck = new HashSet<>();
    /** How far the leap he is in the middle of carries him. */
    private double leap;
    private int hookTick;
    private int hookRest;
    private int bigRest;
    private int gripRest;
    private int rollRest;
    private int parryRest;
    private int sweepRest;
    private int throwRest;
    /** Where the axe is while he has not got it. */
    private Vec3 axeAt = Vec3.ZERO;
    /** The one whose blow he has just parried. */
    @Nullable
    private LivingEntity rash;
    private float heading;
    private float headingBefore;
    private float turning;
    /** Where the running move is meant to go. */
    private float goal;
    /** The one he is reaching for. */
    @Nullable
    private LivingEntity victim;
    private int kneel;
    private boolean mortal;
    private int calm;
    private int killsInARow;
    private final Throat throat = new Throat(this);
    private final Edge edge = new Edge(this);
    /** The last one he has beaten was a great one. */
    private List<Voice> triumph;
    private int stoodUpAt = -10000;
    private int fightingSince = -1;
    private int generation;

    // What the client needs to draw it: the move that is on, and the one before it, whose blade may still be flying home.
    public Move clientMove = Move.NONE;
    public int clientStart;
    private float clientShort = 1.0F;
    private float lastShort = 1.0F;
    private float shown;
    private final float[] headings = new float[128];
    public Move lastMove = Move.NONE;
    public int lastStart;
    public int hookBackAt = -1;
    public int drawnAt = -100;
    public int kneltAt = -100;
    public int axeSince = -100;
    public Vec3 hookEnd = Vec3.ZERO;
    /** Where he was in the last ticks: the fire stays in the air while he moves on. */
    private final Vec3[] been = new Vec3[128];

    public KratosEntity(EntityType<? extends KratosEntity> type, Level level) {
        super(type, level);
        setMaxUpStep(1.25F);
        setPersistenceRequired();
        setPathfindingMalus(BlockPathTypes.DANGER_FIRE, 0.0F);
        setPathfindingMalus(BlockPathTypes.DAMAGE_FIRE, 0.0F);
        xpReward = 0;
    }

    public static AttributeSupplier.Builder attributes() {
        return Mob.createMobAttributes().add(Attributes.MAX_HEALTH, HEALTH).add(Attributes.MOVEMENT_SPEED, 0.34D).add(Attributes.ATTACK_DAMAGE, 8.0D)
                .add(Attributes.ARMOR, 20.0D).add(Attributes.ARMOR_TOUGHNESS, 8.0D).add(Attributes.KNOCKBACK_RESISTANCE, 0.9D).add(Attributes.FOLLOW_RANGE, 40.0D);
    }

    @Override
    protected void defineSynchedData() {
        super.defineSynchedData();
        entityData.define(MOVE, 0);
        entityData.define(HEADING, 0.0F);
        entityData.define(HOOKED, 0);
        entityData.define(FLIGHT, 0);
        entityData.define(BACK, false);
        entityData.define(DRAWN, false);
        entityData.define(KNEELING, false);
        entityData.define(RAGING, false);
        entityData.define(STIRRED, false);
        entityData.define(SWORD, false);
        entityData.define(SHINES, false);
        entityData.define(DOOMED, 0);
        entityData.define(AXE, false);
        entityData.define(STAY, false);
        entityData.define(LEVEL, 1);
        entityData.define(SOULS, 0);
    }

    @Override
    protected void registerGoals() {
        goalSelector.addGoal(0, new FloatGoal(this));
        goalSelector.addGoal(2, new BladeGoal(this));
        goalSelector.addGoal(4, new FollowGoal(this));
        goalSelector.addGoal(5, new PostGoal(this));
        goalSelector.addGoal(8, new LookAtPlayerGoal(this, Player.class, 10.0F));
        goalSelector.addGoal(9, new RandomLookAroundGoal(this));
        targetSelector.addGoal(1, new OwnerHurtByTargetGoal(this));
        targetSelector.addGoal(2, new OwnerHurtTargetGoal(this));
        targetSelector.addGoal(3, new HurtByTargetGoal(this));
        targetSelector.addGoal(4, new NearestAttackableTargetGoal<>(this, Mob.class, 3, true, false, enemy -> isThreat(enemy) && isWorthIt(enemy)) {
            @Override
            protected AABB getTargetSearchArea(double range) {
                return getBoundingBox().inflate(range, 14.0D, range); // up and down the hills as well
            }
        });
    }

    // ------------------------------------------------------------------ friends and enemies

    /** Those he never touches, not even by accident: players, their animals and companions, villagers and golems. */
    public boolean isFriend(Entity entity) {
        if (entity == this || entity instanceof Player || entity instanceof KratosEntity || entity instanceof AbstractVillager villager && !dev.kratos.Prey.isImpostor(villager)) {
            return true;
        }
        if (entity instanceof OwnableEntity pet && pet.getOwnerUUID() != null || entity instanceof AbstractGolem && !(entity instanceof Enemy)) {
            return true;
        }
        var id = ForgeRegistries.ENTITY_TYPES.getKey(entity.getType());
        return id != null && "naparnik".equals(id.getNamespace());
    }

    /** Every monster there is, whether it has done anything yet or not, whatever is made to hunt players, and whatever else goes for his friends. Animals he leaves in peace. */
    private boolean isThreat(LivingEntity entity) {
        if (isFriend(entity)) {
            return false;
        }
        if (entity instanceof Mob mob && mob.getTarget() != null && isFriend(mob.getTarget())) {
            return true;
        }
        return (entity instanceof Enemy || entity.getType().getCategory() == net.minecraft.world.entity.MobCategory.MONSTER || entity instanceof Mob mob && dev.kratos.Prey.hunts(mob)) && !isSpared(entity);
    }

    /** Until when the piglins are left alone, and when he has looked last. */
    private int marketUntil, marketSeen = -100;

    /**
     * Piglins, as long as somebody trades with them: they have got gold in their hands, or the owner has, or Patrick is about to give them some.
     * And in the End the endermen have to wait until the dragon is dead, or he would never get to it.
     */
    public boolean isSpared(LivingEntity entity) {
        if (entity instanceof net.minecraft.world.entity.monster.EnderMan) {
            return level() instanceof ServerLevel world && world.dimension() == Level.END && !world.getDragons().isEmpty();
        }
        if (!(entity instanceof net.minecraft.world.entity.monster.piglin.Piglin)) {
            return false;
        }
        if (tickCount - marketSeen >= 10) {
            marketSeen = tickCount;
            LivingEntity owner = getOwner();
            if (owner != null && owner.level() == level() && owner.isHolding(net.minecraft.world.item.Items.GOLD_INGOT) || !level().getEntitiesOfClass(Mob.class, getBoundingBox().inflate(SIGHT, 14.0D, SIGHT),
                    each -> each instanceof net.minecraft.world.entity.monster.piglin.Piglin && each.getOffhandItem().is(net.minecraft.tags.ItemTags.PIGLIN_LOVED) || barters(each)).isEmpty()) {
                marketUntil = tickCount + 100;
            }
        }
        return tickCount < marketUntil;
    }

    /** Whether that is a companion of the other mod who has been sent to the piglins. */
    private static boolean barters(Entity entity) {
        var id = ForgeRegistries.ENTITY_TYPES.getKey(entity.getType());
        if (id == null || !"naparnik".equals(id.getNamespace())) {
            return false;
        }
        try {
            return "BARTER".equals(String.valueOf(entity.getClass().getMethod("order").invoke(entity)));
        } catch (ReflectiveOperationException e) {
            return false;
        }
    }

    public static final float SIGHT = 34.0F;
    /** How far from his post he goes for somebody. */
    public static final float WATCH = 24.0F;
    /** Those he cannot get at, and until when he leaves them alone. */
    private final java.util.Map<Integer, Integer> beyond = new java.util.HashMap<>();
    /** Where he has been told to stay. */
    @Nullable
    private Vec3 post;

    /** Every one he sees, as long as it does not lead him too far away from the owner or from his post. */
    private boolean isWorthIt(LivingEntity enemy) {
        if (beyond.getOrDefault(enemy.getId(), 0) > tickCount || distanceTo(enemy) > SIGHT) {
            return false;
        }
        LivingEntity owner = getOwner();
        if (isStaying()) {
            return enemy.position().distanceTo(post()) < WATCH;
        }
        return owner == null || owner.level() != level() || owner.distanceTo(enemy) < SIGHT + 6.0F;
    }

    /** As good as new. */
    public void refresh() {
        kneel = 0;
        entityData.set(KNEELING, false);
        clearFire();
        setHealth(getMaxHealth());
    }

    public void leaveAlone(LivingEntity enemy) {
        beyond.values().removeIf(until -> until < tickCount);
        beyond.put(enemy.getId(), tickCount + 300);
        setTarget(null);
    }

    public Vec3 post() {
        return post == null ? position() : post;
    }

    @Override
    public boolean canAttack(LivingEntity target) {
        return !isFriend(target) && !(isSpared(target) && !(target instanceof Mob mob && mob.getTarget() != null && isFriend(mob.getTarget()))) && super.canAttack(target);
    }

    @Override
    public boolean wantsToAttack(LivingEntity target, LivingEntity owner) {
        return !isFriend(target);
    }

    @Override
    public boolean isAlliedTo(Entity other) {
        return isFriend(other) || super.isAlliedTo(other);
    }

    // ------------------------------------------------------------------ moves

    public Move move() {
        return Move.values()[entityData.get(MOVE) & (1 << Move.BITS) - 1];
    }

    public int moveTick() {
        return moveTick;
    }

    /** The direction he strikes in at this moment. */
    public float heading() {
        return heading;
    }

    /** How far he takes the chains in for this blow. */
    private float shortened() {
        return 0.5F + (entityData.get(MOVE) >> Move.BITS & 31) / 62.0F;
    }

    public boolean mayStrike() {
        return !isKneeling() && (move() == Move.NONE || moveTick >= move().next) && (!move().chained() || entityData.get(BACK));
    }

    public double reach() {
        return 5.2D + 0.35D * (bladeLevel() - 1);
    }

    public int bladeLevel() {
        return entityData.get(LEVEL);
    }

    public int souls() {
        return entityData.get(SOULS);
    }

    public boolean isDrawn() {
        return entityData.get(DRAWN);
    }

    public int stirredAt = -100;

    public boolean isStirred() {
        return entityData.get(STIRRED);
    }

    // ------------------------------------------------------------------ the end of somebody

    /** For the client: who is on his knees, and before whom. */
    public static final java.util.Map<Integer, KratosEntity> KNEES = new java.util.HashMap<>();
    public int doomedAt = -100;
    public int swordAt = -100;
    @Nullable
    private LivingEntity doomed;
    private int fate;
    private int doomTick;
    private int doomRest;
    /** What is to become of the next great one: each time something else. */
    private int fates = random.nextInt(3);
    private final java.util.Map<java.util.UUID, Integer> chosen = new java.util.HashMap<>();

    public boolean hasSword() {
        return entityData.get(SWORD);
    }

    public int doomedId() {
        return entityData.get(DOOMED);
    }

    @Nullable
    public LivingEntity doomed() {
        return doomed;
    }

    public int fate() {
        return fate;
    }

    /** What is to become of this one. */
    public void choose(LivingEntity enemy, int fate) {
        chosen.put(enemy.getUUID(), fate);
    }

    /** The last blow is about to fall. Whether he makes something else of it. */
    boolean dooms(LivingEntity enemy) {
        if (Doom.finishing || doomed != null || isKneeling() || isVehicle() || !isAlive() || isFriend(enemy) || distanceTo(enemy) > 16.0F) {
            return false;
        }
        Integer what = chosen.remove(enemy.getUUID());
        if (what == null && Doom.great(enemy)) {
            what = fates = (fates + 1) % 3;
        } else if (what == null) { // for the small ones only now and then, when nobody else is left to fight
            what = doomRest <= 0 && enemy.onGround() && Doom.kneels(enemy) && distanceTo(enemy) < 6.0F && enemiesWithin(12.0D).stream().allMatch(other -> other == enemy) && random.nextInt(3) == 0 ? Doom.KNEES : Doom.PIECES;
        }
        if (what == Doom.KNEES && !Doom.kneels(enemy)) {
            what = Doom.HANDS;
        }
        if (what == Doom.HANDS && (enemy.getBbHeight() > 3.0F || enemy.getBbWidth() > 1.5F) || what == Doom.PIECES) {
            return false;
        }
        doomed = enemy;
        fate = what;
        doomTick = 0;
        doomRest = 500;
        Doom.hold(enemy);
        if (fate == Doom.KNEES) {
            entityData.set(DOOMED, enemy.getId());
        }
        setTarget(enemy);
        return true;
    }

    /** It is over, one way or the other; if he still lives, he may go on fighting. */
    private void spare() {
        if (doomed != null) {
            if (doomed.isAlive()) {
                Doom.free(doomed);
                chosen.put(doomed.getUUID(), Doom.PIECES);
            }
            doomed = null;
        }
        if (move() != Move.IMPALE && !level().isClientSide) {
            entityData.set(DOOMED, 0);
            entityData.set(SWORD, isRaging());
        }
    }

    private void tickDoom(ServerLevel level) {
        doomRest--;
        if (doomed == null) {
            if (!isRaging() && hasSword() && !move().sword() || doomedId() != 0 && move() != Move.IMPALE) {
                spare();
            }
            return;
        }
        if (!doomed.isAlive() || doomed.level() != level || isKneeling() || !isAlive() || ++doomTick > 240 && move() != Move.IMPALE && move() != Move.TEAR || distanceTo(doomed) > 24.0F) {
            spare();
            return;
        }
        doomed.clearFire();
        doomed.setTicksFrozen(0);
        if (doomed.isPassenger()) {
            return;
        }
        if (!doomed.onGround()) { // he does not move by himself any more, so he has to be let down
            doomed.move(net.minecraft.world.entity.MoverType.SELF, new Vec3(0.0D, -0.45D, 0.0D));
        }
        if (move() != Move.IMPALE) { // he looks at the one who has beaten him
            float yaw = (float) Math.toDegrees(Mth.atan2(doomed.getX() - getX(), getZ() - doomed.getZ()));
            float to = doomed.yBodyRot + Mth.clamp(Mth.wrapDegrees(yaw - doomed.yBodyRot), -14.0F, 14.0F);
            face(doomed, to);
        }
        if (fate == Doom.KNEES && move() == Move.SUMMON) { // he makes room for the sword, step by step
            Vec3 way = position().subtract(doomed.position()).multiply(1.0D, 0.0D, 1.0D);
            double room = 2.55D + doomed.getBbWidth() * 0.45D - way.length();
            if (room > 0.05D && way.lengthSqr() > 0.01D && floorAhead(way.normalize(), 0.8D)) {
                way = way.normalize().scale(Math.min(0.17D, room * 0.4D));
                setDeltaMovement(way.x, getDeltaMovement().y, way.z);
                hasImpulse = true;
            }
        }
        if (fate == Doom.KNEES && doomTick == 9) {
            throat.answer(Voice.LAST_WORD);
        }
        if (fate == Doom.KNEES && doomTick == 7) {
            Vec3 low = doomed.position();
            level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, level.getBlockState(doomed.blockPosition().below())), low.x, low.y + 0.1D, low.z, 30, doomed.getBbWidth() * 0.5D, 0.05D, doomed.getBbWidth() * 0.5D, 0.1D);
            level.playSound(null, low.x, low.y, low.z, SoundEvents.GENERIC_BIG_FALL, getSoundSource(), 1.0F, doomed instanceof net.minecraft.world.entity.monster.warden.Warden ? 0.6F : 0.9F);
        }
    }

    private static void face(LivingEntity who, float yaw) {
        who.setYRot(yaw);
        who.setYBodyRot(yaw);
        who.setYHeadRot(yaw);
        who.setXRot(0.0F);
    }

    /** The light gathers in his hand. */
    void takeSword() {
        entityData.set(SWORD, true);
        begin(Move.SUMMON, doomed == null ? getYRot() : yawTo(doomed));
    }

    /** The end of somebody who is on his knees. */
    private void tickImpale(ServerLevel level) {
        if (doomed == null) {
            if (moveTick < Move.OUT) {
                stopMove(); // somebody has taken him away
            }
            return;
        }
        Vec3 ahead = Move.direction(Vec3.ZERO, heading);
        Vec3 want = doomed.position().subtract(ahead.scale(1.35D + doomed.getBbWidth() * 0.45D + Move.away(moveTick + 1.0F)));
        Vec3 way = want.subtract(position()).multiply(1.0D, 0.0D, 1.0D);
        if (way.length() > 0.42D) {
            way = way.normalize().scale(0.42D);
        }
        setDeltaMovement(way.x, getDeltaMovement().y, way.z);
        hasImpulse = true;
        if (moveTick < 12) {
            face(doomed, heading + 180.0F);
        }
        Vec3 heart = doomed.position().add(0.0D, Doom.heart(doomed), 0.0D);
        Vec3 back = heart.add(ahead.scale(doomed.getBbWidth() * 0.5D));
        if (moveTick == Move.IN || moveTick == Move.DEEPER) {
            boolean first = moveTick == Move.IN;
            throat.sound(Voice.STAB);
            if (!first) {
                throat.shout(Voice.HEAVY, 1.0F);
            }
            burst(level, back, first ? 40 : 26, 0.6D);
            ice(level, IceOptions.FLASH, back, Vec3.ZERO, first ? 2.2F : 1.6F, 0.0F, 0.0F, 0);
            if (bleeds(doomed)) {
                for (int i = 0; i < (first ? 26 : 16); i++) { // out of his back
                    level.sendParticles(KratosMod.BLOOD.get(), back.x, back.y, back.z, 0, ahead.x * 0.2D + random.nextGaussian() * 0.06D, 0.05D + 0.14D * random.nextDouble(), ahead.z * 0.2D + random.nextGaussian() * 0.06D, 1.0D);
                }
            }
            level.broadcastDamageEvent(doomed, damageSources().mobAttack(this));
            if (doomed instanceof net.minecraft.world.entity.monster.warden.Warden) {
                level.playSound(null, heart.x, heart.y, heart.z, first ? SoundEvents.WARDEN_HURT : SoundEvents.WARDEN_AGITATED, doomed.getSoundSource(), 2.0F, 0.75F);
                level.sendParticles(ParticleTypes.SCULK_SOUL, heart.x, heart.y + 0.3D, heart.z, 6, 0.4D, 0.4D, 0.4D, 0.03D);
            }
        }
        if (moveTick > Move.IN && moveTick < Move.OUT) { // the light eats its way out of him
            Vec3 front = heart.subtract(ahead.scale(doomed.getBbWidth() * 0.4D));
            for (int i = 0; i < 2; i++) {
                Vec3 spot = i == 0 ? front : back;
                double side = i == 0 ? -1.0D : 1.0D;
                level.sendParticles(KratosMod.SPARK.get(), spot.x, spot.y, spot.z, 0, ahead.x * side + random.nextGaussian() * 0.5D, 0.3D + random.nextGaussian() * 0.5D, ahead.z * side + random.nextGaussian() * 0.5D, 0.32D);
            }
            if (bleeds(doomed) && moveTick % 2 == 0) {
                level.sendParticles(KratosMod.BLOOD.get(), front.x, front.y - 0.05D, front.z, 0, -ahead.x * 0.05D, 0.02D, -ahead.z * 0.05D, 1.0D);
            }
        }
        if (moveTick == Move.OUT - 1) {
            rip(level, doomed, ahead, GibOptions.OPEN); // a tick before he is gone, so that one does not see a gap
        } else if (moveTick == Move.OUT) {
            LivingEntity enemy = doomed;
            Vec3 top = enemy.position().add(0.0D, enemy.getBbHeight() * 0.8D, 0.0D);
            burst(level, top, 80, 1.0D);
            ice(level, IceOptions.FLASH, top, Vec3.ZERO, 3.0F, 0.0F, 0.0F, 0);
            if (bleeds(enemy)) {
                for (int i = 0; i < 60; i++) {
                    level.sendParticles(KratosMod.BLOOD.get(), top.x, top.y - 0.6D * random.nextDouble(), top.z, 0, random.nextGaussian() * 0.10D, 0.18D + 0.34D * random.nextDouble(), random.nextGaussian() * 0.10D, 1.0D);
                }
            }
            doomed = null;
            finish(enemy);
            if (enemy.isDeadOrDying()) {
                enemy.remove(RemovalReason.KILLED); // from now on one sees what is left of him
            }
            noise(SoundEvents.PLAYER_ATTACK_CRIT, 1.0F, 0.5F);
        }
    }

    /** The rage has burnt out: he ends the blow he has begun, and that is that. */
    public boolean isSpent() {
        return rageLeft <= 0;
    }

    public boolean isRaging() {
        return entityData.get(RAGING);
    }

    public int fury() {
        return fury;
    }

    public boolean isKneeling() {
        return entityData.get(KNEELING);
    }

    public boolean isStaying() {
        return entityData.get(STAY);
    }

    public int hookFlight() {
        return entityData.get(FLIGHT);
    }

    @Nullable
    public Entity hooked() {
        return level().getEntity(entityData.get(HOOKED));
    }

    /** The great moves take their time to come back. */
    public boolean canGoWild() {
        return bigRest <= 0;
    }

    public boolean canHook() {
        return hookRest <= 0;
    }

    /** Creepers he keeps away from himself, but not with the same blow all the time. */
    public boolean canSweep() {
        return sweepRest <= 0;
    }

    public void begin(Move move, float yaw) {
        if (move == Move.RINGS) {
            sweepRest = 60;
        }
        if (move.runic()) {
            runicRest = move.ticks + 70;
        }
        if (!move.sword() && move.axe() != hasAxe() && (move.axe() || move.strikes.length > 0 || move.chained())) {
            entityData.set(AXE, move.axe());
        }
        if (!isDrawn()) {
            entityData.set(DRAWN, true);
        }
        if (move() == Move.NONE) {
            heading += Mth.wrapDegrees(yBodyRot - heading);
            headingBefore = heading;
            turning = 0.0F;
        }
        goal = move == Move.SHOUT ? heading : yaw;
        leap = getTarget() == null || move == Move.ROLL ? move.leap() : Mth.clamp(distanceTo(getTarget()) - (move == Move.SKYFALL ? 2.6D : move.fist() ? 2.0D : 4.7D), 0.0D, move.leap());
        // The blade is to come down on the enemy, not behind him.
        double fit = getTarget() == null ? 1.0D : (distanceTo(getTarget()) - leap - 0.45D) / (1.1D * (reach() - BLADE));
        int taken = Math.round((float) (Mth.clamp(fit, move.shortest(), 1.0D) - 0.5D) * 62.0F);
        int number = (entityData.get(MOVE) >>> SHIFT) + 1 & 0xFFFFF;
        entityData.set(MOVE, number << SHIFT | taken << Move.BITS | move.ordinal());
        edge.turn(move, moveTick);
        moveTick = 0;
        struck.clear();
        calm = 0;
        if (!level().isClientSide) {
            switch (move) {
                case SHOUT -> throat.shout(isRaging() ? Voice.RAGE : Voice.ROAR, 1.0F); // in his rage he is crying already
                case HOOK, ZIP, THROW, ROLL -> throat.shout(Voice.EFFORT, 0.85F);
                case RAM, CYCLONE, TARTARUS, HYPERION -> throat.shout(Voice.RAGE, 1.0F);
                case HURL -> throat.shout(Voice.HEAVY, 1.0F);
                default -> {
                }
            }
        }
        if (move.grabs() < 0) {
            ejectPassengers();
        }
        if (move == Move.CYCLONE || move != Move.ROLL && move.leap() > 2.0D) {
            bigRest = 110;
        }
        if (move == Move.ROLL || move == Move.HURL || move == Move.PARRY) {
            noise(SoundEvents.PLAYER_ATTACK_SWEEP, 0.7F, 0.55F);
        } else if (move != Move.NONE && move != Move.SHOUT) {
            noise(SoundEvents.CHAIN_PLACE, 1.0F, 0.75F);
            if (move.chained()) {
                noise(SoundEvents.TRIDENT_THROW, 0.9F, 0.7F);
            }
        }
    }

    private void noise(SoundEvent sound, float volume, float pitch) {
        if (Edge.replaces(move(), sound)) {
            return;
        }
        level().playSound(null, getX(), getY() + 1.0D, getZ(), sound, getSoundSource(), volume * hush(), pitch * (0.94F + random.nextFloat() * 0.12F));
    }

    /** After all his other wishes, so that this one counts. */
    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        Fuse.watch(this);
        if (throat.isSpeaking() && getTarget() == null && getOwner() != null && getOwner().level() == level() && distanceTo(getOwner()) < 16.0F) {
            getLookControl().setLookAt(getOwner(), 14.0F, 30.0F); // he looks at the one he speaks to, and nowhere else until he has finished
        }
    }

    /** While he says something, his weapons are not so loud: one is to understand every word. */
    float hush() {
        return throat.isSpeaking() ? 0.45F : 1.0F;
    }

    /** Throws a blade at somebody and drags him here, or both blades, and goes there himself. */
    public void chain(Move move, LivingEntity target) {
        entityData.set(HOOKED, target.getId());
        entityData.set(FLIGHT, move == Move.ZIP ? 6 : Math.max(2, (int) Math.ceil(distanceTo(target) / HOOK_SPEED)));
        entityData.set(BACK, false);
        hookTick = 0;
        begin(move, yawTo(target));
    }

    /** What he takes into his hands for the next fight. */
    void wield(boolean axe) {
        entityData.set(AXE, axe);
    }

    public boolean hasAxe() {
        return entityData.get(AXE);
    }

    public boolean canThrow() {
        return throwRest <= 0;
    }

    /** Throws the axe at somebody: simply, as a lance of frost, or straight through him and all behind him. */
    public void hurl(Move move, Entity target) {
        leaps = move == Move.STORM; // the Returning Storm begins with a throw
        if (leaps) {
            move = Move.THROW;
        }
        entityData.set(HOOKED, target.getId());
        entityData.set(FLIGHT, move == Move.SKADI ? Mth.clamp((int) Math.ceil((distanceTo(target) + 9.0D) / SKADI_SPEED), 4, 9) : Math.max(2, (int) Math.ceil(distanceTo(target) / (move == Move.LANCE || target instanceof EndCrystal ? 3.0D : 1.9D))));
        throwRest = target instanceof EndCrystal || target instanceof LivingEntity enemy && flies(enemy) ? 48 : 90; // what flies he can do nothing else to
        begin(move, yawTo(target));
    }

    /** Where the flying axe is while it goes round him: near enough to go through whoever is close. "yaw" is where he looked when he let go. */
    public static Vec3 orbit(Move.Flight flight, float tick, float yaw) {
        double turn = Math.toRadians(yaw + flight.angle(tick));
        float since = tick - flight.from();
        double far = flight.far() + 0.25D * Math.sin(since * 0.21D);
        if (flight.eager() > 0.0F) { // out of his hand it does not jump, it goes wider and wider
            far = Mth.lerp(Move.smooth(since / 4.0F), 1.3D, far);
        }
        return new Vec3(-Math.sin(turn) * far, 1.25D + 0.32D * Math.sin(since * 0.33D), Math.cos(turn) * far);
    }

    private float orbitYaw;

    /** It leaves his hand, bites, and comes back to it through all who stand in its way. */
    private void tickAxe(ServerLevel level, Move move) {
        if (move.orbits()) {
            tickOrbit(level, move);
            return;
        }
        if (move.catches() > 0) {
            home(level, move);
            return;
        }
        int since = moveTick - move.release();
        LivingEntity target = hooked() instanceof LivingEntity living && living.isAlive() ? living : null;
        if (since == 0) {
            edge.hurl(move);
            noise(SoundEvents.TRIDENT_THROW, 1.0F, move == Move.THROW ? 0.6F : 0.5F);
            noise(SoundEvents.PLAYER_ATTACK_SWEEP, 1.0F, 0.5F);
            if (move != Move.THROW) {
                noise(SoundEvents.PLAYER_HURT_FREEZE, 1.0F, 0.5F);
            }
            if (move == Move.SKADI) { // straight on, until something solid is in the way
                Vec3 from = position().add(0.0D, 1.35D, 0.0D);
                Vec3 to = from.add(Move.direction(Vec3.ZERO, heading).scale(SKADI_SPEED * hookFlight()));
                axeAt = to;
            }
        }
        if (move == Move.SKADI) {
            pierce(level, since);
            return;
        }
        if (target != null) {
            axeAt = target instanceof EnderDragon ? mark(target, 1.0F) : target.getBoundingBox().getCenter();
        }
        if (hooked() instanceof EndCrystal crystal) {
            axeAt = mark(crystal, 1.0F);
            if (since == hookFlight()) {
                burst(level, axeAt, 60, 0.9D);
                crystal.hurt(damageSources().mobAttack(this), 20.0F);
            }
        }
        if (since == hookFlight()) {
            boolean lance = move == Move.LANCE;
            if (target != null && hasLineOfSight(target) && (distanceTo(target) < THROW_RANGE + 4.0D || flies(target) && distanceTo(target) < 48.0F)) {
                strike(target, new Move.Strike(0, 0, lance ? 3.0F : 1.9F, false, false, -1, 0.0D));
                freeze(target, lance ? 90 : 55);
                if (lance) {
                    glacier(level, target.position(), 2.6D, 1.4F);
                }
            }
            level.playSound(null, axeAt.x, axeAt.y, axeAt.z, SoundEvents.TRIDENT_HIT, getSoundSource(), 1.0F, 0.6F);
            level.playSound(null, axeAt.x, axeAt.y, axeAt.z, SoundEvents.PLAYER_HURT_FREEZE, getSoundSource(), 1.0F, 0.7F);
            level.sendParticles(ParticleTypes.SNOWFLAKE, axeAt.x, axeAt.y, axeAt.z, 24, 0.3D, 0.4D, 0.3D, 0.12D);
        } else if (since >= hookFlight() + 9) {
            boolean storm = leaps && target != null && distanceTo(target) < 13.0F && Math.abs(target.getY() - getY()) < 2.0D && floorAhead(Move.direction(Vec3.ZERO, yawTo(target)), Math.max(0.0D, distanceTo(target) - 2.0D));
            begin(storm ? Move.STORM : Move.RECALL, target == null ? heading : yawTo(target));
        }
    }

    private static final double SKADI_SPEED = 3.0D;

    /** How far the axe of Skadi's Edge has flown after so many ticks: whoever watches works it out in the same way. */
    public Vec3 skadi(float since) {
        return Move.direction(Vec3.ZERO, level().isClientSide ? headingAt(clientStart + Move.SKADI.release()) : heading).scale(SKADI_SPEED * Mth.clamp(since, 0.0F, hookFlight()));
    }

    private void pierce(ServerLevel level, int since) {
        if (since > 0 && since <= hookFlight()) {
            Vec3 from = position().add(0.0D, 1.35D, 0.0D);
            Vec3 a = from.add(skadi(since - 1));
            Vec3 b = from.add(skadi(since));
            for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(a, b).inflate(1.0D), this::mayHit)) {
                if (struck.add(enemy.getId()) && crosses(enemy, 0.7D, a, b)) {
                    strike(enemy, new Move.Strike(0, 0, 2.2F, false, true, -1, 0.0D));
                    freeze(enemy, 50);
                }
            }
            for (int i = 0; i < 3; i++) { // a furrow of ice under its way
                Vec3 on = a.lerp(b, (i + random.nextDouble()) / 3.0D);
                Vec3 low = ground(level, on.x + random.nextGaussian() * 0.25D, getY(), on.z + random.nextGaussian() * 0.25D);
                if (low != null) {
                    ice(level, i == 1 ? IceOptions.RIME : IceOptions.CRYSTAL, low, Vec3.ZERO, 0.7F + 0.5F * random.nextFloat(), 24.0F, heading + (random.nextBoolean() ? 80.0F : -80.0F), i);
                }
            }
            if (since % 2 == 1) {
                ice(level, IceOptions.BLADE, a, b.subtract(a).scale(0.55D), 1.5F, since % 4 == 1 ? 90.0F : 0.0F, heading, 0);
            }
            splinters(level, b, 5, Vec3.ZERO, 0.16D);
            axeAt = b;
        } else if (since >= hookFlight() + 7) {
            begin(Move.RECALL, heading);
        }
    }

    /** Whether the way from one place to the other touches somebody, also if it begins or ends within them. */
    private static boolean crosses(LivingEntity enemy, double wide, Vec3 from, Vec3 to) {
        AABB body = enemy.getBoundingBox().inflate(wide);
        return body.contains(from) || body.contains(to) || body.clip(from, to).isPresent();
    }

    /** Back into his hand. */
    private void home(ServerLevel level, Move move) {
        int until = move.catches();
        if (moveTick == 1) {
            noise(SoundEvents.TRIDENT_RETURN, 1.2F, 0.7F);
        }
        if (moveTick <= until) {
            Vec3 hand = position().add(0.0D, SHOULDER, 0.0D);
            Vec3 a = axeAt.lerp(hand, (moveTick - 1.0D) / until);
            Vec3 b = axeAt.lerp(hand, (double) moveTick / until);
            for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(a, b).inflate(0.9D), this::mayHit)) {
                if (struck.add(enemy.getId()) && crosses(enemy, 0.6D, a, b)) {
                    strike(enemy, new Move.Strike(0, 0, 0.9F, false, false, -1, 0.0D));
                }
            }
            level.sendParticles(ParticleTypes.SNOWFLAKE, b.x, b.y, b.z, 2, 0.1D, 0.1D, 0.1D, 0.02D);
        }
        if (moveTick == until) {
            struck.clear();
            noise(SoundEvents.ARMOR_EQUIP_NETHERITE, 1.0F, 0.7F);
            noise(SoundEvents.PLAYER_ATTACK_STRONG, 0.7F, 0.6F);
        }
    }

    /** Round and round him, and through everybody who is near: each time it passes it cuts. */
    private void tickOrbit(ServerLevel level, Move move) {
        if (moveTick == move.release()) {
            orbitYaw = heading;
        }
        for (Move.Flight each : move.flights()) {
            if (moveTick == each.from()) {
                noise(SoundEvents.TRIDENT_THROW, 1.0F, 0.6F);
                chill.clear(); // each throw counts for itself
            } else if (moveTick == each.to() && move == Move.DANCE) {
                noise(SoundEvents.ARMOR_EQUIP_NETHERITE, 1.0F, 0.7F);
            }
        }
        Move.Flight flight = move.aloft(moveTick);
        if (flight == null) {
            return;
        }
        int from = flight.from();
        if ((moveTick - from) % 5 == 0) {
            noise(SoundEvents.PLAYER_ATTACK_SWEEP, 0.75F, 0.5F + 0.12F * random.nextFloat());
        }
        Vec3 at = orbit(flight, moveTick, orbitYaw);
        Vec3 way = orbit(flight, moveTick + 0.6F, orbitYaw).subtract(orbit(flight, moveTick, orbitYaw)).normalize();
        Move.Strike blow = move == Move.ROAR ? ORBIT_BLUE : flight == move.flights()[2] ? ORBIT_LAST : ORBIT_WHITE;
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(4.6D, 1.4D, 4.6D), this::mayHit)) {
            Vec3 to = enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D);
            Vec3 out = to.normalize();
            double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
            Vec3 speed = enemy.getDeltaMovement();
            if (chill.getOrDefault(enemy.getId(), 0) <= tickCount && meets(enemy, flight)) {
                chill.put(enemy.getId(), tickCount + 6); // it passes again after ten
                sweep = way;
                strike(enemy, blow);
                sweep = null;
                splinters(level, enemy.getBoundingBox().getCenter(), 4, way.scale(0.22D), 0.12D);
                speed = new Vec3(way.x * 0.20D * hold, Math.min(0.16D, enemy.getDeltaMovement().y), way.z * 0.20D * hold); // it drags them along
            }
            // And nobody gets out of its way: the whirl of it draws them to where it passes, from without and from within.
            double off = Mth.clamp((flight.far() - to.length()) * 0.10D, -0.12D, 0.08D) * hold;
            enemy.setDeltaMovement(speed.x + out.x * off, speed.y, speed.z + out.z * off);
            enemy.hurtMarked = true;
        }
        Vec3 spot = position().add(at);
        level.sendParticles(ParticleTypes.SNOWFLAKE, spot.x, spot.y, spot.z, 2, 0.1D, 0.1D, 0.1D, 0.02D);
        if (move == Move.ROAR) {
            splinters(level, spot, 1, way.scale(0.25D), 0.10D);
            if ((moveTick - from) % 10 == 5) {
                ice(level, IceOptions.RING, position().add(0.0D, 1.1D, 0.0D), Vec3.ZERO, 3.1F, 90.0F, 0.0F, 0);
            }
        } else {
            level.sendParticles(KratosMod.MIST.get(), spot.x, spot.y - 0.3D, spot.z, 0, way.x, 0.0D, way.z, 0.12D);
        }
    }

    /** From its middle to the end of its head, turning. */
    private static final double DISC = 0.80D;

    /** Whether the flying axe has touched him in this tick: along the way it has really taken, not somewhere round him. */
    private boolean meets(LivingEntity enemy, Move.Flight flight) {
        net.minecraft.world.phys.AABB box = enemy.getBoundingBox();
        for (int i = 0; i < 8; i++) {
            Vec3 at = position().add(orbit(flight, moveTick - 0.5F + (i + 0.5F) / 8.0F, orbitYaw));
            double x = Math.max(0.0D, Math.max(box.minX - at.x, at.x - box.maxX));
            double z = Math.max(0.0D, Math.max(box.minZ - at.z, at.z - box.maxZ));
            if (x * x + z * z < DISC * DISC && at.y > box.minY - 0.5D && at.y < box.maxY + 0.9D) {
                return true;
            }
        }
        return false;
    }

    private static final Move.Strike ORBIT_LAST = new Move.Strike(0, 0, 1.2F, false, false, -1, 0.0D);
    private static final Move.Strike ORBIT_BLUE = new Move.Strike(0, 0, 1.0F, false, false, -1, 0.0D);
    private static final Move.Strike ORBIT_WHITE = new Move.Strike(0, 0, 0.8F, false, false, -1, 0.0D);

    // ------------------------------------------------------------------ what one sees of the cold

    /** Something made of ice, see IceOptions. */
    private static void ice(ServerLevel level, int kind, Vec3 at, Vec3 speed, float size, float tilt, float yaw, int delay) {
        level.sendParticles(new IceOptions(kind, size, tilt, yaw, delay), at.x, at.y, at.z, 0, speed.x, speed.y, speed.z, 1.0D);
    }

    private void splinters(ServerLevel level, Vec3 at, int many, Vec3 way, double wild) {
        for (int i = 0; i < many; i++) {
            ice(level, IceOptions.SPLINTER, at, way.add(random.nextGaussian() * wild, Math.abs(random.nextGaussian()) * wild * 1.3D, random.nextGaussian() * wild), 0.08F + 0.11F * random.nextFloat(), 0.0F, 0.0F, 0);
        }
    }

    /** The ground near this height, or nothing if there is none. */
    @Nullable
    private static Vec3 ground(ServerLevel level, double x, double y, double z) {
        for (int i = 1; i >= -2; i--) {
            net.minecraft.core.BlockPos pos = net.minecraft.core.BlockPos.containing(x, y + i, z);
            var shape = level.getBlockState(pos).getCollisionShape(level, pos);
            if (!shape.isEmpty() && level.getBlockState(pos.above()).getCollisionShape(level, pos.above()).isEmpty()) {
                return new Vec3(x, pos.getY() + shape.max(net.minecraft.core.Direction.Axis.Y), z);
            }
        }
        return null;
    }

    /** Rime or crystals round a place, leaning away from its middle. "open" is how far round it goes, in degrees to either side of where he looks. */
    private void thorns(ServerLevel level, Vec3 spot, int kind, int many, double near, double wide, float size, float open) {
        for (int i = 0; i < many; i++) {
            float yaw = heading + (many == 1 ? 0.0F : Mth.lerp((i + random.nextFloat() * 0.8F) / many, -open, open));
            double far = near + (wide - near) * Math.sqrt(random.nextDouble());
            Vec3 out = Move.direction(Vec3.ZERO, yaw);
            Vec3 at = ground(level, spot.x + out.x * far, spot.y, spot.z + out.z * far);
            if (at != null && at.distanceTo(position()) > (kind == IceOptions.CRYSTAL ? 1.35D : 0.8D)) { // not where he stands himself
                ice(level, kind, at, Vec3.ZERO, size * (0.65F + 0.6F * random.nextFloat()), 10.0F + 26.0F * (float) (far / Math.max(0.5D, wide)), yaw, (int) (far * 0.9D));
            }
        }
    }

    /** Mist that rolls away from there to all sides. */
    private void mist(ServerLevel level, Vec3 spot, int many, double wide, double fast) {
        for (int i = 0; i < many; i++) {
            double turn = random.nextDouble() * Math.PI * 2.0D;
            double far = wide * random.nextDouble() * 0.6D;
            level.sendParticles(KratosMod.MIST.get(), spot.x + Math.cos(turn) * far, spot.y + 0.2D + 0.5D * random.nextDouble(), spot.z + Math.sin(turn) * far, 0, Math.cos(turn), 0.10D, Math.sin(turn), fast * (0.5D + random.nextDouble()));
        }
    }

    /** A blade of cold that flies on by itself. */
    private record Wave(Vec3 from, Vec3 way, float size, float tilt, int born, float power, java.util.Set<Integer> hit) {
    }

    private final List<Wave> waves = new java.util.ArrayList<>();

    /** Up to somebody who thinks that he is safe there. */
    private void ray(ServerLevel level, LivingEntity enemy) {
        Vec3 from = position().add(0.0D, 1.6D, 0.0D);
        Vec3 way = mark(enemy, 1.0F).subtract(from).normalize().scale(1.7D);
        waves.add(new Wave(from, way, 3.4F, 0.0F, tickCount, 1.8F, new java.util.HashSet<>()));
        ice(level, IceOptions.BLADE, from, way, 3.4F, 90.0F, yawTo(enemy), 0);
        ice(level, IceOptions.FLASH, from, Vec3.ZERO, 2.4F, 0.0F, 0.0F, 0);
        burst(level, from, 30, 0.7D);
    }

    private void wave(ServerLevel level, float yaw, float size, float tilt, double fast, float power) {
        Vec3 way = Move.direction(Vec3.ZERO, yaw).scale(fast);
        Vec3 from = position().add(0.0D, 1.25D, 0.0D).add(way.normalize().scale(1.1D));
        waves.add(new Wave(from, way, size, tilt, tickCount, power, new java.util.HashSet<>()));
        ice(level, IceOptions.BLADE, from, way, size, tilt, yaw, 0);
        ice(level, IceOptions.FLASH, from, Vec3.ZERO, 1.5F, 0.0F, 0.0F, 0);
        noise(SoundEvents.TRIDENT_RIPTIDE_2, 0.8F, 1.3F);
        noise(SoundEvents.PLAYER_HURT_FREEZE, 1.0F, 0.6F);
    }

    private void tickWaves(ServerLevel level) {
        waves.removeIf(wave -> {
            int age = tickCount - wave.born;
            Vec3 a = wave.from.add(wave.way.scale(age));
            Vec3 b = a.add(wave.way);
            Vec3 ahead = wave.way.normalize();
            Vec3 side = new Vec3(-ahead.z, 0.0D, ahead.x);
            double flat = Math.max(0.9D, wave.size * Math.abs(Math.cos(Math.toRadians(wave.tilt))));
            for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(a, b).inflate(wave.size + 0.5D, 2.2D, wave.size + 0.5D), this::mayHit)) {
                Vec3 to = enemy.getBoundingBox().getCenter().subtract(a);
                double front = to.dot(ahead);
                if (front > -1.0D && front < wave.way.length() + 0.8D && Math.abs(to.dot(side)) < flat + enemy.getBbWidth() / 2.0D && wave.hit.add(enemy.getId())) {
                    sweep = ahead;
                    strike(enemy, new Move.Strike(0, 0, wave.power, false, true, -1, 0.0D));
                    sweep = null;
                    if (!isRaging()) {
                        freeze(enemy, 45);
                    }
                    Vec3 spot = enemy.getBoundingBox().getCenter();
                    ice(level, IceOptions.FLASH, spot, Vec3.ZERO, 1.1F, 0.0F, 0.0F, 0);
                    splinters(level, spot, 5, ahead.scale(0.22D), 0.12D);
                }
            }
            Vec3 low = ground(level, b.x + side.x * random.nextGaussian() * flat * 0.5D, getY(), b.z + side.z * random.nextGaussian() * flat * 0.5D);
            if (low != null && isRaging()) {
                level.sendParticles(KratosMod.SPARK.get(), low.x, low.y + 0.1D, low.z, 4, 0.3D, 0.05D, 0.3D, 0.12D);
            } else if (low != null && age % 2 == 0) {
                ice(level, IceOptions.CRYSTAL, low, Vec3.ZERO, 0.55F + 0.4F * random.nextFloat(), 26.0F, (float) Math.toDegrees(Math.atan2(-ahead.x, ahead.z)), 0);
            }
            return age >= (Math.abs(wave.way.y) > 0.2D ? 22 : 15) || level.clip(new net.minecraft.world.level.ClipContext(a, b, net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, this)).getType() != net.minecraft.world.phys.HitResult.Type.MISS;
        });
    }

    // ------------------------------------------------------------------ the great cold

    /** Until when somebody is not hurt again by what goes on for a while. */
    private final java.util.Map<Integer, Integer> chill = new java.util.HashMap<>();
    /** Mist that lies somewhere, and fog that rolls away. */
    private final List<Cloud> clouds = new java.util.ArrayList<>();
    private int runicRest;
    /** Whether he goes after the axe he has thrown. */
    private boolean leaps;

    private record Cloud(Vec3 at, @Nullable Vec3 way, int born) {
    }

    public boolean canRune() {
        return runicRest <= 0;
    }

    /** What his owner's own combinations do besides the blow itself. */
    private void tickIce(ServerLevel level, Move move) {
        int wheel = move == Move.FROSTWHEEL ? 9 : move == Move.WINTERWHEEL ? 26 : -1;
        if (moveTick == wheel) {
            ice(level, IceOptions.RING, position().add(0.0D, 1.2D, 0.0D), Vec3.ZERO, 6.4F, 90.0F, 0.0F, 0);
            ice(level, IceOptions.RING, position(), Vec3.ZERO, 5.6F, 0.0F, 0.0F, 1);
            thorns(level, position(), IceOptions.RIME, 15, 2.6D, 4.4D, 0.85F, 180.0F);
            splinters(level, position().add(0.0D, 1.0D, 0.0D), 16, Vec3.ZERO, 0.30D);
            mist(level, position(), 22, 3.0D, 0.42D);
            noise(SoundEvents.TRIDENT_RIPTIDE_3, 0.9F, 0.9F);
            noise(SoundEvents.GLASS_BREAK, 1.0F, 0.5F);
            for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(4.6D, 1.0D, 4.6D), this::mayHit)) {
                freeze(enemy, 60);
            }
        }
        if (move == Move.AWAKEN || move == Move.WINTERWHEEL && moveTick > 10 && moveTick < 24) {
            Vec3 head = position().add(0.0D, 1.35D, 0.0D).add(Move.direction(move.path(Move.RIGHT_HAND, moveTick), heading).scale(1.5D));
            if (moveTick == (move == Move.AWAKEN ? 7 : 14)) {
                splinters(level, head, 7, Vec3.ZERO, 0.14D);
                noise(SoundEvents.PLAYER_HURT_FREEZE, 1.0F, 0.6F);
                noise(SoundEvents.AMETHYST_BLOCK_BREAK, 1.0F, 0.6F);
            }
        }
    }

    /** What the great moves do besides the blow itself. */
    private void tickRunes(ServerLevel level, Move move) {
        Vec3 ahead = Move.direction(Vec3.ZERO, heading);
        switch (move) {
            case WRATH -> {
                if (moveTick >= 23 && moveTick <= 86) {
                    beam(level, ahead);
                }
            }
            case THAMUR -> {
                if (moveTick >= 14 && moveTick <= 88) {
                    thamur(level);
                } else if (moveTick == 90) {
                    for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(7.5D, 4.0D, 7.5D), this::mayHit)) {
                        Vec3 out = enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize();
                        sweep = out;
                        strike(enemy, new Move.Strike(0, 0, 2.0F, false, true, -1, 0.0D));
                        sweep = null;
                        freeze(enemy, 80);
                        enemy.setDeltaMovement(out.x * 0.9D, -0.5D, out.z * 0.9D);
                        enemy.hurtMarked = true;
                    }
                    for (int i = 0; i < 3; i++) {
                        ice(level, IceOptions.RING, position(), Vec3.ZERO, 5.0F + 2.4F * i, 0.0F, 0.0F, i * 3);
                    }
                    ice(level, IceOptions.COLUMN, position(), Vec3.ZERO, 14.0F, 0.0F, heading, 0);
                    ice(level, IceOptions.FLASH, position().add(0.0D, 1.0D, 0.0D), Vec3.ZERO, 6.0F, 0.0F, 0.0F, 0);
                    thorns(level, position(), IceOptions.CRYSTAL, 26, 2.4D, 6.4D, 1.7F, 180.0F);
                    thorns(level, position(), IceOptions.RIME, 22, 1.6D, 6.0D, 1.1F, 180.0F);
                    splinters(level, position().add(0.0D, 1.0D, 0.0D), 30, Vec3.ZERO, 0.42D);
                    mist(level, position(), 34, 3.0D, 0.55D);
                    noise(SoundEvents.TRIDENT_THUNDER, 1.0F, 1.1F);
                    noise(SoundEvents.GENERIC_EXPLODE, 0.9F, 0.7F);
                }
            }
            case TEMPEST -> {
                if (moveTick >= 7 && moveTick <= 60) { // he draws them in and mows them down
                    for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(6.0D, 1.5D, 6.0D), this::mayHit)) {
                        Vec3 to = position().subtract(enemy.position()).multiply(1.0D, 0.0D, 1.0D);
                        double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
                        if (to.length() > 1.9D) {
                            Vec3 in = to.normalize();
                            enemy.setDeltaMovement(in.x * 0.17D * hold - in.z * 0.10D * hold, enemy.getDeltaMovement().y, in.z * 0.17D * hold + in.x * 0.10D * hold);
                            enemy.hurtMarked = true;
                        }
                        enemy.setTicksFrozen(Math.min(ICE, enemy.getTicksFrozen() + 6));
                    }
                    double turn = -moveTick * 0.82D;
                    Vec3 rim = new Vec3(Math.cos(turn) * 2.7D, 0.0D, Math.sin(turn) * 2.7D);
                    level.sendParticles(KratosMod.MIST.get(), getX() + rim.x, getY() + 0.3D, getZ() + rim.z, 0, Math.sin(turn), 0.10D, -Math.cos(turn), 0.34D);
                    level.sendParticles(KratosMod.MIST.get(), getX() - rim.x, getY() + 1.0D, getZ() - rim.z, 0, -Math.sin(turn), 0.14D, Math.cos(turn), 0.30D);
                    splinters(level, position().add(rim.scale(0.8D)).add(0.0D, 1.1D, 0.0D), 1, new Vec3(Math.sin(turn) * 0.35D, 0.08D, -Math.cos(turn) * 0.35D), 0.05D);
                    if ((moveTick - 7) % 8 == 0) {
                        ice(level, IceOptions.RING, position().add(0.0D, 1.15D, 0.0D), Vec3.ZERO, 3.6F, 90.0F, 0.0F, 0);
                        ice(level, IceOptions.RING, position(), Vec3.ZERO, 3.4F, 0.0F, 0.0F, 0);
                        noise(SoundEvents.PLAYER_ATTACK_SWEEP, 1.0F, 0.45F);
                        noise(SoundEvents.PLAYER_HURT_FREEZE, 0.5F, 0.8F);
                    }
                }
                if (moveTick == 58) {
                    for (int i = 0; i < 6; i++) {
                        wave(level, heading + i * 60.0F, 1.7F, i % 2 == 0 ? 14.0F : -14.0F, 0.62D, 1.1F);
                    }
                    ice(level, IceOptions.RING, position(), Vec3.ZERO, 6.5F, 0.0F, 0.0F, 0);
                    thorns(level, position(), IceOptions.CRYSTAL, 14, 2.4D, 4.4D, 1.2F, 180.0F);
                    mist(level, position(), 16, 2.0D, 0.4D);
                }
            }
            case HELHEIM -> {
                if (moveTick == 19) {
                    clouds.add(new Cloud(position().add(ahead.scale(2.1D)), null, tickCount));
                }
            }
            case FOG -> { // three blades of cold, one after the other
                if (moveTick == 8) {
                    wave(level, heading, 2.7F, 8.0F, 0.85D, 1.4F);
                } else if (moveTick == 18) {
                    wave(level, heading, 2.7F, -26.0F, 0.85D, 1.4F);
                } else if (moveTick == 32) {
                    wave(level, heading, 3.1F, 90.0F, 0.95D, 2.0F);
                    wave(level, heading - 24.0F, 2.1F, 62.0F, 0.85D, 1.2F);
                    wave(level, heading + 24.0F, 2.1F, -62.0F, 0.85D, 1.2F);
                }
            }
            case HEL -> {
                if (moveTick == 10 || moveTick == 27) { // it bursts out over his head before it comes down
                    noise(SoundEvents.GLASS_BREAK, 0.7F, 1.4F);
                }
            }
            case SKADI, LANCE, BITE, ASCENT -> {
                int from = 5, until = move == Move.SKADI ? 27 : move == Move.LANCE ? 20 : 16;
                if (moveTick >= from && moveTick <= until && moveTick % 4 == 0) { // the cold runs together in the axe: see gather()
                    noise(SoundEvents.PLAYER_HURT_FREEZE, 0.35F, 0.7F + 0.03F * moveTick);
                }
            }
            default -> {
            }
        }
    }

    /** The breath of Thamur: whoever is near is taken off his feet and whirled round him in the cold. */
    private void thamur(ServerLevel level) {
        if (moveTick % 9 == 5) {
            noise(SoundEvents.ELYTRA_FLYING, 0.5F, 1.3F);
            noise(SoundEvents.PLAYER_BREATH, 1.0F, 0.5F);
        }
        cool(level, position(), 7.0D, 4.0D, 0.55F, 9, 90);
        double strength = Move.smooth((moveTick - 14) / 14.0F);
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(7.0D, 4.0D, 7.0D), this::mayHit)) {
            double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
            Vec3 to = enemy.position().subtract(position());
            double far = Math.max(0.6D, Math.sqrt(to.x * to.x + to.z * to.z));
            if (far > 7.0D || hold < 0.3D) {
                continue;
            }
            double round = 0.44D * strength;
            double in = (3.1D - far) * 0.11D * strength;
            double high = getY() + (1.1D + 0.8D * Math.sin(moveTick * 0.12D + enemy.getId())) * strength;
            enemy.setDeltaMovement(-to.z / far * round + to.x / far * in, Mth.clamp((high - enemy.getY()) * 0.22D, -0.2D, 0.34D) + 0.06D, to.x / far * round + to.z / far * in);
            enemy.hurtMarked = true;
            enemy.fallDistance = 0.0F;
        }
        for (int i = 0; i < 3; i++) {
            double turn = random.nextDouble() * Math.PI * 2.0D;
            double far = 1.6D + 5.2D * random.nextDouble();
            level.sendParticles(KratosMod.MIST.get(), getX() + Math.cos(turn) * far, getY() + 0.3D + random.nextDouble() * 2.8D, getZ() + Math.sin(turn) * far, 0, -Math.sin(turn), 0.05D, Math.cos(turn), 0.5D);
        }
        double turn = random.nextDouble() * Math.PI * 2.0D;
        double far = 2.0D + 3.5D * random.nextDouble();
        splinters(level, position().add(Math.cos(turn) * far, 0.4D + 2.4D * random.nextDouble(), Math.sin(turn) * far), 2, new Vec3(-Math.sin(turn) * 0.55D, 0.18D, Math.cos(turn) * 0.55D), 0.05D);
        if (moveTick % 12 == 2) {
            ice(level, IceOptions.RING, position(), Vec3.ZERO, 7.0F, 0.0F, 0.0F, 0);
            thorns(level, position(), IceOptions.CRYSTAL, 5, 2.0D, 6.0D, 1.0F, 180.0F);
        }
        if (moveTick % 24 == 14) {
            ice(level, IceOptions.COLUMN, position(), Vec3.ZERO, 11.0F, 0.0F, heading, 0);
        }
    }

    /** As far as the beam of the Frost Ancient goes. */
    public static final double BEAM = 13.0D;

    private void beam(ServerLevel level, Vec3 ahead) {
        Vec3 from = position().add(0.0D, 1.35D, 0.0D).add(ahead.scale(1.4D));
        var wall = level.clip(new net.minecraft.world.level.ClipContext(from, from.add(ahead.scale(BEAM)), net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, this));
        Vec3 to = wall.getLocation();
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(from, to).inflate(1.0D), this::mayHit)) {
            if (chill.getOrDefault(enemy.getId(), 0) <= tickCount && crosses(enemy, 0.75D, from, to)) {
                chill.put(enemy.getId(), tickCount + 5);
                enemy.invulnerableTime = 0;
                hit(enemy, power() * 0.32F * (enemy.fireImmune() ? 1.6F : 1.0F));
                if (enemy.canFreeze() && enemy.getTicksFrozen() < ICE) {
                    enemy.setTicksFrozen(enemy.getTicksFrozen() + 60);
                    if (enemy.getTicksFrozen() >= ICE) {
                        freeze(enemy, 60);
                    }
                }
                enemy.setDeltaMovement(enemy.getDeltaMovement().multiply(0.2D, 1.0D, 0.2D).add(ahead.scale(0.08D)));
            }
        }
        if (moveTick % 6 == 0) {
            noise(SoundEvents.PLAYER_HURT_FREEZE, 0.5F, 1.5F);
        }
        Vec3 some = from.lerp(to, random.nextDouble());
        level.sendParticles(ParticleTypes.SNOWFLAKE, some.x, some.y, some.z, 2, 0.15D, 0.15D, 0.15D, 0.04D);
        level.sendParticles(KratosMod.MIST.get(), to.x, to.y, to.z, 1, 0.2D, 0.2D, 0.2D, 0.02D);
        if (moveTick % 3 == 0) {
            splinters(level, to, 2, ahead.scale(-0.12D), 0.12D);
            Vec3 low = ground(level, from.x + (to.x - from.x) * random.nextDouble(), getY(), from.z + (to.z - from.z) * random.nextDouble());
            if (low != null) {
                ice(level, moveTick % 2 == 0 ? IceOptions.CRYSTAL : IceOptions.RIME, low, Vec3.ZERO, 0.5F + 0.5F * random.nextFloat(), 30.0F * random.nextFloat(), random.nextFloat() * 360.0F, 0);
            }
        }
        if (moveTick % 8 == 0) {
            ice(level, IceOptions.FLASH, from, Vec3.ZERO, 1.9F, 0.0F, 0.0F, 0);
            ice(level, IceOptions.FLASH, to, Vec3.ZERO, 1.6F, 0.0F, 0.0F, 0);
        }
    }

    /** Everybody round about gets colder, and those who stay get hurt. */
    private void cool(ServerLevel level, Vec3 at, double wide, double high, float power, int every, int cold) {
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(at, at).inflate(wide, high, wide), this::mayHit)) {
            if (enemy.position().distanceTo(at) > wide + 0.5D || chill.getOrDefault(enemy.getId(), 0) > tickCount) {
                continue;
            }
            chill.put(enemy.getId(), tickCount + every);
            if (power > 0.0F) {
                enemy.invulnerableTime = 0;
                hit(enemy, power() * power * (enemy.fireImmune() ? 1.6F : 1.0F));
            }
            if (enemy.canFreeze()) {
                enemy.clearFire();
                enemy.setTicksFrozen(Math.min(ICE, enemy.getTicksFrozen() + cold));
                enemy.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, 30, 2, false, false));
            }
        }
    }

    private void tickClouds(ServerLevel level) {
        clouds.removeIf(cloud -> tickCount - cloud.born > (cloud.way == null ? 170 : 60));
        for (Cloud cloud : clouds) {
            int age = tickCount - cloud.born;
            if (cloud.way == null) { // it lies there and freezes whoever is in it
                cool(level, cloud.at, 5.0D, 2.0D, 0.0F, 14, 60);
                if (age % 13 == 6 && age < 150) { // in the mist the dead reach up: spikes of ice under everybody who stands in it
                    int hit = 0;
                    for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(cloud.at, cloud.at).inflate(5.2D, 2.0D, 5.2D), this::mayHit)) {
                        Vec3 low = ground(level, enemy.getX(), enemy.getY(), enemy.getZ());
                        if (low == null || enemy.position().distanceTo(cloud.at) > 5.6D || ++hit > 8) {
                            continue;
                        }
                        ice(level, IceOptions.CRYSTAL, low, Vec3.ZERO, 1.5F, 6.0F, random.nextFloat() * 360.0F, 0);
                        ice(level, IceOptions.FLASH, low.add(0.0D, 0.5D, 0.0D), Vec3.ZERO, 1.4F, 0.0F, 0.0F, 0);
                        splinters(level, low.add(0.0D, 0.4D, 0.0D), 4, new Vec3(0.0D, 0.12D, 0.0D), 0.1D);
                        enemy.invulnerableTime = 0;
                        hit(enemy, power() * 0.6F * (enemy.fireImmune() ? 1.6F : 1.0F));
                        enemy.setDeltaMovement(enemy.getDeltaMovement().x * 0.3D, 0.34D, enemy.getDeltaMovement().z * 0.3D);
                        enemy.hurtMarked = true;
                    }
                    for (int i = 0; i < 3; i++) {
                        double turn = random.nextDouble() * Math.PI * 2.0D, far = 4.6D * Math.sqrt(random.nextDouble());
                        Vec3 low = ground(level, cloud.at.x + Math.cos(turn) * far, cloud.at.y, cloud.at.z + Math.sin(turn) * far);
                        if (low != null) {
                            ice(level, IceOptions.CRYSTAL, low, Vec3.ZERO, 0.7F + 0.6F * random.nextFloat(), 14.0F, random.nextFloat() * 360.0F, i * 2);
                        }
                    }
                    level.playSound(null, cloud.at.x, cloud.at.y, cloud.at.z, SoundEvents.GLASS_BREAK, getSoundSource(), 0.8F, 0.6F);
                }
                for (int i = 0; i < 2; i++) {
                    double turn = random.nextDouble() * Math.PI * 2.0D;
                    double far = 5.0D * Math.sqrt(random.nextDouble()) * Math.min(1.0D, (age + 4) / 14.0D);
                    level.sendParticles(KratosMod.MIST.get(), cloud.at.x + Math.cos(turn) * far, cloud.at.y + 0.25D + 0.5D * random.nextDouble(), cloud.at.z + Math.sin(turn) * far, 0, -Math.sin(turn), 0.05D, Math.cos(turn), 0.05D);
                }
                continue;
            }
            Vec3 middle = cloud.at.add(cloud.way.scale(age * 0.30D));
            Vec3 side = new Vec3(-cloud.way.z, 0.0D, cloud.way.x);
            for (int i = 0; i < 4; i++) {
                double off = (random.nextDouble() * 2.0D - 1.0D) * 3.4D;
                level.sendParticles(KratosMod.MIST.get(), middle.x + side.x * off, middle.y + 0.3D + 0.9D * random.nextDouble(), middle.z + side.z * off, 0, cloud.way.x, 0.03D, cloud.way.z, 0.20D);
            }
            for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(middle, middle).inflate(4.0D, 1.6D, 4.0D), this::mayHit)) {
                Vec3 to = enemy.position().subtract(middle);
                if (Math.abs(to.dot(cloud.way)) < 0.9D && Math.abs(to.dot(side)) < 3.7D && chill.getOrDefault(enemy.getId(), 0) <= tickCount) {
                    chill.put(enemy.getId(), tickCount + 40);
                    enemy.invulnerableTime = 0;
                    hit(enemy, power() * 1.1F);
                    freeze(enemy, 45);
                    enemy.setDeltaMovement(enemy.getDeltaMovement().add(cloud.way.scale(0.3D)));
                    enemy.hurtMarked = true;
                }
            }
        }
    }

    /** Turns somebody into ice for so many ticks, if there is anything in him that can freeze. */
    private void freeze(LivingEntity enemy, int ticks) {
        if (!enemy.canFreeze() || !enemy.isAlive() || enemy == doomed || flies(enemy)) {
            return;
        }
        enemy.clearFire();
        enemy.setTicksFrozen(ICE + 2 * ticks);
        if (enemy.getMaxHealth() <= 150.0F) {
            enemy.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, ticks, 8, false, false));
            enemy.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.WEAKNESS, ticks, 4, false, false));
        }
    }

    /** Takes somebody into his hands who is nearly done for. */
    public void seize(Move move, LivingEntity target) {
        victim = target;
        gripRest = 170;
        begin(move, yawTo(target));
    }

    /** Whoever is not much bigger than he is, from a silverfish to an enderman, no boss, and with little life left. */
    public boolean canSeize(LivingEntity target) {
        return gripRest <= 0 && canDrag(target) && target.getBbHeight() < 3.0F && target.getBbWidth() < 1.5F && !target.isPassenger() && !target.isVehicle()
                && (isRaging() && target.getMaxHealth() <= 60.0F || target.getHealth() <= Math.max(8.0F, target.getMaxHealth() * 0.4F));
    }

    /** Rolls that way, if there is ground to roll on. */
    public boolean roll(float yaw) {
        Vec3 way = Move.direction(Vec3.ZERO, yaw);
        if (rollRest > 0 || isKneeling() || move() != Move.NONE && !mayStrike() || !level().noCollision(this, getBoundingBox().inflate(-0.1D, -0.3D, -0.1D).move(way.scale(2.0D)).move(0.0D, 0.4D, 0.0D)) || !floorAhead(way, 3.6D)) {
            return false;
        }
        rollRest = 60;
        begin(Move.ROLL, yaw);
        return true;
    }

    private boolean floorAhead(Vec3 way, double far) {
        for (int down = 0; down < 3; down++) {
            net.minecraft.core.BlockPos pos = net.minecraft.core.BlockPos.containing(getX() + way.x * far, getY() - 0.5D - down, getZ() + way.z * far);
            BlockState state = level().getBlockState(pos);
            if (state.getFluidState().is(net.minecraft.tags.FluidTags.LAVA)) {
                return false;
            }
            if (!state.getCollisionShape(level(), pos).isEmpty()) {
                return true;
            }
        }
        return false;
    }

    public float yawTo(Entity target) {
        return (float) Math.toDegrees(Mth.atan2(getX() - target.getX(), target.getZ() - getZ()));
    }

    /** He can drag those who are not much bigger than himself, and no bosses. */
    public boolean canDrag(LivingEntity target) {
        AABB box = target.getBoundingBox();
        return box.getXsize() * box.getYsize() * box.getZsize() < 4.5D && target.getMaxHealth() <= 100.0F && target.canChangeDimensions();
    }

    /** Where somebody will be when the blow gets there. */
    private float yawAhead(LivingEntity target, int ticks) {
        Vec3 way = new Vec3(target.getX() - target.xo, 0.0D, target.getZ() - target.zo).scale(Mth.clamp(ticks, 0, 8));
        if (way.length() > 1.6D) {
            way = way.normalize().scale(1.6D);
        }
        return (float) Math.toDegrees(Mth.atan2(getX() - target.getX() - way.x, target.getZ() + way.z - getZ()));
    }

    /** How far somebody is off the way he faces, 0 to 180 degrees. */
    public float aside(Entity target) {
        return Math.abs(Mth.wrapDegrees(yawTo(target) - (move() == Move.NONE ? yBodyRot : heading)));
    }

    /** He turns like a man who weighs something: he gathers speed, brakes in time, and hardly turns at all in the middle of a blow. */
    private void tickHeading() {
        headingBefore = heading;
        Move move = move();
        if (move == Move.NONE) {
            return;
        }
        boolean free = moveTick <= move.locks();
        LivingEntity target = getTarget();
        if (target != null && target.isAlive() && move != Move.ROLL && move != Move.SHOUT && move != Move.HURL && (move.grabs() < 0 || free)) {
            goal = yawAhead(target, move.locks() - moveTick);
        }
        float most = move == Move.ROLL ? 40.0F : free ? 27.0F : moveTick >= move.next ? 9.0F : 4.0F;
        float wish = Mth.clamp(Mth.wrapDegrees(goal - heading) * 0.46F, -most, most);
        turning += Mth.clamp(wish - turning, -12.0F, 12.0F);
        heading += turning;
        entityData.set(HEADING, heading);
        setYRot(heading);
        yBodyRot = heading;
    }

    private void tickMove(ServerLevel level) {
        hookRest--;
        bigRest--;
        gripRest--;
        rollRest--;
        parryRest--;
        sweepRest--;
        throwRest--;
        runicRest--;
        tickClouds(level);
        tickWaves(level);
        torn.forEach(enemy -> enemy.remove(RemovalReason.KILLED));
        torn.clear();
        Move move = move();
        if (move.grabs() < 0 && isVehicle()) {
            ejectPassengers();
        }
        if (move == Move.NONE) {
            return;
        }
        moveTick++;
        if (move.chained()) {
            tickHook(level, move);
        } else if (move.grabs() >= 0) {
            tickGrip(level, move);
        } else {
            if (move.release() > 0 || move.catches() > 0) {
                tickAxe(level, move);
                if (move() != move) {
                    return; // the next one has begun
                }
            }
            if (move.runic()) {
                tickRunes(level, move);
            } else if (move.axe()) {
                tickIce(level, move);
            }
            if (move == Move.IMPALE) {
                tickImpale(level);
                if (move() != move) {
                    return;
                }
            }
            if (move.sword() && move != Move.MOUNT && move != Move.RIDE && move != Move.TREAD) {
                shine(level, move);
            }
            edge.tick(move, moveTick);
            for (int i = 0; i < move.strikes.length; i++) {
                Move.Strike strike = move.strikes[i];
                if (move.fist() && move != Move.IMPALE && moveTick == strike.from() - 1) {
                    lunge(move);
                }
                if (moveTick == Math.max(1, strike.from() - 2)) {
                    if (move.voice(i) == Voice.CRY && move.loudness(i) > 0.0F) {
                        throat.cry(false);
                    } else {
                        throat.shout(move.voice(i), move.loudness(i));
                    }
                }
                if (moveTick == strike.from()) {
                    boolean heavy = strike.impact() >= 0 || strike.power() > 1.2F;
                    if (isRaging()) {
                        smash(level, move);
                    }
                    noise(SoundEvents.PLAYER_ATTACK_SWEEP, heavy ? 1.0F : 0.8F, heavy ? 0.45F : 0.68F);
                    noise(move.fist() ? SoundEvents.PLAYER_HURT_FREEZE : SoundEvents.FIRECHARGE_USE, heavy ? 0.5F : 0.22F, heavy ? 0.55F : 0.85F);
                }
                if (moveTick >= strike.from() && moveTick <= strike.to()) {
                    cut(move, strike, i);
                }
                if (moveTick == strike.impact()) {
                    burst(level, move, strike);
                }
            }
            fly(move);
        }
        if (moveTick >= move.ticks) {
            stopMove();
        }
    }

    /** A step into the blow, as far as the enemy is away. */
    private void lunge(Move move) {
        LivingEntity target = getTarget();
        if (target == null || move.leap() > 0.0D || !onGround() || move == Move.THAMUR) {
            return;
        }
        double far = distanceTo(target) - target.getBbWidth() / 2.0D - (move.sword() ? 2.1D : 1.35D);
        Vec3 way = target.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize();
        if (far > 0.15D && far < 3.0D && floorAhead(way, far)) {
            setDeltaMovement(way.x * Math.min(0.55D, far * 0.36D), getDeltaMovement().y, way.z * Math.min(0.55D, far * 0.36D));
            hasImpulse = true;
        }
    }

    private void stopMove() {
        edge.turn(Move.NONE, moveTick);
        entityData.set(MOVE, ((entityData.get(MOVE) >>> SHIFT) + 1 & 0xFFFFF) << SHIFT | 31 << Move.BITS);
        moveTick = 0;
        ejectPassengers();
    }

    /** One sees him in the air; his feet stay on the ground, so he cannot fly over a wall. */
    private void fly(Move move) {
        if (move.leap() <= 0.0D) {
            return;
        }
        int up = 0;
        for (int i = 1; i <= move.ticks; i++) {
            up += move.body(i)[6] > 1.0F ? 1 : 0;
        }
        if (move.body(moveTick)[6] > 1.0F) {
            Vec3 way = Move.direction(Vec3.ZERO, heading).scale(leap / Math.max(1, up));
            setDeltaMovement(way.x, getDeltaMovement().y, way.z);
            hasImpulse = true;
            fallDistance = 0.0F;
        } else if (moveTick > 4 && move.body(moveTick - 1)[6] > 1.0F) {
            setDeltaMovement(0.0D, getDeltaMovement().y, 0.0D);
        }
    }

    /** Where the tip of a blade is at that tick of the move, seen from his feet. */
    private Vec3 tip(Move move, int hand, float tick, float yaw) {
        Vec3 path = move.path(hand, tick);
        return new Vec3(0.0D, SHOULDER, 0.0D).add(Move.direction(path, yaw).scale(path.z * (level().isClientSide ? 1.0F : shortened()) * (reach() - BLADE) + BLADE));
    }

    /** Strikes everybody the chains have swept over since the last tick. */
    private void cut(Move move, Move.Strike strike, int number) {
        Vec3 shoulder = position().add(0.0D, SHOULDER, 0.0D);
        boolean fists = move == Move.ROAR && moveTick < move.catches();
        for (int hand = -1; hand <= 1; hand += 2) {
            for (int i = 0; i < 6; i++) {
                float tick = moveTick - 1 + (i + 0.5F) / 6.0F;
                if (move.fist() ? hand < 0 && !fists : move.path(hand, tick).z < 0.16D) {
                    continue;
                }
                float yaw = Mth.lerp((i + 0.5F) / 6.0F, headingBefore, heading);
                Vec3 tip = move.fist() ? shoulder.add(edge(move, hand, tick, yaw, fists)) : position().add(tip(move, hand, tick, yaw));
                for (LivingEntity enemy : level().getEntitiesOfClass(LivingEntity.class, new AABB(shoulder, tip).inflate(1.0D), this::mayHit)) {
                    int key = enemy.getId() * 16 + number;
                    if (!struck.contains(key) && bodies(enemy).stream().map(box -> box.inflate(0.4D, 0.5D, 0.4D)).anyMatch(body -> body.contains(shoulder) || body.clip(shoulder, tip).isPresent()) && hasLineOfSight(enemy)) {
                        struck.add(key);
                        sweep = move.fist() && !fists ? edge(move, hand, tick + 0.25F, yaw, false).subtract(edge(move, hand, tick - 0.25F, yaw, false)).normalize() : null;
                        strike(enemy, strike);
                        sweep = null;
                    }
                }
            }
        }
    }

    /** From his shoulder to the edge of the axe, or to his fist. */
    private static Vec3 edge(Move move, int hand, float tick, float yaw, boolean fists) {
        Vec3 path = move.path(hand, tick);
        return Move.direction(path, yaw).scale(fists ? -path.z * 1.9D : AXE_REACH * move.far());
    }

    /** Which way the axe goes at the moment in which it bites. */
    @Nullable
    private Vec3 sweep;

    private boolean mayHit(LivingEntity entity) {
        return entity.isAlive() && entity != doomed && entity.isAttackable() && !isFriend(entity) && (entity == getTarget() || isThreat(entity));
    }

    private static final net.minecraft.resources.ResourceKey<net.minecraft.world.damagesource.DamageType> BLADES = net.minecraft.resources.ResourceKey.create(net.minecraft.core.registries.Registries.DAMAGE_TYPE, new net.minecraft.resources.ResourceLocation(KratosMod.ID, "blades"));

    /** The dragon only feels players and explosions. And him. */
    private boolean hit(LivingEntity enemy, float amount) {
        if (enemy instanceof EnderDragon dragon) {
            DamageSource blades = new DamageSource(level().registryAccess().registryOrThrow(net.minecraft.core.registries.Registries.DAMAGE_TYPE).getHolderOrThrow(BLADES), this);
            return dragon.hurt(dragon.head, blades, amount);
        }
        if (Fuse.burns(enemy)) { // that one first, and for good
            Fuse.putOut(enemy);
            amount = Math.max(amount, enemy.getHealth() * 1.25F + 4.0F);
        }
        boolean open = enemy.invulnerableTime <= 10;
        if (enemy.hurt(damageSources().mobAttack(this), amount)) {
            unharmed.remove(enemy.getId());
            return true;
        }
        return open && enemy.isAlive() && insist(enemy, amount);
    }

    /** How often his blows have done nothing at all to somebody. */
    private final java.util.Map<Integer, Integer> unharmed = new java.util.HashMap<>();

    /** Some of those from other mods can only be hurt by a player. Then it is the owner who strikes, by the hand of Kratos. And a ghost whom nothing hurts he leaves alone after a while. */
    private boolean insist(LivingEntity enemy, float amount) {
        var id = ForgeRegistries.ENTITY_TYPES.getKey(enemy.getType());
        if (id == null || "minecraft".equals(id.getNamespace())) {
            return false;
        }
        if (getOwner() instanceof Player owner && enemy.hurt(new DamageSource(damageSources().playerAttack(owner).typeHolder(), this, owner), amount)) {
            unharmed.remove(enemy.getId());
            return true;
        }
        if (unharmed.merge(enemy.getId(), 1, Integer::sum) >= 14) {
            unharmed.clear();
            leaveAlone(enemy);
        }
        return false;
    }

    public boolean shines() {
        return entityData.get(SHINES);
    }

    /** Whether he has given that one up for the time being. */
    public boolean isGivenUp(LivingEntity enemy) {
        return beyond.getOrDefault(enemy.getId(), 0) > tickCount;
    }

    /** With whatever he has got in his hands at the moment. */
    void strikeDown(LivingEntity enemy) {
        enemy.invulnerableTime = 0;
        enemy.hurt(damageSources().mobAttack(this), enemy.getHealth() * 1.25F + 4.0F);
    }

    /** What one can touch of somebody. The dragon is made of several pieces with much air in between. */
    private static List<AABB> bodies(LivingEntity enemy) {
        if (enemy instanceof EnderDragon dragon) {
            return java.util.Arrays.stream(dragon.getSubEntities()).map(Entity::getBoundingBox).toList();
        }
        return List.of(enemy.getBoundingBox());
    }

    /** The piece of him that is nearest. */
    private AABB nearest(LivingEntity enemy) {
        return bodies(enemy).stream().min(java.util.Comparator.comparingDouble(box -> box.distanceToSqr(position().add(0.0D, 1.0D, 0.0D)))).orElseGet(enemy::getBoundingBox);
    }

    /** How far it is to him, over the ground if he is the dragon. */
    public double gapTo(LivingEntity enemy) {
        if (enemy instanceof EnderDragon) {
            AABB box = nearest(enemy);
            double x = Math.max(0.0D, Math.max(box.minX - getX(), getX() - box.maxX)), z = Math.max(0.0D, Math.max(box.minZ - getZ(), getZ() - box.maxZ));
            return Math.sqrt(x * x + z * z);
        }
        return distanceTo(enemy) - enemy.getBbWidth() / 2.0F;
    }

    /** And how much higher he is. */
    public double highTo(LivingEntity enemy) {
        if (enemy instanceof EnderDragon) {
            AABB box = nearest(enemy);
            return box.minY > getY() + 1.9D ? box.minY - getY() : box.maxY < getY() ? box.maxY - getY() : 0.0D;
        }
        return enemy.getY() - getY();
    }

    /** Where the axe is meant to hit. */
    public static Vec3 mark(Entity target, float partial) {
        Vec3 at = target.getPosition(partial);
        return target instanceof EnderDragon dragon ? at.add(dragon.getSubEntities()[2].getBoundingBox().getCenter().subtract(dragon.position()))
                : target instanceof EndCrystal ? at.add(0.0D, 1.1D, 0.0D) : at.add(0.0D, target.getBbHeight() * 0.62D, 0.0D);
    }

    /** One who stays up in the air. */
    public static boolean flies(LivingEntity enemy) {
        return enemy instanceof net.minecraft.world.entity.FlyingMob || enemy instanceof EnderDragon || enemy instanceof net.minecraft.world.entity.boss.wither.WitherBoss;
    }

    private int fleesUntil;

    /** He is on his way out of the dragon's breath: everything else has to wait. */
    public boolean flees() {
        return tickCount < fleesUntil;
    }

    private static boolean breathed(List<net.minecraft.world.entity.AreaEffectCloud> clouds, Vec3 at, double spare) {
        return clouds.stream().anyMatch(cloud -> Math.abs(cloud.getY() - at.y) < 2.5D && cloud.position().subtract(at).horizontalDistance() < cloud.getRadius() + spare);
    }

    private boolean leavesBreath(ServerLevel level) {
        List<net.minecraft.world.entity.AreaEffectCloud> clouds = level.getEntitiesOfClass(net.minecraft.world.entity.AreaEffectCloud.class, getBoundingBox().inflate(24.0D, 6.0D, 24.0D), cloud -> !(cloud.getOwner() instanceof Player));
        if (!breathed(clouds, position(), 0.6D)) {
            fleesUntil = 0;
            return false;
        }
        if (flees() && !getNavigation().isDone()) {
            return true;
        }
        for (int far = 4; far <= 16; far += 3) {
            int first = random.nextInt(12);
            for (int i = 0; i < 12; i++) {
                Vec3 to = position().add(Move.direction(Vec3.ZERO, (first + i) * 30.0F).scale(far));
                BlockPos top = level.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(to));
                Vec3 spot = Vec3.atBottomCenterOf(top);
                if (Math.abs(top.getY() - getY()) < 4.0D && !breathed(clouds, spot, 1.2D) && getNavigation().moveTo(spot.x, spot.y, spot.z, 1.7D)) {
                    fleesUntil = tickCount + 40;
                    return true;
                }
            }
        }
        return false;
    }

    /** In the End, as long as the dragon lives. He goes for it whenever it comes near enough, and for the crystals that heal it when it does not. */
    private void tickDragon(ServerLevel level) {
        if (tickCount % 5 != 0 || level.dimension() != net.minecraft.world.level.Level.END || isKneeling()) {
            return;
        }
        if (!isRaging() && leavesBreath(level) || level.getDragons().isEmpty()) {
            return;
        }
        LivingEntity enemy = getTarget();
        if (enemy == null || !enemy.isAlive() || flies(enemy) && !(enemy instanceof EnderDragon)) {
            for (EnderDragon dragon : level.getDragons()) {
                if (dragon.isAlive() && !dragon.isDeadOrDying() && gapTo(dragon) < THROW_RANGE && highTo(dragon) < 24.0D) {
                    setTarget(dragon);
                    enemy = dragon;
                }
            }
        }
        if (!mayStrike() || move() != Move.NONE || throwRest > 0 || isRaging() || enemy != null && enemy.isAlive() && gapTo(enemy) < 6.0D && Math.abs(highTo(enemy)) < 3.0D) {
            return;
        }
        EndCrystal nearest = null;
        for (EndCrystal crystal : level.getEntitiesOfClass(EndCrystal.class, getBoundingBox().inflate(80.0D, 70.0D, 80.0D))) {
            // It flies in an arc, over the edge of the tower.
            boolean free = level.clip(new net.minecraft.world.level.ClipContext(getEyePosition(), crystal.position().add(0.0D, 7.0D, 0.0D), net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, this)).getType() == net.minecraft.world.phys.HitResult.Type.MISS;
            if (free && (nearest == null || distanceToSqr(crystal) < distanceToSqr(nearest))) {
                nearest = crystal;
            }
        }
        if (nearest != null) {
            getNavigation().stop();
            hurl(Move.THROW, nearest);
        }
    }

    private float power() {
        return ((float) getAttributeValue(Attributes.ATTACK_DAMAGE) + 1.5F * (bladeLevel() - 1)) * (isRaging() ? 1.6F : 1.0F);
    }

    private void strike(LivingEntity enemy, Move.Strike strike) {
        enemy.invulnerableTime = 0;
        float power = power() * strike.power();
        boolean sword = move().sword() || hasSword();
        boolean cold = move().fist();
        if (sword) { // nothing that dies like others do stands up to that; the great ones feel it as well
            power = enemy.getMaxHealth() <= 100.0F ? Math.max(power, enemy.getMaxHealth() * 4.0F + 40.0F) : power * 2.5F;
            enemy.setTicksFrozen(0);
        } else if (cold) {
            power *= enemy.fireImmune() ? 1.6F : 1.0F; // those who are at home in the fire hate it
            if (enemy.canFreeze() && enemy.getTicksFrozen() < ICE) {
                enemy.setTicksFrozen(Math.min(ICE, enemy.getTicksFrozen() + 70));
            }
        } else {
            if (enemy.getTicksFrozen() > ICE) { // fire on ice: it bursts
                power *= 1.6F;
                enemy.setTicksFrozen(0);
                enemy.removeEffect(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN);
                shatter(enemy);
            }
            enemy.setSecondsOnFire(2 + bladeLevel());
        }
        if (!hit(enemy, power)) {
            return;
        }
        anger(tickCount == blowAt ? 4 : 11); // one blow through five of them is still one blow
        blowAt = tickCount;
        if (isRaging()) {
            heal(1.0F);
        }
        Vec3 away = enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize();
        if (cold && sweep != null) { // he is thrown where the axe goes, not simply back
            away = away.scale(0.45D).add(sweep.multiply(0.75D, 0.0D, 0.75D));
            enemy.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, 12, 3, false, false));
        }
        double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
        double back = strike.pushes() ? 0.45D : strike.lifts() ? 0.08D : 0.14D;
        double up = strike.lifts() ? 0.62D : strike.pushes() ? 0.18D : 0.05D;
        Vec3 speed = enemy.getDeltaMovement();
        if (!(enemy instanceof EnderDragon)) {
            enemy.setDeltaMovement(speed.x * 0.2D + away.x * back * hold, strike.lifts() ? up * hold : speed.y + up * hold, speed.z * 0.2D + away.z * back * hold);
        }
        enemy.hasImpulse = true;
        if (level() instanceof ServerLevel level) {
            Vec3 spot = enemy.getBoundingBox().getCenter();
            if (cold) {
                level.sendParticles(ParticleTypes.SNOWFLAKE, spot.x, spot.y, spot.z, 3, 0.22D, 0.3D, 0.22D, 0.08D);
            } else {
                level.sendParticles(KratosMod.LICK.get(), spot.x, spot.y, spot.z, 5, 0.22D, 0.3D, 0.22D, 0.04D);
            }
            level.sendParticles(ParticleTypes.CRIT, spot.x, spot.y, spot.z, 5, 0.25D, 0.3D, 0.25D, 0.25D);
            if (bleeds(enemy)) {
                level.sendParticles(KratosMod.BLOOD.get(), spot.x, spot.y, spot.z, 4 + Math.round(strike.power() * 3.0F), 0.12D, 0.2D, 0.12D, 0.09D);
                for (int i = 0; cold && sweep != null && i < 9; i++) { // it follows the edge
                    level.sendParticles(KratosMod.BLOOD.get(), spot.x, spot.y + 0.2D, spot.z, 0, sweep.x * 0.3D + random.nextGaussian() * 0.06D, 0.08D + sweep.y * 0.16D + 0.1D * random.nextDouble(), sweep.z * 0.3D + random.nextGaussian() * 0.06D, 0.5D + random.nextDouble());
                }
            }
            if (!cold && enemy.isDeadOrDying() && Doom.great(enemy)) {
                slice(level, enemy);
            }
            if (cold) {
                splinters(level, spot, sword ? 1 : move().blue() ? 5 : 2, sweep == null ? Vec3.ZERO : sweep.scale(0.2D), 0.11D);
                level.sendParticles(KratosMod.MIST.get(), spot.x, spot.y, spot.z, 0, away.x, 0.2D, away.z, 0.10D);
                if (sword) {
                    burst(level, spot, 22, 0.55D);
                    for (int i = 0; sweep != null && i < 12; i++) { // it sprays where the edge goes
                        level.sendParticles(KratosMod.SPARK.get(), spot.x, spot.y, spot.z, 0, sweep.x + random.nextGaussian() * 0.25D, sweep.y + 0.25D + random.nextGaussian() * 0.25D, sweep.z + random.nextGaussian() * 0.25D, 0.7D);
                    }
                }
                if (sword || move().blue()) {
                    ice(level, IceOptions.FLASH, spot, Vec3.ZERO, sword ? 1.5F : 1.0F, 0.0F, 0.0F, 0);
                }
                if (enemy.isDeadOrDying()) {
                    slice(level, enemy);
                }
            }
        }
        noise(SoundEvents.PLAYER_ATTACK_STRONG, 0.8F, 0.75F);
    }

    /** The ice round him flies to pieces. */
    /** Whoever the axe has killed falls apart where it has gone through him; whoever was ice flies to pieces. */
    private void slice(ServerLevel level, LivingEntity enemy) {
        if (enemy instanceof net.minecraft.world.entity.player.Player || enemy.getBbHeight() > 3.3F || enemy.getBbWidth() > 2.2F || torn.contains(enemy)) {
            return;
        }
        Vec3 way = sweep == null ? enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize() : sweep;
        int cut = GibOptions.LIMBS;
        if (enemy.getTicksFrozen() > ICE) {
            shatter(enemy);
            splinters(level, enemy.getBoundingBox().getCenter(), 14, way.scale(0.2D), 0.2D);
        } else if (sweep != null) {
            cut = Math.abs(way.y) > 0.66D ? GibOptions.DOWN : random.nextInt(5) < 2 ? GibOptions.NECK : GibOptions.WAIST;
        }
        Vec3 flat = way.multiply(1.0D, 0.0D, 1.0D);
        rip(level, enemy, flat.lengthSqr() < 0.01D ? new Vec3(random.nextGaussian() * 0.1D, 0.0D, random.nextGaussian() * 0.1D) : flat.normalize().scale(0.24D), cut);
        torn.add(enemy);
    }

    private void shatter(LivingEntity enemy) {
        if (level() instanceof ServerLevel level) {
            Vec3 spot = enemy.getBoundingBox().getCenter();
            level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, Blocks.PACKED_ICE.defaultBlockState()), spot.x, spot.y, spot.z, 60, enemy.getBbWidth() * 0.4D, enemy.getBbHeight() * 0.3D, enemy.getBbWidth() * 0.4D, 0.25D);
            level.playSound(null, spot.x, spot.y, spot.z, SoundEvents.GLASS_BREAK, getSoundSource(), 1.0F, 0.7F);
        }
    }

    /** Where the blades come down, on the ground in front of him. Seen from his feet. */
    public Vec3 impact(Move move, Move.Strike strike, float yaw) {
        if (strike.ahead() > 0.0D) {
            return Move.direction(Vec3.ZERO, yaw).scale(strike.ahead());
        }
        Vec3 spot = Vec3.ZERO;
        int blades = 0;
        for (int hand = -1; hand <= 1; hand += 2) {
            if (move.path(hand, strike.impact()).z > 0.5D) {
                spot = spot.add(tip(move, hand, strike.impact(), yaw));
                blades++;
            }
        }
        return new Vec3(spot.x / Math.max(1, blades), 0.0D, spot.z / Math.max(1, blades)).scale(0.92D);
    }

    /** The ground bursts into flames there, and a line of fire runs along the chains. */
    private void burst(ServerLevel level, Move move, Move.Strike strike) {
        Vec3 way = impact(move, strike, heading);
        Vec3 spot = position().add(way);
        if (strike.ahead() > 0.0D && level.clip(new net.minecraft.world.level.ClipContext(position().add(0.0D, 1.0D, 0.0D), spot.add(0.0D, 1.0D, 0.0D),
                net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, this)).getType() != net.minecraft.world.phys.HitResult.Type.MISS) {
            return; // not through walls
        }
        double wide = 1.7D + strike.power() * 0.75D + 0.2D * bladeLevel();
        if (move.sword()) {
            glory(level, spot, wide + 0.8D, strike);
            return;
        }
        if (move.axe()) {
            glacier(level, spot, wide, strike.power());
            if (strike.lifts()) {
                for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(spot, spot).inflate(wide, 2.0D, wide), this::mayHit)) {
                    enemy.setDeltaMovement(enemy.getDeltaMovement().x, 0.7D * (1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE)), enemy.getDeltaMovement().z);
                    enemy.hurtMarked = true;
                }
            }
            return;
        }
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(spot, spot).inflate(wide, 2.0D, wide), this::mayHit)) {
            enemy.invulnerableTime = 0;
            enemy.setSecondsOnFire(4 + bladeLevel());
            if (hit(enemy, power() * strike.power() * 0.6F)) {
                double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
                Vec3 speed = enemy.getDeltaMovement();
                enemy.setDeltaMovement(speed.x, Math.max(speed.y, Math.min(0.46D, speed.y + 0.42D)) * hold, speed.z);
                enemy.hasImpulse = true;
                if (strike.power() > 1.2F && enemy.isDeadOrDying() && enemy.getBbHeight() < 3.0F && random.nextInt(3) > 0) {
                    rip(level, enemy, enemy.position().subtract(spot).multiply(1.0D, 0.0D, 1.0D).normalize().scale(0.16D));
                    torn.add(enemy);
                }
            }
        }
        int size = Math.round(strike.power() * 10.0F);
        level.sendParticles(KratosMod.BLAZE.get(), spot.x, spot.y + 0.7D, spot.z, size, 0.35D * strike.power(), 0.35D, 0.35D * strike.power(), 0.03D * strike.power());
        level.sendParticles(ParticleTypes.LAVA, spot.x, spot.y + 0.2D, spot.z, 4, 0.8D, 0.1D, 0.8D, 0.0D);
        if (strike.ahead() > 0.0D) {
            level.sendParticles(KratosMod.BLAZE.get(), spot.x, spot.y + 1.6D, spot.z, 7, 0.22D, 0.8D, 0.22D, 0.02D);
        }
        if (strike.power() > 1.3F) {
            for (double far = 1.6D; far < way.length(); far += 0.42D) {
                Vec3 at = position().add(way.normalize().scale(far));
                level.sendParticles(KratosMod.LICK.get(), at.x, at.y + 0.15D, at.z, 3, 0.14D, 0.06D, 0.14D, 0.015D);
            }
            for (int i = 0; i < 26; i++) {
                double turn = Math.PI * 2.0D * i / 26.0D;
                level.sendParticles(KratosMod.LICK.get(), spot.x + Math.cos(turn) * 0.6D, spot.y + 0.2D, spot.z + Math.sin(turn) * 0.6D, 0, Math.cos(turn), 0.15D + 0.3D * random.nextDouble(), Math.sin(turn), 0.16D + 0.08D * random.nextDouble());
            }
        }
        if (strike.ahead() < 3.5D && !Steel.RECORDED) {
            throat.sound(Voice.BLAST); // the others of a row follow so close that one hears a single one
        }
        noise(SoundEvents.GENERIC_EXPLODE, (0.35F + 0.2F * strike.power()) * (Voice.RECORDED ? 0.4F : 1.0F), 1.3F);
        noise(SoundEvents.BLAZE_SHOOT, 0.7F, 0.6F);
    }

    /** White and blue sparks to all sides. */
    private void burst(ServerLevel level, Vec3 spot, int many, double fast) {
        for (int i = 0; i < many; i++) {
            Vec3 way = new Vec3(random.nextGaussian(), random.nextGaussian() * 0.8D + 0.35D, random.nextGaussian()).normalize();
            level.sendParticles(KratosMod.SPARK.get(), spot.x, spot.y, spot.z, 0, way.x, way.y, way.z, fast * (0.35D + 0.65D * random.nextDouble()));
        }
    }

    /** With every blow of the great sword a crescent of light flies on, and cuts whoever it meets. */
    private void shine(ServerLevel level, Move move) {
        if (move == Move.SEVER && moveTick == 6) {
            wave(level, heading, 2.5F, -24.0F, 1.05D, 1.6F);
        } else if (move == Move.REND && moveTick == 6) {
            wave(level, heading, 2.5F, 26.0F, 1.05D, 1.6F);
        } else if (move == Move.SOAR && moveTick == 7) {
            if (getTarget() != null && flies(getTarget()) && highTo(getTarget()) > 2.5D) {
                ray(level, getTarget());
            } else {
                wave(level, heading, 2.9F, 90.0F, 1.10D, 1.8F);
            }
        } else if (move == Move.GYRE && (moveTick == 7 || moveTick == 12)) {
            for (int i = 0; i < 6; i++) {
                wave(level, heading + (moveTick == 7 ? 0.0F : 30.0F) + i * 60.0F, 1.9F, i % 2 == 0 ? 6.0F : -6.0F, 0.80D, 1.4F);
            }
        }
        if (moveTick % 2 == 0 && move != Move.SUMMON) {
            for (Move.Strike strike : move.strikes) {
                if (moveTick >= strike.from() && moveTick <= strike.to()) {
                    Vec3 tip = position().add(0.0D, SHOULDER, 0.0D).add(edge(move, 1, moveTick, heading, false));
                    burst(level, tip, 7, 0.30D);
                }
            }
        }
    }

    /** Where the great sword comes down the ground bursts into white light, and whoever stands there with it. */
    private void glory(ServerLevel level, Vec3 spot, double wide, Move.Strike strike) {
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(spot, spot).inflate(wide, 2.4D, wide), this::mayHit)) {
            sweep = enemy.position().subtract(spot).multiply(1.0D, 0.0D, 1.0D).normalize().add(0.0D, 0.5D, 0.0D);
            strike(enemy, strike);
            sweep = null;
        }
        Vec3 low = spot.add(0.0D, 0.12D, 0.0D);
        ice(level, IceOptions.FLASH, spot.add(0.0D, 0.7D, 0.0D), Vec3.ZERO, 4.6F, 0.0F, 0.0F, 0);
        for (int i = 0; i < 3; i++) {
            ice(level, IceOptions.RING, low, Vec3.ZERO, 2.6F + 1.7F * i, 90.0F, 0.0F, 2 * i);
        }
        burst(level, low.add(0.0D, 0.25D, 0.0D), 90, 1.05D);
        for (int i = 0; i < 40; i++) { // and a ring of them along the ground
            double turn = Math.PI * 2.0D * i / 40.0D;
            level.sendParticles(KratosMod.SPARK.get(), low.x + Math.cos(turn) * 0.8D, low.y, low.z + Math.sin(turn) * 0.8D, 0, Math.cos(turn), 0.16D + 0.2D * random.nextDouble(), Math.sin(turn), 0.85D);
        }
        level.playSound(null, spot.x, spot.y, spot.z, SoundEvents.LIGHTNING_BOLT_IMPACT, getSoundSource(), 1.0F, 0.9F);
        net.minecraft.world.level.block.state.BlockState ground = level.getBlockState(net.minecraft.core.BlockPos.containing(spot.x, spot.y - 0.3D, spot.z));
        if (!ground.isAir()) {
            level.sendParticles(new net.minecraft.core.particles.BlockParticleOption(ParticleTypes.BLOCK, ground), low.x, low.y, low.z, 70, 1.3D, 0.2D, 1.3D, 0.3D);
        }
        mist(level, low, 14, 1.6D, 0.22D);
    }

    /** The ground freezes round the axe, and spikes of ice shoot out of it. */
    private void glacier(ServerLevel level, Vec3 spot, double wide, float strength) {
        boolean blue = move().blue();
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(spot, spot).inflate(wide, 2.0D, wide), this::mayHit)) {
            enemy.invulnerableTime = 0;
            freeze(enemy, 40);
            if (hit(enemy, power() * strength * 0.6F) && enemy.isDeadOrDying()) {
                slice(level, enemy);
            }
        }
        BlockParticleOption dust = new BlockParticleOption(ParticleTypes.BLOCK, Blocks.PACKED_ICE.defaultBlockState());
        level.sendParticles(dust, spot.x, spot.y + 0.1D, spot.z, 24, wide * 0.4D, 0.1D, wide * 0.4D, 0.2D);
        thorns(level, spot, IceOptions.RIME, 5 + Math.round(strength * 4.0F), 0.6D, wide * 0.95D, 0.72F + 0.16F * strength, blue ? 180.0F : 125.0F);
        splinters(level, spot.add(0.0D, 0.3D, 0.0D), 5 + Math.round(strength * 5.0F), Vec3.ZERO, 0.17D + 0.04D * strength);
        mist(level, spot, 9 + Math.round(strength * 8.0F), wide, 0.12D + 0.06D * wide);
        for (int i = 0; i < 9; i++) {
            double turn = Math.PI * 2.0D * i / 9.0D;
            level.sendParticles(ParticleTypes.SNOWFLAKE, spot.x + Math.cos(turn) * 0.5D, spot.y + 0.2D, spot.z + Math.sin(turn) * 0.5D, 0, Math.cos(turn), 0.25D + 0.5D * random.nextDouble(), Math.sin(turn), 0.32D);
        }
        if (blue) {
            thorns(level, spot, IceOptions.CRYSTAL, 4 + Math.round(strength * 3.5F), 0.2D, wide * 0.75D, 0.95F + 0.35F * strength, 180.0F);
            ice(level, IceOptions.RING, spot, Vec3.ZERO, (float) wide * 1.5F, 0.0F, 0.0F, 0);
            ice(level, IceOptions.FLASH, spot.add(0.0D, 0.6D, 0.0D), Vec3.ZERO, 1.3F + 0.8F * strength, 0.0F, 0.0F, 0);
            ice(level, IceOptions.COLUMN, spot, Vec3.ZERO, 3.0F + 2.2F * strength, 0.0F, heading, 0);
            noise(SoundEvents.TRIDENT_THUNDER, 0.35F, 1.5F);
        }
        noise(SoundEvents.GLASS_BREAK, 1.0F, 0.5F);
        noise(SoundEvents.PLAYER_HURT_FREEZE, 1.0F, 0.6F);
        noise(SoundEvents.GENERIC_EXPLODE, 0.45F, blue ? 1.1F : 1.4F);
    }

    private void tickHook(ServerLevel level, Move move) {
        hookTick++;
        int flight = hookFlight();
        boolean over = entityData.get(BACK);
        if (over) {
            if (moveTick > hookTick + 100 || hookTick >= 7) {
                moveTick = move.ticks;
            }
            return;
        }
        LivingEntity target = hooked() instanceof LivingEntity living && living.isAlive() ? living : null;
        if (target == null || distanceTo(target) > HOOK_RANGE + 4.0D) {
            reelIn();
            return;
        }
        if (hookTick < flight) {
            return;
        }
        if (hookTick == flight) {
            if (!hasLineOfSight(target)) {
                reelIn();
                return;
            }
            strike(target, new Move.Strike(0, 0, 0.6F, false, false, -1, 0.0D));
            noise(SoundEvents.CHAIN_HIT, 1.2F, 0.7F);
            if (move == Move.HOOK && !canDrag(target)) {
                reelIn();
            }
            return;
        }
        if (move == Move.ZIP) {
            zip(level, target);
            return;
        }
        Vec3 goal = position().add(Move.direction(Vec3.ZERO, heading).scale(1.9D)).add(0.0D, 0.25D, 0.0D);
        Vec3 way = goal.subtract(target.position());
        if (way.length() < 1.3D || hookTick > flight + 24) {
            target.setDeltaMovement(target.getDeltaMovement().scale(0.15D));
            target.hurtMarked = true;
            reelIn();
            return;
        }
        target.setDeltaMovement(way.normalize().scale(Math.min(1.25D, 0.35D + way.length() * 0.22D)).add(0.0D, 0.06D, 0.0D));
        target.hurtMarked = true;
        target.fallDistance = 0.0F;
        if (hookTick % 4 == 0) {
            noise(SoundEvents.CHAIN_STEP, 1.0F, 0.8F);
        }
    }

    /** The blades hold, and he flies along the chains, shoulder first. */
    private void zip(ServerLevel level, LivingEntity target) {
        Vec3 way = target.position().subtract(position());
        double far = way.length() - 1.5D - target.getBbWidth() / 2.0D;
        int since = hookTick - hookFlight();
        fallDistance = 0.0F;
        if (far > 0.5D && since < 18 && !(since > 3 && horizontalCollision)) {
            setDeltaMovement(way.normalize().scale(Math.min(1.5D, 0.55D + far * 0.3D)).add(0.0D, 0.08D, 0.0D));
            hasImpulse = true;
            if (canDrag(target)) {
                target.setDeltaMovement(target.getDeltaMovement().multiply(0.2D, 1.0D, 0.2D));
            }
            return;
        }
        setDeltaMovement(getDeltaMovement().scale(0.1D));
        if (far < 1.6D) {
            Move.Strike blow = new Move.Strike(0, 0, 1.2F, false, true, -1, 0.0D);
            strike(target, blow);
            for (LivingEntity enemy : enemiesWithin(2.6D)) {
                if (enemy != target) {
                    strike(enemy, blow);
                }
            }
            Vec3 spot = target.getBoundingBox().getCenter();
            level.sendParticles(KratosMod.BLAZE.get(), spot.x, spot.y, spot.z, 8, 0.3D, 0.3D, 0.3D, 0.04D);
            noise(SoundEvents.GENERIC_EXPLODE, 0.4F, 1.5F);
        }
        reelIn();
    }

    private void reelIn() {
        entityData.set(BACK, true);
        hookTick = 0;
        hookRest = 50;
    }

    // ------------------------------------------------------------------ with his bare hands

    private void tickGrip(ServerLevel level, Move move) {
        LivingEntity held = getFirstPassenger() instanceof LivingEntity living ? living : null;
        Vec3 ahead = Move.direction(Vec3.ZERO, heading);
        boolean here = victim != null && victim.isAlive() && victim.level() == level && distanceTo(victim) < 4.6F;
        if (moveTick < move.grabs()) {
            if (here) {
                Vec3 way = position().add(ahead).subtract(victim.position());
                victim.setDeltaMovement(way.x * 0.4D, victim.getDeltaMovement().y, way.z * 0.4D);
                victim.hurtMarked = true;
            }
            return;
        }
        if (move == Move.TEAR && moveTick >= 19 && moveTick < move.lets() && held != null && bleeds(held)) {
            // He does not come apart easily.
            level.sendParticles(KratosMod.BLOOD.get(), getX(), getY() + move.grip(moveTick)[1] + 0.1D, getZ(), 3, 0.25D, 0.05D, 0.25D, 0.03D);
        }
        if (moveTick == (move == Move.TEAR ? 14 : 12) && (move == Move.TEAR || move == Move.STOMP) && held != null) {
            throat.shout(Voice.TEAR, 1.0F);
        }
        if (moveTick == move.grabs() && held == null) {
            if (!here || !victim.startRiding(this, true)) {
                stopMove(); // got away
                return;
            }
            held = victim;
            held.clearFire();
            throat.sound(Voice.STAB);
            noise(SoundEvents.PLAYER_ATTACK_STRONG, 1.0F, 0.5F);
        }
        if (held instanceof Mob mob) {
            mob.setTarget(null);
            mob.getNavigation().stop();
        }
        if (move != Move.HURL && moveTick == move.lets() - 1 && held != null) {
            rip(level, held, move == Move.STOMP ? ahead.scale(0.13D) : new Vec3(-ahead.z, 0.0D, ahead.x).scale(0.24D)); // a tick before, so that one does not see a gap
        }
        if (move == Move.RAM) {
            ram(level, held, ahead);
        } else if (moveTick == move.lets() && held != null) {
            ejectPassengers();
            Vec3 spot = held.getBoundingBox().getCenter();
            finish(held);
            if (move == Move.HURL) {
                held.setDeltaMovement(ahead.scale(1.25D).add(0.0D, 0.34D, 0.0D));
                held.hurtMarked = true;
                AABB line = new AABB(position(), position().add(ahead.scale(6.0D))).inflate(0.9D, 0.0D, 0.9D).expandTowards(0.0D, 2.0D, 0.0D);
                level.getEntitiesOfClass(LivingEntity.class, line, this::mayHit).forEach(enemy -> strike(enemy, BUMP));
            } else {
                level.sendParticles(ParticleTypes.CRIT, spot.x, spot.y, spot.z, 40, 0.5D, 0.3D, 0.5D, 0.5D);
                if (held.isDeadOrDying()) {
                    held.remove(RemovalReason.KILLED); // nothing of him is left but the pieces
                }
                noise(move == Move.STOMP ? SoundEvents.ANVIL_LAND : SoundEvents.GENERIC_EXPLODE, 0.35F, move == Move.STOMP ? 0.5F : 1.6F);
            }
            noise(SoundEvents.PLAYER_ATTACK_CRIT, 1.0F, 0.55F);
        }
    }

    /** Whether there is blood in him. */
    private static boolean bleeds(LivingEntity enemy) {
        net.minecraft.world.entity.MobType kind = enemy.getMobType();
        return !enemy.getType().is(net.minecraft.tags.EntityTypeTags.SKELETONS) && (kind == net.minecraft.world.entity.MobType.UNDEAD || kind == net.minecraft.world.entity.MobType.ILLAGER)
                || enemy instanceof net.minecraft.world.entity.monster.warden.Warden || enemy instanceof net.minecraft.world.entity.monster.hoglin.Hoglin || enemy instanceof net.minecraft.world.entity.raid.Raider || enemy instanceof net.minecraft.world.entity.monster.piglin.AbstractPiglin;
    }

    /** One who has just died comes apart: the head, the arms and the legs fly off, pulled that way. */
    private void rip(ServerLevel level, LivingEntity enemy, Vec3 pull) {
        rip(level, enemy, pull, GibOptions.LIMBS);
    }

    private void rip(ServerLevel level, LivingEntity enemy, Vec3 pull, int cut) {
        Vec3 spot = enemy.getBoundingBox().getCenter();
        level.sendParticles(new GibOptions(enemy.getId(), cut), spot.x, spot.y, spot.z, 0, pull.x, pull.y, pull.z, 1.0D);
        if (enemy.getType().is(net.minecraft.tags.EntityTypeTags.SKELETONS)) {
            level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, Blocks.BONE_BLOCK.defaultBlockState()), spot.x, spot.y, spot.z, 40, 0.4D, 0.3D, 0.4D, 0.15D);
        }
        throat.sound(Voice.FLESH);
        noise(SoundEvents.SLIME_BLOCK_BREAK, 0.7F, 0.6F);
        noise(SoundEvents.BONE_BLOCK_BREAK, 0.9F, 0.7F);
    }

    /** Those the ground fire has torn apart: gone in the next tick. */
    private final List<LivingEntity> torn = new java.util.ArrayList<>();

    private static final Move.Strike BUMP = new Move.Strike(0, 0, 0.8F, false, true, -1, 0.0D);

    /** With the enemy as a shield through all the others. At a wall, at an abyss and out of breath he throws him away. */
    private void ram(ServerLevel level, @Nullable LivingEntity held, Vec3 ahead) {
        if (held == null) {
            stopMove();
            return;
        }
        if (moveTick < 7) {
            return;
        }
        if (moveTick >= 26 || moveTick > 9 && horizontalCollision || !floorAhead(ahead, 1.4D)) {
            setDeltaMovement(0.0D, getDeltaMovement().y, 0.0D);
            begin(Move.HURL, heading);
            return;
        }
        setDeltaMovement(ahead.x * 0.46D, getDeltaMovement().y, ahead.z * 0.46D);
        hasImpulse = true;
        Vec3 front = position().add(ahead.scale(1.3D));
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(front, front).inflate(1.1D, 0.5D, 1.1D).expandTowards(0.0D, 1.5D, 0.0D), this::mayHit)) {
            if (enemy != held && struck.add(enemy.getId())) {
                strike(enemy, BUMP);
            }
        }
        if (moveTick % 3 == 0) {
            level.sendParticles(ParticleTypes.CLOUD, getX(), getY() + 0.1D, getZ(), 2, 0.2D, 0.02D, 0.2D, 0.01D);
            noise(SoundEvents.CHAIN_STEP, 1.0F, 0.7F);
        }
    }

    /** That is the end of whoever he has in his hands. */
    private void finish(LivingEntity enemy) {
        enemy.invulnerableTime = 0;
        Doom.finishing = true;
        try {
            hit(enemy, Math.max(power() * 4.0F, enemy.getHealth() * 6.0F));
        } finally {
            Doom.finishing = false;
        }
    }

    @Override
    protected void positionRider(Entity rider, Entity.MoveFunction to) {
        Move move = level().isClientSide ? clientMove : move();
        float[] at = grip(move, level().isClientSide ? tickCount - clientStart : moveTick, rider);
        float yaw = level().isClientSide ? headingAt(tickCount) : heading;
        Vec3 ahead = Move.direction(Vec3.ZERO, yaw);
        to.accept(rider, getX() - ahead.z * at[0] + ahead.x * at[2], getY() + at[1], getZ() + ahead.x * at[0] + ahead.z * at[2]);
        rider.setYRot(yaw + 180.0F);
        rider.setYHeadRot(yaw + 180.0F);
        rider.setYBodyRot(yaw + 180.0F);
        rider.fallDistance = 0.0F;
    }

    /** Broader than high, like a spider: one does not lay such a creature on its side. */
    private static boolean isFlat(Entity rider) {
        return rider.getBbHeight() < rider.getBbWidth() * 1.25F;
    }

    /** Where he holds this one. The moves are made for a man; the small, the long and the flat are held in another way. */
    private static float[] grip(Move move, float tick, Entity rider) {
        float[] at = move.grabs() < 0 ? Move.RAM.grip(10.0F) : move.grip(tick);
        float wide = Math.max(0.0F, rider.getBbWidth() - 0.6F) / 2.0F;
        if (isFlat(rider)) {
            at[0] = 0.0F;
            at[3] = 0.0F;
            at[4] = 0.0F;
            if (move == Move.STOMP) {
                at[2] += 0.45F;
            }
        } else {
            at[0] *= rider.getBbHeight() / 1.95F;
            at[1] += move == Move.TEAR ? wide : 0.0F;
        }
        at[2] += at[1] > 1.4F ? 0.0F : wide;
        for (int i = 0; i < 3; i++) {
            at[i] *= SIZE;
        }
        return at;
    }

    /** How somebody in his hands is turned over at this moment: towards him, and to his right, in degrees. */
    public float[] turned(float partial, Entity rider) {
        float[] at = grip(clientMove, tickCount + partial - clientStart, rider);
        return new float[]{at[3], at[4]};
    }

    @Override
    protected float getStandingEyeHeight(net.minecraft.world.entity.Pose pose, net.minecraft.world.entity.EntityDimensions size) {
        return 1.82F;
    }

    @Override
    public Vec3 getDismountLocationForPassenger(LivingEntity rider) {
        return rider.position();
    }

    @Override
    public boolean shouldRiderSit() {
        return false;
    }

    @Nullable
    @Override
    public LivingEntity getControllingPassenger() {
        return null; // nobody rides him
    }

    /** His voice: what he says and how he shouts. */
    public Throat throat() {
        return throat;
    }

    // ------------------------------------------------------------------ souls

    @Override
    public boolean killedEntity(ServerLevel level, LivingEntity victim) {
        reap(level, victim);
        return super.killedEntity(level, victim);
    }

    /** The soul of somebody who has died by his hand, or by the fire and the cold he has left on them. */
    public void reap(ServerLevel level, LivingEntity victim) {
        int worth = Math.max(1, Math.round(victim.getMaxHealth() / 7.0F));
        Vec3 spot = victim.getBoundingBox().getCenter();
        level.sendParticles(new SoulOptions(getId()), spot.x, spot.y, spot.z, Math.min(12, 2 + worth), 0.25D, 0.35D, 0.25D, 0.12D);
        killsInARow++;
        anger(45);
        if (victim.getMaxHealth() >= 80.0F) {
            triumph = victim instanceof net.minecraft.world.entity.boss.enderdragon.EnderDragon ? Voice.DRAGON_DEAD : victim instanceof net.minecraft.world.entity.boss.wither.WitherBoss ? Voice.WITHER_DEAD : Voice.GREAT_VICTORY;
        }
        addSouls(worth);
    }

    public void addSouls(int amount) {
        int souls = souls() + amount;
        int level = bladeLevel();
        while (level < MAX_LEVEL && souls >= PRICE[level]) {
            souls -= PRICE[level++];
        }
        entityData.set(SOULS, souls);
        if (level > bladeLevel()) {
            entityData.set(LEVEL, level);
            noise(SoundEvents.TOTEM_USE, 0.6F, 0.7F);
            if (level() instanceof ServerLevel world) {
                if (isRaging() || hasSword()) {
                    burst(world, position().add(0.0D, 1.2D, 0.0D), 60, 0.5D);
                } else {
                    world.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.2D, getZ(), 60, 0.4D, 0.8D, 0.4D, 0.12D);
                }
            }
            if (getOwner() instanceof ServerPlayer owner) {
                owner.sendSystemMessage(Component.translatable("kratos.level", level));
            }
        }
    }

    public int soulsNeeded() {
        return bladeLevel() < MAX_LEVEL ? PRICE[bladeLevel()] : 0;
    }

    public void report(ServerPlayer player) {
        player.sendSystemMessage(Component.translatable("kratos.info", Math.round(getHealth()), Math.round(getMaxHealth()), bladeLevel(),
                bladeLevel() < MAX_LEVEL ? souls() + "/" + soulsNeeded() : "max"));
    }

    // ------------------------------------------------------------------ life

    @Override
    public void tick() {
        super.tick();
        if ((level().isClientSide ? clientMove : move()) == Move.NONE) {
            // He is a heavy man: he does not spin on his heel when he sets off in another direction.
            yBodyRot = yBodyRotO + Mth.clamp(Mth.wrapDegrees(yBodyRot - yBodyRotO) * 0.45F, -22.0F, 22.0F);
        }
        if (level() instanceof ServerLevel level) {
            torch.tick(this, level);
            if (entityData.get(SHINES) != torch.burns()) {
                entityData.set(SHINES, torch.burns());
            }
            if (kneel == KNEEL_TICKS - 18) {
                throat.answer(Voice.DOWN);
            }
            if (kneel > 0 && --kneel == 0) {
                entityData.set(KNEELING, false);
                setHealth(getMaxHealth() * 0.5F);
                noise(SoundEvents.TOTEM_USE, 0.5F, 0.6F);
                level.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.0D, getZ(), 40, 0.4D, 0.7D, 0.4D, 0.08D);
                stoodUpAt = tickCount;
                throat.answer(Voice.RISEN);
                begin(Move.SHOUT, getYRot());
            }
            if (isAlive() && !isKneeling()) {
                if (ridden != null) {
                    tickMove(level);
                } else {
                    tickHeading();
                    tickMove(level);
                    tickFall(level);
                    tickDoom(level);
                    tickDragon(level);
                    tickRage(level);
                    tickCalm();
                }
            }
            if (tickCount % 100 == 0) {
                KratosStore.track(this);
            }
        } else {
            if (clientMove == Move.NONE) {
                shown += Mth.wrapDegrees(yBodyRot - shown);
            } else {
                shown += Mth.wrapDegrees(entityData.get(HEADING) - shown) * 0.62F;
                yBodyRot = shown;
            }
            headings[Math.floorMod(tickCount, headings.length)] = shown;
            sparks();
        }
    }

    /** Whatever he does and suffers in a fight makes him angrier. */
    private void anger(int more) {
        if (!level().isClientSide && !isRaging()) {
            fury = Math.min(FULL, fury + more);
        }
    }

    /**
     * The Rage of Sparta. It grows as long as the fight goes on, with every blow he gives and with every one he gets, and cools down in
     * peace. When it is full and there is somebody worth it, it breaks out: nothing can hurt him or hold him then.
     */
    private void tickRage(ServerLevel level) {
        LivingEntity enemy = getTarget();
        entityData.set(STIRRED, !isRaging() && fury > FULL * 7 / 10 && calm < 60);
        if (isRaging()) {
            fury = FULL * Math.max(0, rageLeft) / RAGE_TICKS;
            clearFire();
            for (net.minecraft.world.effect.MobEffectInstance effect : List.copyOf(getActiveEffects())) {
                if (!effect.getEffect().isBeneficial()) {
                    removeEffect(effect.getEffect());
                }
            }
            if (tickCount % 5 == 0 && getHealth() < getMaxHealth()) {
                heal(2.0F);
            }
            if ((--rageLeft <= 0 || rageLeft < RAGE_TICKS - 100 && calm > 50) && !move().sword()) { // the blow he has begun he ends
                rageLeft = 0;
                fury = 0;
                entityData.set(RAGING, false);
                entityData.set(SWORD, doomed != null && fate == Doom.KNEES && hasSword());
                noise(SoundEvents.FIRE_EXTINGUISH, 0.7F, 0.6F);
                burst(level, position().add(0.0D, 1.2D, 0.0D), 30, 0.25D);
                mist(level, position(), 8, 0.8D, 0.10D);
            }
            return;
        }
        if (enemy == null || !enemy.isAlive()) {
            fury = Math.max(0, calm > 100 ? fury - 3 : fury);
            return;
        }
        anger(1);
        breaksOut();
    }

    /**
     * Whether he has had enough: then it breaks out here and now. Whoever chooses his blows has to ask this first, for they follow so
     * close upon each other that there is no moment left between them.
     */
    public boolean breaksOut() {
        LivingEntity enemy = getTarget();
        if (isRaging() || fury < FULL || enemy == null || !enemy.isAlive() || !mayStrike() || (flies(enemy) ? gapTo(enemy) >= THROW_RANGE : distanceTo(enemy) >= 9.0F) || !(level() instanceof ServerLevel level)) {
            return false;
        }
        // Not over a single small one, and not before he has fought for ten seconds: unless it is going badly.
        boolean trifle = !(enemy instanceof EnderDragon) && (enemiesWithin(10.0D).size() <= 1 && enemy.getHealth() <= 30.0F || fightingSince < 0 || tickCount - fightingSince < 200);
        if (trifle && getHealth() >= getMaxHealth() * 0.5F) {
            return false;
        }
        enrage(level);
        return true;
    }

    /** It breaks out: he roars, and whoever stands too near is thrown back. */
    public void enrage(ServerLevel level) {
        entityData.set(RAGING, true);
        entityData.set(SWORD, true);
        rageLeft = RAGE_TICKS;
        fury = FULL;
        bigRest = 0;
        gripRest = 0;
        throat.fury();
        begin(Move.SUMMON, getYRot());
        ice(level, IceOptions.FLASH, position().add(0.0D, 1.2D, 0.0D), Vec3.ZERO, 4.0F, 0.0F, 0.0F, 7);
        ice(level, IceOptions.RING, position().add(0.0D, 0.15D, 0.0D), Vec3.ZERO, 4.4F, 90.0F, 0.0F, 7);
        level.playSound(null, getX(), getY() + 1.0D, getZ(), SoundEvents.LIGHTNING_BOLT_IMPACT, getSoundSource(), 1.2F, 0.8F);
        burst(level, position().add(0.0D, 1.1D, 0.0D), 120, 0.75D);
        for (int i = 0; i < 40; i++) {
            double turn = Math.PI * 2.0D * i / 40.0D;
            level.sendParticles(KratosMod.SPARK.get(), getX() + Math.cos(turn) * 0.7D, getY() + 0.15D, getZ() + Math.sin(turn) * 0.7D, 0, Math.cos(turn), 0.22D, Math.sin(turn), 0.6D);
        }
        for (LivingEntity enemy : enemiesWithin(5.0D)) {
            Vec3 away = enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize();
            double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
            hit(enemy, power() * 0.5F);
            enemy.setDeltaMovement(away.x * 0.8D * hold, 0.36D * hold, away.z * 0.8D * hold);
            enemy.hurtMarked = true;
        }
    }

    /** The rock of a mine does not stop his blows then: what the world itself is made of flies apart, what somebody has built stays. */
    private void smash(ServerLevel level, Move move) {
        if (!level.getGameRules().getBoolean(net.minecraft.world.level.GameRules.RULE_MOBGRIEFING)) {
            return;
        }
        Vec3 ahead = Move.direction(Vec3.ZERO, heading);
        int broken = 0;
        for (net.minecraft.core.BlockPos pos : net.minecraft.core.BlockPos.betweenClosed(net.minecraft.core.BlockPos.containing(getX() - 3.0D, getY() + 0.1D, getZ() - 3.0D), net.minecraft.core.BlockPos.containing(getX() + 3.0D, getY() + 2.9D, getZ() + 3.0D))) {
            Vec3 way = Vec3.atCenterOf(pos).subtract(position()).multiply(1.0D, 0.0D, 1.0D);
            BlockState state = level.getBlockState(pos);
            if (way.length() < 3.2D && (move.round() || way.normalize().dot(ahead) > 0.25D) && breaks(state) && broken++ < 14) {
                level.destroyBlock(pos.immutable(), false, this);
            }
        }
    }

    public static boolean breaks(BlockState state) {
        return state.is(net.minecraft.tags.BlockTags.BASE_STONE_OVERWORLD) || state.is(net.minecraft.tags.BlockTags.BASE_STONE_NETHER) || state.is(net.minecraft.tags.BlockTags.DIRT) || state.is(net.minecraft.tags.BlockTags.SAND)
                || state.is(net.minecraft.tags.BlockTags.LEAVES) || state.is(net.minecraft.tags.BlockTags.NYLIUM) || state.is(Blocks.GRAVEL) || state.is(Blocks.SOUL_SAND) || state.is(Blocks.SOUL_SOIL) || state.is(Blocks.END_STONE);
    }

    /** Neither water nor lava slows him down while he rages. */
    @Override
    public boolean isPushedByFluid(net.minecraftforge.fluids.FluidType type) {
        return !isRaging() && super.isPushedByFluid(type);
    }

    @Override
    protected float getWaterSlowDown() {
        return isRaging() ? 0.98F : super.getWaterSlowDown();
    }

    /** The fight is over: once a big one is won he raises the blades, and after a while he puts them on his back. */
    private void tickCalm() {
        if (getTarget() != null && getTarget().isAlive() || move() != Move.NONE) {
            if (getTarget() != null && fightingSince < 0) {
                fightingSince = tickCount;
                int many = enemiesWithin(12.0D).size();
                throat.remark(Voice.about(getTarget(), many), getTarget().getMaxHealth() >= 80.0F ? 1.0F : many >= 5 ? 0.75F : 0.6F);
            }
            calm = 0;
            return;
        }
        calm++;
        if (calm == 26) {
            if (triumph != null) {
                throat.triumph(triumph);
            } else if (fightingSince >= 0 && tickCount - fightingSince > 100) {
                throat.remark(Voice.VICTORY, 0.6F);
            }
            triumph = null;
            fightingSince = -1;
        }
        if (calm > 1200 && calm % 400 == 0 && !isStaying() && getOwner() != null && distanceTo(getOwner()) < 12.0F) {
            throat.remark(Voice.THOUGHT, 0.25F);
        }
        if (calm == 8 && killsInARow >= 4) {
            begin(isRaging() ? Move.SUMMON : Move.SHOUT, getYRot()); // in triumph, with what he has in his hands
            killsInARow = 0;
            return;
        }
        if (calm == SHEATHE_AFTER) {
            killsInARow = 0;
            if (isDrawn()) {
                entityData.set(DRAWN, false);
                noise(SoundEvents.ARMOR_EQUIP_NETHERITE, 0.7F, 0.8F);
            }
        }
        if (calm > 60 && tickCount % 20 == 0 && getHealth() < getMaxHealth()) {
            heal(5.0F);
        }
    }

    @Override
    protected boolean isImmobile() {
        return super.isImmobile() || isKneeling() || !level().isClientSide && isFalling();
    }

    @Override
    public void setHealth(float health) {
        if (health <= 0.0F && !mortal && !level().isClientSide && tickCount > 0) {
            super.setHealth(1.0F);
            kneel();
        } else {
            super.setHealth(health);
        }
    }

    private void kneel() {
        if (kneel > 0) {
            return;
        }
        kneel = KNEEL_TICKS;
        entityData.set(KNEELING, true);
        stopMove();
        setTarget(null);
        getNavigation().stop();
        noise(SoundEvents.ANVIL_LAND, 0.4F, 0.6F);
        throat.hush();
        throat.shout(Voice.PAIN, 1.0F);
        if (getOwner() instanceof ServerPlayer owner) {
            owner.sendSystemMessage(Component.translatable("kratos.kneels"));
        }
    }

    @Override
    public boolean hurt(DamageSource source, float amount) {
        if (source.is(DamageTypeTags.BYPASSES_INVULNERABILITY)) {
            if (source.is(net.minecraft.world.damagesource.DamageTypes.FELL_OUT_OF_WORLD) && getOwner() instanceof ServerPlayer owner && owner.level() == level() && owner.getY() > level().getMinBuildHeight()) {
                KratosStore.call(owner); // nothing pulls him down into the void
                return false;
            }
            mortal = true;
            return super.hurt(source, amount);
        }
        if (source.getEntity() instanceof LivingEntity enemy && !isFriend(enemy) && !hasPassenger(enemy) && !source.is(DamageTypeTags.IS_EXPLOSION) && (source.is(DamageTypeTags.IS_PROJECTILE) ? dodge(enemy) : source.getDirectEntity() == enemy && parry(enemy, 0.65F))) {
            return false;
        }
        if (isRaging() || isFalling() || isKneeling() || move() == Move.IMPALE || move() == Move.TEAR && doomed != null || move() == Move.ROLL && moveTick < 12 || source.getEntity() != null && hasPassenger(source.getEntity())) {
            return false;
        }
        if (source.getEntity() != null && isFriend(source.getEntity()) && !(source.getEntity() instanceof KratosEntity)) {
            if (!level().isClientSide && source.getEntity() == getOwner()) {
                throat.remark(Voice.STRUCK, 1.0F);
            }
            return false;
        }
        if (source.getDirectEntity() instanceof net.minecraft.world.entity.AreaEffectCloud cloud && !level().isClientSide) { // the dragon's breath: out of it, the shortest way that has ground
            float out = distanceToSqr(cloud) < 0.04D ? getYRot() : yawTo(cloud) + 180.0F;
            for (float turn : new float[]{0.0F, 50.0F, -50.0F, 100.0F, -100.0F}) {
                if (roll(out + turn)) {
                    break;
                }
            }
        }
        boolean hurt = super.hurt(source, amount);
        if (hurt && !level().isClientSide && !isKneeling() && amount >= 2.0F) {
            throat.pain(amount);
            anger(20 + Math.round(amount * 9.0F));
        }
        return hurt;
    }

    /** A blow from the front, while his blades are free: they catch it, and the answer comes at once. */
    public boolean parry(LivingEntity enemy, float chance) {
        if (move() == Move.PARRY && moveTick < 9) {
            return true;
        }
        if (parryRest > 0 || isKneeling() || move() != Move.NONE && !mayStrike() || aside(enemy) > 75.0F || random.nextFloat() > chance) {
            return false;
        }
        parryRest = 45;
        begin(Move.PARRY, yawTo(enemy));
        rash = enemy;
        if (distanceTo(enemy) < 4.0F) {
            Vec3 way = Move.direction(Vec3.ZERO, yawTo(enemy));
            enemy.knockback(0.55D, -way.x, -way.z);
        }
        if (level() instanceof ServerLevel level) {
            Vec3 spot = position().add(Move.direction(Vec3.ZERO, yawTo(enemy)).scale(0.8D)).add(0.0D, 1.5D, 0.0D);
            level.sendParticles(ParticleTypes.CRIT, spot.x, spot.y, spot.z, 14, 0.15D, 0.2D, 0.15D, 0.5D);
            level.sendParticles(ParticleTypes.FLAME, spot.x, spot.y, spot.z, 8, 0.1D, 0.15D, 0.1D, 0.08D);
        }
        noise(SoundEvents.ANVIL_LAND, 0.35F, 1.7F);
        noise(SoundEvents.SHIELD_BLOCK, 0.9F, 0.8F);
        return true;
    }

    /** Whoever has just struck at his blades, once. */
    @Nullable
    public LivingEntity rash() {
        LivingEntity enemy = rash;
        rash = null;
        return enemy != null && enemy.isAlive() && distanceTo(enemy) < reach() ? enemy : null;
    }

    /** Sends an arrow back where it has come from. */
    public boolean returns(net.minecraft.world.entity.projectile.AbstractArrow arrow) {
        if (!(arrow.getOwner() instanceof LivingEntity shooter) || isFriend(shooter) || !parry(shooter, 0.5F)) {
            return false;
        }
        Vec3 way = shooter.getEyePosition().subtract(arrow.position());
        arrow.setOwner(this);
        arrow.shoot(way.x, way.y + way.horizontalDistance() * 0.06D, way.z, 2.2F, 1.0F);
        arrow.hasImpulse = true;
        return true;
    }

    /** An arrow: he is no longer where it was meant for. */
    private boolean dodge(Entity shooter) {
        float side = random.nextBoolean() ? 80.0F : -80.0F;
        return roll(yawTo(shooter) + side) || roll(yawTo(shooter) - side);
    }

    @Override
    public boolean causeFallDamage(float distance, float factor, DamageSource source) {
        return super.causeFallDamage(distance - 12.0F, factor, source); // he has fallen from Olympus
    }

    @Override
    public InteractionResult mobInteract(Player player, InteractionHand hand) {
        if (!isOwnedBy(player) || hand != InteractionHand.MAIN_HAND) {
            return InteractionResult.PASS;
        }
        if (player instanceof ServerPlayer owner) {
            ItemStack food = player.getItemInHand(hand);
            if (food.isEdible() && getHealth() < getMaxHealth()) {
                heal(food.getFoodProperties(this).getNutrition() * 2.0F);
                noise(SoundEvents.GENERIC_EAT, 0.8F, 0.8F);
                throat.remark(Voice.THANKS, 0.7F);
                if (!owner.getAbilities().instabuild) {
                    food.shrink(1);
                }
            } else {
                order(!isStaying());
                report(owner);
            }
        }
        return InteractionResult.sidedSuccess(level().isClientSide);
    }

    public void order(boolean stay) {
        if (stay != isStaying() && getOwner() instanceof ServerPlayer owner) {
            owner.displayClientMessage(Component.translatable(stay ? "kratos.stays" : "kratos.follows"), true);
            throat.answer(stay ? Voice.STAY : tickCount - stoodUpAt < 600 ? Voice.CALLED_BACK : Voice.FOLLOW);
        }
        entityData.set(STAY, stay);
        post = stay ? position() : null;
        getNavigation().stop();
    }

    /** Out of the flames. */
    public void arrive(boolean first) {
        if (level() instanceof ServerLevel level) {
            level.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.0D, getZ(), 70, 0.4D, 0.9D, 0.4D, 0.07D);
            level.sendParticles(ParticleTypes.LAVA, getX(), getY() + 0.5D, getZ(), 12, 0.4D, 0.4D, 0.4D, 0.0D);
            noise(SoundEvents.FIRECHARGE_USE, 0.9F, 0.6F);
            throat.answer(first ? Voice.ARRIVAL : Voice.CALLED);
            if (first) {
                begin(Move.SHOUT, getYRot());
            }
        }
    }

    private int falls;
    private int fallTicks;
    private double fallFrom, fallTo;
    private boolean fallGreat;

    /** He comes down out of the sky in so many ticks. The great one is told by the rite; the small one does it all by himself. */
    public void fall(double ground, int ticks, boolean great) {
        fallTo = ground;
        fallFrom = getY();
        fallTicks = falls = ticks;
        fallGreat = great;
        entityData.set(SWORD, true);
        entityData.set(DRAWN, true);
        setNoGravity(true);
        begin(Move.FALL, getYRot());
        if (great) {
            throat.proclaim(Voice.FROM_THE_SKY, getOwner() instanceof Player owner ? owner : null);
        } else {
            throat.shout(Voice.RAGE, 1.0F);
        }
    }

    /** Whether he is on his way down, or still on his knee where he has come down. */
    public boolean isFalling() {
        return falls > 0 || move() == Move.LAND || ridden != null;
    }

    // ------------------------------------------------------------------ on the dragon

    /** The one he stands on. Everything he does there Dragonfall decides. */
    private EnderDragon ridden;

    /** Whether he can make an end of the dragon as it is due to it. */
    public boolean mayFinish() {
        return isAlive() && !isKneeling() && !isFalling() && doomed == null && !isVehicle() && !isPassenger() && (getTarget() instanceof EnderDragon || level().dimension() == net.minecraft.world.level.Level.END);
    }

    public void ride(@Nullable EnderDragon dragon) {
        ridden = dragon;
        noPhysics = dragon != null;
        setNoGravity(dragon != null);
        setDeltaMovement(Vec3.ZERO);
        fallDistance = 0.0F;
        entityData.set(SWORD, false);
        if (dragon == null) {
            stopMove();
            return;
        }
        getNavigation().stop();
        rageLeft = 0;
        fury = 0;
        entityData.set(RAGING, false);
        entityData.set(AXE, false);
        entityData.set(DRAWN, true);
    }

    /** There, and looking that way. */
    public void steer(Vec3 at, float yaw) {
        setPos(at.x, at.y, at.z);
        setDeltaMovement(Vec3.ZERO);
        fallDistance = 0.0F;
        heading += Mth.wrapDegrees(yaw - heading);
        headingBefore = goal = heading;
        turning = 0.0F;
        entityData.set(HEADING, heading);
        setYRot(heading);
        setYBodyRot(heading);
        setYHeadRot(heading);
    }

    /** The same for the one who watches, without waiting for the news. */
    public void show(Vec3 at, float yaw) {
        lerpSteps = 0;
        setPos(at.x, at.y, at.z);
        shown += Mth.wrapDegrees(yaw - shown);
        headings[Math.floorMod(tickCount, headings.length)] = shown;
        setYRot(shown);
        yBodyRot = shown;
        yHeadRot = shown;
    }

    public void takeSword(boolean takes) {
        entityData.set(SWORD, takes);
    }

    public void shouts(Voice voice) {
        throat.shout(voice, 1.0F);
    }

    public void speaks(Voice voice) {
        throat.answer(List.of(voice));
    }

    /** The last blow, with all that is in him. */
    public void finish(EnderDragon dragon) {
        hit(dragon, 10000.0F);
        triumph = null; // he says it at the right moment
    }

    /** The ground is there, and that is where. */
    public void land(double y) {
        fallTo = y;
        setPos(getX(), y, getZ());
    }

    private void tickFall(ServerLevel level) {
        if (falls <= 0) {
            if (move() == Move.LAND) {
                setDeltaMovement(0.0D, getDeltaMovement().y, 0.0D);
                Vec3 hole = position().add(Move.direction(Vec3.ZERO, heading).scale(Move.REACH)).add(0.0D, fallGreat && moveTick < Move.BURST ? 1.0D : 0.0D, 0.0D); // on the diamond at first
                if (moveTick > Move.PLUNGE && moveTick < Move.FREE && (moveTick < Move.BURST || moveTick % 4 == 0)) { // it burns where the blade is in the ground
                    level.sendParticles(KratosMod.SPARK.get(), hole.x, hole.y + 0.1D, hole.z, fallGreat && moveTick < Move.BURST ? 1 + moveTick / 12 : 2, 0.10D, 0.03D, 0.10D, 0.30D);
                    if (!fallGreat || moveTick >= Move.BURST) {
                        level.sendParticles(KratosMod.LICK.get(), hole.x, hole.y + 0.05D, hole.z, 1, 0.12D, 0.02D, 0.12D, 0.01D);
                    }
                }
                if (fallGreat && moveTick == Move.BURST) {
                    bursts(level, hole);
                }
                if (fallGreat && moveTick == Move.SPEAKS) {
                    throat.answer(java.util.List.of(Voice.DESTRUCTION));
                }
                if (!fallGreat && moveTick >= 30) {
                    stopMove(); // there is no time for more
                    return;
                }
                if (moveTick == Move.FREE - 3) { // he tears it out of the ground
                    burst(level, hole.add(0.0D, 0.3D, 0.0D), 50, 0.6D);
                    noise(SoundEvents.TRIDENT_RIPTIDE_3, 0.8F, 0.7F);
                }
            }
            return;
        }
        falls--;
        double part = 1.0D - (double) falls / fallTicks;
        setDeltaMovement(Vec3.ZERO);
        setPos(getX(), Mth.lerp(part, fallFrom, fallTo), getZ());
        fallDistance = 0.0F;
        if (falls == 5) {
            begin(Move.LAND, heading);
        }
        if (falls == 0) {
            setNoGravity(false);
            Vec3 hole = position().add(Move.direction(Vec3.ZERO, heading).scale(Move.REACH)).add(0.0D, fallGreat ? 1.0D : 0.0D, 0.0D);
            level.playSound(null, hole.x, hole.y, hole.z, SoundEvents.TRIDENT_HIT_GROUND, getSoundSource(), 3.0F, 0.5F); // the blade goes in
            level.playSound(null, hole.x, hole.y, hole.z, SoundEvents.ANVIL_LAND, getSoundSource(), 1.4F, 0.5F);
            burst(level, hole.add(0.0D, 0.2D, 0.0D), 50, 0.5D);
            if (!fallGreat) {
                bursts(level, hole);
                noise(SoundEvents.GENERIC_EXPLODE, 1.0F, 0.7F);
                level.sendParticles(ParticleTypes.CAMPFIRE_COSY_SMOKE, getX(), getY() + 0.2D, getZ(), 16, 0.8D, 0.1D, 0.8D, 0.02D);
            }
        }
    }

    /** The light of the gods comes out of the ground round the sword. */
    private void bursts(ServerLevel level, Vec3 hole) {
        ice(level, IceOptions.RING, hole.add(0.0D, 0.15D, 0.0D), Vec3.ZERO, fallGreat ? 11.0F : 6.0F, 0.0F, 0.0F, 0);
        ice(level, IceOptions.COLUMN, hole, Vec3.ZERO, fallGreat ? 26.0F : 12.0F, 0.0F, heading, 7);
        burst(level, hole.add(0.0D, 0.4D, 0.0D), fallGreat ? 160 : 60, fallGreat ? 1.0D : 0.7D);
        level.playSound(null, getX(), getY(), getZ(), KratosMod.STEEL.get(Steel.GLORY).get(), getSoundSource(), fallGreat ? 4.0F : 2.0F, 1.0F);
    }

    /** Only to look at it: he has the Blade of Olympus in his hands. */
    public void showSword() {
        fallGreat = true;
        entityData.set(DRAWN, true);
        entityData.set(SWORD, true);
    }

    /** He is somewhere else now. */
    public void leave() {
        generation = -1;
        if (level() instanceof ServerLevel level) {
            level.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.0D, getZ(), 40, 0.4D, 0.9D, 0.4D, 0.05D);
        }
        super.remove(RemovalReason.DISCARDED);
    }

    @Override
    public void remove(RemovalReason reason) {
        if (!level().isClientSide) {
            if (reason == RemovalReason.UNLOADED_TO_CHUNK || reason == RemovalReason.UNLOADED_WITH_PLAYER) {
                torch.forget();
            } else {
                torch.release();
            }
        }
        if (!level().isClientSide && doomed != null) {
            Doom.free(doomed);
            doomed = null;
        }
        if (!level().isClientSide && generation >= 0 && !KratosStore.isOutdated(this)) {
            if (reason == RemovalReason.KILLED || reason == RemovalReason.DISCARDED) {
                KratosStore.forget(this);
            } else {
                KratosStore.track(this);
            }
        }
        super.remove(reason);
    }

    public int generation() {
        return generation;
    }

    public void setGeneration(int generation) {
        this.generation = generation;
    }

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        tag.putInt("Souls", souls());
        tag.putInt("BladeLevel", bladeLevel());
        tag.putBoolean("Stay", isStaying());
        if (post != null) {
            tag.putDouble("PostX", post.x);
            tag.putDouble("PostY", post.y);
            tag.putDouble("PostZ", post.z);
        }
        tag.putInt("Fury", fury);
        tag.putInt("RageLeft", rageLeft);
        tag.putInt("Generation", generation);
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        setNoGravity(false); // the world has been closed while he was on his way down
        getAttribute(Attributes.MAX_HEALTH).setBaseValue(HEALTH); // whoever has been called before he had so much
        getAttribute(Attributes.ARMOR).setBaseValue(20.0D);
        getAttribute(Attributes.ARMOR_TOUGHNESS).setBaseValue(8.0D);
        entityData.set(SOULS, tag.getInt("Souls"));
        entityData.set(LEVEL, Mth.clamp(tag.getInt("BladeLevel"), 1, MAX_LEVEL));
        entityData.set(STAY, tag.getBoolean("Stay"));
        post = isStaying() && tag.contains("PostX") ? new Vec3(tag.getDouble("PostX"), tag.getDouble("PostY"), tag.getDouble("PostZ")) : null;
        fury = Mth.clamp(tag.getInt("Fury"), 0, FULL);
        rageLeft = Mth.clamp(tag.getInt("RageLeft"), 0, RAGE_TICKS); // his rage goes with him, wherever he steps out of the fire
        entityData.set(RAGING, rageLeft > 0);
        generation = tag.getInt("Generation");
    }

    @Nullable
    @Override
    public AgeableMob getBreedOffspring(ServerLevel level, AgeableMob other) {
        return null;
    }

    @Override
    public boolean isFood(ItemStack stack) {
        return false;
    }

    @Override
    public boolean canMate(net.minecraft.world.entity.animal.Animal other) {
        return false;
    }

    @Override
    public boolean removeWhenFarAway(double distance) {
        return false;
    }

    @Override
    public boolean canBeLeashed(Player player) {
        return false;
    }

    @Override
    protected void playStepSound(net.minecraft.core.BlockPos pos, BlockState state) {
        super.playStepSound(pos, state);
        if (random.nextInt(3) == 0) {
            playSound(SoundEvents.CHAIN_STEP, 0.25F, 0.8F + random.nextFloat() * 0.2F);
        }
    }

    @Nullable
    @Override
    protected SoundEvent getHurtSound(DamageSource source) {
        return SoundEvents.ARMOR_EQUIP_CHAIN;
    }

    // ------------------------------------------------------------------ what the player sees

    /**
     * Word comes every two ticks, and the game takes three to get there. If the next word is only that he has turned, the game takes the place
     * where he has got to so far for the place where he is, and one sees him blocks away from where he really stands. So he goes on.
     */
    @Override
    public void lerpTo(double x, double y, double z, float yaw, float pitch, int steps, boolean teleport) {
        if (lerpSteps > 0 && x == getX() && y == getY() && z == getZ()) {
            super.lerpTo(lerpX, lerpY, lerpZ, yaw, pitch, 2, teleport);
        } else {
            super.lerpTo(x, y, z, yaw, pitch, Math.min(steps, 2), teleport); // there just when the next word comes
        }
    }

    /** Where the head of his axe is in the picture, as long as he has it in his hand; for the one who watches. */
    private Vec3 axeHead = Vec3.ZERO;
    private int axeHeadAt = -100;

    public void axeHead(Vec3 at) {
        axeHead = at;
        axeHeadAt = tickCount;
    }

    /** The cold runs together in the axe before a great move, and it bursts out of it. All of it at the axe itself and nowhere else. */
    private void gather() {
        if (tickCount - axeHeadAt > 2) {
            return;
        }
        int tick = tickCount - clientStart;
        int until = switch (clientMove) {
            case SKADI -> 27;
            case LANCE -> 20;
            case BITE, ASCENT -> 16;
            case AWAKEN, WINTERWHEEL -> 23;
            default -> 0;
        };
        if (tick >= (clientMove == Move.WINTERWHEEL ? 11 : 4) && tick <= until) {
            for (int i = 0; i < 2; i++) {
                double a = random.nextDouble() * Math.PI * 2.0D, b = random.nextDouble() * 2.0D - 1.0D;
                Vec3 out = new Vec3(Math.cos(a), b, Math.sin(a)).normalize().scale(0.9D);
                level().addParticle(ParticleTypes.SNOWFLAKE, axeHead.x + out.x, axeHead.y + out.y, axeHead.z + out.z, -out.x * 0.12D, -out.y * 0.12D, -out.z * 0.12D);
            }
        }
        if (clientMove == Move.HEL && (tick == 10 || tick == 27) || clientMove == Move.AWAKEN && tick == 7 || clientMove == Move.WINTERWHEEL && tick == 14) {
            for (int i = 0; i < 22; i++) {
                Vec3 out = new Vec3(random.nextGaussian(), random.nextGaussian(), random.nextGaussian()).normalize().scale(0.10D + 0.16D * random.nextDouble());
                level().addParticle(ParticleTypes.SNOWFLAKE, axeHead.x, axeHead.y, axeHead.z, out.x, out.y, out.z);
            }
        }
    }

    @Override
    public void onSyncedDataUpdated(EntityDataAccessor<?> key) {
        if (SHINES.equals(key)) {
            shoneAt = tickCount;
        }
        super.onSyncedDataUpdated(key);
        if (!level().isClientSide) {
            return;
        }
        if (MOVE.equals(key)) {
            if (clientMove != Move.NONE) {
                lastMove = clientMove;
                lastStart = clientStart;
                lastShort = clientShort;
            }
            clientMove = move();
            clientStart = tickCount;
            clientShort = shortened();
            if (clientMove.chained()) {
                hookBackAt = -1;
            }
        } else if (BACK.equals(key)) {
            hookBackAt = entityData.get(BACK) ? tickCount : -1;
        } else if (AXE.equals(key)) {
            axeSince = tickCount;
        } else if (DRAWN.equals(key)) {
            drawnAt = tickCount;
        } else if (RAGING.equals(key)) {
            ragedAt = tickCount;
        } else if (SWORD.equals(key)) {
            swordAt = tickCount;
        } else if (DOOMED.equals(key)) {
            doomedAt = tickCount;
            KNEES.values().removeIf(kratos -> kratos == this || kratos.isRemoved());
            if (entityData.get(DOOMED) != 0) {
                KNEES.put(entityData.get(DOOMED), this);
            }
        } else if (STIRRED.equals(key)) {
            stirredAt = tickCount;
        } else if (KNEELING.equals(key)) {
            kneltAt = tickCount;
        }
    }

    /** Where a blade is: which way from his shoulder, and how far out; and how far the arm goes that way while it is in his fist. */
    public record Blade(Vec3 way, float out, float grip) {
    }

    private Blade blade(Move move, float yaw, float shortened, int hand, float tick) {
        Vec3 path = move.path(hand, tick);
        if (hasAxe() && path.z > 0.0D) { // then it is the axe he lifts, and the blades stay where they are
            return new Blade(Move.direction(path, yaw), 0.0F, (float) Math.min(1.0D, path.z * 2.0D));
        }
        return new Blade(Move.direction(path, yaw), (float) Math.max(0.0D, path.z) * shortened, (float) Math.max(0.0D, -path.z));
    }

    /** From one direction to another along the shortest arc, evenly, and over his head rather than through him. */
    private static Vec3 arc(Vec3 from, Vec3 to, float part) {
        double angle = Math.acos(Mth.clamp(from.dot(to), -1.0D, 1.0D));
        if (angle < 0.02D) {
            return to;
        }
        if (angle > 2.6D) {
            Vec3 middle = from.add(to).scale(0.5D).add(0.0D, 0.9D, 0.0D).normalize();
            return part < 0.5F ? arc(from, middle, part * 2.0F) : arc(middle, to, part * 2.0F - 1.0F);
        }
        double all = Math.sin(angle);
        return from.scale(Math.sin((1.0D - part) * angle) / all).add(to.scale(Math.sin(part * angle) / all)).normalize();
    }

    /** At this moment. One move flows into the next: the blade never stops and never goes home in between. */
    public Blade blade(int hand, float now) {
        float since = now - clientStart;
        float yaw = headingAt(now);
        Blade fresh = blade(clientMove, yaw, clientShort, hand, since);
        if (since >= 5.0F || lastMove == Move.NONE || lastMove.chained()) {
            return fresh;
        }
        Blade old = blade(lastMove, yaw, lastShort, hand, now - lastStart);
        float part = Move.smooth(since / 5.0F);
        // On a long way round he takes the chain in, so that the blade does not race.
        float far = (float) Math.acos(Mth.clamp(old.way.dot(fresh.way), -1.0D, 1.0D)) / Mth.PI;
        float in = 1.0F - 0.75F * far * Mth.sin(part * Mth.PI);
        return new Blade(arc(old.way, fresh.way, part), Mth.lerp(part, old.out, fresh.out) * in, Mth.lerp(part, old.grip, fresh.grip));
    }

    /** How yellow the fire burns now. */
    public float heat(float now) {
        float since = now - clientStart;
        return since < 4.0F ? Mth.lerp(Move.smooth(since / 4.0F), lastMove.heat(), clientMove.heat()) : clientMove.heat();
    }

    /** Where he was at a moment not long ago. */
    public Vec3 been(float time) {
        int tick = Mth.floor(time); // at the beginning of a tick one still sees him where he was at the end of the last one
        Vec3 a = been[Math.floorMod(tick - 1, been.length)];
        Vec3 b = been[Math.floorMod(tick, been.length)];
        if (tick >= tickCount || tick < tickCount - been.length + 3 || a == null || b == null) {
            return getPosition(Mth.clamp(time - tickCount, 0.0F, 1.0F));
        }
        return a.lerp(b, time - tick);
    }

    /** Which way he faced at a moment not long ago, or will face in a moment. */
    public float headingAt(float time) {
        int tick = Mth.clamp(Mth.floor(time), tickCount - headings.length + 3, tickCount);
        float a = headings[Math.floorMod(tick - 1, headings.length)];
        float b = headings[Math.floorMod(tick, headings.length)];
        return a + Mth.wrapDegrees(b - a) * Mth.clamp(time - tick, 0.0F, 2.0F);
    }

    /** Where the blades came down on the ground, for the one who watches. */
    public Vec3 impact(Move move, Move.Strike strike, int start) {
        Vec3 way = impact(move, strike, headingAt(start + strike.impact()));
        float taken = move == clientMove && start == clientStart ? clientShort : lastShort;
        if (strike.ahead() > 0.0D) {
            return way;
        }
        double far = way.length() / 0.92D;
        return way.scale(((far - BLADE) * taken + BLADE) / far);
    }

    public Vec3 hookWay(float partial) {
        Vec3 way = hookEnd.subtract(getPosition(partial).add(0.0D, SHOULDER, 0.0D));
        return way.lengthSqr() < 0.01D ? Move.direction(Vec3.ZERO, headingAt(tickCount + partial)) : way.normalize();
    }

    /** A burning star is seen from far away. */
    @Override
    public boolean shouldRenderAtSqrDistance(double far) {
        return clientMove == Move.FALL ? far < 65536.0D : super.shouldRenderAtSqrDistance(far);
    }

    private void comet() {
        Vec3 before = new Vec3(xo, yo, zo); // one still sees him where he was: what burns behind him begins above that
        for (int i = 0; i < 8; i++) {
            double high = 3.4D + random.nextDouble() * 3.4D;
            level().addParticle(KratosMod.BLAZE.get(), true, before.x + random.nextGaussian() * 0.10D * high, before.y + high, before.z + random.nextGaussian() * 0.10D * high, random.nextGaussian() * 0.03D, 0.12D, random.nextGaussian() * 0.03D);
        }
        for (int i = 0; i < 10; i++) { // small flames lick at him
            double turn = random.nextDouble() * Math.PI * 2.0D;
            level().addParticle(KratosMod.LICK.get(), true, before.x + Math.cos(turn) * 0.55D, before.y + 0.3D + random.nextDouble() * 2.2D, before.z + Math.sin(turn) * 0.55D, Math.cos(turn) * 0.05D, 0.30D, Math.sin(turn) * 0.05D);
            level().addParticle(KratosMod.SPARK.get(), true, before.x + random.nextGaussian() * 0.6D, before.y + 1.6D + random.nextDouble() * 2.5D, before.z + random.nextGaussian() * 0.6D, random.nextGaussian() * 0.10D, 0.25D + 0.3D * random.nextDouble(), random.nextGaussian() * 0.10D);
        }
    }

    /** Fire that drips from the blades while they fly. */
    private void sparks() {
        been[Math.floorMod(tickCount, been.length)] = position();
        gather();
        if (clientMove == Move.FALL || clientMove == Move.LAND && tickCount - clientStart < 6) { // like a burning star
            comet();
            return;
        }
        if (isRaging()) { // sparks fly off him, white and blue: the red on his skin has to be seen
            for (int i = 0; i < 5; i++) {
                double turn = random.nextDouble() * Math.PI * 2.0D;
                double high = 0.15D + 1.85D * random.nextDouble();
                double far = high > 0.9D ? 0.55D : 0.36D;
                double fast = 0.04D + 0.13D * random.nextDouble();
                level().addParticle(KratosMod.SPARK.get(), getX() + Math.cos(turn) * far, getY() + high, getZ() + Math.sin(turn) * far, Math.cos(turn) * fast, 0.05D + 0.17D * random.nextDouble(), Math.sin(turn) * fast);
            }
            if (tickCount % 3 == 0 && onGround()) { // and where he treads
                for (int i = 0; i < 3; i++) {
                    level().addParticle(KratosMod.SPARK.get(), getX() + random.nextGaussian() * 0.25D, getY() + 0.06D, getZ() + random.nextGaussian() * 0.25D, random.nextGaussian() * 0.09D, 0.10D, random.nextGaussian() * 0.09D);
                }
            }
        } else if (isStirred() && tickCount % 2 == 0) { // it is coming
            double turn = random.nextDouble() * Math.PI * 2.0D;
            level().addParticle(KratosMod.SPARK.get(), getX() + Math.cos(turn) * 0.5D, getY() + 0.5D + 1.4D * random.nextDouble(), getZ() + Math.sin(turn) * 0.5D, Math.cos(turn) * 0.06D, 0.12D, Math.sin(turn) * 0.06D);
        }
        if (clientMove.chained()) {
            if (hooked() != null && hookBackAt < 0 && tickCount - clientStart >= hookFlight()) {
                Vec3 at = hooked().getBoundingBox().getCenter();
                level().addParticle(KratosMod.LICK.get(), at.x, at.y, at.z, 0.0D, 0.03D, 0.0D);
            }
            return;
        }
        if (clientMove.sword() || isRaging() && tickCount - ragedAt > 8) { // it smokes with the light of the sky
            Vec3 way = blade(1, tickCount).way.scale(clientMove.sword() ? 1.4D + 2.0D * random.nextDouble() : 0.9D);
            if (random.nextInt(clientMove.sword() ? 3 : 7) == 0) {
                level().addParticle(new IceOptions(IceOptions.FLASH, 0.18F + 0.24F * random.nextFloat(), 0.0F, 0.0F, 0), getX() + way.x, getY() + SHOULDER + way.y, getZ() + way.z, 0.0D, 0.0D, 0.0D);
            }
            return;
        }
        if (clientMove.axe()) {
            Vec3 way = blade(1, tickCount).way.scale(1.2D + 1.1D * random.nextDouble());
            int tick = tickCount - clientStart;
            boolean bites = false;
            for (Move.Strike strike : clientMove.strikes) {
                bites |= tick >= strike.from() && tick <= strike.to();
            }
            if (bites && random.nextInt(2) == 0) {
                level().addParticle(ParticleTypes.SNOWFLAKE, getX() + way.x, getY() + SHOULDER + way.y, getZ() + way.z, 0.0D, -0.02D, 0.0D);
            }
            return;
        }
        for (int hand = -1; hand <= 1; hand += 2) {
            Blade blade = blade(hand, tickCount);
            if (blade.out < 0.12F) {
                continue;
            }
            int many = clientMove == Move.SHOUT ? 1 : 2;
            for (int i = 0; i < many; i++) {
                double far = blade.out * (reach() - BLADE) + BLADE * random.nextDouble();
                Vec3 at = position().add(0.0D, SHOULDER, 0.0D).add(blade.way.scale(far));
                level().addParticle(random.nextInt(5) == 0 ? ParticleTypes.FLAME : KratosMod.LICK.get(), at.x, Math.max(at.y, getY() + 0.1D), at.z,
                        random.nextGaussian() * 0.02D, 0.015D + random.nextDouble() * 0.03D, random.nextGaussian() * 0.02D);
            }
        }
    }

    @Override
    public AABB getBoundingBoxForCulling() {
        return clientMove == Move.NONE && lastMove == Move.NONE ? super.getBoundingBoxForCulling().inflate(1.0D) : super.getBoundingBoxForCulling().inflate(clientMove.chained() ? 18.0D : clientMove.release() > 0 || clientMove.catches() > 0 || clientMove == Move.WRATH || clientMove == Move.THAMUR ? 28.0D : 7.0D);
    }

    public List<LivingEntity> enemiesWithin(double range) {
        return level().getEntitiesOfClass(LivingEntity.class, getBoundingBox().inflate(range, 2.5D, range), enemy -> mayHit(enemy) && distanceTo(enemy) <= range + enemy.getBbWidth() / 2.0F);
    }

    @Nullable
    @Override
    public UUID getOwnerUUID() {
        return super.getOwnerUUID();
    }
}
