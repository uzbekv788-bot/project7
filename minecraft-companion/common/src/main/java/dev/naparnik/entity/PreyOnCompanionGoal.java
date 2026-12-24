package dev.naparnik.entity;

import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.NeutralMob;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.Spider;
import net.minecraft.world.entity.player.Player;

/** Monsters only know about players. With this they treat a companion as one too and go for whoever is closer. */
public final class PreyOnCompanionGoal extends NearestAttackableTargetGoal<CompanionEntity> {
    /** Above the hunt for players, which has priority 2 for most monsters, so that somebody closer can distract them. */
    private static final int PRIORITY = 1;
    private static final double MARGIN = 3.0D;

    private PreyOnCompanionGoal(Mob mob) {
        super(mob, CompanionEntity.class, true);
    }

    /** Called for every mob that enters the world. */
    public static void teach(Mob mob) {
        boolean calm = mob instanceof NeutralMob || mob instanceof OwnableEntity tame && tame.getOwnerUUID() != null;
        if (mob instanceof Enemy && !calm && !mob.targetSelector.getAvailableGoals().isEmpty()) {
            mob.targetSelector.addGoal(PRIORITY, new PreyOnCompanionGoal(mob));
        }
    }

    @Override
    public boolean canUse() {
        if (mob instanceof Spider && mob.getLightLevelDependentMagicValue() >= 0.5F) {
            return false; // spiders are calm in daylight
        }
        return super.canUse() && !isPlayerCloser(0.0D);
    }

    @Override
    public boolean canContinueToUse() {
        return super.canContinueToUse() && !isPlayerCloser(MARGIN);
    }

    private boolean isPlayerCloser(double margin) {
        LivingEntity prey = target != null ? target : mob.getTarget();
        Player player = mob.level().getNearestPlayer(mob, getFollowDistance());
        return prey != null && player != null && !player.isCreative() && !player.isSpectator()
                && mob.distanceTo(player) + margin < mob.distanceTo(prey) && mob.getSensing().hasLineOfSight(player);
    }
}
