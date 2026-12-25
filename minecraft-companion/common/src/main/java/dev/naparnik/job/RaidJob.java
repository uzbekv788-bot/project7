package dev.naparnik.job;

import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.EnderBait;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.world.Difficulty;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.ai.util.DefaultRandomPos;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biomes;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.SpawnerBlockEntity;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Hunts blazes for their rods, endermen for their pearls, or creepers for the powder in the owner's cartridges. The fighting itself is up to the fighter in him. */
public final class RaidJob extends TripJob {
    private static final double SIGHT = 56.0D;
    private static final double CLOSE = 20.0D;
    /** He sees an enderman's eyes from as far as they see his. */
    private static final double STARE = 48.0D;
    /** He gives up after so many ticks without meeting anybody. */
    private static final int PATIENCE = 2400;
    private static final int LONG_WAIT = 2400;
    /** Wood for the pickaxes he wears out on the way. */
    private static final int LOGS = 6;

    private final Order order;
    private final SpawnerWatch watch = new SpawnerWatch();
    private final EndermanWatch endermen = new EndermanWatch();
    /** Where he has reached the warped forest. */
    @Nullable
    private BlockPos camp;
    @Nullable
    private Fortress fortress;
    /** Hundreds of blocks to the next fortress. */
    @Nullable
    private Journey journey;
    @Nullable
    private PlaceSearch search;
    @Nullable
    private BlockPos far;
    @Nullable
    private ChopJob wood;
    private int nextWood;
    /** Through the corridors of the fortress to where the blazes are. */
    private final ArrayDeque<BlockPos> route = new ArrayDeque<>();
    @Nullable
    private BlockPos throne;
    private final Set<BlockPos> empty = new HashSet<>();
    private boolean resting;
    private final EnderBait bait;
    private final Item trophy;
    private final int enough;
    /** For somebody's list: he does not run back with it, and leaves all the talking to others. */
    private final boolean aside;
    /** He only picks up what lies about. */
    private final boolean brief;
    @Nullable
    private BlockPos goal;
    @Nullable
    private BlockPos spawner;
    private boolean walled;
    private int goalUntil;
    private int pause;
    private int lastLuck;
    private int lastGain;
    @Nullable
    private EnderMan stared;
    private int stare;
    private int digging;
    /** Those who did not come though he looked at them, and until when he leaves them alone. */
    private final Map<Integer, Integer> aloof = new HashMap<>();
    /** Whom he is on his way to. */
    @Nullable
    private Mob prey;
    private int nextStare;
    private int waited;
    private int collecting;
    /** Things in places he does not get to. */
    private final Set<Integer> hopeless = new HashSet<>();

    public RaidJob(CompanionEntity companion, Order order) {
        this(companion, order, 0, false);
    }

    /** So much powder for the list, or only what is lying about. */
    static RaidJob forTheList(CompanionEntity companion, OreKind kind, int missing, boolean brief) {
        return new RaidJob(companion, kind.hunt(), companion.hands().count(stack -> stack.is(kind.item)) + missing, brief);
    }

    private RaidJob(CompanionEntity companion, Order order, int enough, boolean brief) {
        super(companion);
        this.order = order;
        this.aside = enough > 0;
        this.brief = brief;
        this.trophy = order == Order.RODS ? Items.BLAZE_ROD : order == Order.PEARLS ? Items.ENDER_PEARL : Items.GUNPOWDER;
        this.enough = aside ? enough : order == Order.RODS ? 8 : 12;
        this.lastLuck = companion.tickCount;
        this.bait = new EnderBait(companion);
        bringAll();
    }

