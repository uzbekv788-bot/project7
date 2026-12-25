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
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.level.Level;
import net.minecraft.world.entity.monster.piglin.Piglin;
import net.minecraft.world.entity.monster.Ghast;
import net.minecraft.world.entity.monster.Blaze;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.npc.AbstractVillager;
import net.minecraft.world.entity.player.Player;

import javax.annotation.Nullable;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;

/** Decides whom to fight: first whoever threatens the owner, then whoever threatens him, then monsters nearby. */
final class TargetPicker {
    private static final double SIGHT = 22.0D;
    private static final double GIVE_UP = 40.0D;
    /** While walking with the owner he does not chase monsters further away from them than this. */
    private static final double LEASH = 18.0D;

    private final CompanionEntity companion;
    /** Monsters he could not get at, and when to try again. */
    private final Map<Integer, Integer> ignored = new HashMap<>();
    /** How often he has given up on somebody: every time he waits longer before he tries again. */
    private final Map<Integer, Integer> tries = new HashMap<>();

    TargetPicker(CompanionEntity companion) {
        this.companion = companion;
    }

    void update() {
        if (companion.stance() == Stance.PASSIVE) {
            companion.setTarget(null);
            return;
        }
        LivingEntity current = companion.getTarget();
        Player owner = companion.owner();
        if (current != null && (!current.isAlive() || !isAllowed(current) || companion.distanceToSqr(current) > GIVE_UP * GIVE_UP
                || hasStrayed(current))) {
            companion.setTarget(null);
            current = null;
        }
        if (owner != null && owner.distanceToSqr(companion) < GIVE_UP * GIVE_UP) {
            LivingEntity attacker = owner.getLastHurtByMob();
            if (attacker != null && owner.tickCount - owner.getLastHurtByMobTimestamp() < 100 && tryTarget(attacker)) {
                return;
            }
            // Fight together: what the owner is attacking goes before his own quarrels.
            LivingEntity prey = owner.getLastHurtMob();
            if (prey != null && owner.tickCount - owner.getLastHurtMobTimestamp() < 100 && assist(prey)) {
                return;
            }
        }
        LivingEntity mine = companion.getLastHurtByMob();
        if (current == null && mine != null && companion.tickCount - companion.getLastHurtByMobTimestamp() < 100 && tryTarget(mine)) {
            return;
        }
        LivingEntity monster = mostDangerous(current);
        if (monster != null) {
            companion.setTarget(monster);
        } else if (current == null && isHunting()) {
            companion.setTarget(nearestGame());
        }
    }

    private boolean isHunting() {
        return companion.order() == Order.HUNT || companion.order() == Order.RODS || companion.order() == Order.PEARLS || companion.isHuntingPowder();
    }

    /** The owner attacks somebody: join in. Golems are fair game too if the owner started it. */
    boolean assist(LivingEntity prey) {
        boolean pet = prey instanceof OwnableEntity tame && tame.getOwnerUUID() != null || prey instanceof Animal && prey.hasCustomName();
        if (companion.stance() == Stance.PASSIVE || pet) {
            return false;
        }
        companion.setOrderedTarget(prey);
        return tryTarget(prey);
    }

    /** He cannot get at this one: leave it alone for a while instead of staring at it. */
    void ignore(LivingEntity target) {
        ignored.values().removeIf(until -> companion.tickCount > until);
        if (tries.size() > 40) {
            tries.clear();
        }
        ignored.put(target.getId(), companion.tickCount + 200 * Math.min(12, tries.merge(target.getId(), 1, Integer::sum)));
        companion.setTarget(null);
    }

    private boolean isIgnored(LivingEntity target) {
        Integer until = ignored.get(target.getId());
        return until != null && companion.tickCount <= until
                && (companion.distanceToSqr(target) > 9.0D || !companion.getSensing().hasLineOfSight(target));
    }

    private boolean tryTarget(LivingEntity candidate) {
        if (!candidate.isAlive() || !isAllowed(candidate) || isIgnored(candidate) || companion.distanceToSqr(candidate) > GIVE_UP * GIVE_UP) {
            return false;
        }
        companion.setTarget(candidate);
        return true;
    }

    /** Chasing something harmless has taken him too far away from the owner he is supposed to look after. */
    private boolean hasStrayed(LivingEntity current) {
        Player owner = companion.owner();
        return owner != null && companion.isWithOwner() && companion.distanceTo(owner) > LEASH + 4.0D
                && current.distanceTo(owner) > LEASH && !threatensUs(current) && current != owner.getLastHurtMob();
    }

