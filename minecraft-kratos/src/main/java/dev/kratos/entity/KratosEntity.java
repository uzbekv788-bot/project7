package dev.kratos.entity;

import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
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
import net.minecraft.world.entity.NeutralMob;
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
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.npc.AbstractVillager;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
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
    /** Which move, which way he looked when it began, and a number that makes every one of them new. */
    private static final EntityDataAccessor<Integer> MOVE = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    /** The one on the hook, how many ticks the blade needs to get there, and whether it is on its way back. */
    private static final EntityDataAccessor<Integer> HOOKED = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> FLIGHT = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Boolean> BACK = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> DRAWN = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> KNEELING = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Boolean> STAY = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Integer> LEVEL = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> SOULS = SynchedEntityData.defineId(KratosEntity.class, EntityDataSerializers.INT);

    public static final int MAX_LEVEL = 5;
    /** Souls it takes to get from one level of the blades to the next. */
    private static final int[] PRICE = {0, 60, 160, 340, 640};
    /** From his feet up to the shoulders, where the chains turn round. */
    public static final double SHOULDER = 1.55D;
    /** Length of a blade in his hand. */
    public static final double BLADE = 1.0D;
    public static final double HOOK_RANGE = 16.0D;
    private static final double HOOK_SPEED = 2.4D;
    private static final int KNEEL_TICKS = 110;
    private static final int SHEATHE_AFTER = 120;

    private int moveTick;
    private final Set<Integer> struck = new HashSet<>();
    /** How far the leap he is in the middle of carries him. */
    private double leap;
    private int hookTick;
    private int hookRest;
    private int bigRest;
    private int kneel;
    private boolean mortal;
    private int calm;
    private int killsInARow;
    private int generation;

    // What the client needs to draw it: the move that is on, and the one before it, whose blade may still be flying home.
    public Move clientMove = Move.NONE;
    public int clientStart;
    public float clientYaw;
    public Move lastMove = Move.NONE;
    public int lastStart;
    public float lastYaw;
    public int hookBackAt = -1;
    public int drawnAt = -100;
    public int kneltAt = -100;
    public Vec3 hookEnd = Vec3.ZERO;
    /** Where he was in the last ticks: the fire stays in the air while he moves on. */
    private final Vec3[] been = new Vec3[24];

    public KratosEntity(EntityType<? extends KratosEntity> type, Level level) {
        super(type, level);
        setMaxUpStep(1.25F);
        setPersistenceRequired();
        setPathfindingMalus(BlockPathTypes.DANGER_FIRE, 0.0F);
        setPathfindingMalus(BlockPathTypes.DAMAGE_FIRE, 0.0F);
        xpReward = 0;
    }

    public static AttributeSupplier.Builder attributes() {
        return Mob.createMobAttributes().add(Attributes.MAX_HEALTH, 120.0D).add(Attributes.MOVEMENT_SPEED, 0.34D).add(Attributes.ATTACK_DAMAGE, 8.0D)
                .add(Attributes.ARMOR, 14.0D).add(Attributes.ARMOR_TOUGHNESS, 6.0D).add(Attributes.KNOCKBACK_RESISTANCE, 0.9D).add(Attributes.FOLLOW_RANGE, 40.0D);
    }

    @Override
    protected void defineSynchedData() {
        super.defineSynchedData();
        entityData.define(MOVE, 0);
        entityData.define(HOOKED, 0);
        entityData.define(FLIGHT, 0);
        entityData.define(BACK, false);
        entityData.define(DRAWN, false);
        entityData.define(KNEELING, false);
        entityData.define(STAY, false);
        entityData.define(LEVEL, 1);
        entityData.define(SOULS, 0);
    }

    @Override
    protected void registerGoals() {
        goalSelector.addGoal(0, new FloatGoal(this));
        goalSelector.addGoal(2, new BladeGoal(this));
        goalSelector.addGoal(4, new FollowGoal(this));
        goalSelector.addGoal(8, new LookAtPlayerGoal(this, Player.class, 10.0F));
        goalSelector.addGoal(9, new RandomLookAroundGoal(this));
        targetSelector.addGoal(1, new OwnerHurtByTargetGoal(this));
        targetSelector.addGoal(2, new OwnerHurtTargetGoal(this));
        targetSelector.addGoal(3, new HurtByTargetGoal(this));
        targetSelector.addGoal(4, new NearestAttackableTargetGoal<>(this, Mob.class, 5, true, false, enemy -> isThreat(enemy) && isWorthIt(enemy)));
    }

    // ------------------------------------------------------------------ friends and enemies

    /** Those he never touches, not even by accident: players, their animals and companions, villagers and golems. */
    public boolean isFriend(Entity entity) {
        if (entity == this || entity instanceof Player || entity instanceof KratosEntity || entity instanceof AbstractVillager) {
            return true;
        }
        if (entity instanceof OwnableEntity pet && pet.getOwnerUUID() != null || entity instanceof AbstractGolem && !(entity instanceof Enemy)) {
            return true;
        }
        var id = ForgeRegistries.ENTITY_TYPES.getKey(entity.getType());
        return id != null && "naparnik".equals(id.getNamespace());
    }

    /** Monsters, but endermen and the like only if they have started it. */
    private boolean isThreat(LivingEntity entity) {
        if (!(entity instanceof Enemy) || isFriend(entity)) {
            return false;
        }
        return !(entity instanceof NeutralMob neutral) || neutral.isAngry() || entity instanceof Mob mob && mob.getTarget() != null && isFriend(mob.getTarget());
    }

    /** He does not run off after somebody who is far from the owner. */
    private boolean isWorthIt(LivingEntity enemy) {
        LivingEntity owner = getOwner();
        return distanceTo(enemy) < 24.0F && (owner == null || isStaying() ? distanceTo(enemy) < 14.0F : owner.distanceTo(enemy) < 24.0F);
    }

    @Override
    public boolean canAttack(LivingEntity target) {
        return !isFriend(target) && super.canAttack(target);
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

    /** The direction the running move is meant for. */
    public float moveYaw() {
        return (entityData.get(MOVE) >> Move.BITS & 4095) * 360.0F / 4096.0F;
    }

    public boolean mayStrike() {
        return !isKneeling() && (move() == Move.NONE || moveTick >= move().next) && (move() != Move.HOOK || entityData.get(BACK));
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

    public void begin(Move move, float yaw) {
        if (!isDrawn()) {
            entityData.set(DRAWN, true);
        }
        int turn = Math.floorMod(Math.round(yaw * 4096.0F / 360.0F), 4096);
        int number = (entityData.get(MOVE) >>> 17) + 1 & 16383;
        entityData.set(MOVE, number << 17 | turn << Move.BITS | move.ordinal());
        moveTick = 0;
        struck.clear();
        yBodyRot = yaw;
        if (move != Move.SHOUT) {
            setYRot(yaw);
        }
        calm = 0;
        leap = getTarget() == null ? move.leap() : Mth.clamp(distanceTo(getTarget()) - 2.2D, 0.0D, move.leap());
        if (move == Move.CYCLONE || move.leap() > 2.0D) {
            bigRest = 110;
        }
        if (move != Move.NONE && move != Move.SHOUT) {
            noise(SoundEvents.CHAIN_PLACE, 1.0F, 0.75F);
            if (move == Move.HOOK) {
                noise(SoundEvents.TRIDENT_THROW, 0.9F, 0.7F);
            }
        }
    }

    private void noise(SoundEvent sound, float volume, float pitch) {
        level().playSound(null, getX(), getY() + 1.0D, getZ(), sound, getSoundSource(), volume, pitch * (0.94F + random.nextFloat() * 0.12F));
    }

    /** Throws a blade at somebody. */
    public void hook(LivingEntity target) {
        entityData.set(HOOKED, target.getId());
        entityData.set(FLIGHT, Math.max(2, (int) Math.ceil(distanceTo(target) / HOOK_SPEED)));
        entityData.set(BACK, false);
        hookTick = 0;
        begin(Move.HOOK, yawTo(target));
    }

    public float yawTo(Entity target) {
        return (float) Math.toDegrees(Mth.atan2(getX() - target.getX(), target.getZ() - getZ()));
    }

    /** He can drag those who are not much bigger than himself, and no bosses. */
    public boolean canDrag(LivingEntity target) {
        AABB box = target.getBoundingBox();
        return box.getXsize() * box.getYsize() * box.getZsize() < 4.5D && target.getMaxHealth() <= 100.0F && target.canChangeDimensions();
    }

    private void tickMove(ServerLevel level) {
        hookRest--;
        bigRest--;
        Move move = move();
        if (move == Move.NONE) {
            return;
        }
        moveTick++;
        if (move == Move.HOOK) {
            tickHook(level);
        } else {
            for (int i = 0; i < move.strikes.length; i++) {
                Move.Strike strike = move.strikes[i];
                if (moveTick == strike.from()) {
                    boolean heavy = strike.impact() >= 0 || strike.power() > 1.2F;
                    noise(SoundEvents.PLAYER_ATTACK_SWEEP, heavy ? 1.0F : 0.8F, heavy ? 0.45F : 0.68F);
                    noise(SoundEvents.FIRECHARGE_USE, heavy ? 0.5F : 0.22F, heavy ? 0.55F : 0.85F);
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

    private void stopMove() {
        entityData.set(MOVE, ((entityData.get(MOVE) >>> 17) + 1 & 16383) << 17);
        moveTick = 0;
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
            Vec3 way = Move.direction(Vec3.ZERO, moveYaw()).scale(leap / Math.max(1, up));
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
        return new Vec3(0.0D, SHOULDER, 0.0D).add(Move.direction(path, yaw).scale(path.z * (reach() - BLADE) + BLADE));
    }

    /** Strikes everybody the chains have swept over since the last tick. */
    private void cut(Move move, Move.Strike strike, int number) {
        Vec3 shoulder = position().add(0.0D, SHOULDER, 0.0D);
        for (int hand = -1; hand <= 1; hand += 2) {
            for (int i = 0; i < 6; i++) {
                float tick = moveTick - 1 + (i + 0.5F) / 6.0F;
                if (move.path(hand, tick).z < 0.16D) {
                    continue;
                }
                Vec3 tip = position().add(tip(move, hand, tick, moveYaw()));
                for (LivingEntity enemy : level().getEntitiesOfClass(LivingEntity.class, new AABB(shoulder, tip).inflate(1.0D), this::mayHit)) {
                    AABB body = enemy.getBoundingBox().inflate(0.4D, 0.5D, 0.4D);
                    int key = enemy.getId() * 16 + number;
                    if (!struck.contains(key) && (body.contains(shoulder) || body.clip(shoulder, tip).isPresent()) && hasLineOfSight(enemy)) {
                        struck.add(key);
                        strike(enemy, strike);
                    }
                }
            }
        }
    }

    private boolean mayHit(LivingEntity entity) {
        return entity.isAlive() && entity.isAttackable() && !isFriend(entity) && (entity == getTarget() || isThreat(entity));
    }

    private float power() {
        return (float) getAttributeValue(Attributes.ATTACK_DAMAGE) + 1.5F * (bladeLevel() - 1);
    }

    private void strike(LivingEntity enemy, Move.Strike strike) {
        enemy.invulnerableTime = 0;
        enemy.setSecondsOnFire(2 + bladeLevel());
        if (!enemy.hurt(damageSources().mobAttack(this), power() * strike.power())) {
            return;
        }
        Vec3 away = enemy.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D).normalize();
        double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
        double back = strike.pushes() ? 0.45D : strike.lifts() ? 0.08D : 0.14D;
        double up = strike.lifts() ? 0.62D : strike.pushes() ? 0.18D : 0.05D;
        Vec3 speed = enemy.getDeltaMovement();
        enemy.setDeltaMovement(speed.x * 0.2D + away.x * back * hold, strike.lifts() ? up * hold : speed.y + up * hold, speed.z * 0.2D + away.z * back * hold);
        enemy.hasImpulse = true;
        if (level() instanceof ServerLevel level) {
            Vec3 spot = enemy.getBoundingBox().getCenter();
            level.sendParticles(KratosMod.LICK.get(), spot.x, spot.y, spot.z, 5, 0.22D, 0.3D, 0.22D, 0.04D);
            level.sendParticles(ParticleTypes.CRIT, spot.x, spot.y, spot.z, 5, 0.25D, 0.3D, 0.25D, 0.25D);
        }
        noise(SoundEvents.PLAYER_ATTACK_STRONG, 0.8F, 0.75F);
    }

    /** Where the blades come down, on the ground in front of him. Seen from his feet. */
    public Vec3 impact(Move move, Move.Strike strike, float yaw) {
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
        Vec3 way = impact(move, strike, moveYaw());
        Vec3 spot = position().add(way);
        double wide = 1.7D + strike.power() * 0.75D + 0.2D * bladeLevel();
        for (LivingEntity enemy : level.getEntitiesOfClass(LivingEntity.class, new AABB(spot, spot).inflate(wide, 2.0D, wide), this::mayHit)) {
            enemy.invulnerableTime = 0;
            enemy.setSecondsOnFire(4 + bladeLevel());
            if (enemy.hurt(damageSources().mobAttack(this), power() * strike.power() * 0.6F)) {
                double hold = 1.0D - enemy.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
                enemy.setDeltaMovement(enemy.getDeltaMovement().add(0.0D, 0.42D * hold, 0.0D));
                enemy.hasImpulse = true;
            }
        }
        int size = Math.round(strike.power() * 10.0F);
        level.sendParticles(KratosMod.BLAZE.get(), spot.x, spot.y + 0.7D, spot.z, size, 0.35D * strike.power(), 0.35D, 0.35D * strike.power(), 0.03D * strike.power());
        level.sendParticles(ParticleTypes.LAVA, spot.x, spot.y + 0.2D, spot.z, 4, 0.8D, 0.1D, 0.8D, 0.0D);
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
        noise(SoundEvents.GENERIC_EXPLODE, 0.35F + 0.2F * strike.power(), 1.3F);
        noise(SoundEvents.BLAZE_SHOOT, 0.7F, 0.6F);
    }

    private void tickHook(ServerLevel level) {
        hookTick++;
        int flight = hookFlight();
        boolean over = entityData.get(BACK);
        if (over) {
            if (moveTick > hookTick + 100 || hookTick >= 7) {
                moveTick = Move.HOOK.ticks;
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
            strike(target, new Move.Strike(0, 0, 0.6F, false, false, -1));
            noise(SoundEvents.CHAIN_HIT, 1.2F, 0.7F);
            if (!canDrag(target)) {
                reelIn();
            }
            return;
        }
        Vec3 goal = position().add(Move.direction(Vec3.ZERO, moveYaw()).scale(1.9D)).add(0.0D, 0.25D, 0.0D);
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

    private void reelIn() {
        entityData.set(BACK, true);
        hookTick = 0;
        hookRest = 50;
    }

    // ------------------------------------------------------------------ souls

    @Override
    public boolean killedEntity(ServerLevel level, LivingEntity victim) {
        int worth = Math.max(1, Math.round(victim.getMaxHealth() / 7.0F));
        Vec3 spot = victim.getBoundingBox().getCenter();
        level.sendParticles(new SoulOptions(getId()), spot.x, spot.y, spot.z, Math.min(12, 2 + worth), 0.25D, 0.35D, 0.25D, 0.12D);
        killsInARow++;
        addSouls(worth);
        return super.killedEntity(level, victim);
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
                world.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.2D, getZ(), 60, 0.4D, 0.8D, 0.4D, 0.12D);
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
        if (level() instanceof ServerLevel level) {
            if (kneel > 0 && --kneel == 0) {
                entityData.set(KNEELING, false);
                setHealth(getMaxHealth() * 0.5F);
                noise(SoundEvents.TOTEM_USE, 0.5F, 0.6F);
                level.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.0D, getZ(), 40, 0.4D, 0.7D, 0.4D, 0.08D);
                begin(Move.SHOUT, getYRot());
            }
            if (isAlive() && !isKneeling()) {
                tickMove(level);
                tickCalm();
            }
            if (tickCount % 100 == 0) {
                KratosStore.track(this);
            }
        } else {
            sparks();
        }
        Move move = level().isClientSide ? clientMove : move();
        if (move != Move.NONE && move != Move.SHOUT && (!level().isClientSide || tickCount - clientStart < move.ticks)) {
            yBodyRot = Mth.approachDegrees(yBodyRotO, level().isClientSide ? clientYaw : moveYaw(), 36.0F); // he faces what he strikes at
        }
    }

    /** The fight is over: once a big one is won he raises the blades, and after a while he puts them on his back. */
    private void tickCalm() {
        if (getTarget() != null && getTarget().isAlive() || move() != Move.NONE) {
            calm = 0;
            return;
        }
        calm++;
        if (calm == 8 && killsInARow >= 4) {
            begin(Move.SHOUT, getYRot());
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
            heal(2.0F);
        }
    }

    @Override
    protected boolean isImmobile() {
        return super.isImmobile() || isKneeling();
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
        if (isKneeling() || source.getEntity() != null && isFriend(source.getEntity()) && !(source.getEntity() instanceof KratosEntity)) {
            return false;
        }
        return super.hurt(source, amount);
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
        }
        entityData.set(STAY, stay);
        getNavigation().stop();
    }

    /** Out of the flames. */
    public void arrive(boolean first) {
        if (level() instanceof ServerLevel level) {
            level.sendParticles(ParticleTypes.FLAME, getX(), getY() + 1.0D, getZ(), 70, 0.4D, 0.9D, 0.4D, 0.07D);
            level.sendParticles(ParticleTypes.LAVA, getX(), getY() + 0.5D, getZ(), 12, 0.4D, 0.4D, 0.4D, 0.0D);
            noise(SoundEvents.FIRECHARGE_USE, 0.9F, 0.6F);
            if (first) {
                begin(Move.SHOUT, getYRot());
            }
        }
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
        tag.putInt("Generation", generation);
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        entityData.set(SOULS, tag.getInt("Souls"));
        entityData.set(LEVEL, Mth.clamp(tag.getInt("BladeLevel"), 1, MAX_LEVEL));
        entityData.set(STAY, tag.getBoolean("Stay"));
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

    @Override
    public void onSyncedDataUpdated(EntityDataAccessor<?> key) {
        super.onSyncedDataUpdated(key);
        if (!level().isClientSide) {
            return;
        }
        if (MOVE.equals(key)) {
            if (clientMove != Move.NONE) {
                lastMove = clientMove;
                lastStart = clientStart;
                lastYaw = clientYaw;
            }
            clientMove = move();
            clientStart = tickCount;
            clientYaw = moveYaw();
            if (clientMove == Move.HOOK) {
                hookBackAt = -1;
            }
        } else if (BACK.equals(key)) {
            hookBackAt = entityData.get(BACK) ? tickCount : -1;
        } else if (DRAWN.equals(key)) {
            drawnAt = tickCount;
        } else if (KNEELING.equals(key)) {
            kneltAt = tickCount;
        }
    }

    /** Where a blade is: which way from his shoulder, and how far out. */
    public record Blade(Vec3 way, float out) {
    }

    private static Blade blade(Move move, float yaw, int hand, float tick) {
        Vec3 path = move.path(hand, tick);
        return new Blade(Move.direction(path, yaw), (float) path.z);
    }

    /** At this moment. One move flows into the next: the blade never stops and never goes home in between. */
    public Blade blade(int hand, float now) {
        float since = now - clientStart;
        Blade fresh = blade(clientMove, clientYaw, hand, since);
        if (since >= 4.0F || lastMove == Move.NONE || lastMove == Move.HOOK) {
            return fresh;
        }
        Blade old = blade(lastMove, lastYaw, hand, now - lastStart);
        float part = Move.smooth(since / 4.0F);
        Vec3 way = old.way.scale(1.0F - part).add(fresh.way.scale(part));
        if (way.lengthSqr() < 0.01D) {
            way = fresh.way;
        }
        return new Blade(way.normalize(), Mth.lerp(part, old.out, fresh.out));
    }

    /** How yellow the fire burns now. */
    public float heat(float now) {
        float since = now - clientStart;
        return since < 4.0F ? Mth.lerp(Move.smooth(since / 4.0F), lastMove.heat(), clientMove.heat()) : clientMove.heat();
    }

    /** Where he was at a moment not long ago. */
    public Vec3 been(float time) {
        int tick = Mth.floor(time);
        Vec3 a = been[Math.floorMod(tick, been.length)];
        Vec3 b = been[Math.floorMod(tick + 1, been.length)];
        if (tick >= tickCount || tick < tickCount - been.length + 2 || a == null || b == null) {
            return getPosition(Mth.clamp(time - tickCount, 0.0F, 1.0F));
        }
        return a.lerp(b, time - tick);
    }

    public Vec3 hookWay(float partial) {
        Vec3 way = hookEnd.subtract(getPosition(partial).add(0.0D, SHOULDER, 0.0D));
        return way.lengthSqr() < 0.01D ? Move.direction(Vec3.ZERO, clientYaw) : way.normalize();
    }

    /** Fire that drips from the blades while they fly. */
    private void sparks() {
        been[Math.floorMod(tickCount, been.length)] = position();
        if (clientMove == Move.HOOK) {
            if (hooked() != null && hookBackAt < 0 && tickCount - clientStart >= hookFlight()) {
                Vec3 at = hooked().getBoundingBox().getCenter();
                level().addParticle(KratosMod.LICK.get(), at.x, at.y, at.z, 0.0D, 0.03D, 0.0D);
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
        return clientMove == Move.NONE && lastMove == Move.NONE ? super.getBoundingBoxForCulling().inflate(1.0D) : super.getBoundingBoxForCulling().inflate(clientMove == Move.HOOK ? 18.0D : 7.0D);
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