    @Override
    protected String doing() {
        return order + (resting ? " resting" : "") + (spawner != null ? "" : wood != null ? " wood " + wood.state() : journey != null ? " " + journey : throne != null ? " throne " + throne.toShortString() + " parts " + route.size() + " " + trek : "") + " " + gained(stack -> stack.is(trophy)) + "/" + enough + " goal " + goal + " spawner " + spawner + " waited " + waited;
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
        if (spawner != null) {
            watch.tick(companion, spawner);
        }
        if (camp != null) {
            endermen.tick(companion);
        }
        if (companion.getTarget() != null) {
            lastLuck = companion.tickCount;
            goal = null;
            pause = 25; // the drops have to fall to the ground first
            waited = 0;
            return true;
        }
        if (pause > 0) {
            pause--;
            return true;
        }
        if (order == Order.RODS && rests()) {
            return true;
        }
        if (collect()) {
            return true;
        }
        if (brief) {
            return false;
        }
        int gain = gained(stack -> stack.is(trophy));
        if (gain > lastGain) {
            lastGain = gain;
            lastLuck = companion.tickCount; // a good place
        }
        if (gained(stack -> stack.is(trophy)) >= enough || companion.isStorageFull() || !aside && order != Order.RODS && companion.getHealth() < companion.getMaxHealth() * 0.3F && goBack()) {
            return !aside && (goBack() || giveUp("full"));
        }
        if (order == Order.PEARLS && lure()) {
            return true;
        }
        if (order == Order.PEARLS && camp == null && level.dimension() == Level.NETHER) {
            if (level.getDifficulty() == Difficulty.PEACEFUL) {
                return !aside && giveUp("peaceful_world");
            }
            boolean here = isPromising(companion, order) || !aside && lastGain > 0; // what he has got from the ones around here will do, if nobody has named a number
            Hands.Walk walk = here ? Hands.Walk.ARRIVED : travel(companion.serverLevel(), Place.WARPED_FOREST);
            if (walk == Hands.Walk.STUCK) {
                return !aside && giveUp(hands.canHarvest(Blocks.STONE.defaultBlockState()) ? "no_endermen" : "no_pickaxe");
            }
            if (walk == Hands.Walk.MOVING) {
                return true;
            }
            camp = companion.blockPosition();
            lastLuck = companion.tickCount;
            companion.stopMakingWay();
        }
        if (order == Order.RODS && spawner == null) {
            if (level.getDifficulty() == Difficulty.PEACEFUL) {
                return !aside && giveUp("peaceful_world");
            }
            Mob blaze = nearest();
            boolean here = blaze != null && blaze.distanceTo(companion) < 32.0F && companion.hasLineOfSight(blaze);
            Hands.Walk walk = here ? Hands.Walk.ARRIVED : goToTheBlazes();
            if (walk != Hands.Walk.ARRIVED) {
                return walk == Hands.Walk.MOVING || !aside && giveUp(hands.canHarvest(Blocks.STONE.defaultBlockState()) ? "no_blazes" : "no_pickaxe");
            }
        }
        if (goal == null || companion.tickCount > goalUntil) {
            Mob game = isWatchingTheSky() ? null : nearest();
            prey = game;
            if (game != null && (spawner == null || companion.distanceTo(game) < CLOSE + 4.0D && hands.pathTo(game.blockPosition()) != null)) {
                goal = game.blockPosition();
                goalUntil = companion.tickCount + 100;
            } else if (!searchElsewhere()) {
                return !aside && giveUp(order == Order.RODS ? "no_blazes" : order == Order.POWDER ? "no_creepers" : level.dimension() == Level.OVERWORLD ? "no_endermen_day" : "no_endermen");
            }
        }
        if (goal != null && isWatchingTheSky()) {
            if (hands.walkTo(goal, 3.0D) != Hands.Walk.MOVING) {
                goal = null;
                pause = 100; // has a good look around
            }
            return true;
        }
        if (goal != null && trek.to(goal, spawner == null ? prey == null || companion.hasLineOfSight(prey) && !isAloof(prey) ? CLOSE - 6.0D : 2.5D : walled && goal.equals(spawner) ? 2.4D : 5.0D) != Hands.Walk.MOVING) {
            goal = null;
            pause = 10;
        }
        return true;
    }

