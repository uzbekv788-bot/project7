package dev.naparnik.selftest;

import dev.naparnik.ChatEar;
import dev.naparnik.CommonEvents;
import dev.naparnik.Naparnik;
import dev.naparnik.data.Companions;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.entity.ChestBlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;

/** Runs on a flat dedicated server: gives companions real work and checks the world afterwards. Dev only. */
public final class SelfTest {
    record Case(String name, int deadline, BooleanSupplier passed, Supplier<String> state) {
    }

    /** Makes a fake player that is known to the level, so companions can find their owner. */
    public static BiFunction<ServerLevel, String, ServerPlayer> playerFactory;

    /** setThrower() takes a UUID in 1.20 and an entity in 1.21. */
    public static java.util.function.BiConsumer<ItemEntity, ServerPlayer> thrower;

    static final List<Case> CASES = new ArrayList<>();
    static ServerLevel level;
    static int time;
    private static int ground;
    private static int failures;
    static int slot;

    private SelfTest() {
    }

    public static void tick(MinecraftServer server) {
        time++;
        if (time == 20) {
            level = server.overworld();
            GunRange.registries = server.registryAccess();
            server.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(false, server);
            server.getGameRules().getRule(GameRules.RULE_DAYLIGHT).set(false, server);
            level.setDayTime(18000); // night, so that zombies do not burn
            try {
                prepare();
            } catch (RuntimeException e) {
                Naparnik.LOG.error("SELFTEST FAIL prepare", e);
                failures++;
            }
        }
        if (time < 30) {
            return;
        }
        CASES.removeIf(test -> {
            boolean passed;
            try {
                passed = test.passed.getAsBoolean();
            } catch (RuntimeException e) {
                Naparnik.LOG.error("SELFTEST FAIL {}", test.name, e);
                failures++;
                return true;
            }
            if (passed) {
                Naparnik.LOG.info("SELFTEST PASS {} at tick {}", test.name, time);
                return true;
            }
            if (time > test.deadline) {
                Naparnik.LOG.error("SELFTEST FAIL {}: {}", test.name, test.state.get());
                failures++;
                return true;
            }
            return false;
        });
        if (CASES.isEmpty()) {
            check("nobody has lost his train of thought", CompanionEntity.stumbles() == deliberate);
            Naparnik.LOG.info("SELFTEST DONE failures={}", failures);
            server.halt(false);
        }
    }

    // ------------------------------------------------------------------ helpers

    static void check(String name, boolean ok) {
        if (ok) {
            Naparnik.LOG.info("SELFTEST PASS {}", name);
        } else {
            Naparnik.LOG.error("SELFTEST FAIL {}", name);
            failures++;
        }
    }