    @Nullable
    private LivingEntity mostDangerous(@Nullable LivingEntity current) {
        LivingEntity best = null;
        double bestScore = Double.MAX_VALUE;
        for (Mob mob : companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(SIGHT, SIGHT / 2.0D, SIGHT))) {
            if (!mob.isAlive() || !isAllowed(mob) || isIgnored(mob) || !isThreat(mob)) {
                continue;
            }
            double score = danger(mob) - (mob == current ? 5.0D : 0.0D);
            if (score < bestScore) {
                bestScore = score;
                best = mob;
            }
        }
        if (best == null) {
            best = distantGhast();
        }
        // Do not drop somebody he was told to attack for a monster that minds its own business.
        return current != null && !(current instanceof Mob mob && isThreat(mob)) && (best == null || !threatensUs(best)) ? null : best;
    }

    /** They shoot from far away, and so does he if he has got something to shoot with. */
    @Nullable
    private LivingEntity distantGhast() {
        if (companion.level().dimension() != Level.NETHER) {
            return null;
        }
        return companion.level().getEntitiesOfClass(Ghast.class, companion.getBoundingBox().inflate(GIVE_UP - 2.0D),
                        ghast -> ghast.isAlive() && !isIgnored(ghast) && threatensUs(ghast) && companion.gun().findUsableGun(ghast) != -2 && companion.getSensing().hasLineOfSight(ghast))
                .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
    }

    /** Lower is worse: the distance to him, with a bonus for whoever is after the owner. */
    private double danger(Mob mob) {
        Player owner = companion.owner();
        double score = companion.distanceTo(mob);
        if (owner != null && owner.level() == mob.level()) {
            double toOwner = mob.distanceTo(owner);
            score -= mob.getTarget() == owner && toOwner < 12.0D ? 14.0D - toOwner * 0.5D : 0.0D;
            score -= mob instanceof Creeper && toOwner < 7.0D ? 4.0D : 0.0D;
        }
        return mob.getTarget() == companion ? score - 3.0D : score;
    }

    private boolean threatensUs(LivingEntity entity) {
        return entity instanceof Mob mob && mob.getTarget() != null && companion.isFriend(mob.getTarget());
    }

    private boolean isThreat(Mob mob) {
        Player owner = companion.owner();
        boolean visible = companion.getSensing().hasLineOfSight(mob);
        if (!visible && mob.getTarget() == companion && mob != companion.getTarget()) {
            return false; // somewhere behind a wall: let it come
        }
        if (threatensUs(mob)) {
            return companion.stance() == Stance.AGGRESSIVE || companion.distanceToSqr(mob) < 100.0D || owner != null && mob.distanceToSqr(owner) < 100.0D;
        }
        if (companion.stance() != Stance.AGGRESSIVE || mob instanceof NeutralMob || mob instanceof EnderMan || mob instanceof Piglin || !(mob instanceof Enemy)) {
            return false; // do not pick a fight with calm ones, all their friends would come
        }
        boolean near = owner == null || !companion.isWithOwner() || mob.distanceTo(owner) < LEASH || mob.distanceTo(companion) < 8.0F;
        return near && visible;
    }

    @Nullable
    private LivingEntity nearestGame() {
        if (companion.isHuntingPowder() && companion.level().dimension() == Level.NETHER) {
            return companion.level().getEntitiesOfClass(Ghast.class, companion.getBoundingBox().inflate(GIVE_UP - 2.0D),
                            ghast -> isHuntable(ghast) && companion.getSensing().hasLineOfSight(ghast) && companion.gun().findUsableGun(ghast) != -2)
                    .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
        }
        return companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(28.0D, 14.0D, 28.0D),
                        this::isHuntable)
                .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
    }

    boolean isHuntable(Mob mob) {
        return mob.isAlive() && isAllowed(mob) && !isIgnored(mob) && switch (companion.order()) {
            case RODS -> mob instanceof Blaze;
            case PEARLS -> mob instanceof EnderMan && (companion.distanceTo(mob) < 6.0F || ((Mob) mob).getTarget() == companion); // the others come when he looks at them
            case POWDER, PROSPECT -> companion.isHuntingPowder() && (mob instanceof Creeper || mob instanceof Ghast);
            default -> isGame(mob);
        };
    }

    private static boolean isGame(Mob mob) {
        boolean edible = mob instanceof Cow || mob instanceof Pig || mob instanceof Sheep || mob instanceof Chicken || mob instanceof Rabbit;
        return edible && !((Animal) mob).isBaby() && !mob.hasCustomName() && !mob.isLeashed();
    }

    /** People, villagers, golems, pets and named animals are never targets. */
    private boolean isAllowed(LivingEntity target) {
        return !(target instanceof Player) && !(target instanceof AbstractVillager) && !(target instanceof ArmorStand)
                && !(target instanceof AbstractGolem && !(target instanceof Enemy) && target != companion.orderedTarget()) && !(target instanceof CompanionEntity)
                && !companion.isFriend(target) && target.canBeSeenAsEnemy();
    }
}