    /** Too badly hurt to go on: out of sight of the spawner first, then something to eat. Nobody runs home with one rod. */
    private boolean rests() {
        float health = companion.getHealth() / companion.getMaxHealth();
        resting = health < (resting ? 0.8F : 0.4F) && companion.findSomethingToEat() || health < (resting ? 0.55F : 0.25F);
        if (!resting) {
            return false;
        }
        if (spawner != null && spawner.closerThan(companion.blockPosition(), 18.0D)) {
            if (cover == null || cover.closerThan(spawner, 17.0D)) {
                cover = findCover();
            }
            if (cover != null && hands.walkTo(cover, 1.5D) != Hands.Walk.STUCK) {
                return true;
            }
        }
        companion.getNavigation().stop();
        return true;
    }

    @Nullable
    private BlockPos cover;

    /** Round the corner, where the spawner does not notice him any more. */
    @Nullable
    private BlockPos findCover() {
        for (int i = 0; i < 12; i++) {
            Vec3 away = DefaultRandomPos.getPosAway(companion, 24, 6, Vec3.atCenterOf(spawner));
            if (away != null && !spawner.closerToCenterThan(away, 17.5D)) {
                return BlockPos.containing(away);
            }
        }
        return null;
    }

    /** To the spawner, wherever the nearest one may be. STUCK if there is none he could get to. */
    private Hands.Walk goToTheBlazes() {
        ServerLevel world = companion.serverLevel();
        BlockPos feet = companion.blockPosition();
        if (fortress == null && companion.tickCount % 20 == 0 || fortress == null && journey == null) {
            fortress = Fortress.around(world, feet);
            if (fortress != null) {
                journey = null;
                throne = null;
                companion.say("rods_fortress", 1200);
            }
        }
        BlockPos cage = findSpawner(level, feet);
        if (cage != null && (cage.closerThan(feet, 12.0D) || fortress == null || throne == null && !empty.isEmpty())) {
            spawner = cage;
            route.clear();
            companion.stopMakingWay();
            return Hands.Walk.ARRIVED;
        }
        if (fortress == null) {
            return travel(world, Place.FORTRESS);
        }
        if (throne == null) {
            throne = fortress.thrones(feet).stream().filter(place -> !empty.contains(place)).findFirst().orElse(null);
            if (throne == null) {
                return Hands.Walk.STUCK; // somebody has broken them all
            }
            route.clear();
            route.addAll(fortress.route(feet, throne));
        }
        if (route.isEmpty() || throne.closerThan(feet, 7.0D)) {
            empty.add(throne);
            throne = null;
            return Hands.Walk.MOVING;
        }
        if (companion.tickCount % 20 == 0 && companion.onGround()) {
            takeShortCut(world);
        }
        if (trek.to(Fortress.standable(world, route.peek()), route.size() == 1 ? 4.0D : 3.5D) != Hands.Walk.MOVING) {
            route.poll(); // or he could not get there, but perhaps to the next one
        }
        return Hands.Walk.MOVING;
    }

    /** Goes straight for the furthest part he can simply walk to. */
    private void takeShortCut(ServerLevel world) {
        List<BlockPos> parts = new ArrayList<>(route);
        for (int i = Math.min(4, parts.size() - 1); i > 0; i--) {
            BlockPos part = Fortress.standable(world, parts.get(i));
            Path path = part.closerThan(companion.blockPosition(), 46.0D) ? hands.pathTo(part) : null;
            if (path != null && path.canReach()) {
                for (int k = 0; k < i; k++) {
                    route.poll();
                }
                return;
            }
        }
    }

