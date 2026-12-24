package dev.naparnik.entity;

import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.RangedAttackMob;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ShieldItem;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;

/** Fights the current target with the best thing he carries: a gun, then a bow, then a blade. */
final class CombatGoal extends Goal {
    private enum Weapon { GUN, BOW, MELEE }

    private static final double SPEED = 1.3D;

    private final CompanionEntity companion;
    private Weapon weapon = Weapon.MELEE;
    private int meleeCooldown;
    private int unseen;
    private int pathTimer;
    private int fled;
    private int holdingFire;
    /** The closest he has got to the target so far, and for how long he has been getting nowhere. */
    private double closest;
    private int stuck;
    @Nullable
    private LivingEntity opponent;
    /** Until then he fights hand to hand whatever he carries. */
    private int bladeUntil;

    CombatGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        LivingEntity target = companion.getTarget();
        return target != null && target.isAlive() && !companion.isDowned() && !companion.isPassenger();
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        companion.hands().stopDigging();
        companion.setAggressive(true);
        meleeCooldown = 0;
        unseen = 0;
        pathTimer = 0;
        fled = 0;
        opponent = null;
        chooseWeapon();
    }

    @Override
    public void stop() {
        companion.setAggressive(false);
        companion.stopUsingItem();
        companion.gun().setAiming(false);
        companion.getNavigation().stop();
    }

    @Override
    public void tick() {
        LivingEntity target = companion.getTarget();
        if (target == null) {
            return;
        }
        companion.getLookControl().setLookAt(target, 60.0F, 60.0F);
        if (meleeCooldown > 0) {
            meleeCooldown--;
        }
        if (pathTimer > 0) {
            pathTimer--;
        }
        if (target != opponent) {
            opponent = target;
            closest = Double.MAX_VALUE;
            stuck = 0;
            unseen = 0;
            chooseWeapon();
        } else if ((companion.tickCount % 20 == 0 || weapon == Weapon.GUN && !companion.gun().isReady()) && !isDrawingBow()) {
            chooseWeapon();
        }
        boolean visible = companion.getSensing().hasLineOfSight(target);
        unseen = visible ? 0 : unseen + 1;
        double distance = companion.distanceTo(target);
        if (distance < closest - 0.5D) {
            closest = distance;
            stuck = 0;
        } else if (distance > 4.0D) {
            stuck++;
        }
        if (unseen > 100 || stuck > 120) {
            companion.targets().ignore(target); // cannot get to it, go on with life
            return;
        }
        if (target instanceof Creeper creeper && creeper.getSwellDir() > 0 && distance < 5.0D) {
            retreat(target);
            return;
        }
        if (weapon == Weapon.MELEE && distance < 7.0D && companion.getHealth() < companion.getMaxHealth() * 0.3F && fled < 80) {
            fled++;
            lowerShield();
            retreat(target); // catch a breath and eat, then come back
            return;
        }
        if (weapon == Weapon.MELEE) {
            fightUpClose(target, distance);
        } else {
            fightFromAfar(target, distance, visible);
        }
    }

    private void fightUpClose(LivingEntity target, double distance) {
        double reach = 1.6D + (companion.getBbWidth() + target.getBbWidth()) / 2.0D;
        if (pathTimer == 0) {
            pathTimer = 8;
            companion.getNavigation().moveTo(target, SPEED);
        }
        boolean ready = distance <= reach + 0.6D && meleeCooldown == 0;
        boolean threatened = distance < reach + 1.5D && meleeCooldown > 3 || target instanceof RangedAttackMob && distance > reach + 0.6D;
        if (threatened && !ready && companion.getOffhandItem().getItem() instanceof ShieldItem) {
            if (!companion.isUsingItem()) {
                companion.startUsingItem(InteractionHand.OFF_HAND);
            }
        } else {
            lowerShield();
        }
        if (ready) {
            meleeCooldown = 13;
            companion.swing(InteractionHand.MAIN_HAND);
            stuck = 0;
            if (companion.doHurtTarget(target)) {
                if (companion.getMainHandItem().isDamageableItem()) {
                    Compat.damageHeldTool(companion);
                }
                if (!target.isAlive()) {
                    companion.addXp(10);
                }
            }
        }
    }

    private void lowerShield() {
        if (companion.isUsingItem() && companion.getUsedItemHand() == InteractionHand.OFF_HAND) {
            companion.stopUsingItem();
        }
    }

    private boolean isDrawingBow() {
        return companion.isUsingItem() && companion.getUsedItemHand() == InteractionHand.MAIN_HAND;
    }

    private void fightFromAfar(LivingEntity target, double distance, boolean visible) {
        double range = weapon == Weapon.GUN ? companion.gun().range() : 15.0D;
        boolean blocked = visible && isFriendInTheWay(target);
        if (blocked && distance < 18.0D && ++holdingFire > 10) {
            if (distance > 6.0D && holdingFire < 50 && sidestep(target)) {
                return;
            }
            fightWithBlade(80); // the owner is in the line of fire: no shooting, sword out
            return;
        }
        if (weapon == Weapon.GUN && distance < 3.5D && !companion.gun().isLoaded(-1)) {
            fightWithBlade(40); // no time to reload
            return;
        }
        boolean clear = visible && !blocked;
        holdingFire = clear ? 0 : holdingFire;
        if (!clear || distance > range) {
            companion.gun().setAiming(false);
            if (companion.isUsingItem()) {
                companion.stopUsingItem();
            }
            if (pathTimer == 0) {
                pathTimer = 10;
                companion.getNavigation().moveTo(target, SPEED);
            }
            return;
        }
        if (distance < 5.0D) {
            retreat(target);
        } else {
            companion.getNavigation().stop();
        }
        stuck = 0;
        if (weapon == Weapon.GUN) {
            companion.gun().fireAt(target);
        } else if (!companion.isUsingItem()) {
            companion.startUsingItem(InteractionHand.MAIN_HAND);
        } else if (companion.getTicksUsingItem() >= 20) {
            float power = BowItem.getPowerForTime(companion.getTicksUsingItem());
            companion.stopUsingItem();
            shootArrow(target, power);
        }
    }

    private void fightWithBlade(int ticks) {
        bladeUntil = companion.tickCount + ticks;
        holdingFire = 0;
        companion.gun().setAiming(false);
        chooseWeapon();
    }

    /** Looks for a place a step or two aside from where the owner is not in the way. */
    private boolean sidestep(LivingEntity target) {
        if (pathTimer > 0) {
            return !companion.getNavigation().isDone();
        }
        pathTimer = 10;
        Vec3 way = target.position().subtract(companion.position()).multiply(1.0D, 0.0D, 1.0D).normalize();
        for (int step = 2; step <= 4; step++) {
            for (int side = -1; side <= 1; side += 2) {
                Vec3 spot = companion.position().add(-way.z * step * side, 0.0D, way.x * step * side);
                BlockPos feet = BlockPos.containing(spot);
                if (BlockSense.isOpen(companion.level(), feet) && BlockSense.isOpen(companion.level(), feet.above()) && BlockSense.isFloor(companion.level(), feet.below())
                        && !isFriendBetween(spot.add(0.0D, companion.getEyeHeight(), 0.0D), target.getEyePosition())
                        && companion.getNavigation().moveTo(spot.x, spot.y, spot.z, SPEED)) {
                    return true;
                }
            }
        }
        return false;
    }

    private void shootArrow(LivingEntity target, float power) {
        int slot = companion.hands().findSlot(ItemSense::isArrow);
        if (slot < 0) {
            return;
        }
        ItemStack bow = companion.getMainHandItem();
        AbstractArrow arrow = Compat.createArrow(companion, companion.storage().getItem(slot), power, bow);
        double x = target.getX() - companion.getX();
        double y = target.getY(0.3333D) - arrow.getY();
        double z = target.getZ() - companion.getZ();
        arrow.shoot(x, y + Math.sqrt(x * x + z * z) * 0.12D, z, 2.4F, 2.0F);
        arrow.pickup = AbstractArrow.Pickup.ALLOWED;
        companion.playSound(SoundEvents.ARROW_SHOOT, 1.0F, 1.0F);
        companion.level().addFreshEntity(arrow);
        companion.hands().consume(slot);
        if (bow.isDamageableItem()) {
            Compat.damageHeldTool(companion);
        }
    }

    private void retreat(LivingEntity target) {
        if (pathTimer > 0) {
            return;
        }
        pathTimer = 8;
        Vec3 away = DefaultRandomPos.getPosAway(companion, 10, 4, target.position());
        if (away != null) {
            companion.getNavigation().moveTo(away.x, away.y, away.z, SPEED);
        }
    }

    /** Never shoots through the owner, pets or fellow companions. */
    private boolean isFriendInTheWay(LivingEntity target) {
        return isFriendBetween(companion.getEyePosition(), target.getEyePosition());
    }

    private boolean isFriendBetween(Vec3 from, Vec3 to) {
        for (Entity entity : companion.level().getEntities(companion, new AABB(from, to).inflate(2.0D),
                companion::isFriend)) {
            if (entity.getBoundingBox().inflate(0.5D).clip(from, to).isPresent()) {
                return true;
            }
        }
        return false;
    }

    private void chooseWeapon() {
        companion.freeOffhand();
        LivingEntity target = companion.getTarget();
        boolean bladeOnly = target instanceof Animal && !(target instanceof Enemy) // do not waste ammo on dinner
                || companion.tickCount < bladeUntil;
        int gun = bladeOnly || target == null ? -2 : companion.gun().findUsableGun(target);
        if (gun != -2 && !companion.gun().isLoaded(gun) && companion.distanceToSqr(target) < 25.0D) {
            gun = -2; // reloading in front of its nose is not a good idea
        }
        if (gun != -2) {
            hold(Weapon.GUN, gun);
            return;
        }
        boolean close = target != null && companion.distanceToSqr(target) < 16.0D;
        if (!bladeOnly && !close && companion.hands().findSlot(ItemSense::isArrow) >= 0) {
            int bow = ItemSense.isBow(companion.getMainHandItem()) ? -1 : companion.hands().findSlot(ItemSense::isBow);
            if (bow >= 0 || ItemSense.isBow(companion.getMainHandItem())) {
                hold(Weapon.BOW, bow);
                return;
            }
        }
        int best = companion.hands().bestBlade();
        if (best == -1 && !ItemSense.isMeleeWeapon(companion.getMainHandItem()) && Crafter.craftSword(companion)) {
            best = companion.hands().bestBlade();
        }
        hold(Weapon.MELEE, best);
    }

    private void hold(Weapon weapon, int slot) {
        if (weapon != Weapon.MELEE && !isDrawingBow()) {
            companion.stopUsingItem(); // lowers the shield
        }
        this.weapon = weapon;
        if (slot >= 0) {
            companion.wield(slot);
        }
    }
}
