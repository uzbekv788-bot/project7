package dev.naparnik.selftest;

import dev.naparnik.CommonEvents;
import dev.naparnik.Naparnik;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.GunBridge;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Scout;
import dev.naparnik.data.Companions;
import dev.naparnik.job.OreKind;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.Zombie;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.function.BooleanSupplier;

/** Plays the game with him in an ordinary world the way the owner does, and writes a diary of all that goes wrong. */
final class Play {
    private enum Mood { WITH_HIM, OWN_BUSINESS, STILL }

    private record Step(String name, Action press, Mood mood, int length, BooleanSupplier done) {
    }

    final String name;
    final ServerLevel level;
    final ServerPlayer owner;
    CompanionEntity pat;
    private final Zombie guide;
    private final Random random;
    private final ArrayDeque<Step> script = new ArrayDeque<>();
    private final Map<String, Runnable> events = new java.util.HashMap<>();
    private final Set<dev.naparnik.entity.Voice> heard = java.util.EnumSet.noneOf(dev.naparnik.entity.Voice.class);
    private final ArrayDeque<Vec3> track = new ArrayDeque<>();
    private final Set<BlockPos> diamonds = new HashSet<>();
    private final Set<BlockPos> refused = new HashSet<>();
    private final Map<String, Integer> faults = new LinkedHashMap<>();
    private Step step;
    /** The owner is in the other world. */
    private boolean away;
    private int age;
    private int warmup;
    private int gone;
    private int since;
    private int pressedAt = -1;
    private int saidBefore;
    private int saidLines;
    private int inLava;
    private long lastTick;
    private long longest;
    private int thought;
    private final List<String> recent = new ArrayList<>();
    private Action pressed;
    private Order lastOrder;
    private boolean pressing;
    private Vec3 lastPos = Vec3.ZERO;
    private Vec3 idleSpot = Vec3.ZERO;
    private int idle;
    private int idleTotal;
    private int cut;
    private Path path;
    private int node;
    private BlockPos goal;
    private int goalAge;
    private BlockPos ore;
    private int nextFight = 2600;
    private Map<Item, Integer> before = Map.of();
    private double walked;
    private float lastHealth;
    private final List<String> chat = new ArrayList<>();

    Play(ServerPlayer owner, CompanionEntity pat, String name) {
        this.name = name;
        this.owner = owner;
        this.pat = pat;
        this.level = owner.serverLevel();
        this.guide = EntityType.ZOMBIE.create(level);
        this.random = new Random(name.hashCode());
        this.lastOrder = pat.order();
        this.lastPos = pat.position();
        this.idleSpot = pat.position();
    }

    // ------------------------------------------------------------------ the script

    Play then(String what, Action press, Mood mood, int length, BooleanSupplier done) {
        script.add(new Step(what, press, mood, length, done));
        return this;
    }

    /** Something happens at the beginning of this part. */
    private Play when(String what, Mood mood, int length, Runnable event) {
        events.put(what, event);
        return then(what, null, mood, length, () -> false);
    }