    private Hands.Walk travel(ServerLevel world, Place place) {
        if (fetchesWood()) {
            return Hands.Walk.MOVING;
        }
        if (far == null) {
            if (search == null) {
                search = new PlaceSearch(world, place, companion.blockPosition());
                companion.say("guide_search", 600);
            }
            companion.getNavigation().stop();
            if (!search.advance()) {
                return Hands.Walk.MOVING;
            }
            far = search.found();
            search = null;
            if (far == null) {
                return Hands.Walk.STUCK;
            }
            companion.say(place == Place.FORTRESS ? "rods_far" : "pearls_far", 0, (int) Math.sqrt(far.distSqr(companion.blockPosition())));
        }
        if (journey == null) {
            journey = new Journey(companion);
        }
        Hands.Walk walk = journey.to(far, 6.0D);
        return walk == Hands.Walk.ARRIVED && place == Place.FORTRESS ? Hands.Walk.MOVING : walk; // there he still has to find the way in
    }

    /** There is no getting through the Nether without a pickaxe, and wood for a new one grows there, too. */
    private boolean fetchesWood() {
        if (wood != null) {
            if (wood.tick()) {
                return true;
            }
            wood = null;
            journey = null;
            nextWood = companion.tickCount + 400;
        }
        if (companion.tickCount < nextWood || !companion.onGround()) {
            return false;
        }
        nextWood = companion.tickCount + 100;
        if (Crafter.sticks(companion) >= 8 && hands.canHarvest(Blocks.STONE.defaultBlockState())) {
            return false;
        }
        ChopJob trip = ChopJob.trip(companion, LOGS);
        if (!trip.tick()) {
            return false; // no trees around here
        }
        wood = trip;
        companion.stopMakingWay();
        return true;
    }

    /** Ghasts come by themselves. It is not worth climbing about above the lava for them. */
    private boolean isWatchingTheSky() {
        return order == Order.POWDER && level.dimension() == Level.NETHER;
    }

    private boolean isAloof(Mob mob) {
        return aloof.getOrDefault(mob.getId(), 0) > companion.tickCount;
    }

    /** Nobody runs after an enderman: he looks one in the eyes, and it comes to him. */
    private boolean lure() {
        if (stared == null) {
            if (companion.tickCount < nextStare || !companion.onGround()) {
                return false;
            }
            if (companion.getHealth() < companion.getMaxHealth() * 0.6F) {
                companion.getNavigation().stop();
                return true; // eats something first
            }
            nextStare = companion.tickCount + 20;
            stared = level.getEntitiesOfClass(EnderMan.class, companion.getBoundingBox().inflate(STARE, 32.0D, STARE),
                            enderman -> enderman.isAlive() && !companion.isFriend(enderman) && (enderman.getTarget() == null || enderman.getTarget() == companion) && !isAloof(enderman) && enderman.distanceTo(companion) < STARE && companion.hasLineOfSight(enderman)).stream()
                    // Better to finish off a wounded one than to begin with another.
                    .min(Comparator.comparingDouble(enderman -> companion.distanceTo(enderman) + (enderman.getHealth() < enderman.getMaxHealth() ? 0.0D : STARE))).orElse(null);
            stare = 0;
            digging = 0;
            if (stared == null) {
                return false;
            }
        }
        companion.getNavigation().stop();
        companion.stopMakingWay();
        if (stare < 15 && digging < 80 && !bait.hasRoom() && bait.makeRoom()) {
            digging++;
            return true;
        }
        companion.getLookControl().setLookAt(stared, 60.0F, 60.0F);
        stare++;
        if (!stared.isAlive() || stare > 60 || stare < 20 && !companion.hasLineOfSight(stared)) {
            if (stare > 60) {
                aloof.put(stared.getId(), companion.tickCount + 400); // it does not want to
            }
            stared = null;
            nextStare = companion.tickCount + 40;
            return true;
        }
        if (stare >= 20 && stare % 5 == 0 && (stared.distanceTo(companion) < 5.0F || bait.bring(stared))) {
            stared.setTarget(companion);
            stared.setBeingStaredAt();
            stared = null;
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
                || order == Order.PEARLS && level.getBiome(companion.blockPosition()).is(Biomes.WARPED_FOREST);
    }

    @Nullable
    private Mob nearest() {
        return level.getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(SIGHT, 32.0D, SIGHT),
                        mob -> order == Order.PEARLS ? mob instanceof EnderMan && mob.isAlive() && !companion.isFriend(mob) : companion.isGame(mob)).stream()
                // Whoever is down in some cave below his feet is a long way off.
                .min(Comparator.comparingDouble(mob -> companion.distanceTo(mob) + (companion.hasLineOfSight(mob) ? 0.0D : 4.0D * Math.abs(mob.getY() - companion.getY())))).orElse(null);
    }

