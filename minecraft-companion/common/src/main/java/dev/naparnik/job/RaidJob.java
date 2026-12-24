package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.SpawnerBlockEntity;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Set;

/** Hunts blazes for their rods, endermen for their pearls, or creepers for the powder in the owner's cartridges. The fighting itself is up to the fighter in him. */
public final class RaidJob extends TripJob {
    private static final double SIGHT = 56.0D;
    private static final double CLOSE = 20.0D;
    /** A spawner only works with a player this close to it. */
    private static final double SPAWNER_REACH = 15.0D;
    private static final int WALKS = 6;
    private static final int LONG_WAIT = 2400;

    private final Order order;
    private final Item trophy;
    private final int enough;
    @Nullable
    private BlockPos goal;
    @Nullable
    private BlockPos spawner;
    private boolean walled;
    private int goalUntil;
    private int pause;
    private int walks;
    private int waited;
    private int collecting;
    /** Things in places he does not get to. */
    private final Set<Integer> hopeless = new HashSet<>();

    public RaidJob(CompanionEntity companion, Order order) {
        super(companion);
        this.order = order;
        this.trophy = order == Order.RODS ? Items.BLAZE_ROD : order == Order.PEARLS ? Items.ENDER_PEARL : Items.GUNPOWDER;
        this.enough = order == Order.RODS ? 8 : 12;
        bringAll();
    }

    @Override
    protected String doing() {
        return order + " " + gained(stack -> stack.is(trophy)) + "/" + enough + " goal " + goal + " spawner " + spawner + " waited " + waited;
    }

    @Override
    protected boolean isPrize(ItemStack stack) {
        return stack.is(trophy) || order == Order.POWDER && stack.is(Items.COPPER_INGOT);
    }

    @Override
    protected String phrase() {
        return order == Order.RODS ? "rods_brought" : order == Order.PEARLS ? "pearls_brought" : "powder_brought";
    }

    @Override
    protected void prepare() {
        if (order == Order.POWDER) {
            Crafter.smeltCopper(companion);
        }
    }

    @Override
    protected boolean work() {
        if (companion.getTarget() != null) {
            goal = null;
            pause = 25; // the drops have to fall to the ground first
            waited = 0;
            return true;
        }
        if (pause > 0) {
            pause--;
            return true;
        }
        if (collect()) {
            return true;
        }
        if (gained(stack -> stack.is(trophy)) >= enough || companion.isStorageFull() || companion.getHealth() < companion.getMaxHealth() * 0.3F && goBack()) {
            return goBack() || giveUp("full");
        }
        if (goal == null || companion.tickCount > goalUntil) {
            Mob game = nearest();
            if (game != null && (spawner == null || companion.distanceTo(game) < CLOSE + 4.0D && hands.pathTo(game.blockPosition()) != null)) {
                goal = game.blockPosition();
                goalUntil = companion.tickCount + 100;
            } else if (!searchElsewhere()) {
                return giveUp(order == Order.RODS ? "no_blazes" : order == Order.POWDER ? "no_creepers" : level.dimension() == Level.OVERWORLD ? "no_endermen_day" : "no_endermen");
            }
        }
        if (goal != null && trek.to(goal, spawner == null ? CLOSE - 6.0D : walled && goal.equals(spawner) ? 2.4D : 5.0D) != Hands.Walk.MOVING) {
            goal = null;
            pause = 10;
        }
        return true;
    }

    /** Whoever he has shot from afar has left something over there. */
    private boolean collect() {
        ItemEntity drop = level.getEntitiesOfClass(ItemEntity.class, companion.getBoundingBox().inflate(40.0D, 24.0D, 40.0D),
                        item -> item.isAlive() && isPrize(item.getItem()) && !hopeless.contains(item.getId()) && !BlockSense.isLava(level, item.blockPosition())).stream()
                .min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
        if (drop == null || companion.isStorageFull()) {
            return false;
        }
        if (++collecting > 400 || trek.to(drop.blockPosition(), 1.0D) == Hands.Walk.STUCK) {
            hopeless.add(drop.getId());
            collecting = 0;
        }
        if (companion.distanceToSqr(drop) < 2.5D) {
            collecting = 0;
        }
        return true;
    }

    /** Whether there is anything to be had around here at all. */
    public static boolean isPromising(CompanionEntity companion, Order order) {
        Level level = companion.level();
        EntityType<?> game = order == Order.RODS ? EntityType.BLAZE : EntityType.ENDERMAN;
        return !level.getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(32.0D, 16.0D, 32.0D), mob -> mob.getType() == game && mob.isAlive()).isEmpty()
                || (order == Order.RODS ? findSpawner(level, companion.blockPosition()) != null : level.getBiome(companion.blockPosition()).is(Biomes.WARPED_FOREST));
    }

    @Nullable
    private Mob nearest() {
        return level.getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(SIGHT, 32.0D, SIGHT), companion::isGame).stream()
                .min(Comparator.comparingDouble(companion::distanceToSqr)).orElse(null);
    }

    /** False if he has looked long enough. */
    private boolean searchElsewhere() {
        goal = null;
        if (order == Order.RODS) {
            spawner = spawner != null && level.getBlockEntity(spawner) instanceof SpawnerBlockEntity ? spawner : findSpawner(level, companion.blockPosition());
            if (spawner == null) {
                return false;
            }
            Player owner = companion.owner();
            if (owner != null && owner.distanceToSqr(Vec3.atCenterOf(spawner)) > SPAWNER_REACH * SPAWNER_REACH) {
                companion.say("spawner_near", 400);
            }
            Path path = hands.pathTo(spawner);
            walled = hands.obstacleTo(spawner) != null || path == null || !path.canReach(); // old fortresses are often buried in the rock
            if (walled || !spawner.closerThan(companion.blockPosition(), 8.0D)) {
                goal = spawner;
                goalUntil = companion.tickCount + 600;
            } else {
                waited += 10;
                pause = 10;
            }
            return waited < LONG_WAIT;
        }
        if (order == Order.PEARLS && level.dimension() == Level.OVERWORLD && level.isDay() || ++walks > WALKS) {
            return false;
        }
        Vec3 walk = DefaultRandomPos.getPos(companion, 28, 10);
        if (walk != null) {
            goal = BlockPos.containing(walk);
            goalUntil = companion.tickCount + 300;
        }
        return true;
    }

    @Nullable
    private static BlockPos findSpawner(Level level, BlockPos feet) {
        BlockPos best = null;
        for (int x = (feet.getX() >> 4) - 4; x <= (feet.getX() >> 4) + 4; x++) {
            for (int z = (feet.getZ() >> 4) - 4; z <= (feet.getZ() >> 4) + 4; z++) {
                if (!level.hasChunk(x, z)) {
                    continue;
                }
                LevelChunk chunk = level.getChunk(x, z);
                for (BlockEntity entity : chunk.getBlockEntities().values()) {
                    if (entity instanceof SpawnerBlockEntity && (best == null || entity.getBlockPos().distSqr(feet) < best.distSqr(feet))) {
                        best = entity.getBlockPos();
                    }
                }
            }
        }
        return best;
    }
}
