package dev.kratos.entity;

import dev.kratos.KratosMod;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.AbstractIllager;
import net.minecraft.world.entity.monster.AbstractSkeleton;
import net.minecraft.world.entity.monster.Witch;
import net.minecraft.world.entity.monster.Zombie;
import net.minecraft.world.entity.monster.piglin.AbstractPiglin;
import net.minecraft.world.entity.monster.warden.Warden;
import net.minecraftforge.event.entity.EntityJoinLevelEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.entity.living.LivingDamageEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/** Somebody has lost, and does not get up any more: what is left of him belongs to Kratos, who makes an end of him in his own way. */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Doom {
    /** He falls to pieces under the last blow, or is torn apart in Kratos' hands, or on his knees by the Blade of Olympus. */
    public static final int PIECES = 0, HANDS = 1, KNEES = 2;
    private static final String MARK = "KratosDoom";
    /** What kills him in the end has to get through. */
    static boolean finishing;

    private Doom() {
    }

    /** Whether he has two legs to kneel on. */
    public static boolean kneels(LivingEntity victim) {
        return !victim.isBaby() && (victim instanceof Warden || victim instanceof Zombie || victim instanceof AbstractSkeleton || victim instanceof AbstractPiglin || victim instanceof AbstractIllager || victim instanceof Witch);
    }

    /** One of the great ones, whose end is always worth a look; but no boss that has a story of its own. */
    public static boolean great(LivingEntity victim) {
        return victim.getMaxHealth() > 100.0F && victim.canChangeDimensions() && victim.getBbHeight() < 3.3F && victim.getBbWidth() < 2.2F;
    }

    /** How high his heart is when he is on his knees. */
    public static double heart(LivingEntity victim) {
        return victim instanceof Warden ? 0.98D : victim.getBbHeight() * 0.33D;
    }

    static void hold(LivingEntity victim) {
        victim.clearFire();
        Fuse.putOut(victim);
        victim.setTicksFrozen(0);
        victim.stopRiding();
        if (victim instanceof Mob mob) {
            mob.setTarget(null);
            mob.getNavigation().stop();
            mob.setNoAi(true);
        }
        victim.getPersistentData().putBoolean(MARK, true);
    }

    static void free(LivingEntity victim) {
        if (victim.getPersistentData().contains(MARK)) {
            victim.getPersistentData().remove(MARK);
            if (victim instanceof Mob mob) {
                mob.setNoAi(false);
            }
        }
    }

    /** The last blow does not kill him: it only leaves him nothing to fight with. */
    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void onDamage(LivingDamageEvent event) {
        LivingEntity victim = event.getEntity();
        // Whoever burns because of him is his as well.
        net.minecraft.world.entity.Entity by = event.getSource().getEntity() == null && event.getSource().is(net.minecraft.tags.DamageTypeTags.IS_FIRE) ? victim.getLastHurtByMob() : event.getSource().getEntity();
        if (victim instanceof net.minecraft.world.entity.boss.enderdragon.EnderDragon dragon && event.getAmount() >= victim.getHealth()
                && dev.kratos.rite.Dragonfall.begins(dragon, by instanceof KratosEntity kratos ? kratos : null)) { // it has an end of its own
            event.setAmount(Math.max(0.0F, victim.getHealth() - 1.0F));
            return;
        }
        if (!victim.level().isClientSide && by instanceof KratosEntity kratos && event.getAmount() >= victim.getHealth() && kratos.dooms(victim)) {
            event.setAmount(Math.max(0.0F, victim.getHealth() - 1.0F));
        }
    }

    /** From then on nobody else touches him. */
    @SubscribeEvent
    public static void onAttack(LivingAttackEvent event) {
        if (!finishing && event.getEntity().getPersistentData().contains(MARK) && !event.getSource().is(net.minecraft.tags.DamageTypeTags.BYPASSES_INVULNERABILITY)) {
            event.setCanceled(true);
        }
    }

    /** Endermen that burn are here and there and everywhere; but whoever has just been hit by him does not get away like that. */
    @SubscribeEvent
    public static void onTeleport(net.minecraftforge.event.entity.EntityTeleportEvent.EnderEntity event) {
        if (event.getEntityLiving().getLastHurtByMob() instanceof KratosEntity) {
            event.setCanceled(true);
        }
    }

    /** Whoever was saved in that state comes back as he was before. */
    @SubscribeEvent
    public static void onJoin(EntityJoinLevelEvent event) {
        if (!event.getLevel().isClientSide && event.getEntity() instanceof LivingEntity victim) {
            free(victim);
        }
    }
}