    /** False if he has looked long enough. */
    private boolean searchElsewhere() {
        goal = null;
        if (order == Order.RODS) {
            if (spawner == null || !(level.getBlockEntity(spawner) instanceof SpawnerBlockEntity)) {
                spawner = null; // broken: perhaps there is another one
                pause = 1;
                return true;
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
        if (order == Order.PEARLS && level.dimension() == Level.OVERWORLD && level.isDay() || companion.tickCount - lastLuck > (lastGain > 0 ? PATIENCE / 2 : PATIENCE)) {
            return false;
        }
        goal = somewhereElse();
        if (goal != null && isWatchingTheSky()) {
            Path path = hands.pathTo(goal);
            goal = path != null && path.canReach() ? goal : null;
        }
        goalUntil = companion.tickCount + 500;
        pause = goal == null ? 20 : 0;
        return true;
    }

    /** Monsters only turn up where a player is not too far away. */
    private boolean isTooFarOut(BlockPos column) {
        Player owner = companion.owner();
        if (camp != null && (owner == null || companion.distanceTo(owner) > 100.0F)) {
            return !camp.closerThan(column, 72.0D); // they come to wherever he is, but he should not lose the forest
        }
        if (owner == null) {
            return false;
        }
        double there = Math.hypot(column.getX() - owner.getX(), column.getZ() - owner.getZ());
        return there > 72.0D && there > Math.hypot(companion.getX() - owner.getX(), companion.getZ() - owner.getZ()) - 8.0D;
    }

    /** A place to stand a good distance away. In the Nether he stays among the trees where the endermen are. */
    @Nullable
    private BlockPos somewhereElse() {
        BlockPos feet = companion.blockPosition();
        boolean forest = order == Order.PEARLS && level.dimension() == Level.NETHER;
        for (int i = 0; i < 24; i++) {
            double angle = companion.getRandom().nextDouble() * Math.PI * 2.0D;
            double far = 20.0D + companion.getRandom().nextInt(24);
            BlockPos column = feet.offset((int) (Math.cos(angle) * far), 0, (int) (Math.sin(angle) * far));
            if (!BlockSense.isReady(level, column) || isTooFarOut(column) || forest && i < 18 && !level.getBiome(column).is(Biomes.WARPED_FOREST)) {
                continue;
            }
            for (int off = 0; off <= 14; off++) {
                for (int sign = 1; sign >= -1; sign -= 2) {
                    BlockPos pos = column.above(off * sign);
                    if (BlockSense.isFloor(level, pos.below()) && BlockSense.isOpen(level, pos) && BlockSense.isOpen(level, pos.above())) {
                        return pos;
                    }
                }
            }
        }
        return null;
    }

    @Nullable
    private static BlockPos findSpawner(Level level, BlockPos feet) {
        BlockPos best = null;
        for (int x = (feet.getX() >> 4) - 4; x <= (feet.getX() >> 4) + 4; x++) {
            for (int z = (feet.getZ() >> 4) - 4; z <= (feet.getZ() >> 4) + 4; z++) {
                LevelChunk chunk = level.getChunkSource().getChunkNow(x, z);
                if (chunk == null) {
                    continue;
                }
                for (BlockEntity entity : chunk.getBlockEntities().values()) {
                    if (entity instanceof SpawnerBlockEntity cage && SpawnerWatch.typeOf(cage) == EntityType.BLAZE && (best == null || entity.getBlockPos().distSqr(feet) < best.distSqr(feet))) {
                        best = entity.getBlockPos();
                    }
                }
            }
        }
        return best;
    }
}