    /** Every case gets its own stretch of land, loaded for good. Returns the player's feet position. */
    static BlockPos arena() {
        int x = 1000 + slot++ * 160;
        for (int cx = -3; cx <= 3; cx++) {
            for (int cz = -3; cz <= 3; cz++) {
                level.setChunkForced((x >> 4) + cx, cz, true);
                level.getChunk((x >> 4) + cx, cz);
            }
        }
        ground = level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING, x, 0);
        return new BlockPos(x, ground, 0);
    }

    static ServerPlayer player(BlockPos pos, String name) {
        ServerPlayer player = playerFactory.apply(level, name);
        player.moveTo(pos.getX() + 0.5D, pos.getY(), pos.getZ() + 0.5D, 0.0F, 0.0F); // facing south, +z
        return player;
    }

    static CompanionEntity hire(ServerPlayer player) {
        CompanionEntity companion = Companions.hire(player, null);
        if (companion == null) {
            throw new IllegalStateException("not hired");
        }
        return companion;
    }

    static void fill(BlockPos from, BlockPos to, BlockState state) {
        for (BlockPos pos : BlockPos.betweenClosed(from, to)) {
            level.setBlock(pos, state, Block.UPDATE_CLIENTS);
        }
    }

    static int count(CompanionEntity companion, Item item) {
        return companion.hands().count(stack -> stack.is(item));
    }

    /** Mistakes the tests have made for him. */
    private static int deliberate;

    private static void trace(String name, CompanionEntity companion) {
        if (System.getenv("TRACE") != null && name.startsWith(System.getenv("TRACE"))) {
            Naparnik.LOG.info("TRACE {} {} {} {} {} motion={} {}{}{} zza={}", name.replace(' ', '_'), time, companion.position(), companion.getPose(), describe(companion).split(" pos=")[0],
                    companion.getDeltaMovement(), companion.isInWater() ? "wet " : "", companion.onGround() ? "ground " : "", companion.horizontalCollision ? "wall" : "", companion.zza);
        }
    }

    /** Always true: a look at him now and then while a case is running. */
    static boolean dbg(String name, CompanionEntity companion) {
        trace(name, companion);
        if (time % Integer.parseInt(System.getenv().getOrDefault("DBG_EVERY", "100")) == 0) {
            Naparnik.LOG.info("DBG {} {}", name, describe(companion).split(" dir=")[0]);
        }
        return true;
    }

    static String describe(CompanionEntity companion) {
        StringBuilder bag = new StringBuilder();
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty()) {
                bag.append(stack).append(' ');
            }
        }
        return companion.order() + " <" + companion.busyWith() + "> pos=" + companion.blockPosition().toShortString() + " anchor=" + companion.anchor().toShortString()
                + " dir=" + companion.workDirection() + " hp=" + companion.getHealth() + " downed=" + companion.isDowned() + " removed="
                + companion.isRemoved() + " target=" + companion.getTarget() + " hand=" + companion.getMainHandItem() + " bag=" + bag;
    }

    static void tree(BlockPos base) {
        level.setBlock(base.below(), Blocks.DIRT.defaultBlockState(), Block.UPDATE_ALL);
        fill(base.offset(-2, 3, -2), base.offset(2, 4, 2), Blocks.OAK_LEAVES.defaultBlockState());
        fill(base.offset(-1, 5, -1), base.offset(1, 5, 1), Blocks.OAK_LEAVES.defaultBlockState());
        fill(base, base.above(4), Blocks.OAK_LOG.defaultBlockState());
    }

    // ------------------------------------------------------------------ cases

    private static void prepare() {
        if ("explore".equals(System.getenv("SELFTEST_ONLY"))) {
            for (int i = 0; i < 8; i++) {
                cave();
            }
            return;
        }
        if ("move".equals(System.getenv("SELFTEST_ONLY"))) {
            swimming();
            keepingUp();
            leftAlone();
            weaponInHand();
            mining();
            cave();
            return;
        }
        if ("ore".equals(System.getenv("SELFTEST_ONLY"))) {
            prospecting(false);
            prospecting(true);
            lostProspector();
            bagAndMenu();
            return;
        }
        if (String.valueOf(System.getenv("SELFTEST_ONLY")).startsWith("wild")) { // needs level-type=normal
            for (int i = 0; i < 3; i++) {
                wilderness(i);
            }
            level.getServer().getCommands().performPrefixedCommand(level.getServer().createCommandSourceStack(), "tick sprint 40000");
            return;
        }
        if (String.valueOf(System.getenv("SELFTEST_ONLY")).startsWith("play")) { // needs level-type=normal
            play();
            return;
        }
        if ("ladder".equals(System.getenv("SELFTEST_ONLY"))) {
            ladders();
            return;
        }
        if ("lake".equals(System.getenv("SELFTEST_ONLY"))) {
            swimming();
            return;
        }
        if ("water".equals(System.getenv("SELFTEST_ONLY"))) {
            ladders();
            waterTraps();
            swimming();
            leftAlone();
            shootsAtOnce();
            return;
        }
        if ("home".equals(System.getenv("SELFTEST_ONLY"))) {
            wayHome();
            overtaken();
            diggingHome(true);
            return;
        }
        if ("lines".equals(System.getenv("SELFTEST_ONLY"))) {
            lines();
            cave();
            return;
        }
        if ("new".equals(System.getenv("SELFTEST_ONLY"))) {
            partners();
            return;
        }
        if ("nether".equals(System.getenv("SELFTEST_ONLY"))) {
            level = level.getServer().getLevel(net.minecraft.world.level.Level.NETHER);
            AdventureTest.nether();
            return;
        }
        if ("list-nether".equals(System.getenv("SELFTEST_ONLY"))) {
            level = level.getServer().getLevel(net.minecraft.world.level.Level.NETHER);
            ListTest.nether();
            return;
        }
        if ("creepers".equals(System.getenv("SELFTEST_ONLY"))) {
            ListTest.creepers();
            return;
        }
        if ("list-powder".equals(System.getenv("SELFTEST_ONLY"))) {
            ListTest.powder();
            return;
        }
        if ("portal-again".equals(System.getenv("SELFTEST_ONLY"))) { // in the world the part "portal" has left behind
            AdventureTest.afterRestart();
            return;
        }
        if ("portal-old".equals(System.getenv("SELFTEST_ONLY"))) {
            AdventureTest.findsAnOldPortal();
            return;
        }
        if ("portal".equals(System.getenv("SELFTEST_ONLY"))) {
            AdventureTest.portals();
            return;
        }
        if ("adventure".equals(System.getenv("SELFTEST_ONLY"))) {
            AdventureTest.overworld();
            return;
        }
        if ("cabin".equals(System.getenv("SELFTEST_ONLY"))) {
            HouseTest.all();
            return;
        }
        if ("house".equals(System.getenv("SELFTEST_ONLY"))) {
            houseFromAfar();
            return;
        }
        if ("steps".equals(System.getenv("SELFTEST_ONLY"))) { // the whole water part, with a log
            swimming();
            waterTraps();
            return;
        }
        if ("fix".equals(System.getenv("SELFTEST_ONLY"))) { // whatever has failed lately
            chestOfHisOwn();
            chestWithAFullBag();
            diamondsAcrossACave();
            zombieBehindAWall();
            downToTheOwner(0);
            downToTheOwner(8);
            withoutAPickaxe(false);
            withoutAPickaxe(true);
            diggingHome(false);
            trailCutShort();
            stumbling();
            giftBeforeUnloading();
            woodFromALedge();
            houseFromAfar();
            creeperAlone();
            return;
        }
        if ("scenes".equals(System.getenv("SELFTEST_ONLY"))) {
            scenes();
            return;
        }
        if ("part4".equals(System.getenv("SELFTEST_ONLY"))) {
            oreList();
            woodFromBelow();
            hunting();
            chestOfHisOwn();
            chestWithAFullBag();
            diamondsAcrossACave();
            zombieBehindAWall();
            downToTheOwner(0);
            downToTheOwner(8);
            withoutAPickaxe(false);
            withoutAPickaxe(true);
            diggingHome(false);
            trailCutShort();
            stumbling();
            giftBeforeUnloading();
            woodFromALedge();
            houseFromAfar();
            creeperAlone();
            return;
        }
        if ("part1".equals(System.getenv("SELFTEST_ONLY"))) {
            lines();
            phrases();
            mining();
            stairs();
            chopping();
            farming();
            lastRounds();
            inTheWay();
            monstersHuntHim();
            walkingPastOres();
            deeperIntoTheMine();
            wayHome();
            overtaken();
            diggingHome(true);
            savingLoot();
            directions();
            olderSave();
            return;
        }
        if ("part2".equals(System.getenv("SELFTEST_ONLY"))) {
            building(Action.BUILD_HOUSE, "house", 3200);
            building(Action.BUILD_TOWER, "tower", 3200);
            bridge();
            fighting();
            unloading();
            helping();
            lostAndFound();
            discovery();
            cave();
            sleeping();
            fightingTogether();
            caring();
            smelting();
            bagAndMenu();
            weaponInHand();
            return;
        }
        if ("part3".equals(System.getenv("SELFTEST_ONLY"))) {
            lostProspector();
            shooting();
            shootsAtOnce();
            archery();
            knockout();
            travelling();
            swimming();
            waterTraps();
            ladders();
            keepingUp();
            leftAlone();
            return;
        }
        oreList();
        woodFromBelow();
        hunting();
        chestOfHisOwn();
        chestWithAFullBag();
        diamondsAcrossACave();
        zombieBehindAWall();
        downToTheOwner(0);
        downToTheOwner(8);
        withoutAPickaxe(false);
        withoutAPickaxe(true);
        diggingHome(false);
        trailCutShort();
        stumbling();
        giftBeforeUnloading();
        woodFromALedge();
        houseFromAfar();
        creeperAlone();
        partners();
        lostProspector();
        lines();
        phrases();
        mining();
        stairs();
        chopping();
        farming();
        building(Action.BUILD_HOUSE, "house", 3200);
        building(Action.BUILD_TOWER, "tower", 3200);
        bridge();
        fighting();
        shooting();
        shootsAtOnce();
        archery();
        knockout();
        travelling();
        unloading();
        helping();
        lostAndFound();
        discovery();
        cave();
        sleeping();
        fightingTogether();
        caring();
        smelting();
        bagAndMenu();
        swimming();
        waterTraps();
        ladders();
        keepingUp();
        leftAlone();
        weaponInHand();
    }

    /** What the owner complained about after the first real trip into a mine. */
    private static void partners() {
        lastRounds();
        inTheWay();
        monstersHuntHim();
        walkingPastOres();
        deeperIntoTheMine();
        wayHome();
        overtaken();
        diggingHome(true);
        prospecting(false);
        prospecting(true);
        savingLoot();
        directions();
        olderSave();
    }

    /** One step of a scene: something happens, and he must say exactly this line, or nothing if it is null. */
    private record Beat(String name, Runnable cause, @javax.annotation.Nullable Voice line) {
    }

    /** What only the companion himself does. */
    private static void inside(Object of, String method, Class<?> type) {
        try {
            var found = of.getClass().getDeclaredMethod(method, type);
            found.setAccessible(true);
            found.invoke(of, (Object) null);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void inside(Object of, String field, Object value) {
        try {
            var found = of.getClass().getDeclaredField(field);
            found.setAccessible(true);
            found.set(of, value);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Every line in its situation. Pushing his clock forward stands for the minutes between them. */
    private static void lines() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "listener");
        CompanionEntity companion = hire(owner);
        companion.setStance(dev.naparnik.entity.Stance.PASSIVE);
        Runnable later = () -> {
            companion.tickCount += 7000;
            owner.moveTo(feet.getX() + (owner.getX() < feet.getX() + 1 ? 4.0D : 0.5D), feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F); // not bored yet
        };
        List<Mob> crowd = new ArrayList<>();
        java.util.function.BiConsumer<EntityType<? extends Mob>, BlockPos> threat = (type, pos) -> {
            Mob mob = enemy(type, pos);
            mob.setNoAi(true);
            mob.setTarget(owner);
            crowd.add(mob);
        };
        Runnable slay = () -> {
            crowd.forEach(mob -> mob.hurt(level.damageSources().mobAttack(companion), 1000.0F));
            crowd.clear();
        };
        Mob[] villager = {null};
        List<Beat> scene = new ArrayList<>(java.util.Arrays.asList(
                new Beat("introduces himself", () -> { }, Voice.MY_NAME),
                new Beat("is hit by the owner", () -> companion.hurt(level.damageSources().playerAttack(owner), 1.0F), Voice.HUG_OR_HIT),
                new Beat("is hit again", () -> companion.hurt(level.damageSources().playerAttack(owner), 1.0F), Voice.TAKE_IT_EASY),
                new Beat("and again", () -> companion.hurt(level.damageSources().playerAttack(owner), 1.0F), Voice.SORRY),
                new Beat("is told to stay", () -> Actions.perform(companion, owner, Action.STAY), Voice.OKAY_WELL),
                new Beat("has no home to lead to", () -> Actions.perform(companion, owner, Action.LEAD_HOME), Voice.MAYBE_NOT),
                new Beat("gets bread", () -> {
                    ItemEntity bread = new ItemEntity(level, companion.getX() + 0.5D, companion.getY(), companion.getZ(), new ItemStack(Items.BREAD));
                    thrower.accept(bread, owner);
                    level.addFreshEntity(bread);
                }, Voice.THANKS),
                new Beat("sees the owner back in the game", () -> {
                    owner.tickCount = 200;
                    Companions.onLogin(owner); // the very first time, that is for the contract
                    Companions.onLogin(owner);
                }, Voice.HI),
                new Beat("takes an order right after another line", () -> Actions.perform(companion, owner, Action.FOLLOW), Voice.NO_PROBLEM),
                new Beat("answers the same order again", () -> Actions.perform(companion, owner, Action.FOLLOW), Voice.MY_PLEASURE),
                new Beat("answers mine", () -> Actions.perform(companion, owner, Action.MINE), Voice.POINT_TAKEN),
                new Beat("answers mine again", () -> Actions.perform(companion, owner, Action.MINE), Voice.TAKE_IT_FROM_HERE),
                new Beat("answers in the middle of a sentence", () -> {
                    companion.shoutNow(Voice.OKAY_WELL);
                    Actions.perform(companion, owner, Action.FOLLOW);
                }, Voice.OF_COURSE),
                new Beat("answers stay again", () -> Actions.perform(companion, owner, Action.STAY), Voice.OKAY_WELL),
                new Beat("answers a chat order", () -> ChatEar.hear(owner, "за мной"), Voice.AGREE),
                new Beat("answers a question", () -> Actions.perform(companion, owner, Action.STATUS), Voice.NO_PROBLEM),
                new Beat("is asked what comes next", () -> Actions.perform(companion, owner, Action.NEXT_STEP), Voice.REVEALED),
                new Beat("is told to build a house", () -> Actions.perform(companion, owner, Action.BUILD_HOUSE), Voice.BUILDING_HOUSE),
                new Beat("is told to stay after all", () -> Actions.perform(companion, owner, Action.STAY), Voice.OKAY_WELL),
                new Beat("is called", () -> Companions.callAll(owner), Voice.FINDABLE),
                new Beat("is called again", () -> Companions.callAll(owner), Voice.DISTRACTED),
                new Beat("is called once more", () -> Companions.callAll(owner), Voice.HI),
                new Beat("meets a crowd", () -> {
                    later.run();
                    for (int i = 0; i < 5; i++) {
                        threat.accept(EntityType.VINDICATOR, feet.offset(-4 + i * 2, 0, 9));
                    }
                }, Voice.OUT_OF_ORDER),
                new Beat("has beaten the crowd", () -> {
                    later.run();
                    slay.run();
                }, Voice.NERVOUS),
                new Beat("has beaten the last one", () -> {
                    later.run();
                    threat.accept(EntityType.VINDICATOR, feet.offset(0, 0, 9));
                    slay.run();
                }, Voice.THANKS_FOR_TIME),
                new Beat("cheers when they fight together", () -> {
                    later.run();
                    companion.setStance(dev.naparnik.entity.Stance.AGGRESSIVE);
                    threat.accept(EntityType.VINDICATOR, feet.offset(0, 0, 9));
                    owner.setLastHurtMob(crowd.get(0));
                }, Voice.BOYS),
                new Beat("does not cheer all the time", () -> {
                    companion.setStance(dev.naparnik.entity.Stance.PASSIVE);
                    slay.run();
                }, null),
                new Beat("has beaten one more", () -> {
                    later.run();
                    threat.accept(EntityType.VINDICATOR, feet.offset(0, 0, 9));
                    slay.run();
                }, Voice.TALKING_ABOUT),
                new Beat("thanks the owner for saving him", () -> {
                    later.run();
                    threat.accept(EntityType.VINDICATOR, feet.offset(0, 0, 9));
                    crowd.get(0).setTarget(companion);
                    crowd.get(0).hurt(level.damageSources().playerAttack(owner), 1000.0F);
                    crowd.clear();
                }, Voice.THANKS),
                new Beat("warns", () -> {
                    later.run();
                    threat.accept(EntityType.VINDICATOR, feet.offset(0, 0, -7));
                }, null),
                new Beat("was right to warn", slay, Voice.THOUGHT_SO),
                new Beat("is near an explosion", () -> {
                    later.run();
                    companion.hurt(level.damageSources().explosion(null, null), 1.0F);
                }, Voice.OUT_OF_ORDER),
                new Beat("takes blocks from the chest", () -> {
                    later.run();
                    companion.setHome(feet);
                    level.setBlock(feet.offset(3, 0, 0), Blocks.CHEST.defaultBlockState(), 3);
                    ((net.minecraft.world.Container) level.getBlockEntity(feet.offset(3, 0, 0))).setItem(0, new ItemStack(Items.COBBLESTONE, 20));
                    check("takes them", dev.naparnik.job.DepositJob.withdraw(companion, stack -> stack.is(Items.COBBLESTONE), 64) == 20);
                }, Voice.IF_I_MAY),
                new Beat("greets the owner who opens the menu", () -> {
                    later.run();
                    new CompanionMenu(1, owner.getInventory(), companion).removed(owner);
                }, Voice.HI),
                new Beat("greets them in another way the next time", () -> {
                    later.run();
                    new CompanionMenu(1, owner.getInventory(), companion).removed(owner);
                }, Voice.GOOD_TO_SEE),
                new Beat("does not greet every time, and thanks for a sword from the menu", () -> {
                    CompanionMenu menu = new CompanionMenu(1, owner.getInventory(), companion);
                    owner.getInventory().setItem(9, new ItemStack(Items.IRON_SWORD));
                    menu.quickMoveStack(owner, 6 + CompanionEntity.STORAGE_SIZE);
                    menu.removed(owner);
                }, Voice.THANKS),
                new Beat("walks up to a villager", () -> {
                    companion.tickCount += 18000;
                    later.run();
                    villager[0] = enemy(EntityType.VILLAGER, companion.blockPosition().offset(2, 0, 0));
                    villager[0].setNoAi(true);
                }, Voice.MY_NAME),
                new Beat("asks the villager about the owner", () -> {
                    companion.setOrder(Order.STAY);
                    companion.tickCount += 7000;
                    owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 34.5D, 0.0F, 0.0F);
                }, Voice.SEEN_LISBON),
                new Beat("is given a list", () -> {
                    villager[0].discard();
                    later.run();
                    companion.wishes().want(dev.naparnik.job.OreKind.COAL, 4);
                    Actions.perform(companion, owner, Action.COLLECT);
                }, Voice.COME_ON),
                new Beat("is given another list", () -> Actions.perform(companion, owner, Action.COLLECT), Voice.NEED_TIME),
                new Beat("is given a third list", () -> Actions.perform(companion, owner, Action.COLLECT), Voice.NEED_REST),
                new Beat("has the list taken away", () -> Actions.perform(companion, owner, Action.CLEAR_LIST), Voice.WHY_NOT),
                new Beat("has no list", () -> Actions.perform(companion, owner, Action.COLLECT), Voice.NOT_LIKE_THAT),
                new Beat("still has no list", () -> Actions.perform(companion, owner, Action.COLLECT), Voice.DIFFERENT),
                new Beat("is sent for diamonds", () -> Actions.perform(companion, owner, Action.DIAMONDS), Voice.DIAMOND_RING),
                new Beat("is sent for iron", () -> Actions.perform(companion, owner, Action.IRON), Voice.GREAT_TIME),
                new Beat("is sent hunting", () -> Actions.perform(companion, owner, Action.HUNT), Voice.GREAT_TIME),
                new Beat("is called back from the hunt", () -> Actions.perform(companion, owner, Action.FOLLOW), Voice.CHASE),
                new Beat("wants to go on", () -> {
                    companion.setOrder(Order.FOLLOW);
                    companion.tickCount += 7000;
                }, Voice.CAN_WE_GO),
                new Beat("has fought the same one for a long time", () -> {
                    later.run();
                    threat.accept(EntityType.VINDICATOR, companion.blockPosition().offset(0, 0, 2));
                    companion.setTarget(crowd.get(0));
                    companion.wit().tick();
                    companion.tickCount += 300;
                    slay.run();
                }, Voice.ANNOYING),
                new Beat("has beaten one with his sword", () -> {
                    inside(companion.wit(), "cheers", (Object) 2);
                    companion.tickCount += 500;
                    threat.accept(EntityType.VINDICATOR, companion.blockPosition().offset(0, 0, 2));
                    slay.run();
                }, Voice.TWEAKED),
                new Beat("has beaten a zombie", () -> {
                    companion.tickCount += 1000;
                    threat.accept(EntityType.HUSK, companion.blockPosition().offset(0, 0, 2));
                    slay.run();
                }, Voice.LOONY),
                new Beat("has beaten a witch", () -> {
                    later.run();
                    threat.accept(EntityType.WITCH, companion.blockPosition().offset(0, 0, 2));
                    slay.run();
                }, Voice.FRAUD),
                new Beat("sees the owner beat something big", () -> {
                    later.run();
                    threat.accept(EntityType.RAVAGER, companion.blockPosition().offset(0, 0, 3));
                    crowd.get(0).hurt(level.damageSources().playerAttack(owner), 1000.0F);
                    crowd.clear();
                }, Voice.VERY_WELL),
                new Beat("has beaten something big", () -> {
                    later.run();
                    threat.accept(EntityType.RAVAGER, companion.blockPosition().offset(0, 0, 3));
                    slay.run();
                }, Voice.HOW_I_DO),
                new Beat("sees that they all go for the owner", () -> {
                    later.run();
                    for (int i = 0; i < 3; i++) {
                        threat.accept(EntityType.PILLAGER, companion.blockPosition().offset(i * 2 - 2, 0, 7));
                    }
                }, Voice.LEAVE_ME_ALONE),
                new Beat("has one left", () -> {
                    crowd.remove(0).discard();
                    crowd.remove(0).discard();
                }, Voice.ONE_MORE),
                new Beat("sees the owner in a bad way", () -> {
                    later.run();
                    owner.setHealth(3.0F);
                }, Voice.DOING_FINE),
                new Beat("sees the owner back from the dead", () -> {
                    crowd.forEach(net.minecraft.world.entity.Entity::discard);
                    crowd.clear();
                    later.run();
                    owner.setHealth(0.0F);
                    companion.wit().tick();
                    owner.setHealth(20.0F);
                    owner.tickCount = 300;
                }, Voice.SPELL),
                new Beat("sees that the owner is dizzy", () -> {
                    later.run();
                    owner.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.CONFUSION, 200));
                }, Voice.VISIONS),
                new Beat("sees the owner grow", () -> {
                    owner.removeAllEffects();
                    later.run();
                    owner.setExperienceLevels(12);
                }, Voice.CONGRATULATIONS),
                new Beat("comes into another world", () -> {
                    later.run();
                    inside(companion.wit(), "world", "somewhere:else");
                }, Voice.INTERESTING_PLACE),
                new Beat("is hurt and has nothing to eat", () -> {
                    later.run();
                    companion.storage().clearContent();
                    companion.setHealth(companion.getMaxHealth() * 0.3F);
                    companion.tickCount = companion.tickCount / 200 * 200 + 195;
                }, Voice.GUM),
                new Beat("is beaten and helped up", () -> {
                    companion.setHealth(companion.getMaxHealth());
                    later.run();
                    companion.hurt(level.damageSources().generic(), 1000.0F);
                    check("is down", companion.isDowned());
                    companion.interact(owner, net.minecraft.world.InteractionHand.MAIN_HAND);
                }, Voice.THANKS),
                new Beat("is beaten and helped up again", () -> {
                    later.run();
                    companion.hurt(level.damageSources().generic(), 1000.0F);
                    companion.interact(owner, net.minecraft.world.InteractionHand.MAIN_HAND);
                }, Voice.WALK_IT_OFF),
                new Beat("wakes up in the morning", () -> {
                    companion.setHealth(companion.getMaxHealth());
                    later.run();
                    level.setDayTime(1000L);
                    inside(companion, "fallAsleep", BlockPos.class);
                }, Voice.NO_IDEA),
                new Beat("wakes up on the ground once more", () -> {
                    later.run();
                    inside(companion, "fallAsleep", BlockPos.class);
                }, Voice.COME_ON),
                new Beat("puts something into the chest", () -> {
                    later.run();
                    companion.setHome(feet);
                    companion.storage().addItem(new ItemStack(Items.COAL, 30));
                    companion.teleportTo(feet.getX() + 1.5D, feet.getY(), feet.getZ() + 1.5D);
                    new dev.naparnik.job.DepositJob(companion).tick();
                }, Voice.STOPPING_BY),
                new Beat("is to find a stronghold", () -> {
                    later.run();
                    Actions.perform(companion, owner, Action.STRONGHOLD);
                }, Voice.POINT_TAKEN),
                new Beat("does not know the way", () -> { }, Voice.GUESSING),
                new Beat("thinks for a while, as in a world that is not flat", () -> companion.wit().say(Voice.FIGURING_OUT), Voice.FIGURING_OUT),
                new Beat("has built something", () -> {
                    companion.setOrder(Order.FOLLOW);
                    companion.wit().say(companion.wit().turn(Voice.SLANTY, Voice.A_START, Voice.ROCKET_SURGERY));
                }, Voice.SLANTY),
                new Beat("has built something else", () -> companion.wit().say(companion.wit().turn(Voice.SLANTY, Voice.A_START, Voice.ROCKET_SURGERY)), Voice.A_START),
                new Beat("and one more", () -> companion.wit().say(companion.wit().turn(Voice.SLANTY, Voice.A_START, Voice.ROCKET_SURGERY)), Voice.ROCKET_SURGERY),
                new Beat("brings what he has got", () -> {
                    inside(companion.wit(), "turns", (Object) new java.util.EnumMap<>(java.util.Map.of(Voice.HI, 1)));
                    companion.wit().present();
                }, Voice.HAVE_IT),
                new Beat("brings diamonds", () -> companion.wit().say(Voice.YOURS), Voice.YOURS),
                new Beat("has no ammunition any more", () -> {
                    later.run();
                    companion.wit().quip(Voice.NO_REAL_GUN);
                }, Voice.NO_REAL_GUN),
                new Beat("finds nobody in the dark", () -> {
                    later.run();
                    for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-9, 0, -9), feet.offset(12, 6, 9))) {
                        boolean wall = pos.getY() == feet.getY() + 6 || pos.getX() == feet.getX() - 9 || pos.getX() == feet.getX() + 12 || Math.abs(pos.getZ() - feet.getZ()) == 9;
                        if (wall) {
                            level.setBlock(pos, Blocks.STONE.defaultBlockState(), 3);
                        }
                    }
                    companion.teleportTo(feet.getX() + 1.5D, feet.getY(), feet.getZ() + 1.5D);
                    owner.moveTo(feet.getX() + 6.5D, feet.getY(), feet.getZ() + 5.5D, 0.0F, 0.0F);
                    companion.tickCount = companion.tickCount / 200 * 200 + 150;
                }, Voice.NO_SPIRITS),
                new Beat("finishes the sentence before he shouts", () -> {
                    later.run();
                    inside(companion.wit(), "next", (Object) null);
                    companion.hurt(level.damageSources().playerAttack(owner), 1.0F);
                    companion.shout(Voice.FAR);
                }, Voice.HUG_OR_HIT),
                new Beat("says a line when asked", () -> ChatEar.hear(owner, "скажи фразу"), null),
                new Beat("has the last word", () -> {
                    later.run();
                    ChatEar.hear(owner, "не ори");
                }, Voice.POINT_TAKEN),
                new Beat("is quiet when told so", () -> {
                    later.run();
                    companion.hurt(level.damageSources().playerAttack(owner), 1.0F);
                }, null),
                new Beat("has no such lines as Dexter", () -> {
                    later.run();
                    companion.setShouts(true);
                    companion.changeSkin(1);
                    companion.hurt(level.damageSources().playerAttack(owner), 1.0F);
                }, null)));
        java.util.Set<Voice> heard = java.util.EnumSet.noneOf(Voice.class);
        List<String> missed = new ArrayList<>();
        int[] step = {0, 0, 0}; // number of the beat, when it began, lines said before it
        CASES.add(new Case("every line at the right moment", 7600, () -> {
            Beat beat = scene.get(step[0]);
            if (step[1] == 0) {
                if (companion.isShouting() && step[0] > 0) {
                    return false;
                }
                step[2] = companion.wit().said();
                step[1] = time;
                if (step[0] == 0) {
                    step[2] = 0;
                }
                beat.cause.run();
                return false;
            }
            boolean spoke = companion.wit().said() > step[2];
            String wrong = spoke && companion.wit().last() != beat.line ? beat.name + ": said " + companion.wit().last() + " instead of " + beat.line
                    : beat.line != null && !spoke && time - step[1] > 160 ? beat.name + ": said nothing instead of " + beat.line : null;
            if (wrong != null) { // go on, so that one sees all of them at once
                missed.add(wrong);
                Naparnik.LOG.info("SELFTEST MISSED line: {}", wrong);
                companion.tickCount += 75;
                step[1] = 0;
                if (++step[0] == scene.size()) {
                    throw new IllegalStateException(missed.toString());
                }
                return false;
            }
            if (beat.line == null ? time - step[1] > 60 : spoke) {
                Naparnik.LOG.info("SELFTEST PASS line: {}", beat.name);
                if (beat.line != null) {
                    heard.add(beat.line);
                    companion.tickCount += 75; // no need to wait until he has finished
                }
                step[1] = 0;
                step[0]++;
            }
            if (step[0] == scene.size() && !missed.isEmpty()) {
                throw new IllegalStateException(missed.toString());
            }
            return step[0] == scene.size();
        }, () -> describe(companion) + " step=" + scene.get(Math.min(step[0], scene.size() - 1)).name));
        finallyHere(heard);
    }

    /** He has been calling for a while when the owner turns up. */
    private static void finallyHere(java.util.Set<Voice> heard) {
        BlockPos feet = arena();
        fill(feet.offset(-8, 0, 10), feet.offset(8, 6, 16), Blocks.STONE.defaultBlockState());
        level.setBlock(feet.offset(2, 1, 10), Blocks.DIAMOND_ORE.defaultBlockState(), 2);
        ServerPlayer owner = player(feet, "latecomer");
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 4.5D);
        int[] called = {0};
        CASES.add(new Case("glad to see the owner at last", 900, () -> {
            if (called[0] == 0 && companion.isCalling()) {
                called[0] = time;
                owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() - 8.5D, 0.0F, 0.0F);
            }
            if (called[0] > 0 && time == called[0] + 100) {
                owner.moveTo(companion.getX(), companion.getY(), companion.getZ() - 3.0D, 0.0F, 0.0F);
            }
            return companion.wit().last() == Voice.FINALLY;
        }, () -> describe(companion) + " called=" + called[0] + " calling=" + companion.isCalling() + " last=" + companion.wit().last()));
        CASES.add(new Case("every line has been heard", 7650, () -> {
            heard.add(companion.wit().last());
            return java.util.Arrays.stream(Voice.values()).filter(Voice::isLine).allMatch(heard::contains);
        }, () -> "heard=" + heard));
        net.minecraft.nbt.CompoundTag tag = new net.minecraft.nbt.CompoundTag();
        companion.addAdditionalSaveData(tag);
        check("remembers his lines", tag.getCompound("Lines").getInt("line_name") > 23000);
    }

    private static void lastRounds() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "lastrounds");
        CompanionEntity companion = hire(owner);
        String glock = GunRange.GUNS.get(0);
        companion.storage().addItem(GunRange.gun(glock));
        ItemStack rounds = GunRange.ammo(glock);
        rounds.setCount(4);
        companion.storage().addItem(rounds);
        List<Mob> zombies = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            zombies.add(enemy(EntityType.ZOMBIE, feet.offset(-4 + i * 4, 0, 13)));
        }
        boolean[] armed = {false, false};
        CASES.add(new Case("out of ammo: finish them off with the sword", 1400, () -> {
            armed[0] |= companion.getTarget() != null && dev.naparnik.entity.GunBridge.isGun(companion.getMainHandItem());
            armed[1] |= companion.getTarget() != null && companion.getMainHandItem().is(Items.STONE_SWORD);
            return armed[0] && armed[1] && zombies.stream().noneMatch(Mob::isAlive);
        }, () -> describe(companion) + " gun/sword=" + armed[0] + "/" + armed[1] + " zombies=" + zombies.stream().map(Mob::getHealth).toList()));
    }

    /** A narrow tunnel with the owner between him and the monster. */
    private static void inTheWay() {
        BlockPos feet = arena();
        fill(feet.offset(-6, 0, -12), feet.offset(6, 6, 24), Blocks.STONE.defaultBlockState());
        fill(feet.offset(0, 0, -10), feet.offset(0, 1, 20), Blocks.AIR.defaultBlockState());
        ServerPlayer owner = player(feet.offset(0, 0, 4), "blocker");
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(GunRange.gun(GunRange.GUNS.get(0)));
        companion.storage().addItem(GunRange.ammo(GunRange.GUNS.get(0)));
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
        Mob zombie = enemy(EntityType.ZOMBIE, feet.offset(0, 0, 14));
        zombie.setNoAi(true);
        CASES.add(new Case("get past the owner to the monster", 600, () -> !zombie.isAlive() && owner.getHealth() == owner.getMaxHealth(), () -> describe(companion)));
    }

    private static void monstersHuntHim() {
        for (EntityType<? extends Mob> type : List.of(EntityType.ZOMBIE, EntityType.SKELETON, EntityType.CREEPER, EntityType.SPIDER)) {
            BlockPos feet = arena();
            ServerPlayer owner = player(feet.offset(0, 0, -14), "bait" + slot);
            CompanionEntity companion = hire(owner);
            companion.setOrder(Order.STAY);
            companion.setStance(dev.naparnik.entity.Stance.PASSIVE);
            companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
            Mob mob = enemy(type, feet.offset(0, 0, 9));
            boolean[] hunted = {false};
            CASES.add(new Case("is hunted by a " + type.toShortString(), 600, () -> {
                hunted[0] |= mob.getTarget() == companion;
                return hunted[0] && companion.getHealth() < companion.getMaxHealth();
            }, () -> describe(companion) + " hunted=" + hunted[0] + " mob=" + mob.blockPosition()));
        }
        BlockPos feet = arena();
        CompanionEntity companion = hire(player(feet, "calm"));
        Mob enderman = enemy(EntityType.ENDERMAN, feet.offset(0, 0, 9));
        CASES.add(new Case("leaves calm monsters alone", 400, () -> {
            if (enderman.getTarget() == companion || companion.getTarget() == enderman) {
                throw new IllegalStateException("picked a fight with an enderman");
            }
            return time > 300;
        }, () -> describe(companion)));
    }

    /** The owner walks along a gallery and breaks an ore now and then: he helps, but does not run to and fro. */
    private static void walkingPastOres() {
        BlockPos feet = arena();
        fill(feet.offset(-10, 0, -8), feet.offset(10, 9, 46), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 0, -6), feet.offset(1, 2, 44), Blocks.AIR.defaultBlockState());
        for (int z = -4; z < 44; z += 6) {
            level.setBlock(feet.offset(z % 12 == 2 ? 2 : -2, 1, z), Blocks.IRON_ORE.defaultBlockState(), 2);
        }
        ServerPlayer owner = player(feet.offset(0, 0, -4), "walker");
        CompanionEntity companion = hire(owner);
        double[] far = {0.0D};
        int[] turns = {0, 0};
        double[] turned = {0.0D};
        StringBuilder log = new StringBuilder();
        CASES.add(new Case("help on the way without running to and fro", 1300, () -> {
            int walked = time - 40;
            if (walked > 0 && walked <= 230) {
                owner.moveTo(owner.getX(), owner.getY(), feet.getZ() - 3.5D + walked * 0.2D, 0.0F, 0.0F);
                owner.setOnGround(true);
                if (walked % 40 == 0) {
                    CommonEvents.onBlockBroken(owner, Blocks.IRON_ORE.defaultBlockState());
                }
                far[0] = Math.max(far[0], companion.distanceTo(owner));
                if (walked % 20 == 0) {
                    log.append(String.format(" %d:%.0f/%.0f", walked, companion.getZ() - feet.getZ(), owner.getZ() - feet.getZ()));
                }
                double z = companion.getZ();
                if (turns[1] >= 0 && z < turned[0] - 1.5D || turns[1] < 0 && z > turned[0] + 1.5D) {
                    turns[0]++;
                    turns[1] = turns[1] >= 0 ? -1 : 1;
                    turned[0] = z;
                } else {
                    turned[0] = turns[1] >= 0 ? Math.max(turned[0] == 0.0D ? z : turned[0], z) : Math.min(turned[0], z);
                }
            } else if (walked == 260) {
                CommonEvents.onBlockBroken(owner, Blocks.IRON_ORE.defaultBlockState());
            }
            boolean ok = walked > 300 && count(companion, Items.RAW_IRON) >= 1;
            if (ok && (far[0] > 15.0D || turns[0] > 4)) {
                throw new IllegalStateException("far=" + far[0] + " turns=" + turns[0] + log);
            }
            if (ok) {
                Naparnik.LOG.info("SELFTEST walked together: far={} turns={} iron={}", far[0], turns[0], count(companion, Items.RAW_IRON));
            }
            return ok;
        }, () -> describe(companion) + " far=" + far[0] + " turns=" + turns[0]));
    }

    /** He digs his own tunnel, the owner moves on through the cave: he comes along and digs on over there. */
    private static void deeperIntoTheMine() {
        BlockPos feet = arena();
        fill(feet.offset(-24, 0, -8), feet.offset(24, 14, 46), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 0, -6), feet.offset(1, 2, 44), Blocks.AIR.defaultBlockState());
        ServerPlayer owner = player(feet.offset(0, 0, -4), "deeper");
        CompanionEntity companion = hire(owner);
        owner.setYRot(-90.0F);
        Actions.perform(companion, owner, Action.MINE);
        boolean[] came = {false};
        CASES.add(new Case("come along deeper into the mine", 1500, () -> {
            if (time == 200) {
                owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 40.5D, -90.0F, 0.0F);
            }
            came[0] |= time > 260 && companion.distanceTo(owner) < 6.0F;
            return came[0] && companion.order() == Order.MINE && companion.anchor().getZ() > feet.getZ() + 30
                    && Math.abs(companion.anchor().getX() - feet.getX()) > 5;
        }, () -> describe(companion) + " came=" + came[0]));
    }

    /** Moves the owner along the companion's own track a second later, the way somebody who follows would go. */
    private static final class Shadow {
        final java.util.ArrayDeque<net.minecraft.world.phys.Vec3> track = new java.util.ArrayDeque<>();
        final CompanionEntity companion;
        final ServerPlayer owner;

        Shadow(CompanionEntity companion, ServerPlayer owner) {
            this.companion = companion;
            this.owner = owner;
        }

        void step() {
            if (track.isEmpty() || track.peekLast().distanceTo(companion.position()) > 0.05D) {
                track.addLast(companion.position());
            }
            if (track.size() > 25) {
                net.minecraft.world.phys.Vec3 next = track.removeFirst();
                owner.moveTo(next.x, next.y, next.z, owner.getYRot(), 0.0F);
                owner.setOnGround(true);
            }
        }
    }

    private static void walk(ServerPlayer owner, CompanionEntity companion, BlockPos... way) {
        for (BlockPos goal : way) {
            net.minecraft.world.phys.Vec3 to = net.minecraft.world.phys.Vec3.atBottomCenterOf(goal);
            while (owner.position().distanceTo(to) > 0.5D) {
                net.minecraft.world.phys.Vec3 next = owner.position().add(to.subtract(owner.position()).normalize().scale(0.5D));
                owner.moveTo(next.x, next.y, next.z, 0.0F, 0.0F);
                owner.setOnGround(!level.getBlockState(owner.blockPosition().below()).isAir());
                if (level.getBlockState(owner.blockPosition()).isAir()) {
                    companion.trail().record(owner);
                }
            }
        }
    }

    /** Out over the hill, a jump into a pit, a winding tunnel. Going back means steps up the side of the pit. */
    private static void wayHome() {
        BlockPos feet = arena();
        fill(feet.offset(-30, 0, -4), feet.offset(12, 13, 46), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-2, 5, 18), feet.offset(2, 13, 23), Blocks.AIR.defaultBlockState());
        fill(feet.offset(0, 5, 23), feet.offset(1, 7, 40), Blocks.AIR.defaultBlockState());
        fill(feet.offset(-22, 5, 39), feet.offset(1, 7, 40), Blocks.AIR.defaultBlockState());
        BlockPos home = feet.offset(0, 14, 0);
        ServerPlayer owner = player(home, "lost");
        CompanionEntity companion = hire(owner);
        companion.setHome(home);
        walk(owner, companion, feet.offset(0, 14, 17), feet.offset(0, 5, 19), feet.offset(0, 5, 39), feet.offset(-20, 5, 39));
        companion.teleportTo(owner.getX() + 1.0D, owner.getY(), owner.getZ());
        companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 10));
        Shadow shadow = new Shadow(companion, owner);
        int points = companion.trail().here().size();
        check("remembers the way", points > 20 && companion.trail().here().get(0).equals(home));
        Actions.perform(companion, owner, Action.LEAD_HOME);
        check("starts leading", companion.order() == Order.LEAD && companion.syncedHome().equals(home));
        CASES.add(new Case("lead the owner home", 2600, () -> {
            shadow.step();
            return companion.order() == Order.FOLLOW && companion.distanceToSqr(net.minecraft.world.phys.Vec3.atCenterOf(home)) < 40.0D && owner.getY() > home.getY() - 1.0D;
        }, () -> describe(companion) + " owner=" + owner.blockPosition().toShortString() + " points=" + points + "->" + companion.trail().here().size()));
    }

    /** The owner has run on ahead or runs beside him: he has to keep up, not to stand there and call. */
    private static void overtaken() {
        for (int i = 0; i < 3; i++) {
            boolean sprint = i > 0;
            boolean ahead = i == 2;
            BlockPos feet = arena();
            BlockPos home = feet.offset(0, 0, 42);
            ServerPlayer owner = player(feet.offset(0, 0, ahead ? -22 : -36), "racer" + i);
            owner.setOnGround(true);
            CompanionEntity companion = hire(owner);
            companion.setHome(home);
            companion.teleportTo(feet.getX() + 1.5D, feet.getY(), feet.getZ() - 37.5D);
            Actions.perform(companion, owner, Action.LEAD_HOME);
            double[] worst = {0, 0, 0}; // distance, ticks on the spot, last z
            CASES.add(new Case("lead an owner who " + (ahead ? "is far ahead" : sprint ? "runs" : "walks"), 500, () -> {
                if (owner.getZ() < home.getZ() - 1.0D) {
                    owner.setPos(owner.getX(), owner.getY(), owner.getZ() + (sprint ? 0.28D : 0.216D));
                    owner.setSprinting(sprint);
                    worst[0] = ahead && time < 130 ? 0 : Math.max(worst[0], companion.distanceTo(owner));
                    worst[1] = time > 20 && companion.getZ() - worst[2] < 0.02D ? worst[1] + 1 : 0;
                    if (worst[0] > 10.5D || worst[1] > 25) {
                        throw new IllegalStateException("too far apart: " + java.util.Arrays.toString(worst) + " owner z " + owner.getZ() + " " + describe(companion));
                    }
                }
                worst[2] = companion.getZ();
                return companion.order() == Order.FOLLOW && companion.distanceTo(owner) < 8.0F;
            }, () -> describe(companion) + " owner=" + owner.blockPosition().toShortString() + java.util.Arrays.toString(worst)));
        }
    }

    /** A hill full of ore. He goes in alone, and every single thing he brings must be missing from the rock. */
    private static void prospecting(boolean fromBelow) {
        BlockPos feet = arena();
        int top = 24;
        fill(feet.offset(-24, 0, -24), feet.offset(24, top - 1, 24), Blocks.STONE.defaultBlockState());
        List<Block> kinds = List.of(Blocks.IRON_ORE, Blocks.COAL_ORE, Blocks.COPPER_ORE, Blocks.GOLD_ORE, Blocks.IRON_ORE, Blocks.DIAMOND_ORE);
        java.util.Random random = new java.util.Random(7);
        java.util.Map<Block, Integer> before = new java.util.HashMap<>();
        for (int i = 0; i < 700; i++) {
            BlockPos ore = feet.offset(random.nextInt(47) - 23, random.nextInt(top - 1), random.nextInt(47) - 23);
            level.setBlock(ore, kinds.get(i % kinds.size()).defaultBlockState(), 2);
        }
        if (fromBelow) { // they are in a cave together
            fill(feet.offset(-3, 8, -3), feet.offset(3, 11, 3), AIR);
        }
        java.util.function.ToIntFunction<Block> left = kind -> {
            int count = 0;
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-24, -1, -24), feet.offset(24, top, 24))) {
                count += level.getBlockState(pos).is(kind) ? 1 : 0;
            }
            return count;
        };
        kinds.forEach(kind -> before.put(kind, left.applyAsInt(kind)));
        ServerPlayer owner = player(feet.offset(0, fromBelow ? 8 : top, 0), fromBelow ? "caver" : "hillwalker");
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        Actions.perform(companion, owner, Action.PROSPECT);
        double[] far = {0, 0, 0}; // furthest, when he came back, furthest on the second trip
        CASES.add(new Case("bring ore from " + (fromBelow ? "a cave" : "a mine of his own"), 9000, () -> {
            dbg("ORE " + (fromBelow ? "cave" : "mine") + " ore " + count(companion, Items.RAW_IRON) + "+" + count(companion, Items.COAL) + "+" + count(companion, Items.RAW_COPPER) + "+" + count(companion, Items.RAW_GOLD) + "+" + count(companion, Items.DIAMOND), companion);
            double distance = companion.distanceTo(owner);
            java.util.function.ToIntFunction<Item> has = item -> owner.getInventory().countItem(item);
            int brought = has.applyAsInt(Items.RAW_IRON) + has.applyAsInt(Items.COAL) + has.applyAsInt(Items.RAW_COPPER) + has.applyAsInt(Items.DIAMOND) + has.applyAsInt(Items.RAW_GOLD);
            if (far[1] == 0) {
                far[0] = Math.max(far[0], distance);
                if (brought > 0 && time > 200) {
                    far[1] = time;
                }
                return false;
            }
            if (time == far[1] + 5) {
                Naparnik.LOG.info("SELFTEST prospector was {} blocks away, back at tick {} with {} things, {} diamonds", (int) far[0], (int) far[1], brought, has.applyAsInt(Items.DIAMOND));
                int iron = before.get(Blocks.IRON_ORE) - left.applyAsInt(Blocks.IRON_ORE);
                int diamonds = before.get(Blocks.DIAMOND_ORE) - left.applyAsInt(Blocks.DIAMOND_ORE);
                check("has really dug up the iron", iron == has.applyAsInt(Items.RAW_IRON) + count(companion, Items.RAW_IRON) + count(companion, Items.IRON_INGOT) && iron > 0);
                check("has really dug up the diamonds", diamonds == has.applyAsInt(Items.DIAMOND) + count(companion, Items.DIAMOND));
            }
            far[2] = Math.max(far[2], distance);
            int uses = usesLeft(companion.getMainHandItem());
            for (int i = 0; i < companion.storage().getContainerSize(); i++) {
                uses += usesLeft(companion.storage().getItem(i));
            }
            // Sometimes the first trip has worn out both pickaxes, and there are no trees here to make another one.
            boolean wornOut = companion.order() == Order.FOLLOW && uses < 150 && time > far[1] + 20;
            return far[0] > 9.0D && (wornOut || far[2] > 9.0D && companion.order() == Order.PROSPECT);
        }, () -> describe(companion) + " far=" + java.util.Arrays.toString(far) + " owner=" + owner.blockPosition().toShortString() + " trail " + companion.position()));
    }

    private static int usesLeft(ItemStack stack) {
        return stack.is(net.minecraft.tags.ItemTags.PICKAXES) ? stack.getMaxDamage() - stack.getDamageValue() : 0;
    }

    /** So much of this and so much of that: he is back when he has all of it, even if the game was left in between. */
    private static void oreList() {
        BlockPos feet = arena();
        int top = 24;
        fill(feet.offset(-44, 0, -44), feet.offset(44, top - 1, 44), Blocks.STONE.defaultBlockState());
        java.util.Random random = new java.util.Random(11);
        List<Block> kinds = List.of(Blocks.IRON_ORE, Blocks.COAL_ORE, Blocks.COPPER_ORE, Blocks.DIAMOND_ORE);
        for (int i = 0; i < 700; i++) { // veins of eight, about as rich as it gets
            BlockPos vein = feet.offset(random.nextInt(86) - 43, random.nextInt(top - 2), random.nextInt(86) - 43);
            fill(vein, vein.offset(1, 1, 1), kinds.get(random.nextInt(kinds.size())).defaultBlockState());
        }
        ServerPlayer owner = player(feet.offset(0, top, 0), "customer");
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.STICK, 40));
        CompanionMenu menu = new CompanionMenu(1, owner.getInventory(), companion);
        int diamonds = Actions.LIST_BUTTONS + dev.naparnik.job.OreKind.DIAMOND.ordinal() * 4;
        menu.clickMenuButton(owner, diamonds + 2);
        menu.clickMenuButton(owner, diamonds + 1);
        check("list in the menu", companion.wishes().wanted(dev.naparnik.job.OreKind.DIAMOND) == 7);
        menu.clickMenuButton(owner, Action.CLEAR_LIST.ordinal());
        check("clear the list", companion.wishes().isEmpty());
        menu.removed(owner);
        ChatEar.hear(owner, "Патрик, принеси 12 угля, 8 железа и 2 алмаза");
        check("list in the chat", companion.order() == Order.PROSPECT && companion.wishes().wanted(dev.naparnik.job.OreKind.COAL) == 12
                && companion.wishes().wanted(dev.naparnik.job.OreKind.IRON) == 8 && companion.wishes().wanted(dev.naparnik.job.OreKind.DIAMOND) == 2);
        CASES.add(new Case("bring everything on the list", 9000, () -> {
            if (time == 300) {
                companion.load(companion.saveWithoutId(new net.minecraft.nbt.CompoundTag()));
                check("keeps the list in the save", companion.order() == Order.PROSPECT && companion.errand() == companion.wishes()
                        && companion.wishes().wanted(dev.naparnik.job.OreKind.IRON) == 8);
            }
            return time > 300 && dbg("LIST " + companion.wishes().write(companion.hands()), companion) && companion.order() == Order.FOLLOW && owner.getInventory().countItem(Items.COAL) >= 12
                    && owner.getInventory().countItem(Items.RAW_IRON) + owner.getInventory().countItem(Items.IRON_INGOT) >= 8 && owner.getInventory().countItem(Items.DIAMOND) >= 2;
        }, () -> describe(companion) + " list " + companion.wishes().describe().getString() + " owner " + owner.getInventory().countItem(Items.COAL) + " " + owner.getInventory().countItem(Items.RAW_IRON)
                + " " + owner.getInventory().countItem(Items.DIAMOND)));
    }

    /** They are down in a closed cave, the trees are up there. */
    private static void woodFromBelow() {
        BlockPos feet = arena();
        fill(feet.offset(-10, 0, -10), feet.offset(30, 15, 10), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 0, -1), feet.offset(1, 2, 1), Blocks.AIR.defaultBlockState());
        fill(feet.offset(24, 15, -3), feet.offset(29, 15, 6), Blocks.DIRT.defaultBlockState());
        tree(feet.offset(26, 16, 0));
        ServerPlayer owner = player(feet, "miner");
        CompanionEntity companion = hire(owner);
        Actions.perform(companion, owner, Action.CHOP);
        CASES.add(new Case("wood for the owner in the mine", 3600, () -> owner.getInventory().countItem(Items.OAK_LOG) >= 1 && companion.order() == Order.FOLLOW
                && companion.distanceTo(owner) < 6.0F, () -> describe(companion) + " owner " + owner.getInventory().countItem(Items.OAK_LOG)));
    }

    /** Their trail gets shorter while he is leading: once that took the whole world down. */
    private static void trailCutShort() {
        BlockPos feet = arena();
        fill(feet.offset(-12, 0, -12), feet.offset(12, 24, 12), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 1, -1), feet.offset(1, 3, 3), Blocks.AIR.defaultBlockState());
        ServerPlayer owner = player(feet.offset(0, 1, 0), "shortcut");
        CompanionEntity companion = hire(owner);
        companion.setHome(feet.offset(0, 25, 0));
        for (int i = 0; i < 24; i++) {
            companion.trail().here().add(feet.offset(3, 1, i % 4)); // behind the wall, or it is tidied up at once
        }
        Actions.perform(companion, owner, Action.LEAD_HOME);
        owner.setPos(feet.getX() + 0.5D, feet.getY() + 9, feet.getZ() + 0.5D); // so far up that he looks for no way out yet
        CASES.add(new Case("their trail gets shorter on the way", 400, () -> {
            if (time == 35) { // he is busy with something else for a while
                companion.setNoAi(true);
                companion.trail().here().subList(2, companion.trail().here().size()).clear();
            } else if (time == 120) {
                owner.setPos(feet.getX() + 0.5D, feet.getY() + 1, feet.getZ() + 0.5D);
                companion.setNoAi(false);
            }
            return time > 200 && CompanionEntity.stumbles() == deliberate;
        }, () -> describe(companion)));
    }

    /** On a ledge three blocks above the owner, with a bag full of wood for them. */
    private static void woodFromALedge() {
        BlockPos feet = arena();
        fill(feet.offset(1, 0, -1), feet.offset(3, 2, 1), Blocks.STONE.defaultBlockState());
        ServerPlayer owner = player(feet, "below");
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 1.5D, feet.getY() + 3, feet.getZ() + 0.5D);
        while (!companion.isStorageFull()) {
            companion.storage().addItem(new ItemStack(Items.OAK_LOG, 64));
        }
        Actions.perform(companion, owner, Action.CHOP);
        CASES.add(new Case("hands over wood from a ledge", 200, () -> owner.getInventory().countItem(Items.OAK_LOG) > 64, () -> describe(companion)));
    }

    /** He is given something, and a moment later the part of the world he is in is unloaded. */
    private static void giftBeforeUnloading() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "generous");
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 7));
        companion.setRemoved(net.minecraft.world.entity.Entity.RemovalReason.UNLOADED_TO_CHUNK);
        Companions.stayTogether(owner);
        List<CompanionEntity> back = Companions.loaded(owner);
        check("keeps a gift though he is unloaded", back.size() == 1 && back.get(0) != companion && count(back.get(0), Items.DIAMOND) == 7);
    }

    /** Whatever goes wrong in his head, the world has to go on. */
    private static void stumbling() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "patient");
        CompanionEntity companion = hire(owner);
        companion.setOrder(Order.STAY);
        int before = CompanionEntity.stumbles();
        companion.goalSelector.addGoal(0, new net.minecraft.world.entity.ai.goal.Goal() {
            @Override
            public boolean canUse() {
                if (companion.order() == Order.STAY && time > 20) {
                    deliberate++;
                    throw new IllegalStateException("on purpose, for the test");
                }
                return false;
            }
        });
        CASES.add(new Case("gets over a mistake", 200, () -> time > 60 && companion.order() == Order.FOLLOW && companion.isAlive()
                && CompanionEntity.stumbles() > before, () -> describe(companion)));
    }

    private static void takePickaxes(CompanionEntity companion) {
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            if (ItemSense.isPickaxe(companion.storage().getItem(i))) {
                companion.storage().setItem(i, ItemStack.EMPTY);
            }
        }
    }

    /** His last pickaxe has broken in the mine, and there is nothing to make another of. */
    private static void withoutAPickaxe(boolean helped) {
        BlockPos feet = arena();
        fill(feet.offset(-10, 0, -10), feet.offset(24, 10, 10), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 0, -1), feet.offset(1, 2, 1), Blocks.AIR.defaultBlockState());
        fill(feet.offset(14, 10, -3), feet.offset(22, 10, 6), Blocks.DIRT.defaultBlockState());
        tree(feet.offset(17, 11, 0));
        ServerPlayer owner = player(feet, helped ? "helper" : "idler");
        CompanionEntity companion = hire(owner);
        takePickaxes(companion);
        Actions.perform(companion, owner, Action.PROSPECT);
        CASES.add(new Case(helped ? "starts as soon as he is given a pickaxe" : "gets wood for a pickaxe with his bare hands", helped ? 400 : 5000, () -> {
            if (helped && time == 100) {
                companion.storage().addItem(new ItemStack(Items.STONE_PICKAXE));
            }
            return companion.order() == Order.PROSPECT && companion.hands().canHarvest(Blocks.STONE.defaultBlockState())
                    && companion.hands().count(stack -> stack.is(Items.COBBLESTONE)) > 6;
        }, () -> describe(companion)));
    }

    private static void hunting() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "hungry");
        CompanionEntity companion = hire(owner);
        for (int i = 0; i < 3; i++) {
            enemy(EntityType.COW, feet.offset(i * 2 - 2, 0, 42));
        }
        Actions.perform(companion, owner, Action.HUNT);
        CASES.add(new Case("hunt for the owner", 3000, () -> companion.order() == Order.FOLLOW
                && owner.getInventory().countItem(Items.BEEF) + owner.getInventory().countItem(Items.COOKED_BEEF) > 0, () -> describe(companion)));
    }

    /** Nowhere to put anything, and no field to look after. */
    private static void chestOfHisOwn() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "homeless");
        CompanionEntity companion = hire(owner);
        companion.setHome(feet);
        Actions.perform(companion, owner, Action.FARM);
        companion.storage().addItem(new ItemStack(Items.OAK_PLANKS, 16));
        companion.storage().addItem(new ItemStack(Items.RAW_COPPER, 40));
        CASES.add(new Case("makes a chest if there is none", 900, () -> {
            if (time == 60) {
                check("no field, no farming", companion.order() == Order.FOLLOW);
                Actions.perform(companion, owner, Action.DEPOSIT);
            }
            return time > 60 && companion.order() == Order.FOLLOW && count(companion, Items.RAW_COPPER) == 0
                    && level.getBlockStates(new net.minecraft.world.phys.AABB(feet).inflate(8)).anyMatch(s -> s.is(Blocks.CHEST));
        }, () -> describe(companion)));
    }

    /** Not a single free slot, and only logs to make it of. */
    private static void chestWithAFullBag() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "hoarder");
        CompanionEntity companion = hire(owner);
        companion.setHome(feet);
        companion.storage().addItem(new ItemStack(Items.OAK_LOG, 4));
        while (!companion.isStorageFull()) {
            companion.storage().addItem(new ItemStack(Items.RAW_COPPER, 64));
        }
        Actions.perform(companion, owner, Action.DEPOSIT);
        CASES.add(new Case("makes a chest with his bag full", 900, () -> companion.order() == Order.FOLLOW && companion.hands().freeSlots() > 15
                && level.getBlockStates(new net.minecraft.world.phys.AABB(feet).inflate(8)).anyMatch(s -> s.is(Blocks.CHEST)), () -> describe(companion)));
    }

    /** Diamonds in the far wall of a gorge, with no way across, and more behind a thin wall next to him. */
    private static void diamondsAcrossACave() {
        BlockPos feet = arena();
        fill(feet.offset(-14, 0, -4), feet.offset(14, 20, 30), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-12, 1, 3), feet.offset(12, 18, 18), AIR);
        fill(feet.offset(-1, 11, -1), feet.offset(1, 13, 2), AIR); // a balcony ten blocks above the ground
        fill(feet.offset(5, 14, 19), feet.offset(6, 15, 19), Blocks.DIAMOND_ORE.defaultBlockState());
        ServerPlayer owner = player(feet.offset(0, 11, -1), "climber");
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.teleportTo(feet.getX() + 0.5D, feet.getY() + 11, feet.getZ() + 1.5D);
        Actions.perform(companion, owner, Action.DIAMONDS);
        CASES.add(new Case("fetch diamonds from across a cave", 1800, () -> dbg("GORGE", companion) && count(companion, Items.DIAMOND) >= 4, () -> describe(companion)));
    }

    /** Rock between them, and the owner exactly on the diagonal, or right below his feet: he must not dither. */
    private static void downToTheOwner(int aside) {
        BlockPos feet = arena();
        fill(feet.offset(-4, 0, -4), feet.offset(14, 22, 14), Blocks.STONE.defaultBlockState());
        fill(feet.offset(aside - 1, 1, aside - 1), feet.offset(aside + 1, 3, aside + 1), AIR);
        ServerPlayer owner = player(feet.offset(aside, 1, aside), "below" + aside);
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY() + 23, feet.getZ() + 0.5D);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        int[] still = {0};
        Vec3[] last = {companion.position()};
        CASES.add(new Case("digs down to the owner, " + aside + " aside", 1100, () -> {
            if (companion.position().distanceToSqr(last[0]) > 0.5D) {
                last[0] = companion.position();
                still[0] = time;
            }
            if (time - still[0] > 200) {
                throw new IllegalStateException("dithers: " + describe(companion));
            }
            return companion.distanceTo(owner) < 4.0F;
        }, () -> describe(companion)));
    }

    /** It knows where he is, but it cannot get at him: nothing to stop working for. */
    private static void zombieBehindAWall() {
        BlockPos feet = arena();
        fill(feet.offset(-8, 0, -4), feet.offset(8, 5, 30), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 1, -2), feet.offset(1, 3, 2), AIR);
        fill(feet.offset(4, 1, 0), feet.offset(6, 3, 2), AIR);
        ServerPlayer owner = player(feet.offset(0, 1, -1), "digger");
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY() + 1, feet.getZ() + 1.5D);
        Mob zombie = enemy(EntityType.ZOMBIE, feet.offset(5, 1, 1));
        Actions.perform(companion, owner, Action.PROSPECT);
        int[] distracted = {0};
        CASES.add(new Case("a zombie behind a wall does not keep him from working", 700, () -> {
            zombie.setTarget(companion);
            distracted[0] += companion.getTarget() == zombie && !companion.getSensing().hasLineOfSight(zombie) ? 1 : 0;
            if (distracted[0] > 100) {
                throw new IllegalStateException("distracted: " + describe(companion));
            }
            return time > 600;
        }, () -> describe(companion)));
    }

    /** With nothing but a sword. */
    private static void creeperAlone() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet.offset(0, 0, -20), "bystander");
        CompanionEntity companion = hire(owner);
        companion.setPos(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
        companion.setOrder(Order.STAY);
        Mob creeper = enemy(EntityType.CREEPER, feet.offset(0, 0, 5));
        creeper.setTarget(companion);
        float[] worst = {companion.getHealth()};
        CASES.add(new Case("does not let a creeper blow him up", 1200, () -> {
            worst[0] = Math.min(worst[0], companion.getHealth());
            if (worst[0] < 14.0F) {
                throw new IllegalStateException("badly hurt: " + worst[0] + " " + describe(companion));
            }
            return !creeper.isAlive() && time > 40;
        }, () -> describe(companion) + " creeper " + creeper.blockPosition().toShortString() + " " + creeper.getHealth()));
    }

    /** No memory of the way at all, and rock all around. */
    private static void diggingHome(boolean tools) {
        BlockPos feet = arena();
        fill(feet.offset(-12, 0, -8), feet.offset(12, 12, 40), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-1, 1, 30), feet.offset(1, 3, 33), Blocks.AIR.defaultBlockState());
        BlockPos home = feet.offset(0, 13, 0);
        ServerPlayer owner = player(feet.offset(0, 1, 32), tools ? "buried" : "stranded");
        CompanionEntity companion = hire(owner);
        if (!tools) {
            takePickaxes(companion);
        }
        companion.setHome(home);
        companion.teleportTo(owner.getX(), owner.getY(), owner.getZ() - 1.0D);
        Shadow shadow = new Shadow(companion, owner);
        Actions.perform(companion, owner, Action.LEAD_HOME);
        CASES.add(new Case(tools ? "dig a way home" : "dig a way home without a pickaxe", 3000, () -> {
            shadow.step();
            return companion.order() == Order.FOLLOW && companion.distanceToSqr(net.minecraft.world.phys.Vec3.atCenterOf(home)) < 40.0D;
        }, () -> describe(companion) + " owner=" + owner.blockPosition().toShortString()));
    }

    /** A companion saved by an earlier version, which knew nothing about the trail or the owner's things. */
    private static void olderSave() {
        BlockPos feet = arena();
        CompanionEntity companion = hire(player(feet, "veteran"));
        companion.setHome(feet);
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 5));
        net.minecraft.nbt.CompoundTag tag = companion.saveWithoutId(new net.minecraft.nbt.CompoundTag());
        check("saves the new things", tag.contains("Trail") && tag.contains("OwnersThings"));
        tag.remove("Trail");
        tag.remove("OwnersThings");
        companion.storage().clearContent();
        companion.load(tag);
        check("loads a companion from an older version", count(companion, Items.DIAMOND) == 5 && feet.equals(companion.homeHere())
                && feet.equals(companion.syncedHome()) && companion.trail().here().isEmpty() && companion.order() == Order.FOLLOW);
    }

    private static void savingLoot() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "unlucky");
        CompanionEntity companion = hire(owner);
        CASES.add(new Case("save the things of the dead owner", 600, () -> {
            if (time == 60) {
                CommonEvents.onDeath(owner, level.damageSources().generic());
                for (Item item : List.of(Items.DIAMOND_PICKAXE, Items.EMERALD, Items.IRON_CHESTPLATE)) {
                    level.addFreshEntity(new ItemEntity(level, feet.getX() + 3.0D + owner.getRandom().nextInt(4), feet.getY(), feet.getZ() + 2.5D, new ItemStack(item)));
                }
                owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() - 30.0D);
            }
            return time > 100 && owner.getInventory().countItem(Items.DIAMOND_PICKAXE) == 1 && owner.getInventory().countItem(Items.EMERALD) == 1
                    && owner.getInventory().countItem(Items.IRON_CHESTPLATE) == 1 && companion.getItemBySlot(net.minecraft.world.entity.EquipmentSlot.CHEST).isEmpty();
        }, () -> describe(companion) + " spot=" + companion.lootSpot()));
    }

    private static void directions() {
        BlockPos feet = arena();
        ServerPlayer owner = player(feet, "compass"); // looks south
        CompanionEntity companion = hire(owner);
        String left = companion.where(feet.offset(12, 0, 0)).toString();
        String behind = companion.where(feet.offset(0, -9, -20)).toString();
        check("tells left from right", left.contains("side.left") && behind.contains("where.down") && behind.contains("side.behind'")
                && companion.where(feet.offset(-9, 0, 9)).toString().contains("side.ahead_right"));
        check("phrase find ore", ChatEar.understand("иди найди руду") == Action.PROSPECT && ChatEar.understand("Патрик, давай разделимся") == Action.PROSPECT
                && ChatEar.understand("ищи алмазы") == Action.DIAMONDS && ChatEar.understand("копай алмазы") == Action.DIAMONDS && ChatEar.understand("копай") == Action.MINE);
        check("phrase lead home", ChatEar.understand("Патрик, веди домой!") == Action.LEAD_HOME && ChatEar.understand("неси домой") == Action.DEPOSIT
                && ChatEar.understand("мы заблудились") == Action.LEAD_HOME && ChatEar.understand("дом здесь") == Action.SET_HOME && ChatEar.understand("построй дом") == Action.BUILD_HOUSE);
    }

    /** Remembers the longest single-tick move, which gives a teleport away. */
    private static final class Track {
        final CompanionEntity companion;
        net.minecraft.world.phys.Vec3 last;
        double jump;
        boolean swam;
        double lowest = 999;
        int hops;

        Track(CompanionEntity companion) {
            this.companion = companion;
        }

        boolean follow() {
            jump = last == null ? 0.0D : Math.max(jump, companion.position().distanceTo(last));
            hops += !companion.onGround() && companion.isSprinting() && !companion.isInWater() ? 1 : 0;
            last = companion.position();
            swam |= companion.getPose() == net.minecraft.world.entity.Pose.SWIMMING;
            lowest = Math.min(lowest, last.y);
            return jump < 1.5D;
        }

        String state(ServerPlayer owner) {
            return describe(companion) + " far=" + companion.distanceTo(owner) + " jump=" + jump + " swam=" + swam + " lowest=" + lowest + " hops=" + hops
                    + " y=" + companion.getY() + " pose=" + companion.getPose() + " motion=" + companion.getDeltaMovement();
        }
    }

    /** A follower on top of a block of stone, so that chasms and pools can be cut into it. */
    private static void follow(String name, int seconds, BlockPos start, BlockPos goal, java.util.function.Consumer<CompanionEntity> setup,
                               java.util.function.BiPredicate<Track, ServerPlayer> done) {
        ServerPlayer owner = player(goal, name.replace(' ', '_'));
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.teleportTo(start.getX() + 0.5D, start.getY(), start.getZ() + 0.5D);
        setup.accept(companion);
        Track track = new Track(companion);
        CASES.add(new Case(name, 30 + seconds * 20, () -> {
            if (!track.follow()) {
                throw new IllegalStateException("teleported: " + track.state(owner));
            }
            trace(name, companion);
            boolean ok = time > 40 && done.test(track, owner);
            if (ok) {
                Naparnik.LOG.info("SELFTEST {} took {} ticks, {}", name, time - 30, track.state(owner));
            }
            return ok;
        }, () -> track.state(owner)));
    }

    private static void swimming() {
        BlockPos feet = arena();
        fill(feet.offset(-12, 0, 0), feet.offset(12, 7, 40), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-11, 1, 6), feet.offset(11, 7, 34), Blocks.WATER.defaultBlockState());
        follow("swim across a lake", 7, feet.offset(0, 8, 3), feet.offset(0, 8, 37), c -> {
        }, (track, owner) -> track.swam && !track.companion.getMainHandItem().is(Items.STONE_PICKAXE) && track.companion.distanceTo(owner) < 5.0F && track.companion.onGround()
                && track.companion.getPose() == net.minecraft.world.entity.Pose.STANDING);

        feet = arena(); // a quay three blocks high right in front of him, steps only at the side
        fill(feet.offset(-12, 0, 0), feet.offset(12, 7, 40), Blocks.OAK_PLANKS.defaultBlockState());
        fill(feet.offset(-11, 1, 6), feet.offset(11, 7, 34), Blocks.WATER.defaultBlockState());
        fill(feet.offset(-12, 8, 35), feet.offset(12, 10, 40), Blocks.OAK_PLANKS.defaultBlockState());
        for (int i = 0; i < 3; i++) {
            fill(feet.offset(9, 8 + i, 35 + i), feet.offset(12, 10, 35 + i), Blocks.AIR.defaultBlockState());
        }
        follow("swim to the steps of a quay", 40, feet.offset(0, 8, 3), feet.offset(0, 11, 36), c -> {
        }, (track, owner) -> track.companion.distanceTo(owner) < 5.0F && track.companion.onGround());

        feet = arena();
        fill(feet.offset(-12, 0, 0), feet.offset(12, 7, 40), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-11, 1, 6), feet.offset(11, 7, 34), Blocks.WATER.defaultBlockState());
        double surface = feet.getY() + 8.0D;
        boolean[] dived = {false};
        follow("dive after the owner and come up for air", 60, feet.offset(0, 8, 3), feet.offset(0, 2, 22), c -> {
        }, (track, owner) -> {
            dived[0] |= track.lowest < surface - 4.0D && track.companion.distanceTo(owner) < 5.0F;
            return dived[0] && track.companion.getHealth() == track.companion.getMaxHealth() && track.companion.getY() > surface - 1.8D && time > 300;
        });
    }

    /** A solid block with a hole for water in it: the ways a companion can get trapped. */
    /** Places from real worlds where he got into trouble, cut out by tools and rebuilt here. He starts in the middle. */
    private static BlockPos scene(String name) {
        BlockPos feet = arena();
        try (var in = SelfTest.class.getResourceAsStream("/scenes/" + name + ".txt")) {
            String[] parts = new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).split("\n\n");
            String[] lines = parts[0].split("\n");
            String[] size = lines[0].split(" ");
            int r = Integer.parseInt(size[0]);
            int height = Integer.parseInt(size[1]) + Integer.parseInt(size[2]) + 1;
            BlockState[] palette = new BlockState[lines.length - 1];
            for (int i = 0; i < palette.length; i++) {
                try {
                    palette[i] = net.minecraft.commands.arguments.blocks.BlockStateParser.parseForBlock(level.holderLookup(net.minecraft.core.registries.Registries.BLOCK), lines[i + 1], false).blockState();
                } catch (com.mojang.brigadier.exceptions.CommandSyntaxException e) {
                    palette[i] = AIR; // another version, another name
                }
            }
            fill(feet.offset(-r - 1, 0, -r - 1), feet.offset(r + 1, height + 1, r + 1), Blocks.STONE.defaultBlockState());
            int i = 0;
            for (String run : parts[1].trim().split(" ")) {
                String[] pair = run.split("x");
                for (int n = Integer.parseInt(pair[1]); n > 0; n--, i++) {
                    int side = 2 * r + 1;
                    level.setBlock(feet.offset(i % side - r, 1 + i / side / side, i / side % side - r), palette[Integer.parseInt(pair[0])], Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
                }
            }
            return feet.above(1 + Integer.parseInt(size[1]));
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void scenes() {
        int copy = 0;
        for (String name : System.getenv().getOrDefault("SCENES", "pond_in_a_cave,flooded_pocket,flooded_shaft,aquifer,waterfall,diamond_in_a_cliff").split(",")) {
            boolean diamond = name.startsWith("diamond");
            for (String task : (diamond ? "climb" : System.getenv().getOrDefault("TASKS", "stay,follow,work")).split(",")) {
                String label = name + ":" + task + (System.getenv("TASKS") == null ? "" : " " + copy);
                BlockPos start = scene(name);
                ServerPlayer owner = player(start.offset(6, 10, 6), name.substring(name.length() - 6) + "_" + task + copy++);
                owner.setOnGround(true);
                CompanionEntity companion = hire(owner);
                companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
                double off = System.getenv("TASKS") == null ? 0.0D : (copy % 8) * 0.12D - 0.6D;
                companion.teleportTo(start.getX() + 0.5D + (diamond ? off : 0.0D), start.getY(), start.getZ() + 0.5D);
                Actions.perform(companion, owner, task.equals("stay") || diamond ? Action.STAY : task.equals("work") ? Action.DIAMONDS : Action.FOLLOW);
                int[] dry = {0};
                float[] lowest = {99.0F};
                CASES.add(new Case(label, 30 + (task.equals("stay") ? 1300 : 2400), () -> {
                    dbg(label, companion);
                    lowest[0] = Math.min(lowest[0], companion.getHealth());
                    if (lowest[0] < companion.getMaxHealth() - 4.0F) {
                        throw new IllegalStateException(name + " " + task + " hurt: " + describe(companion));
                    }
                    dry[0] = companion.isInWater() ? 0 : dry[0] + 1;
                    if (diamond) {
                        Vec3 goal = Vec3.atBottomCenterOf(start.offset(2, 6, 0));
                        companion.makeWay(goal);
                        return companion.position().distanceTo(goal) < 3.5D;
                    }
                    return switch (task) {
                        case "stay" -> time > 1200;
                        case "follow" -> companion.distanceTo(owner) < 5.0F && companion.onGround();
                        default -> time > 600 && dry[0] > 300;
                    };
                }, () -> describe(companion)));
            }
        }
    }

    private static BlockPos basin(BlockState rock) {
        BlockPos feet = arena();
        fill(feet.offset(-12, 0, -4), feet.offset(12, 11, 30), rock);
        return feet;
    }

    private static final BlockState WATER = Blocks.WATER.defaultBlockState();
    private static final BlockState AIR = Blocks.AIR.defaultBlockState();

    private static boolean isBack(Track track, ServerPlayer owner) {
        return track.companion.distanceTo(owner) < 5.5F && track.companion.onGround() && !track.companion.isInWater()
                && track.companion.getHealth() == track.companion.getMaxHealth();
    }

    private static void waterTraps() {
        BlockState stone = Blocks.STONE.defaultBlockState();
        BlockState planks = Blocks.OAK_PLANKS.defaultBlockState();

        BlockPos feet = basin(stone); // the water is five blocks below the edge
        fill(feet.offset(-4, 3, 8), feet.offset(4, 11, 16), AIR);
        fill(feet.offset(-4, 3, 8), feet.offset(4, 6, 16), WATER);
        follow("cut steps out of a deep pool", 45, feet.offset(0, 6, 12), feet.offset(0, 12, 19), c -> {
        }, SelfTest::isBack);

        feet = basin(planks); // nothing he may break, but rubble in his bag
        fill(feet.offset(-4, 5, 8), feet.offset(4, 11, 16), AIR);
        fill(feet.offset(-4, 5, 8), feet.offset(4, 8, 16), WATER);
        follow("build steps out of a walled pool", 45, feet.offset(0, 8, 12), feet.offset(0, 12, 19),
                c -> c.stash(new ItemStack(Items.COBBLESTONE, 40)), SelfTest::isBack);

        feet = basin(planks); // the owner is behind the wall, the only stairs are at the far end
        fill(feet.offset(-8, 5, 4), feet.offset(8, 11, 24), AIR);
        fill(feet.offset(-8, 5, 4), feet.offset(8, 8, 24), WATER);
        fill(feet.offset(-8, 5, 14), feet.offset(5, 11, 14), planks);
        for (int i = 0; i < 4; i++) {
            fill(feet.offset(-8, 8, 4 + i), feet.offset(-7, 11 - i, 4 + i), planks);
        }
        follow("swim round to the only stairs", 45, feet.offset(-4, 8, 20), feet.offset(-4, 12, 27), c -> {
        }, SelfTest::isBack);

        feet = basin(planks); // a flooded chamber, out through a narrow tunnel under water
        fill(feet.offset(-3, 3, 4), feet.offset(3, 6, 9), WATER);
        fill(feet.offset(2, 3, 10), feet.offset(2, 3, 15), WATER);
        fill(feet.offset(-4, 3, 16), feet.offset(4, 11, 22), WATER);
        follow("dive through a flooded tunnel", 30, feet.offset(-2, 5, 6), feet.offset(0, 12, 25), c -> {
        }, SelfTest::isBack);

        feet = basin(stone); // under the ice
        fill(feet.offset(-10, 6, 0), feet.offset(10, 10, 20), WATER);
        fill(feet.offset(-10, 11, 0), feet.offset(10, 11, 20), Blocks.ICE.defaultBlockState());
        follow("break through the ice", 30, feet.offset(0, 8, 10), feet.offset(0, 12, 23), c -> {
        }, SelfTest::isBack);

        feet = basin(stone); // a narrow shaft
        fill(feet.offset(0, 2, 10), feet.offset(0, 11, 10), AIR);
        fill(feet.offset(0, 2, 10), feet.offset(0, 4, 10), WATER);
        follow("get out of a flooded shaft", 60, feet.offset(0, 3, 10), feet.offset(2, 12, 13), c -> {
        }, SelfTest::isBack);

        feet = basin(stone); // a stream that carries him against the bank
        fill(feet.offset(-10, 10, 8), feet.offset(10, 11, 13), AIR);
        fill(feet.offset(-10, 9, 8), feet.offset(10, 9, 13), AIR);
        level.setBlock(feet.offset(-10, 9, 8), WATER, 3);
        level.setBlock(feet.offset(-10, 9, 10), WATER, 3);
        level.setBlock(feet.offset(-10, 9, 12), WATER, 3);
        follow("leave a stream between high banks", 40, feet.offset(-6, 9, 10), feet.offset(0, 12, 18), c -> {
        }, SelfTest::isBack);

        feet = basin(planks); // both of them in the water, a wall between them
        fill(feet.offset(-8, 5, 4), feet.offset(8, 11, 24), WATER);
        fill(feet.offset(-8, 5, 14), feet.offset(5, 11, 14), planks);
        fill(feet.offset(-8, 12, 14), feet.offset(5, 13, 14), planks);
        follow("swim round a wall to the owner", 25, feet.offset(-5, 11, 9), feet.offset(-5, 11, 19), c -> {
        }, (track, owner) -> track.companion.distanceTo(owner) < 5.0F);

        feet = basin(stone); // sent to work, not following
        fill(feet.offset(-3, 6, 8), feet.offset(3, 11, 14), AIR);
        fill(feet.offset(-3, 6, 8), feet.offset(3, 8, 14), WATER);
        fill(feet.offset(0, 11, 20), feet.offset(0, 11, 20), Blocks.DIRT.defaultBlockState());
        fill(feet.offset(-2, 15, 18), feet.offset(2, 16, 22), Blocks.OAK_LEAVES.defaultBlockState());
        fill(feet.offset(0, 12, 20), feet.offset(0, 16, 20), Blocks.OAK_LOG.defaultBlockState());
        follow("get out of the water to work", 70, feet.offset(0, 8, 11), feet.offset(-8, 12, 20),
                c -> c.setOrder(dev.naparnik.entity.Order.CHOP), (track, owner) -> dbg("WOOD", track.companion) && !track.companion.isInWater() && count(track.companion, Items.OAK_LOG) >= 4);

        // The river bank from the owner's photo: shallow water, sand, grass one block higher, the owner a few steps away.
        for (int depth = 1; depth <= 3; depth++) {
            for (int corner = 0; corner < 3; corner++) {
                feet = basin(Blocks.SAND.defaultBlockState());
                fill(feet.offset(-12, 11 - depth, 0), feet.offset(12, 10, 12), WATER);
                fill(feet.offset(-12, 11, 0), feet.offset(12, 11, 14), AIR);
                fill(feet.offset(-12, 11, 15), feet.offset(12, 11, 30), Blocks.GRASS_BLOCK.defaultBlockState());
                if (corner > 0) { // a nook in the bank, he comes at it at an angle
                    fill(feet.offset(-12, 10, 11), feet.offset(-1, 10, 12), Blocks.SAND.defaultBlockState());
                    fill(feet.offset(1, 10, 12), feet.offset(12, 10, 12), Blocks.SAND.defaultBlockState());
                }
                int side = corner == 2 ? 4 : 0;
                follow("walk out of the river " + depth + " deep" + (corner == 0 ? "" : ", nook " + corner), 8, feet.offset(0, 11 - depth, 11),
                        feet.offset(side, corner == 1 ? 11 : 12, corner == 1 ? 14 : 16), c -> {
                        }, (track, owner) -> isBack(track, owner) && track.companion.distanceTo(owner) < 4.5F);
            }
        }

        // Nothing to break, nothing to build with: the only case where he may be moved.
        feet = basin(planks);
        fill(feet.offset(-4, 5, 8), feet.offset(4, 11, 16), AIR);
        fill(feet.offset(-4, 5, 8), feet.offset(4, 8, 16), WATER);
        ServerPlayer owner = player(feet.offset(0, 12, 19), "helper");
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY() + 8, feet.getZ() + 12.5D);
        CASES.add(new Case("is not left behind in a walled pool", 900, () -> time > 60 && companion.distanceTo(owner) < 6.0F && companion.onGround()
                && !companion.isInWater(), () -> describe(companion) + " far=" + companion.distanceTo(owner)));
    }

    /** A two-storey house of planks. Ladder against the north wall, hole in the ceiling above it. */
    private static BlockPos house(int height, boolean trapdoor) {
        BlockPos feet = arena();
        BlockState planks = Blocks.OAK_PLANKS.defaultBlockState();
        fill(feet.offset(-5, 0, 0), feet.offset(5, 2 * height + 2, 10), planks);
        fill(feet.offset(-4, 1, 1), feet.offset(4, height, 9), AIR);
        fill(feet.offset(-4, height + 2, 1), feet.offset(4, 2 * height + 1, 9), AIR);
        BlockState ladder = Blocks.LADDER.defaultBlockState().setValue(net.minecraft.world.level.block.LadderBlock.FACING, net.minecraft.core.Direction.SOUTH);
        fill(feet.offset(2, 1, 1), feet.offset(2, trapdoor ? height : height + 1, 1), ladder);
        if (trapdoor) {
            level.setBlock(feet.offset(2, height + 1, 1), Blocks.OAK_TRAPDOOR.defaultBlockState()
                    .setValue(net.minecraft.world.level.block.TrapDoorBlock.HALF, net.minecraft.world.level.block.state.properties.Half.TOP), 2);
        }
        return feet;
    }

    private static void ladders() {
        java.util.function.BiPredicate<Track, ServerPlayer> there = (track, owner) -> track.companion.onGround() && Math.abs(track.companion.getY() - owner.getY()) < 0.6D
                && track.companion.distanceTo(owner) < 6.0F && track.companion.getHealth() == track.companion.getMaxHealth()
                && count(track.companion, Items.OAK_PLANKS) == 0 && track.companion.level().getBlockState(track.companion.blockPosition().below()).is(Blocks.OAK_PLANKS);
        for (int height : new int[]{3, 7}) {
            BlockPos feet = house(height, false);
            follow("climb a ladder " + height + " high", 15, feet.offset(-3, 1, 7), feet.offset(-3, height + 2, 7), c -> {
            }, there);
            feet = house(height, false);
            follow("climb down a ladder " + height + " high", 15, feet.offset(-3, height + 2, 7), feet.offset(-3, 1, 7), c -> {
            }, there);
        }
        BlockPos feet = house(4, true);
        BlockPos hatch = feet.offset(2, 5, 1);
        follow("climb through a trapdoor", 15, feet.offset(-3, 1, 7), feet.offset(-3, 6, 7), c -> {
        }, (track, owner) -> there.test(track, owner) && !level.getBlockState(hatch).getValue(net.minecraft.world.level.block.TrapDoorBlock.OPEN));
        BlockPos second = house(4, true);
        follow("climb down through a trapdoor", 15, second.offset(-3, 6, 7), second.offset(-3, 1, 7), c -> {
        }, (track, owner) -> there.test(track, owner) && !level.getBlockState(second.offset(2, 5, 1)).getValue(net.minecraft.world.level.block.TrapDoorBlock.OPEN));

        feet = arena(); // up the outside of a tower, and the owner is in a hurry
        fill(feet.offset(0, 0, 10), feet.offset(6, 14, 16), Blocks.OAK_PLANKS.defaultBlockState());
        fill(feet.offset(3, 0, 9), feet.offset(3, 14, 9), Blocks.LADDER.defaultBlockState()
                .setValue(net.minecraft.world.level.block.LadderBlock.FACING, net.minecraft.core.Direction.NORTH));
        follow("climb a tower", 25, feet.offset(-6, 0, 0), feet.offset(4, 15, 14), c -> {
        }, there);

        feet = arena(); // a mine shaft with a ladder
        fill(feet.offset(-6, 0, 0), feet.offset(6, 11, 14), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-4, 1, 3), feet.offset(4, 3, 9), AIR);
        fill(feet.offset(0, 4, 4), feet.offset(0, 11, 4), AIR);
        fill(feet.offset(0, 1, 4), feet.offset(0, 11, 4), Blocks.LADDER.defaultBlockState()
                .setValue(net.minecraft.world.level.block.LadderBlock.FACING, net.minecraft.core.Direction.SOUTH));
        fill(feet.offset(0, 1, 3), feet.offset(0, 3, 3), Blocks.STONE.defaultBlockState());
        follow("climb out of a mine", 20, feet.offset(-3, 1, 7), feet.offset(3, 12, 9), c -> {
        }, (track, owner) -> isBack(track, owner) && count(track.companion, Items.COBBLESTONE) == 0);

        feet = arena(); // ordinary stairs
        fill(feet.offset(-4, 0, 0), feet.offset(4, 0, 14), Blocks.OAK_PLANKS.defaultBlockState());
        for (int i = 0; i < 6; i++) {
            fill(feet.offset(-1, 1 + i, 3 + i), feet.offset(1, 1 + i, 3 + i), Blocks.OAK_STAIRS.defaultBlockState()
                    .setValue(net.minecraft.world.level.block.StairBlock.FACING, net.minecraft.core.Direction.SOUTH));
        }
        fill(feet.offset(-4, 6, 9), feet.offset(4, 6, 14), Blocks.OAK_PLANKS.defaultBlockState());
        follow("walk up stairs", 10, feet.offset(0, 1, 0), feet.offset(2, 7, 13), c -> {
        }, there);
    }

    /** The owner leaves for another dimension while he is in the water. */
    private static void leftAlone() {
        BlockPos feet = arena();
        fill(feet.offset(-5, 0, -5), feet.offset(5, 4, 5), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-4, 1, -4), feet.offset(4, 4, 4), Blocks.WATER.defaultBlockState());
        ServerPlayer owner = player(feet.offset(0, 5, -5), "leaver");
        CompanionEntity companion = hire(owner);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY() + 4, feet.getZ() + 0.5D);
        CASES.add(new Case("stay afloat when the owner is gone", 700, () -> {
            if (time == 34) {
                level.players().remove(owner);
            }
            return time > 600 && companion.isAlive() && companion.getHealth() == companion.getMaxHealth() && companion.owner() == null;
        }, () -> describe(companion) + " owner=" + companion.owner()));
    }

    private static void keepingUp() {
        BlockPos feet = arena();
        follow("run after the owner", 9, feet.offset(0, 0, 0), feet.offset(0, 0, 44), c -> {
        }, (track, owner) -> track.companion.distanceTo(owner) < 5.0F && track.hops > 10);

        feet = arena();
        fill(feet.offset(-10, 0, 0), feet.offset(10, 9, 30), Blocks.STONE.defaultBlockState());
        fill(feet.offset(-10, 0, 10), feet.offset(10, 9, 15), Blocks.AIR.defaultBlockState());
        fill(feet.offset(-10, 0, 10), feet.offset(10, 0, 15), Blocks.LAVA.defaultBlockState());
        fill(feet.offset(-11, 0, 9), feet.offset(-11, 1, 16), Blocks.STONE.defaultBlockState());
        fill(feet.offset(11, 0, 9), feet.offset(11, 1, 16), Blocks.STONE.defaultBlockState());
        follow("bridge a chasm", 40, feet.offset(0, 10, 4), feet.offset(0, 10, 22), c -> c.storage().addItem(new ItemStack(Items.COBBLESTONE, 32)),
                (track, owner) -> track.companion.distanceTo(owner) < 5.0F);

        feet = arena();
        fill(feet.offset(-6, 0, -6), feet.offset(6, 6, 20), Blocks.STONE.defaultBlockState());
        fill(feet, feet.above(), Blocks.AIR.defaultBlockState());
        fill(feet.offset(0, 0, 9), feet.offset(1, 2, 12), Blocks.AIR.defaultBlockState());
        follow("dig himself out", 50, feet, feet.offset(0, 0, 11), c -> {
        }, (track, owner) -> track.companion.distanceTo(owner) < 5.0F && track.companion.hasLineOfSight(owner));

        feet = arena();
        fill(feet.offset(8, 0, 8), feet.offset(8, 6, 8), Blocks.OBSIDIAN.defaultBlockState());
        follow("climb up to the owner", 50, feet, feet.offset(8, 7, 8), c -> c.storage().addItem(new ItemStack(Items.DIRT, 32)),
                (track, owner) -> track.companion.distanceTo(owner) < 4.0F);
    }

    private static void weaponInHand() {
        BlockPos feet = arena();
        CompanionEntity gunner = hire(player(feet, "gunner"));
        String glock = GunRange.GUNS.get(0);
        gunner.storage().addItem(GunRange.gun(glock));
        gunner.storage().addItem(GunRange.ammo(glock));
        CASES.add(new Case("carry a gun in his hand", 120, () -> dev.naparnik.entity.GunBridge.isGun(gunner.getMainHandItem()), () -> describe(gunner)));

        BlockPos other = arena();
        CompanionEntity worker = hire(player(other, "worker"));
        level.setBlock(other.offset(3, 0, 3), Blocks.COAL_ORE.defaultBlockState(), 2);
        CommonEvents.onBlockBroken((ServerPlayer) worker.owner(), Blocks.COAL_ORE.defaultBlockState());
        boolean[] dug = {false};
        CASES.add(new Case("pickaxe for work, sword afterwards", 500, () -> {
            dug[0] |= worker.getMainHandItem().is(Items.STONE_PICKAXE);
            return dug[0] && count(worker, Items.COAL) > 0 && worker.getMainHandItem().is(Items.STONE_SWORD);
        }, () -> describe(worker) + " dug=" + dug[0]));
    }

    private static void phrases() {
        check("phrase dig", ChatEar.understand("Патрик, копай!") == Action.MINE);
        check("phrase diamonds", ChatEar.understand("копай алмазы") == Action.DIAMONDS);
        check("phrase chop", ChatEar.understand("руби деревья") == Action.CHOP);
        check("phrase house", ChatEar.understand("построй дом") == Action.BUILD_HOUSE);
        check("phrase tower", ChatEar.understand("Построй башню") == Action.BUILD_TOWER);
        check("phrase bridge", ChatEar.understand("построй мост") == Action.BUILD_BRIDGE);
        check("phrase home", ChatEar.understand("Дом здесь") == Action.SET_HOME);
        check("phrase follow", ChatEar.understand("пошли за мной") == Action.FOLLOW);
        check("phrase come", ChatEar.understand("иди ко мне") == Action.CALL);
        check("phrase hunt", ChatEar.understand("охоться") == Action.HUNT);
        check("phrase stay", ChatEar.understand("стой тут") == Action.STAY);
        check("speech matches the language file", java.util.Arrays.stream(dev.naparnik.entity.Voice.values()).allMatch(v -> Naparnik.voices.get(v).get() != null));
        check("phrase nothing", ChatEar.understand("я нашёл алмазы") == null);
    }

    /** A hill of stone with ores inside and one lava pocket right in the way. */
    private static void mining() {
        BlockPos feet = arena();
        fill(feet.offset(-12, 0, 3), feet.offset(12, 8, 40), Blocks.STONE.defaultBlockState());
        level.setBlock(feet.offset(1, 1, 12), Blocks.IRON_ORE.defaultBlockState(), 2);
        level.setBlock(feet.offset(2, 2, 12), Blocks.IRON_ORE.defaultBlockState(), 2);
        BlockPos hidden = feet.offset(-3, 1, 14);
        level.setBlock(hidden, Blocks.DIAMOND_ORE.defaultBlockState(), 2);
        level.setBlock(feet.offset(-1, 1, 15), Blocks.COAL_ORE.defaultBlockState(), 2);
        level.setBlock(feet.offset(1, 0, 20), Blocks.LAVA.defaultBlockState(), 2);
        ServerPlayer player = player(feet, "miner");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 2.5D);
        Actions.perform(companion, player, Action.MINE);
        boolean[] called = {false};
        java.util.Set<String> calls = new java.util.LinkedHashSet<>();
        CASES.add(new Case("shout about iron while mining, not about daylight", 1500, () -> {
            dev.naparnik.entity.Scout.Find find = companion.scout().last();
            if (find != null) {
                calls.add(time + " " + find.kind());
            }
            if (!called[0] && find != null && find.kind() == dev.naparnik.entity.Scout.Kind.CAVE) {
                throw new IllegalStateException("took the open sky for a cave");
            }
            called[0] |= companion.isShouting() && find != null && find.kind() == dev.naparnik.entity.Scout.Kind.ORE;
            return called[0] && count(companion, Items.RAW_IRON) == 2;
        }, () -> describe(companion) + " calls=" + calls));
        CASES.add(new Case("mine a tunnel with ores, torches and lava", 2600, () -> companion.anchor().getZ() - feet.getZ() > 26
                && count(companion, Items.RAW_IRON) == 2 && level.getBlockState(hidden).is(Blocks.DIAMOND_ORE) && count(companion, Items.COAL) >= 1 && count(companion, Items.COBBLESTONE) > 20
                && level.getBlockStates(new net.minecraft.world.phys.AABB(feet).inflate(6, 3, 30)).anyMatch(s -> s.is(Blocks.TORCH))
                && !companion.isDowned(), () -> describe(companion)));
    }

    /** Stairs down until the bedrock of the flat world makes him give up. */
    private static void stairs() {
        BlockPos feet = arena();
        fill(feet.offset(-10, -1, -10), feet.offset(20, 24, 40), Blocks.STONE.defaultBlockState());
        BlockPos top = feet.above(25);
        ServerPlayer player = player(top, "digger");
        CompanionEntity companion = hire(player);
        companion.teleportTo(top.getX() + 0.5D, top.getY(), top.getZ() + 1.5D);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE)); // without one he looks for iron first
        Actions.perform(companion, player, Action.DIAMONDS);
        CASES.add(new Case("dig stairs down", 2400, () -> dbg("STAIRS", companion) && companion.getY() < top.getY() - 14 && !companion.isDowned(), () -> describe(companion)));
    }

    private static void chopping() {
        BlockPos feet = arena();
        tree(feet.offset(5, 0, 5));
        tree(feet.offset(-6, 0, 7));
        BlockPos cabin = feet.offset(10, 0, -4);
        fill(cabin, cabin.offset(3, 3, 0), Blocks.OAK_LOG.defaultBlockState());
        ServerPlayer player = player(feet, "lumberjack");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.OAK_SAPLING, 2));
        Actions.perform(companion, player, Action.CHOP);
        CASES.add(new Case("chop and replant, keep the log cabin", 1600, () -> companion.order() == Order.FOLLOW
                && count(companion, Items.OAK_LOG) == 4 && player.getInventory().countItem(Items.OAK_LOG) >= 6 && level.getBlockState(feet.offset(5, 0, 5)).is(BlockTags.SAPLINGS)
                && level.getBlockState(cabin).is(Blocks.OAK_LOG) && level.getBlockState(cabin.offset(3, 3, 0)).is(Blocks.OAK_LOG),
                () -> describe(companion)));
    }

    private static void farming() {
        BlockPos feet = arena();
        BlockPos field = feet.offset(3, 0, 3);
        for (int x = 0; x < 4; x++) {
            for (int z = 0; z < 4; z++) {
                level.setBlock(field.offset(x, -1, z), Blocks.FARMLAND.defaultBlockState(), 2);
                level.setBlock(field.offset(x, 0, z), ((CropBlock) Blocks.WHEAT).getStateForAge(7), 2);
            }
        }
        level.setBlock(feet.offset(0, 0, 6), Blocks.SEA_LANTERN.defaultBlockState(), 2);
        ServerPlayer player = player(feet, "farmer");
        CompanionEntity companion = hire(player);
        Actions.perform(companion, player, Action.FARM);
        CASES.add(new Case("harvest and sow again", 1200, () -> {
            int young = 0;
            for (int x = 0; x < 4; x++) {
                for (int z = 0; z < 4; z++) {
                    BlockState state = level.getBlockState(field.offset(x, 0, z));
                    young += state.is(Blocks.WHEAT) && !((CropBlock) Blocks.WHEAT).isMaxAge(state) ? 1 : 0;
                }
            }
            return young >= 15 && count(companion, Items.WHEAT) >= 15 && companion.order() == Order.FARM;
        }, () -> describe(companion)));
    }

    /** Starts with too little wood on purpose: he has to fetch the rest from the chest and the trees. */
    private static void building(Action action, String name, int deadline) {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, name);
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.OAK_LOG, 40));
        companion.storage().addItem(new ItemStack(Items.GLASS_PANE, 16));
        BlockPos chest = feet.offset(-9, 0, -5);
        level.setBlock(chest, Blocks.CHEST.defaultBlockState(), 3);
        ((ChestBlockEntity) level.getBlockEntity(chest)).setItem(0, new ItemStack(Items.OAK_LOG, 64));
        companion.setHome(chest.north());
        for (int i = 0; i < 4; i++) {
            tree(feet.offset(-12 + i * 7, 0, -12));
        }
        Actions.perform(companion, player, action);
        List<dev.naparnik.job.Blueprint.Step> steps = companion.blueprint().steps();
        CASES.add(new Case("build a " + name, deadline, () -> companion.order() == Order.FOLLOW && missing(steps).isEmpty()
                && steps.stream().filter(s -> s.part() == dev.naparnik.job.Blueprint.Part.DOOR_LOWER || s.part() == dev.naparnik.job.Blueprint.Part.LADDER)
                .allMatch(s -> !level.getBlockState(s.pos()).isAir()),
                () -> describe(companion) + " missing " + missing(steps)));
    }

    /** Not nearly enough blocks, and the next trees are a good way off. */
    private static void houseFromAfar() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "settler");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.OAK_LOG, 20));
        companion.storage().addItem(new ItemStack(Items.GLASS_PANE, 16));
        for (int i = 0; i < 12; i++) {
            tree(feet.offset(32 + i % 2 * 8, 0, -20 + i / 2 * 8));
        }
        Actions.perform(companion, player, Action.BUILD_HOUSE);
        List<dev.naparnik.job.Blueprint.Step> steps = companion.blueprint().steps();
        CASES.add(new Case("build a house with wood from afar", 4800, () -> companion.order() == Order.FOLLOW && missing(steps).isEmpty(),
                () -> describe(companion) + " missing " + missing(steps)));
    }

    private static List<String> missing(List<dev.naparnik.job.Blueprint.Step> steps) {
        return steps.stream().filter(step -> switch (step.part()) {
            case FLOOR, WALL, PILLAR, ROOF, RIDGE, WINDOW -> level.getBlockState(step.pos()).canBeReplaced();
            default -> false;
        }).map(step -> step.part() + "@" + step.pos().toShortString()).toList();
    }

    private static void bridge() {
        BlockPos feet = arena();
        fill(feet.offset(-4, 0, -4), feet.offset(4, 3, 0), Blocks.STONE.defaultBlockState());
        BlockPos top = feet.above(4);
        ServerPlayer player = player(top, "bridge");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
        companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
        Actions.perform(companion, player, Action.BUILD_BRIDGE);
        List<dev.naparnik.job.Blueprint.Step> steps = companion.blueprint().steps();
        CASES.add(new Case("build a bridge", 2400, () -> companion.order() == Order.FOLLOW && missing(steps).isEmpty(),
                () -> describe(companion) + " missing " + missing(steps)));
    }

    private static Mob enemy(EntityType<? extends Mob> type, BlockPos pos) {
        Mob mob = type.create(level);
        mob.moveTo(pos.getX() + 0.5D, pos.getY(), pos.getZ() + 0.5D, 0.0F, 0.0F);
        mob.setPersistenceRequired();
        level.addFreshEntity(mob);
        return mob;
    }

    private static void fighting() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "fighter");
        CompanionEntity companion = hire(player);
        Mob zombie = enemy(EntityType.ZOMBIE, feet.offset(8, 0, 4));
        Mob cow = enemy(EntityType.COW, feet.offset(4, 0, -4));
        CASES.add(new Case("beat a zombie, spare the cow", 900, () -> !zombie.isAlive() && cow.isAlive() && !companion.isDowned(), () -> describe(companion)));
        check("no friendly fire", !companion.hurt(level.damageSources().playerAttack(player), 5.0F)
                && CommonEvents.isFriendlyFire(player, level.damageSources().mobAttack(companion)));
    }

    private static void shooting() {
        for (String gun : GunRange.GUNS) {
            BlockPos feet = arena();
            ServerPlayer owner = player(feet, gun);
            CompanionEntity companion = hire(owner);
            companion.setOrder(Order.STAY);
            owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() - 15.5D); // out of the line of fire
            if (gun.equals(GunRange.GUNS.get(0))) { // the way players hand it over in the menu
                companion.setItemInHand(net.minecraft.world.InteractionHand.OFF_HAND, GunRange.gun(gun));
            } else {
                companion.storage().addItem(GunRange.gun(gun));
            }
            companion.storage().addItem(GunRange.ammo(gun));
            Mob zombie = enemy(EntityType.ZOMBIE, feet.offset(gun.equals("rpg7") ? 20 : 14, 0, 4));
            if (gun.equals("rpg7")) {
                zombie.setNoAi(true);
                CommonEvents.onDamage(zombie, level.damageSources().playerAttack((ServerPlayer) companion.owner()));
            }
            if (gun.equals(GunRange.GUNS.get(0))) {
                rescue();
            }
            CASES.add(new Case("shoot with a gun: " + gun, 900, () -> !zombie.isAlive() && GunRange.used(companion, gun)
                    && !companion.isDowned(), () -> describe(companion) + " kind=" + dev.naparnik.entity.GunBridge.kind(companion.getMainHandItem()) + " zombie=" + zombie.getHealth()));
        }
    }

    /** Hands off the menu: a gun in the bag and a monster near the owner are all it takes. */
    private static void shootsAtOnce() {
        for (int late = 0; late < 2; late++) {
            BlockPos feet = arena();
            ServerPlayer owner = player(feet, "guarded" + late);
            CompanionEntity companion = hire(owner);
            companion.setStance(dev.naparnik.entity.Stance.PASSIVE);
            net.minecraft.nbt.CompoundTag saved = new net.minecraft.nbt.CompoundTag();
            companion.saveWithoutId(saved);
            companion.load(saved); // a world saved in the peaceful mode of the last version
            check("fights again after loading", companion.stance() == dev.naparnik.entity.Stance.AGGRESSIVE);
            companion.storage().addItem(GunRange.gun(GunRange.GUNS.get(0)));
            companion.storage().addItem(GunRange.ammo(GunRange.GUNS.get(0)));
            Mob[] husk = {null};
            boolean behind = late == 1;
            CASES.add(new Case("shoots at once" + (behind ? " at one behind his back" : ""), 170, () -> {
                if (time == 100) {
                    husk[0] = enemy(EntityType.HUSK, feet.offset(behind ? 3 : 0, 0, behind ? -13 : 14));
                }
                boolean hit = husk[0] != null && husk[0].getHealth() < husk[0].getMaxHealth();
                if (hit) {
                    Naparnik.LOG.info("SELFTEST first hit after {} ticks", time - 100);
                }
                return hit;
            }, () -> describe(companion) + " husk=" + (husk[0] == null ? null : husk[0].getHealth() + " " + husk[0].distanceTo(companion))));
        }
    }

    /** The zombie hugs the owner: he must not shoot, and must not just watch either. */
    private static void rescue() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "hugged");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(GunRange.gun(GunRange.GUNS.get(0)));
        companion.storage().addItem(GunRange.ammo(GunRange.GUNS.get(0)));
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() - 4.5D);
        Mob zombie = enemy(EntityType.ZOMBIE, feet.south());
        zombie.setNoAi(true);
        CASES.add(new Case("save the owner from a hug", 600, () -> !zombie.isAlive() && player.getHealth() == player.getMaxHealth(), () -> describe(companion)));
    }

    private static void archery() {
        BlockPos feet = arena();
        CompanionEntity companion = hire(player(feet, "archer"));
        companion.storage().addItem(new ItemStack(Items.BOW));
        companion.storage().addItem(new ItemStack(Items.ARROW, 32));
        Mob zombie = enemy(EntityType.ZOMBIE, feet.offset(13, 0, 3));
        CASES.add(new Case("use a bow", 1200, () -> !zombie.isAlive() && count(companion, Items.ARROW) < 32, () -> describe(companion)));
    }

    private static void knockout() {
        BlockPos feet = arena();
        CompanionEntity companion = hire(player(feet, "patient"));
        companion.hurt(level.damageSources().generic(), 1000.0F);
        check("knocked out instead of dead", companion.isDowned() && companion.isAlive() && !companion.isRemoved());
        CASES.add(new Case("comes round and eats", 1200, () -> !companion.isDowned() && companion.isAlive() && companion.getHealth() > 16.0F
                && count(companion, Items.BREAD) < 16, () -> describe(companion)));
    }

    private static void travelling() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "traveller");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.EMERALD, 7));
        ServerLevel nether = level.getServer().getLevel(Level.NETHER);
        BlockPos spot = new BlockPos(0, 64, 0);
        for (BlockPos pos : BlockPos.betweenClosed(spot.offset(-4, -1, -4), spot.offset(4, 3, 4))) {
            nether.setBlock(pos, pos.getY() < 64 ? Blocks.NETHERRACK.defaultBlockState() : Blocks.AIR.defaultBlockState(), 2);
        }
        nether.setChunkForced(0, 0, true);
        nether.setChunkForced(-1, -1, true);
        nether.setChunkForced(-1, 0, true);
        nether.setChunkForced(0, -1, true);
        player.setServerLevel(nether);
        player.moveTo(0.5D, 64.0D, 0.5D, 0.0F, 0.0F);
        int came = Companions.callAll(player);
        CASES.add(new Case("follow into the Nether with the bag", 300, () -> {
            List<CompanionEntity> found = Companions.loaded(player);
            return came == 1 && companion.isRemoved() && found.size() == 1 && found.get(0).level() == nether
                    && found.get(0).tickCount > 40 && count(found.get(0), Items.EMERALD) == 7 && found.get(0).skin() == 0;
        }, () -> "came=" + came + " " + Companions.loaded(player).stream().map(SelfTest::describe).toList()));
    }

    static final Map<ServerPlayer, Play> PLAYS = new HashMap<>();

    /** An ordinary game with an ordinary owner, who gives him one order after another. */
    private static void play() {
        level.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(true, level.getServer());
        level.getGameRules().getRule(GameRules.RULE_DAYLIGHT).set(true, level.getServer());
        level.setDayTime(1000);
        String speed = System.getenv("PLAY_SPEED");
        boolean nether = String.valueOf(System.getenv("PLAY_SCRIPT")).startsWith("nether") || "nethome".equals(System.getenv("PLAY_SCRIPT"));
        if (nether) {
            level = level.getServer().getLevel(net.minecraft.world.level.Level.NETHER);
        }
        for (int i = 0; i < Integer.parseInt(System.getenv().getOrDefault("PLAYERS", "2")); i++) {
            var forest = nether ? null : level.findClosestBiome3d(biome -> biome.is(net.minecraft.tags.BiomeTags.IS_FOREST), new BlockPos(i * 1500, 64, 0), 3000, 32, 64);
            BlockPos feet = nether ? netherLand(new BlockPos(i * 1500, 64, 0)) : dryLand(forest == null ? new BlockPos(i * 1500, 64, 0) : forest.getFirst());
            ServerPlayer owner = String.valueOf(System.getenv("PLAY_SCRIPT")).startsWith("nether-home") ? AdventureTest.member(feet, "gamer" + i) : player(feet, "gamer" + i);
            owner.setOnGround(true);
            CompanionEntity companion = hire(owner);
            companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
            companion.storage().addItem(GunRange.gun("glock_17"));
            for (int k = 0; k < 4; k++) {
                companion.storage().addItem(GunRange.ammo("glock_17"));
            }
            if (nether) {
                owner.setItemSlot(net.minecraft.world.entity.EquipmentSlot.HEAD, new ItemStack(Items.GOLDEN_HELMET));
                AdventureTest.armUp(companion);
                companion.setHome(feet);
                companion.storage().addItem(new ItemStack(Items.GOLD_INGOT, 12));
            }
            Play play = new Play(owner, companion, "play" + i);
            PLAYS.put(owner, play);
            play.writeScript();
            CASES.add(new Case("play a whole game " + i, 80000, play::tick, () -> describe(companion)));
        }
        if (speed != null) {
            level.getServer().getCommands().performPrefixedCommand(level.getServer().createCommandSourceStack(), "tick sprint 100000");
        }
    }

    private static BlockPos netherLand(BlockPos from) {
        for (int i = 0; i < 900; i++) {
            BlockPos column = from.offset((i % 30 - 15) * 5, 0, (i / 30 - 15) * 5);
            level.getChunk(column);
            for (int y = 40; y < 100; y++) {
                BlockPos pos = column.atY(y);
                if (dev.naparnik.entity.BlockSense.isFloor(level, pos.below()) && java.util.stream.IntStream.rangeClosed(0, 3).allMatch(up -> level.getBlockState(pos.above(up)).isAir())
                        && BlockPos.betweenClosedStream(pos.offset(-3, -1, -3), pos.offset(3, -1, 3)).allMatch(ground -> dev.naparnik.entity.BlockSense.isFloor(level, ground))) {
                    return pos;
                }
            }
        }
        return from;
    }

    private static BlockPos dryLand(BlockPos from) {
        for (int i = 0; i < 400; i++) {
            BlockPos pos = from.offset((i % 20 - 10) * 6, 0, (i / 20 - 10) * 6);
            level.getChunk(pos);
            BlockPos top = level.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, pos);
            if (level.getFluidState(top.below()).isEmpty() && level.getBlockState(top.below()).is(Blocks.GRASS_BLOCK)) {
                return top;
            }
        }
        return level.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, from);
    }

    /** The keys of everything somebody has been told. */
    static final Map<ServerPlayer, List<String>> TOLD = new HashMap<>();

    static void heard(ServerPlayer player, net.minecraft.network.chat.Component message) {
        TOLD.computeIfAbsent(player, who -> new ArrayList<>()).add(message.toString().replaceAll("(?s).*key='naparnik\\.say\\.([a-z_]+)[^']*'.*", "$1"));
        Play play = PLAYS.get(player);
        if (play != null) {
            play.heard(message);
        } else if ("portal".equals(System.getenv("SELFTEST_ONLY"))) {
            Naparnik.LOG.info("HEARD at {} {}: {}", time, player.getGameProfile().getName(), message.toString().replaceAll(".*key='(naparnik.say[^']*)'.*", "$1"));
        }
    }

    /** Down from the surface of a real world to where the diamonds are, and back up again. */
    private static void wilderness(int number) {
        BlockPos corner = arena();
        BlockPos feet = corner;
        while (!BlockSense.isNatural(level.getBlockState(feet.below())) || BlockSense.isNaturalLeaves(level.getBlockState(feet.below())) || !BlockSense.isFloor(level, feet.below())) {
            feet = feet.below(); // not in the top of a tree
        }
        BlockPos start = feet;
        ServerPlayer owner = player(feet, "settler" + number);
        owner.setOnGround(true);
        CompanionEntity companion = hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.TORCH, 64));
        Actions.perform(companion, owner, Action.PROSPECT);
        int[] seen = {0, 0, 0, 0}; // trips, things so far, longest leap, last trip
        Vec3[] last = {companion.position()};
        java.util.function.IntSupplier brought = () -> {
            int sum = 0;
            for (Item item : List.of(Items.RAW_IRON, Items.RAW_COPPER, Items.RAW_GOLD, Items.COAL, Items.DIAMOND, Items.REDSTONE, Items.LAPIS_LAZULI, Items.EMERALD)) {
                sum += owner.getInventory().countItem(item);
            }
            return sum;
        };
        CASES.add(new Case("live off a real world " + number, 36000, () -> {
            double leap = companion.position().distanceTo(last[0]);
            if (leap > 3.0D) {
                Naparnik.LOG.info("SELFTEST wild{} tick {} leapt {} blocks from {} to {}", number, time, (int) leap, BlockPos.containing(last[0]).toShortString(), companion.blockPosition().toShortString());
                seen[2]++;
            }
            last[0] = companion.position();
            int now = brought.getAsInt();
            if (now > seen[1]) {
                seen[0] += time - seen[3] > 200 ? 1 : 0;
                seen[1] = now;
                seen[3] = time;
                Naparnik.LOG.info("SELFTEST wild{} tick {} trip {}: {} things, {} diamonds, {} iron, {} gold", number, time, seen[0], now, owner.getInventory().countItem(Items.DIAMOND),
                        owner.getInventory().countItem(Items.RAW_IRON), owner.getInventory().countItem(Items.RAW_GOLD));
            }
            if (time % 1000 == 0) {
                Naparnik.LOG.info("SELFTEST wild{} tick {} {}", number, time, describe(companion));
            }
            boolean toolless = companion.order() == Order.FOLLOW; // his pickaxes are worn out, and he says so
            return (seen[0] >= 2 || seen[0] == 1 && toolless) && time > seen[3] + 400;
        }, () -> describe(companion) + " owner=" + start.toShortString() + " seen=" + java.util.Arrays.toString(seen)));
    }

    /** The game was closed while he was down in his mine. */
    private static void lostProspector() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "homecomer");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.EMERALD, 7));
        companion.storage().setItem(44, new ItemStack(Items.DIAMOND, 5)); // the very last slot
        Actions.perform(companion, player, Action.PROSPECT);
        companion.setRemoved(net.minecraft.world.entity.Entity.RemovalReason.UNLOADED_TO_CHUNK);
        Companions.stayTogether(player);
        Companions.stayTogether(player);
        CASES.add(new Case("come back from the mine after a restart", 200, () -> {
            List<CompanionEntity> found = Companions.loaded(player);
            return found.size() == 1 && found.get(0) != companion && found.get(0).tickCount > 40 && found.get(0).order() == Order.PROSPECT
                    && count(found.get(0), Items.EMERALD) == 7 && found.get(0).storage().getItem(44).getCount() == 5;
        }, () -> Companions.loaded(player).stream().map(SelfTest::describe).toList().toString()));
    }

    private static void unloading() {
        BlockPos feet = arena();
        BlockPos chest = feet.offset(8, 0, 8);
        level.setBlock(chest, Blocks.BARREL.defaultBlockState(), 3);
        ServerPlayer player = player(feet, "porter");
        CompanionEntity companion = hire(player);
        companion.setHome(chest.north());
        companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 3));
        Actions.perform(companion, player, Action.DEPOSIT);
        CASES.add(new Case("unload at home", 600, () -> count(companion, Items.DIAMOND) == 0 && count(companion, Items.COBBLESTONE) == 0
                && count(companion, Items.BREAD) > 0 && companion.order() == Order.FOLLOW
                && ((net.minecraft.world.Container) level.getBlockEntity(chest)).countItem(Items.DIAMOND) == 3, () -> describe(companion)));
    }

    private static void helping() {
        BlockPos feet = arena();
        BlockPos ore = feet.offset(5, 0, 2);
        level.setBlock(ore, Blocks.COAL_ORE.defaultBlockState(), 2);
        level.setBlock(ore.above(), Blocks.COAL_ORE.defaultBlockState(), 2);
        ServerPlayer player = player(feet, "owner");
        CompanionEntity companion = hire(player);
        CommonEvents.onBlockBroken(player, Blocks.COAL_ORE.defaultBlockState());
        level.addFreshEntity(new ItemEntity(level, feet.getX() - 2, feet.getY(), feet.getZ() + 2, new ItemStack(Items.GOLD_INGOT, 5)));
        CASES.add(new Case("help the owner and pick up loot", 900, () -> count(companion, Items.COAL) >= 2 && count(companion, Items.GOLD_INGOT) == 5
                && level.getBlockState(ore).isAir() && companion.order() == Order.FOLLOW, () -> describe(companion)));
    }

    /** The entity vanishes with its chunk; calling must bring him back, and the stale copy must remove itself. */
    private static void lostAndFound() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "caller");
        CompanionEntity companion = hire(player);
        companion.storage().addItem(new ItemStack(Items.EMERALD, 5));
        net.minecraft.nbt.CompoundTag stale = companion.saveWithoutId(new net.minecraft.nbt.CompoundTag());
        companion.remove(net.minecraft.world.entity.Entity.RemovalReason.UNLOADED_TO_CHUNK);
        int came = Companions.callAll(player);
        CompanionEntity copy = Naparnik.companionType.get().create(level);
        copy.load(stale);
        copy.setUUID(UUID.randomUUID());
        level.addFreshEntity(copy);
        CASES.add(new Case("called from an unloaded chunk without duplicates", 400, () -> time > 200 && came == 1 && copy.isRemoved()
                && Companions.loaded(player).size() == 1 && count(Companions.loaded(player).get(0), Items.EMERALD) == 5,
                () -> "came=" + came + " copy removed=" + copy.isRemoved()));
    }

    private static void bagAndMenu() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "clerk");
        CompanionEntity companion = hire(player);
        CompanionMenu menu = new CompanionMenu(1, player.getInventory(), companion);
        player.getInventory().setItem(9, new ItemStack(Items.IRON_HELMET));
        player.getInventory().setItem(10, new ItemStack(Items.DIAMOND, 12));
        menu.quickMoveStack(player, 6 + CompanionEntity.STORAGE_SIZE);
        menu.quickMoveStack(player, 7 + CompanionEntity.STORAGE_SIZE);
        check("menu moves armour and items", menu.slots.get(0).getItem().is(Items.IRON_HELMET) && count(companion, Items.DIAMOND) == 12
                && player.getInventory().getItem(9).isEmpty() && player.getInventory().getItem(10).isEmpty());
        menu.clickMenuButton(player, Action.STAY.ordinal());
        check("menu button gives orders", companion.order() == Order.STAY);
        Actions.hand(companion, player, stack -> stack.is(Items.DIAMOND), 64);
        check("hands items over", player.getInventory().countItem(Items.DIAMOND) == 12);
        check("only one companion", Companions.hire(player, null) == null);
        ChatEar.hear(player, "Патрик, стань Декстером");
        check("becomes Dexter", companion.skin() == 1 && companion.getName().getString().equals("Декстер"));
        ChatEar.hear(player, "не ори");
        check("stops shouting", !companion.shouts());
        ChatEar.hear(player, "крикни");
        check("shouts when told to", companion.isShouting() && !companion.shouts());
        ChatEar.hear(player, "не дерись");
        check("stops fighting", companion.stance() == dev.naparnik.entity.Stance.PASSIVE);
        Actions.perform(companion, player, Action.STANCE);
        check("the button makes him fight again", companion.stance() == dev.naparnik.entity.Stance.AGGRESSIVE);
        Actions.perform(companion, player, Action.STANCE);
        Actions.perform(companion, player, Action.STANCE);
        check("the button never makes him peaceful", companion.stance() == dev.naparnik.entity.Stance.AGGRESSIVE);
        check("sorts blocks", ItemSense.isBuildingBlock(new ItemStack(Items.COBBLESTONE)) && !ItemSense.isBuildingBlock(new ItemStack(Items.DIAMOND_BLOCK))
                && !ItemSense.isBuildingBlock(new ItemStack(Items.SAND)) && !ItemSense.isBuildingBlock(new ItemStack(Items.TNT)));
    }

    /** Diamonds in a rock face: he must call the owner. The same ore walled in: he must not know about it. */
    private static void discovery() {
        BlockPos feet = arena();
        fill(feet.offset(-8, 0, 10), feet.offset(8, 6, 16), Blocks.STONE.defaultBlockState());
        level.setBlock(feet.offset(2, 1, 10), Blocks.DEEPSLATE_DIAMOND_ORE.defaultBlockState(), 2);
        ServerPlayer player = player(feet, "lisbon");
        CompanionEntity companion = hire(player);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 4.5D);
        boolean[] called = {false};
        CASES.add(new Case("stay visible until the owner has come", 700, () -> {
            called[0] |= companion.isCalling() && companion.isCurrentlyGlowing();
            return called[0] && !companion.isCalling() && !companion.isCurrentlyGlowing();
        }, () -> describe(companion) + " called=" + called[0]));
        CASES.add(new Case("call the owner for diamonds", 500, () -> companion.scout().last() != null
                && companion.scout().last().kind() == dev.naparnik.entity.Scout.Kind.TREASURE && companion.scout().pending() == null
                && companion.order() == Order.FOLLOW, () -> describe(companion) + " last=" + companion.scout().last()));

        BlockPos other = arena();
        fill(other.offset(-8, 0, 10), other.offset(8, 6, 16), Blocks.STONE.defaultBlockState());
        level.setBlock(other.offset(2, 1, 12), Blocks.DIAMOND_ORE.defaultBlockState(), 2);
        CompanionEntity honest = hire(player(other, "honest"));
        honest.teleportTo(other.getX() + 0.5D, other.getY(), other.getZ() + 4.5D);
        CASES.add(new Case("does not see through walls", 500, () -> time > 300 && honest.scout().last() == null, () -> "last=" + honest.scout().last()));
    }

    /** A narrow tunnel that opens into a hall. Only the hall is worth a shout. */
    private static void cave() {
        BlockPos feet = arena();
        fill(feet.offset(-16, 0, -20), feet.offset(16, 24, 46), Blocks.STONE.defaultBlockState());
        fill(feet.offset(0, 0, -16), feet.offset(1, 2, 16), Blocks.AIR.defaultBlockState());
        fill(feet.offset(-13, 0, 16), feet.offset(13, 16, 42), Blocks.AIR.defaultBlockState());
        ServerPlayer player = player(feet.offset(0, 0, -14), "caver" + slot);
        CompanionEntity companion = hire(player);
        companion.teleportTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() - 11.5D);
        boolean[] quiet = {false};
        boolean[] explored = {false};
        double[] farthest = {0.0D};
        CASES.add(new Case("look around while the owner is busy", 1600, () -> {
            farthest[0] = time > 320 ? Math.max(farthest[0], companion.distanceTo(player)) : 0.0D;
            explored[0] |= time > 320 && companion.distanceTo(player) > 6.5F && companion.order() == Order.FOLLOW;
            return explored[0] && time > 500 && companion.distanceTo(player) < 6.0F;
        }, () -> describe(companion) + " explored=" + explored[0] + " farthest=" + farthest[0]));
        CASES.add(new Case("call the owner to a huge cave", 700, () -> {
            if (time == 200) {
                quiet[0] = companion.scout().last() == null;
                companion.setOrder(Order.MINE); // so that he does not run back to the owner
                companion.setOrder(Order.FOLLOW);
                player.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 15.5D);
            }
            return quiet[0] && companion.scout().last() != null && companion.scout().last().kind() == dev.naparnik.entity.Scout.Kind.CAVE;
        }, () -> describe(companion) + " quiet=" + quiet[0] + " last=" + companion.scout().last()));
    }

    private static void sleeping() {
        for (boolean spareBed : new boolean[]{false, true}) {
            BlockPos feet = arena();
            BlockPos head = bed(feet.offset(4, 0, 4));
            if (spareBed) {
                bed(feet.offset(7, 0, 4));
            }
            ServerPlayer player = player(feet, spareBed ? "guest" : "camper");
            CompanionEntity companion = hire(player);
            boolean[] slept = {false};
            CASES.add(new Case(spareBed ? "sleep in a spare bed" : "sleep in his own bed and pack it", 700, () -> {
                if (time == 60) {
                    player.startSleeping(head);
                }
                if (time > 60 && !slept[0] && companion.isSleeping()) {
                    slept[0] = companion.distanceTo(player) < 9.0F;
                    player.stopSleeping();
                }
                return slept[0] && !companion.isNapping() && !companion.isSleeping() && companion.getPose() == net.minecraft.world.entity.Pose.STANDING
                        && count(companion, Items.RED_BED) == 1;
            }, () -> describe(companion) + " slept=" + slept[0] + " pose=" + companion.getPose() + " napping=" + companion.isNapping()));
        }
    }

    private static BlockPos bed(BlockPos foot) {
        BlockState bed = Blocks.BLUE_BED.defaultBlockState().setValue(net.minecraft.world.level.block.BedBlock.FACING, net.minecraft.core.Direction.SOUTH);
        level.setBlock(foot, bed, 18);
        level.setBlock(foot.south(), bed.setValue(net.minecraft.world.level.block.BedBlock.PART, net.minecraft.world.level.block.state.properties.BedPart.HEAD), 18);
        return foot.south();
    }

    /** In the calm stance he attacks nobody by himself, but joins the owner, even against a golem. Never a pet. */
    private static void fightingTogether() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "boss");
        CompanionEntity companion = hire(player);
        companion.setStance(dev.naparnik.entity.Stance.DEFENSIVE);
        companion.storage().addItem(new ItemStack(Items.SHIELD));
        Mob cow = enemy(EntityType.COW, feet.offset(6, 0, 4));
        Mob golem = enemy(EntityType.IRON_GOLEM, feet.offset(-7, 0, 6));
        golem.setNoAi(true);
        Mob named = enemy(EntityType.PIG, feet.offset(3, 0, -5));
        named.setCustomName(net.minecraft.network.chat.Component.literal("Хрюша"));
        CommonEvents.onDamage(named, level.damageSources().playerAttack(player));
        check("spares named animals", companion.getTarget() == null);
        CommonEvents.onDamage(cow, level.damageSources().playerAttack(player));
        check("joins the attack at once", companion.getTarget() == cow);
        CASES.add(new Case("attack what the owner attacks", 900, () -> {
            if (!cow.isAlive() && companion.getTarget() != golem && golem.getHealth() == golem.getMaxHealth()) {
                CommonEvents.onDamage(golem, level.damageSources().playerAttack(player));
            }
            return !cow.isAlive() && golem.getHealth() < golem.getMaxHealth() && named.isAlive() && companion.getOffhandItem().is(Items.SHIELD);
        }, () -> describe(companion) + " golem=" + golem.getHealth()));
    }

    private static void caring() {
        BlockPos feet = arena();
        ServerPlayer player = player(feet, "hungry");
        CompanionEntity companion = hire(player);
        player.getFoodData().setFoodLevel(4);
        CASES.add(new Case("feed the hungry owner", 300, () -> player.getInventory().countItem(Items.BREAD) == 4, () -> describe(companion)));
        ItemEntity gift = new ItemEntity(level, companion.getX() + 1, companion.getY(), companion.getZ(), new ItemStack(Items.DIAMOND_SWORD));
        thrower.accept(gift, player);
        level.addFreshEntity(gift);
        CASES.add(new Case("take a gift at once", 70, () -> count(companion, Items.DIAMOND_SWORD) == 1 || companion.getMainHandItem().is(Items.DIAMOND_SWORD), () -> describe(companion)));
    }

    private static void smelting() {
        BlockPos feet = arena();
        BlockPos furnace = feet.offset(6, 0, 6);
        level.setBlock(furnace, Blocks.FURNACE.defaultBlockState(), 3);
        level.setBlock(furnace.east(2), Blocks.BARREL.defaultBlockState(), 3);
        ServerPlayer player = player(feet, "smelter");
        CompanionEntity companion = hire(player);
        companion.setHome(furnace.north());
        companion.storage().addItem(new ItemStack(Items.RAW_IRON, 2));
        companion.storage().addItem(new ItemStack(Items.COAL, 12));
        Actions.perform(companion, player, Action.DEPOSIT);
        CASES.add(new Case("smelt ore at home", 1200, () -> {
            net.minecraft.world.Container container = (net.minecraft.world.Container) level.getBlockEntity(furnace);
            return container.countItem(Items.IRON_INGOT) == 2 && count(companion, Items.RAW_IRON) == 0;
        }, () -> describe(companion)));
    }
}
