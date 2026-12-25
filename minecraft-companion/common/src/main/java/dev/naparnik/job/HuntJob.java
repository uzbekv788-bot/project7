package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.data.Companions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;

import javax.annotation.Nullable;
import java.util.Comparator;

/** Looks for animals, near and far, and brings the owner the meat. The shooting itself is up to the fighter in him. */
public final class HuntJob implements Job {
    private static final int MEAT = 12;
    private static final int OWN_MEAT = 4;
    private static final double SIGHT = 72.0D;
    /** From here on he goes for it by himself. */
    private static final double CLOSE = 22.0D;
    private static final int WALKS = 5;
    /** He stays this close to where he set out. */
    private static final double FAR = 90.0D;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Trek trek;
    private final int meatBefore;
    @Nullable
    private BlockPos goal;
    private int goalUntil;
    private boolean tracking;
    private int walks;
    private int pause;
    private boolean bringing;

    public HuntJob(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.trek = new Trek(companion);
        this.meatBefore = hands.count(ItemSense::isMeat);
    }

    @Override
    public String state() {
        return (bringing ? "bringing" : tracking ? "tracking " : "walking ") + goal;
    }

    @Override
    public boolean tick() {
        if (bringing) {
            return bring();
        }
        if (hands.count(ItemSense::isMeat) - meatBefore >= MEAT || companion.isStorageFull()) {
            bringing = true;
            return true;
        }
        if (companion.getTarget() != null) {
            goal = null;
            pause = 20; // the meat is still lying there
            return true;
        }
        if (pause > 0) {
            pause--;
            return true;
        }
        if (goal == null || tracking && companion.tickCount > goalUntil) {
            chooseGoal();
            if (goal == null) {
                if (hands.count(ItemSense::isMeat) > meatBefore) {
                    bringing = true;
                    return true;
                }
                companion.say("no_game", 0);
                companion.wit().say(Voice.MAYBE_NOT);
                return false;
            }
        }
        if (trek.to(goal, tracking ? CLOSE - 4.0D : 6.0D) != Hands.Walk.MOVING) {
            goal = null;
            pause = 10;
        }
        return true;
    }

    /** The nearest animal, or a walk to see what there is somewhere else. */
    private void chooseGoal() {
        Mob game = companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(SIGHT, 64.0D, SIGHT),
                        mob -> companion.isGame(mob) && companion.anchor().closerThan(mob.blockPosition(), FAR) && Trek.isOverLand(companion.level(), companion.blockPosition(), mob.blockPosition()))
                .stream().min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
        tracking = game != null;
        if (game != null) {
            goal = game.blockPosition();
            goalUntil = companion.tickCount + 200;
            return;
        }
        goal = null;
        Level level = companion.level();
        for (int i = 0; i < 12 && goal == null && walks < WALKS; i++) {
            double angle = companion.getRandom().nextDouble() * Math.PI * 2.0D;
            BlockPos pos = companion.anchor().offset((int) (Math.cos(angle) * 40.0D), 0, (int) (Math.sin(angle) * 40.0D));
            if (BlockSense.isReady(level, pos) && !level.dimensionType().hasCeiling()) {
                BlockPos ground = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos);
                goal = Trek.isOverLand(level, companion.blockPosition(), ground) ? ground : null;
            }
        }
        walks++;
    }

    private boolean bring() {
        if (!(companion.owner() instanceof ServerPlayer owner)) {
            java.util.Map<net.minecraft.world.item.Item, Integer> things = new java.util.HashMap<>();
            for (int i = 0; i < companion.storage().getContainerSize(); i++) {
                net.minecraft.world.item.ItemStack stack = companion.storage().getItem(i);
                if (ItemSense.isMeat(stack)) {
                    things.merge(stack.getItem(), stack.getCount(), Integer::sum);
                }
            }
            if (!companion.bringAcross(things)) {
                companion.getNavigation().stop(); // waits until they are back in the game
            }
            return true;
        }
        if (companion.isAwayFrom(owner)) {
            if (!trek.toOwner(owner)) {
                companion.goToOwner();
            }
            return true;
        }
        Crafter.cookMeat(companion);
        int meat = hands.count(ItemSense::isMeat);
        int given = Companions.handOver(companion, owner, ItemSense::isMeat, meat > OWN_MEAT * 2 ? meat - OWN_MEAT : meat);
        companion.say(given > 0 ? "hunt_brought" : "prospect_no_room", 0, given);
        companion.wit().say(Voice.HI);
        return false;
    }
}
