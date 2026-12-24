package dev.naparnik.entity;

import dev.naparnik.platform.Compat;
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
import net.minecraft.world.phys.Vec3;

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
        if (companion.tickCount % 20 == 0 && !isDrawingBow()) {
            chooseWeapon();
        }
        boolean visible = companion.getSensing().hasLineOfSight(target);
        unseen = visible ? 0 : unseen + 1;
        if (unseen > 160) {
            companion.setTarget(null); // cannot get to it, go on with life
            return;
        }
        double distance = companion.distanceTo(target);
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
        if (blocked && distance < 7.0D && ++holdingFire > 10) {
            bladeUntil = companion.tickCount + 80; // it is right next to the owner: no shooting, sword out
            companion.gun().setAiming(false);
            chooseWeapon();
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
        Vec3 from = companion.getEyePosition();
        Vec3 to = target.getEyePosition();
        for (Entity entity : companion.level().getEntities(companion, companion.getBoundingBox().expandTowards(to.subtract(from)).inflate(1.0D),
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
        int best = bestBlade();
        if (best == -1 && !ItemSense.isMeleeWeapon(companion.getMainHandItem()) && Crafter.craftSword(companion)) {
            best = bestBlade();
        }
        hold(Weapon.MELEE, best);
    }

    private int bestBlade() {
        int best = -1;
        double bestDamage = Compat.attackDamage(companion.getMainHandItem());
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            double damage = GunBridge.isGun(stack) ? 0.0D : Compat.attackDamage(stack);
            if (damage > bestDamage) {
                bestDamage = damage;
                best = i;
            }
        }
        return best;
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
