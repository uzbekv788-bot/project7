package dev.kratos;

import dev.kratos.entity.KratosEntity;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.NeutralMob;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.ai.Brain;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.WrappedGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.ai.memory.MemoryModuleType;
import net.minecraft.world.entity.ai.memory.MemoryStatus;
import net.minecraft.world.entity.ai.targeting.TargetingConditions;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.boss.enderdragon.phases.EnderDragonPhase;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.MagmaCube;
import net.minecraft.world.entity.monster.Phantom;
import net.minecraft.world.entity.monster.Slime;
import net.minecraft.world.entity.monster.Spider;
import net.minecraft.world.entity.monster.Zoglin;
import net.minecraft.world.entity.monster.hoglin.Hoglin;
import net.minecraft.world.entity.monster.piglin.AbstractPiglin;
import net.minecraft.world.entity.monster.warden.Warden;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.AABB;
import net.minecraftforge.event.entity.EntityJoinLevelEvent;
import net.minecraftforge.event.entity.living.LivingEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.util.ObfuscationReflectionHelper;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;

/**
 * Monsters know about nobody but players. To them Kratos is one from now on: whoever hunts players hunts him in the same way and under
 * the same conditions, and goes for whoever of them is closer. Those who leave a player alone until he strikes them do the same with him.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Prey {
    /** He is worth turning round for if he is that much closer. */
    private static final double MARGIN = 3.0D;
    private static final double SEES = 16.0D;
    private static final Map<EnderDragon, EnderDragonPhase<?>> DRAGONS = new WeakHashMap<>();

    private Prey() {
    }

    @SubscribeEvent(priority = EventPriority.LOW)
    public static void onJoin(EntityJoinLevelEvent event) {
        if (!event.getLevel().isClientSide() && event.getEntity() instanceof Mob mob && !(mob instanceof KratosEntity)) {
            teach(mob);
        }
    }

    private static void teach(Mob mob) {
        if (mob instanceof OwnableEntity pet && pet.getOwnerUUID() != null) {
            return;
        }
        boolean hunts = false;
        List<WrappedGoal> goals = new ArrayList<>(mob.targetSelector.getAvailableGoals());
        for (WrappedGoal each : goals) {
            if (each.getGoal() instanceof Hunt) {
                return; // he has been here before
            }
        }
        for (WrappedGoal each : goals) {
            if (!(each.getGoal() instanceof NearestAttackableTargetGoal<?> goal) || !isForPlayers(goal)) {
                continue;
            }
            hunts = true;
            boolean plain = goal.getClass() == NearestAttackableTargetGoal.class;
            if (plain || !(mob instanceof EnderMan) && (mob instanceof Enemy || !(mob instanceof NeutralMob))) { // the others look for a reason of their own: a cub, or somebody who stares at them
                TargetingConditions same = ObfuscationReflectionHelper.getPrivateValue(NearestAttackableTargetGoal.class, goal, "f_26051_");
                mob.targetSelector.addGoal(each.getPriority() - 1, new Hunt(mob, same));
            }
        }
        if (!hunts && (mob instanceof Enemy || mob.getType().getCategory() == net.minecraft.world.entity.MobCategory.MONSTER) && !(mob instanceof NeutralMob) && !goals.isEmpty()) { // phantoms, guardians
            mob.targetSelector.addGoal(1, new Hunt(mob, null));
        }
    }

    private static final Map<Mob, Boolean> HUNTERS = new WeakHashMap<>();

    /**
     * Whether it is made to go for players, whatever it calls itself: many a horror out of another mod is no monster to the game at all.
     * Not those who only do it when they have been angered.
     */
    public static boolean hunts(Mob mob) {
        return HUNTERS.computeIfAbsent(mob, each -> !(each instanceof NeutralMob)
                && each.targetSelector.getAvailableGoals().stream().anyMatch(goal -> goal.getGoal() instanceof NearestAttackableTargetGoal<?> hunt && isForPlayers(hunt)));
    }

    private static final java.util.Set<Mob> IMPOSTORS = java.util.Collections.newSetFromMap(new WeakHashMap<>());

    /** A villager who goes for a player is none. Some horror has put on his face. */
    public static boolean isImpostor(Mob mob) {
        if (!mob.level().isClientSide() && !IMPOSTORS.contains(mob) && (mob.getTarget() instanceof Player || mob.getTarget() instanceof KratosEntity || hunts(mob))) {
            IMPOSTORS.add(mob);
        }
        return IMPOSTORS.contains(mob);
    }

    private static boolean isForPlayers(NearestAttackableTargetGoal<?> goal) {
        Class<?> type = ObfuscationReflectionHelper.getPrivateValue(NearestAttackableTargetGoal.class, goal, "f_26048_");
        return type != null && Player.class.isAssignableFrom(type);
    }

    /** Whether one of them can go for him at all: not while he is down on his knee, he has lost that fight already. */
    private static boolean isPrey(KratosEntity kratos) {
        return kratos.isAlive() && !kratos.isKneeling() && !kratos.isInvisible();
    }

    private static boolean isPlayerCloser(Mob mob, @Nullable LivingEntity prey, double reach, double margin) {
        Player player = mob.level().getNearestPlayer(mob, reach);
        return prey != null && player != null && !player.isCreative() && !player.isSpectator() && mob.distanceTo(player) + margin < mob.distanceTo(prey) && mob.getSensing().hasLineOfSight(player);
    }

    /** The same hunt as the one for players. */
    private static final class Hunt extends NearestAttackableTargetGoal<KratosEntity> {
        /** The condition is one that only works for players. */
        private boolean useless;

        private Hunt(Mob mob, @Nullable TargetingConditions same) {
            super(mob, KratosEntity.class, true);
            if (same != null) {
                targetConditions = same;
            } else if (mob instanceof Phantom) {
                targetConditions.range(64.0D);
            }
        }

        @Override
        protected AABB getTargetSearchArea(double range) {
            double far = mob instanceof Phantom ? 64.0D : range;
            return mob.getBoundingBox().inflate(far, Math.max(4.0D, far), far);
        }

        @Override
        protected void findTarget() {
            try {
                super.findTarget();
            } catch (ClassCastException e) {
                useless = true;
                target = null;
            }
        }

        @Override
        public boolean canUse() {
            if (useless || mob instanceof Spider && mob.getLightLevelDependentMagicValue() >= 0.5F) { // spiders are calm in daylight
                return false;
            }
            return super.canUse() && target instanceof KratosEntity kratos && isPrey(kratos) && !isPlayerCloser(mob, target, getFollowDistance(), 0.0D);
        }

        @Override
        public boolean canContinueToUse() {
            return super.canContinueToUse() && !(mob.getTarget() instanceof KratosEntity kratos && !isPrey(kratos)) && !isPlayerCloser(mob, mob.getTarget(), getFollowDistance(), MARGIN);
        }
    }

    // ------------------------------------------------------------------ those who are made in another way

    @SubscribeEvent
    public static void onTick(LivingEvent.LivingTickEvent event) {
        if (!(event.getEntity() instanceof Mob mob) || mob.level().isClientSide() || !(mob instanceof Enemy) && mob.getType().getCategory() != net.minecraft.world.entity.MobCategory.MONSTER) {
            return;
        }
        if (mob instanceof EnderDragon dragon) {
            strafe(dragon);
        } else if (mob instanceof Slime slime) {
            touch(slime);
        } else if ((mob.tickCount + mob.getId()) % 20 == 0 && !mob.isNoAi()) {
            think(mob);
        }
    }

    /** Piglins, hoglins and whoever else has got a brain instead of goals. */
    private static void think(Mob mob) {
        Brain<?> brain = mob.getBrain();
        if (mob instanceof NeutralMob || mob instanceof Warden || mob instanceof Zoglin || !brain.checkMemory(MemoryModuleType.ATTACK_TARGET, MemoryStatus.VALUE_ABSENT) || mob.isBaby()) {
            return; // the Warden and the zoglin go for everybody as it is
        }
        KratosEntity kratos = null;
        for (KratosEntity each : mob.level().getEntitiesOfClass(KratosEntity.class, mob.getBoundingBox().inflate(SEES))) {
            if (isPrey(each) && mob.canAttack(each) && mob.getSensing().hasLineOfSight(each) && (kratos == null || mob.distanceToSqr(each) < mob.distanceToSqr(kratos))) {
                kratos = each;
            }
        }
        if (kratos == null || isPlayerCloser(mob, kratos, SEES, 0.0D)) {
            return;
        }
        if (mob instanceof AbstractPiglin) {
            if (!kratos.isSpared(mob)) { // nobody starts a fight on the market
                brain.eraseMemory(MemoryModuleType.CANT_REACH_WALK_TARGET_SINCE);
                brain.setMemoryWithExpiry(MemoryModuleType.ANGRY_AT, kratos.getUUID(), 600L);
            }
        } else if (!(mob instanceof Hoglin) || !brain.hasMemoryValue(MemoryModuleType.PACIFIED)) {
            brain.eraseMemory(MemoryModuleType.CANT_REACH_WALK_TARGET_SINCE);
            brain.setMemoryWithExpiry(MemoryModuleType.ATTACK_TARGET, kratos, 200L);
        }
    }

    /** A slime does not strike, it hurts whom it touches, but only if that is a player. */
    private static void touch(Slime slime) {
        if (slime.tickCount % 5 != 0 || slime.getSize() <= 1 && !(slime instanceof MagmaCube) || !(slime.getTarget() instanceof KratosEntity kratos) || !slime.isAlive() || slime.isNoAi()) {
            return;
        }
        double reach = 0.6D * slime.getSize() + 0.3D;
        if (slime.distanceToSqr(kratos) < reach * reach && slime.hasLineOfSight(kratos)
                && kratos.hurt(slime.damageSources().mobAttack(slime), (float) slime.getAttributeValue(Attributes.ATTACK_DAMAGE) + (slime instanceof MagmaCube ? 2.0F : 0.0F))) {
            slime.playSound(SoundEvents.SLIME_ATTACK, 1.0F, (slime.getRandom().nextFloat() - slime.getRandom().nextFloat()) * 0.2F + 1.0F);
        }
    }

    /** Every other fireball of the dragon is for him. */
    private static void strafe(EnderDragon dragon) {
        EnderDragonPhase<?> phase = dragon.getPhaseManager().getCurrentPhase().getPhase();
        if (DRAGONS.put(dragon, phase) == phase || phase != EnderDragonPhase.STRAFE_PLAYER || dragon.getRandom().nextBoolean()) {
            return;
        }
        for (KratosEntity kratos : dragon.level().getEntitiesOfClass(KratosEntity.class, dragon.getBoundingBox().inflate(100.0D))) {
            if (isPrey(kratos)) {
                dragon.getPhaseManager().getPhase(EnderDragonPhase.STRAFE_PLAYER).setTarget(kratos);
                return;
            }
        }
    }
}
