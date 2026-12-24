package dev.naparnik.entity;

import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.NeutralMob;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.animal.AbstractGolem;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.animal.Chicken;
import net.minecraft.world.entity.animal.Cow;
import net.minecraft.world.entity.animal.Pig;
import net.minecraft.world.entity.animal.Rabbit;
import net.minecraft.world.entity.animal.Sheep;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.npc.AbstractVillager;
import net.minecraft.world.entity.player.Player;

import javax.annotation.Nullable;
import java.util.Comparator;

/** Decides whom to fight: first whoever hurts the owner, then whoever hurts him, then monsters nearby. */
final class TargetPicker {
    private static final double SIGHT = 22.0D;
    private static final double GIVE_UP = 40.0D;

    private TargetPicker() {
    }

    static void update(CompanionEntity companion) {
        if (companion.stance() == Stance.PASSIVE) {
            companion.setTarget(null);
            return;
        }
        LivingEntity current = companion.getTarget();
        Player owner = companion.owner();
        if (current != null && (!current.isAlive() || !isAllowed(companion, current)
                || companion.distanceToSqr(current) > GIVE_UP * GIVE_UP)) {
            companion.setTarget(null);
            current = null;
        }
        if (owner != null && owner.distanceToSqr(companion) < GIVE_UP * GIVE_UP) {
            LivingEntity attacker = owner.getLastHurtByMob();
            if (attacker != null && owner.tickCount - owner.getLastHurtByMobTimestamp() < 100 && tryTarget(companion, attacker)) {
                return;
            }
        }
        // Fight together: what the owner is attacking goes before his own quarrels.
        if (owner != null && owner.distanceToSqr(companion) < GIVE_UP * GIVE_UP) {
            LivingEntity prey = owner.getLastHurtMob();
            if (prey != null && owner.tickCount - owner.getLastHurtMobTimestamp() < 100 && assist(companion, prey)) {
                return;
            }
        }
        if (current != null) {
            return;
        }
        LivingEntity mine = companion.getLastHurtByMob();
        if (mine != null && companion.tickCount - companion.getLastHurtByMobTimestamp() < 100 && tryTarget(companion, mine)) {
            return;
        }
        if (companion.stance() == Stance.AGGRESSIVE) {
            LivingEntity monster = nearest(companion, SIGHT, true);
            if (monster != null) {
                companion.setTarget(monster);
                return;
            }
        }
        if (companion.order() == Order.HUNT) {
            companion.setTarget(nearest(companion, 28.0D, false));
        }
    }

    /** The owner attacks somebody: join in. Golems are fair game too if the owner started it. */
    static boolean assist(CompanionEntity companion, LivingEntity prey) {
        boolean pet = prey instanceof OwnableEntity tame && tame.getOwnerUUID() != null || prey instanceof Animal && prey.hasCustomName();
        if (companion.stance() == Stance.PASSIVE || pet) {
            return false;
        }
        companion.setOrderedTarget(prey);
        return tryTarget(companion, prey);
    }

    private static boolean tryTarget(CompanionEntity companion, LivingEntity candidate) {
        if (!candidate.isAlive() || !isAllowed(companion, candidate) || companion.distanceToSqr(candidate) > GIVE_UP * GIVE_UP) {
            return false;
        }
        companion.setTarget(candidate);
        return true;
    }

    @Nullable
    private static LivingEntity nearest(CompanionEntity companion, double range, boolean monsters) {
        return companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(range, range / 2.0D, range),
                        mob -> mob.isAlive() && isAllowed(companion, mob)
                                && (monsters ? isThreat(companion, mob) && companion.getSensing().hasLineOfSight(mob) : isGame(mob)))
                .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
    }

    private static boolean isThreat(CompanionEntity companion, Mob mob) {
        if (mob instanceof NeutralMob || mob instanceof EnderMan) {
            return mob.getTarget() != null && companion.isFriend(mob.getTarget()); // do not pick a fight with calm ones
        }
        return mob instanceof Enemy;
    }

    private static boolean isGame(Mob mob) {
        boolean edible = mob instanceof Cow || mob instanceof Pig || mob instanceof Sheep || mob instanceof Chicken || mob instanceof Rabbit;
        return edible && !((Animal) mob).isBaby() && !mob.hasCustomName() && !mob.isLeashed();
    }

    /** People, villagers, golems, pets and named animals are never targets. */
    static boolean isAllowed(CompanionEntity companion, LivingEntity target) {
        return !(target instanceof Player) && !(target instanceof AbstractVillager) && !(target instanceof ArmorStand)
                && !(target instanceof AbstractGolem && !(target instanceof Enemy) && target != companion.orderedTarget()) && !(target instanceof CompanionEntity)
                && !companion.isFriend(target) && target.canBeSeenAsEnemy();
    }
}
