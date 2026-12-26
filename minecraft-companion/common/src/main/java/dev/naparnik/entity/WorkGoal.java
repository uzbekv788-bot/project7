package dev.naparnik.entity;

import dev.naparnik.job.BarterJob;
import dev.naparnik.job.BuildJob;
import dev.naparnik.job.ChopJob;
import dev.naparnik.job.DepositJob;
import dev.naparnik.job.FarmJob;
import dev.naparnik.job.FetchJob;
import dev.naparnik.job.GuideJob;
import dev.naparnik.job.HelpKind;
import dev.naparnik.job.HuntJob;
import dev.naparnik.job.Job;
import dev.naparnik.job.MineJob;
import dev.naparnik.job.ProspectJob;
import dev.naparnik.job.RaidJob;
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
    private int jobRevision;
    private boolean helping;

    WorkGoal(CompanionEntity companion) {
        this.companion = companion;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public String toString() {
        return job == null ? "WorkGoal" : job.getClass().getSimpleName() + " " + job.state();
    }

    @Override
    public boolean canUse() {
        if (!isAble()) {
            return false;
        }
        if (companion.order().isJob()) {
            return true;
        }
        if (companion.tickCount < restUntil || !isHelping()) {
            return false;
        }
        prepareJob();
        if (job != null && job.hasWork()) {
            return true;
        }
        restUntil = companion.tickCount + 20;
        return false;
    }

    private boolean isAble() {
        return !companion.isDowned() && !companion.isPassenger() && !companion.isCatchingUp() && companion.door() == null && !companion.isDelivering();
    }

    @Override
    public boolean canContinueToUse() {
        return isAble() && (companion.order().isJob() || companion.tickCount >= restUntil && isHelping());
    }

    @Override
    public void start() {
        helping = !companion.order().isJob();
    }

    private boolean isHelping() {
        Player owner = companion.owner();
        // Starts right beside the owner and lets them get a bit further away, otherwise he would run to and fro.
        double leash = helping ? 12.0D : 7.0D;
        return companion.order() == Order.FOLLOW && companion.helpKind() != null && owner != null
                && companion.distanceToSqr(owner) < leash * leash;
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        prepareJob();
        Order order = companion.order();
        HelpKind help = jobHelp;
        if (job == null) {
            if (order == Order.GUIDE) {
                companion.setOrder(Order.FOLLOW); // does not know any more where to
            }
            return;
        }
        if (!job.tick()) {
            job = null;
            if (help != null) {
                restUntil = companion.tickCount + 20; // nothing to help with right now, look again later
            } else if (companion.order() == order) {
                companion.setOrder(Order.FOLLOW);
            }
        }
    }

    /** What he has got for the owner on the errand he is on. */
    java.util.Map<net.minecraft.world.item.Item, Integer> spoils() {
        prepareJob(); // he may have been loaded only a moment ago
        return job == null || jobHelp != null ? java.util.Map.of() : job.spoils();
    }

    private void prepareJob() {
        Order order = companion.order();
        HelpKind help = order.isJob() ? null : companion.helpKind();
        if (job == null || jobOrder != order || jobHelp != help || jobRevision != companion.jobRevision()) {
            job = create(order, help);
            jobOrder = order;
            jobHelp = help;
            jobRevision = companion.jobRevision();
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
            case CHOP -> ChopJob.order(companion);
            case HUNT -> new HuntJob(companion);
            case FARM -> new FarmJob(companion, 12, false);
            case BUILD -> new BuildJob(companion);
            case DEPOSIT -> new DepositJob(companion);
            case PROSPECT -> new ProspectJob(companion);
            case RODS, PEARLS, POWDER -> new RaidJob(companion, order);
            case BARTER -> new BarterJob(companion);
            case FETCH -> new FetchJob(companion);
            case GUIDE -> companion.place() == null ? null : new GuideJob(companion, companion.place(), companion.destination());
            default -> null;
        };
    }

    @Override
    public void stop() {
        if (helping) {
            helping = false;
            restUntil = Math.max(restUntil, companion.tickCount + 20);
        }
        companion.hands().stopDigging();
        companion.getNavigation().stop();
    }
}