    private Mob attacker(EntityType<? extends Mob> type, int near, int far) {
        Mob mob = type.create(level);
        BlockPos spot = spotNear(near, far);
        spot = spot == null ? owner.blockPosition().south(2) : spot;
        mob.moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, 0.0F, 0.0F);
        mob.setItemSlot(net.minecraft.world.entity.EquipmentSlot.HEAD, new ItemStack(Items.LEATHER_HELMET)); // the sun is shining
        mob.setPersistenceRequired();
        level.addFreshEntity(mob);
        mob.setTarget(owner);
        return mob;
    }

    /** An ordinary afternoon in which there is an occasion for every line he has, with all the minutes between them. */
    private void everyLine() {
        BooleanSupplier never = () -> false;
        then("meets him", null, Mood.STILL, 100, never);
        then("no home yet", Action.LEAD_HOME, Mood.STILL, 80, never);
        then("how is he", Action.STATUS, Mood.STILL, 80, never);
        then("stay", Action.STAY, Mood.STILL, 100, never);
        then("goes off alone", null, Mood.OWN_BUSINESS, 900, never);
        when("a villager comes along", Mood.STILL, 500, () -> {
            Mob villager = EntityType.VILLAGER.create(level);
            villager.moveTo(pat.getX() + 1.0D, pat.getY(), pat.getZ() + 1.0D, 0.0F, 0.0F);
            level.addFreshEntity(villager);
        });
        then("call", Action.CALL, Mood.STILL, 200, never);
        when("hits him", Mood.STILL, 120, () -> pat.hurt(level.damageSources().playerAttack(owner), 1.0F));
        when("gives him a sword", Mood.STILL, 100, () -> {
            dev.naparnik.entity.CompanionMenu menu = new dev.naparnik.entity.CompanionMenu(1, owner.getInventory(), pat);
            owner.getInventory().setItem(9, new ItemStack(Items.IRON_SWORD));
            menu.quickMoveStack(owner, 6 + CompanionEntity.STORAGE_SIZE);
            menu.removed(owner);
            for (int i = 0; i < pat.storage().getContainerSize(); i++) { // from now on the old way
                if (GunBridge.isGun(pat.storage().getItem(i)) || GunBridge.isAmmo(pat.storage().getItem(i))) {
                    pat.storage().setItem(i, ItemStack.EMPTY);
                }
            }
            if (GunBridge.isGun(pat.getMainHandItem())) {
                pat.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, ItemStack.EMPTY);
            }
        });
        then("the list", Action.COLLECT, Mood.STILL, 100, never);
        then("no list after all", Action.CLEAR_LIST, Mood.STILL, 80, never);
        then("diamonds", Action.DIAMONDS, Mood.STILL, 100, never);
        then("follow", Action.FOLLOW, Mood.STILL, 100, never);
        then("mine", Action.MINE, Mood.STILL, 60, never);
        then("follow again", Action.FOLLOW, Mood.STILL, 200, never);
        for (int i = 0; i < 4; i++) {
            when("zombie " + i, Mood.STILL, 500, () -> attacker(EntityType.ZOMBIE, 5, 9));
        }
        when("a tough one", Mood.STILL, 1100, () -> {
            Mob tough = attacker(EntityType.HUSK, 5, 9);
            tough.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(110.0D);
            tough.setHealth(110.0F);
            tough.setItemSlot(net.minecraft.world.entity.EquipmentSlot.CHEST, new ItemStack(Items.IRON_CHESTPLATE));
        });
        when("one behind the owner", Mood.STILL, 1300, () -> {
            Mob mob = attacker(EntityType.HUSK, 9, 12);
            owner.setYRot((float) Math.toDegrees(Math.atan2(mob.getZ() - owner.getZ(), mob.getX() - owner.getX())) + 90.0F); // the other way
            owner.setYHeadRot(owner.getYRot());
        });
        when("a crowd", Mood.STILL, 1400, () -> {
            for (int i = 0; i < 5; i++) {
                attacker(EntityType.HUSK, 6, 11);
            }
        });
        when("a chest full of blocks", Mood.STILL, 40, () -> {
            BlockPos chest = owner.blockPosition().offset(2, 0, 2);
            level.setBlock(chest, Blocks.CHEST.defaultBlockState(), 3);
            for (int i = 0; i < 9; i++) {
                ((net.minecraft.world.Container) level.getBlockEntity(chest)).setItem(i, new ItemStack(Items.COBBLESTONE, 64));
            }
            pat.setHome(chest.north());
        });
        then("tower", Action.BUILD_TOWER, Mood.STILL, 1500, () -> pat.order() != Order.BUILD);
        then("follow after the tower", Action.FOLLOW, Mood.STILL, 100, never);
        then("stands around", null, Mood.STILL, 3200, () -> heard.contains(dev.naparnik.entity.Voice.CAN_WE_GO));
        then("mine alone", Action.MINE, Mood.OWN_BUSINESS, 500, never);
        when("he finds diamonds", Mood.OWN_BUSINESS, 160, () -> {
            for (BlockPos pos : BlockPos.betweenClosed(pat.blockPosition().offset(-3, 0, -3), pat.blockPosition().offset(3, 1, 3))) {
                if (level.getBlockState(pos).is(BlockTags.BASE_STONE_OVERWORLD) || level.getBlockState(pos).is(BlockTags.DIRT)) {
                    level.setBlock(pos.immutable(), Blocks.DIAMOND_ORE.defaultBlockState(), 3);
                }
            }
            for (Direction side : Direction.Plane.HORIZONTAL) { // even if he is out in a meadow
                level.setBlock(pat.blockPosition().relative(side, 4), Blocks.DIAMOND_ORE.defaultBlockState(), 3);
            }
        });
        then("goes to see him", null, Mood.WITH_HIM, 900, () -> heard.contains(dev.naparnik.entity.Voice.FINALLY));
        when("the last word", Mood.STILL, 40, () -> {
            List<dev.naparnik.entity.Voice> missing = java.util.Arrays.stream(dev.naparnik.entity.Voice.values()).filter(line -> line.isLine() && !heard.contains(line)).toList();
            note("heard " + heard.size() + " lines, missing " + missing);
        });
    }

    void writeScript() {
        BooleanSupplier never = () -> false;
        if ("nether-steps".equals(System.getenv("PLAY_SCRIPT"))) { // seed 43: up a ledge they have jumped down from
            then("arrives", null, Mood.STILL, 100, never);
            when("down there", Mood.STILL, 40, () -> {
                owner.setPos(-209.5D, 63.0D, -425.5D);
                pat.teleportTo(-210.5D, 63.0D, -426.5D);
            });
            when("knows the way", Mood.STILL, 10, () -> {
                List<BlockPos> way = pat.trail().here();
                way.clear();
                way.addAll(List.of(pat.homeHere(), new BlockPos(-209, 75, -417), new BlockPos(-209, 71, -423), pat.blockPosition()));
            });
            then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 1200, () -> pat.order() != Order.LEAD);
            return;
        }
        if ("rest".equals(System.getenv("PLAY_SCRIPT"))) { // every button the long game does not press
            BooleanSupplier follows = () -> pat.order() == Order.FOLLOW;
            then("this is home", Action.SET_HOME, Mood.STILL, 60, never);
            for (Action toggle : List.of(Action.PICKUP, Action.PICKUP, Action.TORCHES, Action.TORCHES, Action.SHOUT, Action.SHOUT, Action.STANCE, Action.STANCE, Action.STATUS, Action.NEXT_STEP)) {
                then("toggle " + toggle, toggle, Mood.STILL, 30, never);
            }
            for (int i = 0; i < CompanionEntity.SKINS; i++) {
                then("skin " + i, Action.SKIN, Mood.STILL, 30, never);
            }
            for (int i = 0; i < 4; i++) {
                then("phrase " + i, Action.PHRASE, Mood.STILL, 90, never);
            }
            when("blocks for him", Mood.STILL, 20, () -> {
                pat.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
                pat.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
                pat.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
                pat.storage().addItem(new ItemStack(Items.OAK_LOG, 64));
                pat.storage().addItem(new ItemStack(Items.OBSIDIAN, 10));
                pat.storage().addItem(new ItemStack(Items.FLINT_AND_STEEL));
            });
            then("tower", Action.BUILD_TOWER, Mood.STILL, 4000, follows);
            then("wall", Action.BUILD_WALL, Mood.STILL, 3000, follows);
            then("bridge", Action.BUILD_BRIDGE, Mood.STILL, 3000, follows);
            then("walk away from there", Action.FOLLOW, Mood.OWN_BUSINESS, 500, never);
            then("portal", Action.BUILD_PORTAL, Mood.STILL, 2000, follows);
            then("walk away again", Action.FOLLOW, Mood.OWN_BUSINESS, 500, never);
            when("an ore up there", Mood.STILL, 900, () -> {
                BlockPos spot = spotNear(8, 14);
                spot = (spot == null ? owner.blockPosition().south(8) : spot).above(9);
                for (BlockPos pos : BlockPos.betweenClosed(spot.offset(-1, 0, -1), spot.offset(1, 1, 1))) {
                    level.setBlock(pos, Blocks.STONE.defaultBlockState(), 2);
                }
                level.setBlock(spot, Blocks.GOLD_ORE.defaultBlockState(), 2);
                dev.naparnik.entity.Actions.mark(pat, owner, spot);
            });
            then("give all", Action.GIVE_ALL, Mood.STILL, 60, never);
            when("a pickaxe for him", Mood.STILL, 20, () -> pat.storage().addItem(new ItemStack(Items.IRON_PICKAXE)));
            then("coal", Action.COAL, Mood.STILL, 6000, () -> owner.getInventory().countItem(Items.COAL) >= 16);
            then("gold", Action.GOLD, Mood.STILL, 9000, () -> owner.getInventory().countItem(Items.RAW_GOLD) >= 3);
            when("night falls", Mood.STILL, 40, () -> level.setDayTime(14000));
            then("gunpowder", Action.POWDER, Mood.STILL, 6000, follows);
            then("to the stronghold", Action.STRONGHOLD, Mood.WITH_HIM, 24000, () -> pat.order() != Order.GUIDE);
            then("the end", Action.FOLLOW, Mood.STILL, 100, never);
            return;
        }
        if ("stronghold".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            then("to the stronghold", Action.STRONGHOLD, Mood.WITH_HIM, 40000, () -> pat.order() != Order.GUIDE);
            then("the end", Action.FOLLOW, Mood.STILL, 100, never);
            return;
        }
        if ("powder".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            when("night falls", Mood.STILL, 40, () -> level.setDayTime(13500));
            then("gunpowder", Action.POWDER, Mood.STILL, 7000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if (String.valueOf(System.getenv("PLAY_SCRIPT")).startsWith("nether-rods")) {
            then("arrives", null, Mood.STILL, 100, never);
            if ("nether-rods-inside".equals(System.getenv("PLAY_SCRIPT"))) { // they have found the fortress by themselves, and call him
                when("in the fortress", Mood.STILL, 100, () -> {
                    BlockPos inside = dev.naparnik.job.FortressProbe.corridorAwayFromTheBlazes((net.minecraft.server.level.ServerLevel) level, owner.blockPosition());
                    owner.setPos(inside.getX() + 0.5D, inside.getY(), inside.getZ() + 0.5D);
                    pat.teleportTo(inside.getX() + 0.5D, inside.getY(), inside.getZ() + 0.5D);
                });
            }
            then("rods", Action.RODS, "nether-rods-inside".equals(System.getenv("PLAY_SCRIPT")) ? Mood.OWN_BUSINESS : Mood.STILL, 16000, () -> pat.order() == Order.FOLLOW);
            when("write the list", Mood.STILL, 20, () -> {
                wants.clear();
                wants.put(OreKind.NUGGETS, 16);
                wants.put(OreKind.RODS, 5);
            });
            then("nuggets and rods from the list", Action.COLLECT, Mood.STILL, 16000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if ("nether-alone".equals(System.getenv("PLAY_SCRIPT"))) { // the owner is so far away that the game does not care what happens here
            then("arrives", null, Mood.STILL, 100, never);
            wants.put(OreKind.RODS, 6);
            wants.put(OreKind.PEARLS, 8);
            then("gets the list", Action.COLLECT, Mood.STILL, 40, never);
            events.put("rods and pearls all by himself", () -> owner.setPos(owner.getX() + 4000.0D, owner.getY(), owner.getZ()));
            then("rods and pearls all by himself", null, Mood.STILL, 26000,
                    () -> pat.hands().count(stack -> stack.is(Items.BLAZE_ROD)) >= 6 && pat.hands().count(stack -> stack.is(Items.ENDER_PEARL)) >= 8 || pat.order() == Order.FOLLOW);
            then("the end", Action.STAY, Mood.STILL, 60, never);
            return;
        }
        if (String.valueOf(System.getenv("PLAY_SCRIPT")).startsWith("nether-home")) { // they send him for pearls and go home to build, in the other world
            boolean list = "nether-home-list".equals(System.getenv("PLAY_SCRIPT"));
            boolean portals = name.endsWith("0"); // the other one has come here in a way he does not know
            then("arrives", null, Mood.STILL, 100, never);
            if (portals) {
                when("the portal", Mood.STILL, 20, () -> {
                    BlockPos gate = AdventureTest.portal(level, owner.blockPosition());
                    owner.setPos(gate.getX() + 0.5D, gate.getY(), gate.getZ() + 0.5D);
                    pat.teleportTo(gate.getX() + 0.5D, gate.getY(), gate.getZ() + 4.5D);
                });
            }
            wants.put(OreKind.PEARLS, 16);
            then("sends him for pearls", list ? Action.COLLECT : Action.PEARLS, Mood.STILL, 100, never);
            when("goes home", Mood.STILL, 40, () -> {
                away = true;
                ServerLevel home = level.getServer().overworld();
                BlockPos spot = home.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, new BlockPos(0, 0, 0).offset(home.getChunk(0, 0).getPos().getMiddleBlockX(), 0, 8));
                if (portals) {
                    AdventureTest.portal(home, spot);
                    Companions.watch(owner);
                }
                AdventureTest.goThrough(owner, home, spot);
            });
            for (int i = 1; i <= Integer.parseInt(System.getenv().getOrDefault("PLAY_MINUTES", "20")); i++) {
                then("builds at home, minute " + i, null, Mood.STILL, 1200, () -> owner.getInventory().countItem(Items.ENDER_PEARL) >= 8);
            }
            then("calls him", Action.CALL, Mood.STILL, 300, never);
            when("what they have got", Mood.STILL, 40, () -> note("PEARLS owner " + owner.getInventory().countItem(Items.ENDER_PEARL) + ", he " + pat.hands().count(stack -> stack.is(Items.ENDER_PEARL)) + ", lines " + chat.size()));
            return;
        }
        if ("nether-beds".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            when("gets wool, planks and a pickaxe", Mood.STILL, 20, () -> {
                pat.storage().addItem(new ItemStack(Items.DIAMOND_PICKAXE));
                pat.storage().addItem(new ItemStack(Items.STICK, 32));
                pat.storage().addItem(new ItemStack(Items.WHITE_WOOL, 64));
                pat.storage().addItem(new ItemStack(Items.OAK_PLANKS, 64));
                pat.storage().addItem(new ItemStack(Items.COBBLESTONE, 64));
            });
            wants.put(OreKind.NETHERITE, 12);
            then("netherite with beds", Action.COLLECT, Mood.STILL, 30000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if ("nether-list".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            when("gets a diamond pickaxe", Mood.STILL, 20, () -> {
                pat.storage().addItem(new ItemStack(Items.DIAMOND_PICKAXE));
                pat.storage().addItem(new ItemStack(Items.STICK, 32));
            });
            wants.put(OreKind.QUARTZ, 32);
            then("quartz", Action.COLLECT, Mood.STILL, 9000, () -> pat.order() == Order.FOLLOW);
            when("more", Mood.STILL, 60, () -> {
                wants.clear();
                wants.put(OreKind.NETHERITE, 4);
                wants.put(OreKind.QUARTZ, 16);
                wants.put(OreKind.POWDER, 2);
                wants.put(OreKind.IRON, 2);
            });
            then("netherite, quartz and powder", Action.COLLECT, Mood.STILL, 26000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if ("powder-list".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            wants.put(OreKind.POWDER, 8);
            then("powder by day", Action.COLLECT, Mood.STILL, 400, never);
            when("night falls", Mood.STILL, 7000, () -> level.setDayTime(13500));
            when("next morning", Mood.STILL, 40, () -> level.setDayTime(1000));
            when("coal too", Mood.STILL, 40, () -> {
                wants.put(OreKind.COAL, 16);
                wants.put(OreKind.POWDER, 10);
            });
            then("coal and powder by day", Action.COLLECT, Mood.STILL, 9000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if ("nether-pearls".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            then("to the forest", Action.PEARLS, Mood.WITH_HIM, 12000, () -> pat.order() != Order.GUIDE);
            then("pearls", null, Mood.WITH_HIM, 9000, () -> pat.order() == Order.FOLLOW);
            then("the end", null, Mood.STILL, 100, never);
            return;
        }
        if ("nether-lost".equals(System.getenv("PLAY_SCRIPT"))) { // seed 42: the owner waits on a hill, and he is down in a valley
            then("arrives", null, Mood.STILL, 100, never);
            when("the owner is over there", Mood.STILL, 60, () -> { owner.setPos(-119.5D, 70.0D, -284.5D); pat.teleportTo(-118.5D, 70.0D, -286.5D); });
            when("he is lost", Mood.STILL, 60, () -> { pat.setOrder(Order.STAY); pat.teleportTo(-106.5D, 49.0D, -328.5D); });
            then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 9000, () -> pat.order() != Order.LEAD);
            then("the end", Action.FOLLOW, Mood.STILL, 100, never);
            return;
        }
        if ("nethome".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 100, never);
            then("to the fortress", Action.RODS, Mood.WITH_HIM, 6000, () -> pat.order() != Order.GUIDE);
            then("follow in the fortress", Action.FOLLOW, Mood.OWN_BUSINESS, 1200, never);
            then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 9000, () -> pat.order() != Order.LEAD);
            then("the end", Action.FOLLOW, Mood.STILL, 100, never);
            return;
        }
        if ("nether".equals(System.getenv("PLAY_SCRIPT"))) {
            then("arrives", null, Mood.STILL, 200, never);
            then("what next", Action.NEXT_STEP, Mood.STILL, 40, never);
            then("to the fortress", Action.RODS, Mood.WITH_HIM, 24000, () -> pat.order() != Order.GUIDE);
            then("blaze rods", null, Mood.WITH_HIM, 6000, () -> pat.order() == Order.FOLLOW);
            then("follow in the fortress", Action.FOLLOW, Mood.OWN_BUSINESS, 900, never);
            then("trade", Action.BARTER, Mood.STILL, 4000, () -> pat.order() == Order.FOLLOW);
            then("to the warped forest", Action.WARPED_FOREST, Mood.WITH_HIM, 14000, () -> pat.order() != Order.GUIDE);
            then("pearls", Action.PEARLS, Mood.STILL, 5000, () -> pat.order() == Order.FOLLOW);
            then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 9000, () -> pat.order() != Order.LEAD);
            then("the end", Action.FOLLOW, Mood.STILL, 100, never);
            return;
        }
        if ("voice".equals(System.getenv("PLAY_SCRIPT"))) {
            everyLine();
            return;
        }
        if ("home".equals(System.getenv("PLAY_SCRIPT"))) {
            then("this is home", Action.SET_HOME, Mood.STILL, 40, never);
            then("walk off", null, Mood.OWN_BUSINESS, 900, never);
            then("list: 12 coal, 8 iron, 2 diamonds", Action.COLLECT, Mood.WITH_HIM, 2700, () -> pat.order() == Order.FOLLOW);
            then("mine together", Action.MINE, Mood.OWN_BUSINESS, 600, never);
            then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 4800, () -> pat.order() != Order.LEAD);
            then("hunt", Action.HUNT, Mood.STILL, 2400, () -> pat.order() == Order.FOLLOW);
            return;
        }
        then("look around", null, Mood.STILL, 60, never);
        then("this is home", Action.SET_HOME, Mood.STILL, 40, never);
        then("follow", Action.FOLLOW, Mood.STILL, 60, never);
        then("follow again", Action.FOLLOW, Mood.STILL, 60, never);
        then("walk off", null, Mood.OWN_BUSINESS, 900, never);
        then("chop", Action.CHOP, Mood.STILL, 4000, () -> pat.order() == Order.FOLLOW);
        then("follow after chopping", Action.FOLLOW, Mood.STILL, 100, never);
        then("diamonds from the surface", Action.DIAMONDS, Mood.STILL, 12000, () -> owner.getInventory().countItem(Items.DIAMOND) >= 3);
        then("follow after the diamonds", Action.FOLLOW, Mood.STILL, 300, () -> pat.distanceTo(owner) < 6.0F);
        then("list: 12 coal, 8 iron, 2 diamonds", Action.COLLECT, Mood.WITH_HIM, 9000, () -> pat.order() == Order.FOLLOW);
        then("follow in the mine", Action.FOLLOW, Mood.OWN_BUSINESS, 400, never);
        then("mine together", Action.MINE, Mood.OWN_BUSINESS, 1800, never);
        then("iron from the mine", Action.IRON, Mood.OWN_BUSINESS, 3600, () -> owner.getInventory().countItem(Items.RAW_IRON) >= 24);
        then("stay", Action.STAY, Mood.STILL, 100, never);
        then("wood from the mine", Action.CHOP, Mood.STILL, 6000, () -> pat.order() == Order.FOLLOW);
        then("call", Action.CALL, Mood.STILL, 200, never);
        then("call again", Action.CALL, Mood.STILL, 100, never);
        then("lead home", Action.LEAD_HOME, Mood.WITH_HIM, 4800, () -> pat.order() != Order.LEAD);
        then("hunt", Action.HUNT, Mood.STILL, 4000, () -> pat.order() == Order.FOLLOW);
        then("farm", Action.FARM, Mood.STILL, 300, never);
        then("unload", Action.DEPOSIT, Mood.STILL, 600, () -> pat.order() != Order.DEPOSIT);
        then("house", Action.BUILD_HOUSE, Mood.STILL, 4000, () -> pat.order() != Order.BUILD);
        then("find ore", Action.PROSPECT, Mood.OWN_BUSINESS, 6000, () -> has(Items.RAW_IRON) + has(Items.COAL) > 60 && pat.distanceTo(owner) < 8);
        then("the end", Action.FOLLOW, Mood.STILL, 200, never);
    }

    private int has(Item item) {
        return pat.hands().count(stack -> stack.is(item)) + owner.getInventory().countItem(item);
    }

    private int gained(net.minecraft.tags.TagKey<Item> tag) {
        int now = pat.hands().count(stack -> stack.is(tag));
        int then = before.entrySet().stream().filter(entry -> new ItemStack(entry.getKey()).is(tag)).mapToInt(Map.Entry::getValue).sum();
        return now - then;
    }

    private int gainedFood() {
        int now = 0;
        for (Item item : List.of(Items.BEEF, Items.PORKCHOP, Items.MUTTON, Items.CHICKEN, Items.RABBIT)) {
            now += has(item) - before.getOrDefault(item, 0);
        }
        return now;
    }

    // ------------------------------------------------------------------ diary

    void note(String text) {
        Naparnik.LOG.info("SELFTEST {} {}:{} [{}] {}", name, String.format("%02d", age / 1200), String.format("%02d", age / 20 % 60), step == null ? "" : step.name, text);
    }

    private static int stumbles;

    private void fault(String kind, String text) {
        if (kind.equals("stands about")) {
            recent.subList(Math.max(0, recent.size() - 12), recent.size()).forEach(line -> note("BEFORE " + line));
        }
        faults.merge(kind, 1, Integer::sum);
        note("!! " + kind + ": " + text);
    }

    void heard(Component message) {
        String text = message.getString();
        chat.add(text);
        note("chat " + text);
    }

    private String bag() {
        Map<Item, Integer> now = items();
        StringBuilder out = new StringBuilder();
        Set<Item> all = new java.util.LinkedHashSet<>(now.keySet());
        all.addAll(before.keySet());
        for (Item item : all) {
            int change = now.getOrDefault(item, 0) - before.getOrDefault(item, 0);
            if (change != 0) {
                out.append(change > 0 ? "+" : "").append(change).append(' ').append(net.minecraft.core.registries.BuiltInRegistries.ITEM.getKey(item).getPath()).append(", ");
            }
        }
        return out.toString();
    }

    private Map<Item, Integer> items() {
        Map<Item, Integer> now = new LinkedHashMap<>();
        for (int i = 0; i < pat.storage().getContainerSize(); i++) {
            ItemStack stack = pat.storage().getItem(i);
            if (!stack.isEmpty()) {
                now.merge(stack.getItem(), stack.getCount(), Integer::sum);
            }
        }
        ItemStack held = pat.getMainHandItem();
        if (!held.isEmpty()) {
            now.merge(held.getItem(), held.getCount(), Integer::sum);
        }
        return now;
    }

    private String where() {
        return (level.isPositionEntityTicking(pat.blockPosition()) ? "" : "FROZEN ") + "he " + pat.blockPosition().toShortString() + ", owner " + owner.blockPosition().toShortString() + ", " + (int) pat.distanceTo(owner) + " m, "
                + pat.order() + " <" + pat.busyWith() + ">" + ", anchor " + pat.anchor().toShortString() + ", free " + pat.hands().freeSlots() + ", hp " + (int) pat.getHealth() + (pat.getTarget() == null ? "" : ", fights " + pat.getTarget().getType().toShortString()) + ", hand " + pat.getMainHandItem()
                + (pat.getMainHandItem().isDamageableItem() ? " " + (pat.getMainHandItem().getMaxDamage() - pat.getMainHandItem().getDamageValue()) + " left" : "");
    }

    // ------------------------------------------------------------------ playing

    /** True when it is over. */
    boolean tick() {
        if (age == 0 && warmup++ < 100) { // until the world around has been loaded
            level.getChunkSource().move(owner);
            return false;
        }
        if (pat.isRemoved()) {
            List<CompanionEntity> alive = Companions.loaded(owner);
            if (alive.isEmpty()) {
                owner.serverLevel().getChunkSource().move(owner);
                if (gone % 20 == 10) {
                    Companions.stayTogether(owner);
                }
                if (++gone == 200) {
                    fault("vanished", "");
                }
                return false;
            }
            pat = alive.get(0);
            gone = 0;
            note("he has been fetched to " + pat.blockPosition().toShortString());
        }
        age++;
        since++;
        if (step == null || since > step.length || since > 40 && step.done.getAsBoolean()) {
            if (step != null) {
                finish();
            }
            step = script.poll();
            if (step == null) {
                Naparnik.LOG.info("SELFTEST {} DIARY {}", name, faults);
                return true;
            }
            begin();
        }
        watch();
        if (away) {
            owner.serverLevel().getChunkSource().move(owner);
            SelfTest.time = age;
            AdventureTest.lookAfter(owner);
            return false;
        }
        fights();
        live();
        level.getChunkSource().move(owner); // a real player loads the world around them
        if (age % 20 == 0) {
            Companions.stayTogether(owner);
        }
        return false;
    }

    private void begin() {
        since = 0;
        idleTotal = 0;
        walked = 0;
        before = items();
        note("== " + where());
        if (events.containsKey(step.name)) {
            events.get(step.name).run();
        }
        if (step.press != null) {
            press(step.press);
        }
    }

    /** What goes on the list next. */
    private final java.util.Map<OreKind, Integer> wants = new java.util.EnumMap<>(OreKind.class);

    void press(Action action) {
        if (action == Action.COLLECT) {
            pat.wishes().clear();
            if (wants.isEmpty()) {
                pat.wishes().want(OreKind.COAL, 12);
                pat.wishes().want(OreKind.IRON, 8);
                pat.wishes().want(OreKind.DIAMOND, 2);
            }
            wants.forEach(pat.wishes()::want);
        }
        long begin = System.nanoTime();
        saidBefore = pat.wit().said();
        pressed = action;
        pressedAt = age;
        pressing = true;
        Actions.perform(pat, owner, action);
        lastOrder = pat.order();
        if (System.nanoTime() - begin > 1_000_000_000L) {
            fault("the game stands still", action + " takes " + (System.nanoTime() - begin) / 1_000_000L + " ms");
        }
        pressing = false;
    }

    private void finish() {
        diamonds.removeIf(pos -> !level.getBlockState(pos).is(BlockTags.DIAMOND_ORES));
        note("done after " + since / 20 + " s, stood about for " + idleTotal / 20 + " s, went " + (int) walked + " m: " + bag() + (diamonds.isEmpty() ? "" : " DIAMONDS LEFT " + diamonds) + " " + where());
        if (!diamonds.isEmpty()) {
            fault("diamonds left behind", diamonds.toString());
            diamonds.clear();
        }
    }

    private void watch() {
        recent.add(String.format(java.util.Locale.ROOT, "%.2f %.2f %.2f %s below %s own %s target %s %s", pat.getX(), pat.getY(), pat.getZ(), pat.onGround() ? "ground" : "air",
                level.getBlockState(pat.blockPosition().below()).getBlock().getDescriptionId(), pat.hands().isOwn(pat.blockPosition().below()), pat.getTarget() == null ? "-" : pat.getTarget().getType().toShortString(), pat.busyWith()));
        if ("nether-steps".equals(System.getenv("PLAY_SCRIPT")) && pat.order() == Order.LEAD) {
            note("STEP " + recent.get(recent.size() - 1));
        }
        if (recent.size() > 50) {
            recent.remove(0);
        }
        long now = System.nanoTime();
        boolean thinks = pat.busyWith().contains("thinking");
        if (thinks) {
            longest = lastTick == 0L ? 0L : Math.max(longest, now - lastTick);
            thought++;
        } else if (thought > 0) {
            note("THOUGHT for " + thought + " ticks, the longest of them took " + longest / 1_000_000L + " ms");
            thought = 0;
            longest = 0L;
        }
        lastTick = thinks ? now : 0L;
        if (step != null && step.name.equals(System.getenv("PLAY_TRACE")) && age % 20 == 0) {
            StringBuilder near = new StringBuilder();
            for (Mob mob : level.getEntitiesOfClass(Mob.class, pat.getBoundingBox().inflate(48.0D, 24.0D, 48.0D), mob -> mob != pat)) {
                near.append(' ').append(mob.getType().toShortString()).append(' ').append(mob.blockPosition().toShortString()).append(pat.hasLineOfSight(mob) ? " seen" : "").append(" hp ").append((int) mob.getHealth());
            }
            note("TRACE " + recent.get(recent.size() - 1) + " |" + near);
        }
        if (pat.isInLava() && ++inLava % 10 == 1) {
            fault("in the lava", where());
            if (inLava == 1 || inLava % 400 == 1) {
                recent.forEach(line -> note("BEFORE " + line));
            }
        }
        if (pat.wit().said() != saidLines) {
            saidLines = pat.wit().said();
            if (saidLines > 0 && pat.wit().last() != null) {
                heard.add(pat.wit().last());
                note("SAYS " + pat.wit().last());
            }
        }
        if (pressedAt >= 0 && age - pressedAt == 12) {
            if (pat.wit().said() == saidBefore) {
                fault("no answer", pressed + " " + where());
            }
            pressedAt = -1;
        }
        if (pat.order() != lastOrder) {
            String last = String.join(" ", chat.subList(Math.max(0, chat.size() - 4), chat.size()));
            boolean finished = java.util.stream.Stream.of("Here is ", "The list is done", "Have a look", "What do you think", "in the chests", "see a field", "nothing to store").anyMatch(last::contains);
            if (lastOrder.isJob() && pat.order() == Order.FOLLOW && !finished) {
                fault("dropped the order by himself", lastOrder + " -> " + pat.order() + " " + where());
            } else {
                note("order " + lastOrder + " -> " + pat.order());
            }
            lastOrder = pat.order();
        }
        double moved = pat.position().distanceTo(lastPos);
        walked += Math.min(moved, 1.0D);
        if (moved > 3.0D) {
            fault("teleported", (int) moved + " m, " + where());
        }
        lastPos = pat.position();
        if (age % 40 == 0 && (pat.order() == Order.MINE || pat.order() == Order.PROSPECT) && pat.getTarget() == null && pat.blockPosition().distManhattan(pat.anchor()) > 12) {
            note("away from the face: " + where());
        }
        if (CompanionEntity.stumbles() > stumbles) {
            stumbles = CompanionEntity.stumbles();
            fault("lost his train of thought", where());
        }
        boolean busy = pat.swinging || pat.getTarget() != null || pat.position().distanceTo(idleSpot) > 1.0D;
        if (busy) {
            idleSpot = pat.position();
            idle = 0;
        } else if (pat.order().isJob() || pat.order() == Order.LEAD) {
            idle++;
            idleTotal += idle > 40 ? 1 : 0;
            if (idle == 160) {
                fault("stands about", where());
            }
        }
        if (age % 100 == 0 && pat.order() == Order.LEAD) {
            note("on the way: " + where());
        }
        if (pat.getHealth() < lastHealth - 1.5F && pat.getLastDamageSource() != null) {
            note("hurt by " + pat.getLastDamageSource().getMsgId() + " " + (int) lastHealth + " -> " + (int) pat.getHealth() + " " + where());
        }
        lastHealth = pat.getHealth();
        if (age % 1200 == 0) {
            note(".. " + where() + ", took " + bag());
        }
        if (age % 20 == 0 && (pat.order() == Order.MINE || pat.order() == Order.PROSPECT)) {
            BlockPos feet = pat.blockPosition();
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-9, -4, -9), feet.offset(9, 6, 9))) {
                if (level.getBlockState(pos).is(BlockTags.DIAMOND_ORES) && BlockSense.isExposed(level, pos) && diamonds.add(pos.immutable())) {
                    note("diamond ore in view at " + pos.toShortString());
                }
            }
        }
    }

    /** Now and then somebody comes out of the dark. */
    private void fights() {
        if (--nextFight <= 0 && owner.getY() < 50 && (step.mood != Mood.STILL)) {
            nextFight = 1300;
            Mob mob = (random.nextBoolean() ? EntityType.ZOMBIE : EntityType.SKELETON).create(level);
            BlockPos spot = spotNear(5, 9);
            if (spot != null) {
                mob.moveTo(spot.getX() + 0.5D, spot.getY(), spot.getZ() + 0.5D, 0.0F, 0.0F);
                level.addFreshEntity(mob);
                mob.setTarget(owner);
                note("a " + mob.getType().toShortString() + " attacks the owner");
            }
        }
        if (age % 12 == 0) {
            for (Mob mob : level.getEntitiesOfClass(Mob.class, owner.getBoundingBox().inflate(3.0D), other -> other instanceof Enemy && other.isAlive() && other.getTarget() == owner)) {
                owner.setLastHurtByMob(mob);
                mob.hurt(level.damageSources().playerAttack(owner), 3.0F);
                break;
            }
        }
    }

    private BlockPos spotNear(int from, int to) {
        for (int i = 0; i < 80; i++) {
            BlockPos pos = owner.blockPosition().offset(random.nextInt(to * 2 + 1) - to, random.nextInt(5) - 2, random.nextInt(to * 2 + 1) - to);
            if (!pos.closerThan(owner.blockPosition(), from) && standable(pos)) {
                Path way = pathTo(pos);
                if (way != null && way.canReach() && way.getNodeCount() < to * 3) {
                    return pos;
                }
            }
        }
        return null;
    }

    private boolean standable(BlockPos pos) {
        return BlockSense.isOpen(level, pos) && BlockSense.isOpen(level, pos.above()) && BlockSense.isFloor(level, pos.below());
    }

    private Path pathTo(BlockPos pos) {
        guide.setPos(owner.getX(), owner.getY(), owner.getZ());
        guide.setOnGround(true);
        return guide.getNavigation().createPath(pos, 0);
    }

    // ------------------------------------------------------------------ the owner

    private void live() {
        if (track.isEmpty() || track.peekLast().distanceTo(pat.position()) > 0.4D) {
            track.addLast(pat.position());
        }
        fall();
        switch (step.mood) {
            case STILL -> {
                if (age % 20 == 0) {
                    track.clear();
                }
            }
            case WITH_HIM -> goWithHim();
            case OWN_BUSINESS -> {
                track.clear();
                ownBusiness();
            }
        }
        owner.setOnGround(true);
    }

    private void fall() {
        if (BlockSense.isOpen(level, owner.blockPosition()) && level.getBlockState(BlockPos.containing(owner.getX(), owner.getY() - 0.4D, owner.getZ())).getCollisionShape(level, owner.blockPosition().below()).isEmpty()
                && level.getFluidState(owner.blockPosition()).isEmpty() && path == null && track.size() < 3) {
            owner.setPos(owner.getX(), owner.getY() - 0.4D, owner.getZ());
        }
    }

    /** Walks in his footsteps a few blocks behind, which is what somebody does who has sent him to dig stairs. */
    private void goWithHim() {
        path = null;
        double way = 0.0D;
        Vec3 from = owner.position();
        for (Vec3 point : track) {
            way += point.distanceTo(from);
            from = point;
        }
        double speed = way > 12.0D ? 0.28D : 0.216D;
        owner.setSprinting(speed > 0.25D);
        while (way > 4.0D && speed > 0.0D && !track.isEmpty()) {
            Vec3 next = track.peekFirst();
            double distance = next.distanceTo(owner.position());
            if (distance > 12.0D && age % 100 != 0) {
                break;
            }
            if (distance <= speed || distance > 12.0D) {
                owner.setPos(next.x, next.y, next.z);
                track.removeFirst();
                speed -= distance;
                way -= distance;
            } else {
                Vec3 to = owner.position().add(next.subtract(owner.position()).normalize().scale(speed));
                owner.setPos(to.x, to.y, to.z);
                speed = 0.0D;
            }
        }
        look(pat.getEyePosition());
    }

    private void ownBusiness() {
        owner.setSprinting(false);
        if (ore != null) {
            if (!BlockSense.isOre(level.getBlockState(ore))) {
                ore = null;
            } else if (Vec3.atCenterOf(ore).distanceTo(owner.getEyePosition()) < 4.6D) {
                look(Vec3.atCenterOf(ore));
                if (++cut > 30) {
                    cut = 0;
                    BlockState state = level.getBlockState(ore);
                    level.destroyBlock(ore, true, owner);
                    CommonEvents.onBlockBroken(owner, state);
                    note("the owner mines " + BlockSense.path(state));
                    ore = null;
                }
                return;
            }
        }
        if (path != null && node < path.getNodeCount() && goalAge++ < 400) {
            BlockPos next = path.getNodePos(node);
            Vec3 to = Vec3.atBottomCenterOf(next).subtract(owner.position());
            if (to.length() < 0.25D) {
                node++;
            } else {
                Vec3 stepped = owner.position().add(to.normalize().scale(Math.min(0.216D, to.length())));
                owner.setPos(stepped.x, stepped.y, stepped.z);
                look(Vec3.atCenterOf(next).add(0.0D, 1.0D, 0.0D));
            }
            return;
        }
        path = null;
        if (age % 20 != 0) {
            return;
        }
        goalAge = 0;
        node = 0;
        BlockPos feet = owner.blockPosition();
        if (feet.getY() < 60) {
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-14, -5, -14), feet.offset(14, 5, 14))) {
                BlockState state = level.getBlockState(pos);
                if (BlockSense.isWantedOre(state) && !state.is(BlockTags.DIAMOND_ORES) && !refused.contains(pos) && BlockSense.isExposed(level, pos)
                        && (ore == null || ore.distSqr(feet) > pos.distSqr(feet))) {
                    ore = pos.immutable();
                }
            }
            if (ore != null) {
                path = pathTo(ore);
                if (path == null || path.getEndNode() == null || Vec3.atCenterOf(ore).distanceTo(Vec3.atBottomCenterOf(path.getEndNode().asBlockPos()).add(0, 1.6D, 0)) > 4.6D) {
                    refused.add(ore);
                    ore = null;
                    path = null;
                } else {
                    return;
                }
            }
        }
        BlockPos spot = spotNear(8, 24);
        if (spot != null) {
            path = pathTo(spot);
        }
    }

    private void look(Vec3 at) {
        Vec3 way = at.subtract(owner.getEyePosition());
        owner.setYRot((float) Math.toDegrees(Math.atan2(-way.x, way.z)));
        owner.setYHeadRot(owner.getYRot());
        owner.setXRot((float) -Math.toDegrees(Math.atan2(way.y, way.horizontalDistance())));
    }
}
