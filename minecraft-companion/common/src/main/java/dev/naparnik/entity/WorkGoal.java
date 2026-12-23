package dev.naparnik.entity;

import dev.naparnik.job.BuildJob;
import dev.naparnik.job.ChopJob;
import dev.naparnik.job.DepositJob;
import dev.naparnik.job.FarmJob;
import dev.naparnik.job.HelpKind;
import dev.naparnik.job.Job;
import dev.naparnik.job.MineJob;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;

import javax.annotation.Nullable;
import java.util.EnumSet;

/** Runs the job that matches the current order, or helps the owner with what they are doing while following. */
final class WorkGoal extends Goal {
    private final CompanionEntity companion;
    @Nullable
    private Job job;
    private Order jobOrder;
    @Nullable
    private HelpKind jobHelp;
    private int restUntil;

    WorkGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        if (companion.isDowned() || companion.isPassenger()) {
            return false;
        }
        if (companion.order().isJob()) {
            return true;
        }
        return companion.tickCount >= restUntil && isHelping();
    }

    @Override
    public boolean canContinueToUse() {
        return canUse();
    }

    private boolean isHelping() {
        Player owner = companion.owner();
        return companion.order() == Order.FOLLOW && companion.helpKind() != null && owner != null
                && companion.distanceToSqr(owner) < 14.0D * 14.0D;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        Order order = companion.order();
        HelpKind help = order.isJob() ? null : companion.helpKind();
        if (job == null || jobOrder != order || jobHelp != help) {
            job = create(order, help);
            jobOrder = order;
            jobHelp = help;
        }
        if (job != null && !job.tick()) {
            job = null;
            if (help != null) {
                restUntil = companion.tickCount + 60; // nothing to help with right now, look again later
            } else if (companion.order() == order) {
                companion.setOrder(Order.FOLLOW);
            }
        }
    }

    @Nullable
    private Job create(Order order, @Nullable HelpKind help) {
        if (help != null) {
            return switch (help) {
                case ORE -> new MineJob(companion, true);
                case WOOD -> new ChopJob(companion, 9, true);
                case CROP -> new FarmJob(companion, 7, true);
            };
        }
        return switch (order) {
            case MINE -> new MineJob(companion, false);
            case CHOP -> new ChopJob(companion, 20, false);
            case FARM -> new FarmJob(companion, 12, false);
            case BUILD -> new BuildJob(companion);
            case DEPOSIT -> new DepositJob(companion);
            default -> null;
        };
    }

    @Override
    public void stop() {
        companion.hands().stopDigging();
        companion.getNavigation().stop();
    }
}
