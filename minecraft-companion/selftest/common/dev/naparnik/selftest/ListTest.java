package dev.naparnik.selftest;

import dev.naparnik.CommonEvents;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Voice;
import dev.naparnik.job.OreKind;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;

import java.util.ArrayList;
import java.util.List;

/** The list in both worlds: quartz, netherite and gunpowder, and the owner's things when they die in the lava. */
final class ListTest {
    private ListTest() {
    }

    static void nether() {
        if (System.getenv("ONLY_NUGGETS") != null) {
            nuggets();
            return;
        }
        fromTheNether();
        withoutPickaxe();
        nothingHere();
        ghasts();
        snatches();
        rodsOnHisOwn();
        pearlsOnHisOwn();
        nuggets();
    }

    /** Nobody else is in the warped forest, and the owner is so far away that the game does not care for it any more. */
    private static void pearlsOnHisOwn() {
        BlockPos feet = AdventureTest.room();
        BlockPos a = feet.offset(-26, -2, -26); // no more than 32768 blocks at once
        BlockPos b = feet.offset(26, 6, 26);
        SelfTest.level.getServer().getCommands().performPrefixedCommand(SelfTest.level.getServer().createCommandSourceStack().withLevel(SelfTest.level).withSuppressedOutput(),
                "fillbiome " + a.getX() + " " + a.getY() + " " + a.getZ() + " " + b.getX() + " " + b.getY() + " " + b.getZ() + " minecraft:warped_forest");
        SelfTest.fill(feet.offset(-22, -1, -22), feet.offset(22, -1, 22), Blocks.WARPED_NYLIUM.defaultBlockState());
        ServerPlayer owner = AdventureTest.golden(feet, "homebody");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        AdventureTest.armUp(companion);
        companion.wishes().want(OreKind.PEARLS, 2);
        SelfTest.CASES.add(new SelfTest.Case("gets ender pearls with the owner far away", 5600, () -> {
            if (SelfTest.time == 30) {
                Actions.collect(companion, owner);
            }
            // The endermen keep to the rules of the world, and the other tests do not want any guests.
            SelfTest.level.getGameRules().getRule(net.minecraft.world.level.GameRules.RULE_DOMOBSPAWNING).set(SelfTest.time > 40 && companion.hands().count(stack -> stack.is(Items.ENDER_PEARL)) < 2, SelfTest.level.getServer());
            if (SelfTest.time == 40) {
                owner.setPos(owner.getX(), owner.getY(), owner.getZ() + 6000.0D);
            }
            SelfTest.dbg("PEARLS " + companion.wishes().write(null), companion);
            return companion.hands().count(stack -> stack.is(Items.ENDER_PEARL)) >= 2;
        }, () -> SelfTest.describe(companion) + " biome " + SelfTest.level.getBiome(feet).unwrapKey()));
    }

    /** The owner stands much too far away for the spawner to notice them. */
    private static void rodsOnHisOwn() {
        BlockPos feet = AdventureTest.room();
        BlockPos cage = feet.offset(20, 1, 20);
        SelfTest.level.setBlock(cage, Blocks.SPAWNER.defaultBlockState(), 3);
        ((net.minecraft.world.level.block.entity.SpawnerBlockEntity) SelfTest.level.getBlockEntity(cage)).getSpawner().setEntityId(EntityType.BLAZE, SelfTest.level, SelfTest.level.getRandom(), cage);
        ServerPlayer owner = AdventureTest.golden(feet.offset(-20, 0, -20), "away");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        AdventureTest.armUp(companion);
        companion.wishes().want(OreKind.RODS, 2);
        SelfTest.CASES.add(new SelfTest.Case("gets blaze rods while the owner is far from the spawner", 5600, () -> {
            if (SelfTest.time == 30) {
                Actions.collect(companion, owner);
            }
            SelfTest.dbg("RODS " + companion.wishes().write(null), companion);
            return owner.getInventory().countItem(Items.BLAZE_ROD) >= 2 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " owner has " + owner.getInventory().countItem(Items.BLAZE_ROD)));
    }

    private static void nuggets() {
        BlockPos feet = AdventureTest.room();
        SelfTest.fill(feet.offset(16, 1, -2), feet.offset(16, 2, 0), Blocks.NETHER_GOLD_ORE.defaultBlockState());
        SelfTest.fill(feet.offset(17, 0, -6), feet.offset(22, 6, 6), Blocks.NETHERRACK.defaultBlockState());
        ServerPlayer owner = AdventureTest.golden(feet.offset(-6, 0, 0), "gardener");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.STICK, 24));
        SelfTest.CASES.add(new SelfTest.Case("sees gold across the cave and brings the nuggets", 2400, () -> {
            if (SelfTest.time == 30) {
                dev.naparnik.ChatEar.hear(owner, "bring 8 gold nuggets");
                SelfTest.check("nuggets in the chat", companion.wishes().wanted(OreKind.NUGGETS) == 8 && companion.wishes().wanted(OreKind.GOLD) == 0 && companion.order() == Order.PROSPECT);
            }
            SelfTest.dbg("NUGGETS " + companion.wishes().write(null) + " gold " + dev.naparnik.entity.BlockSense.path(SelfTest.level.getBlockState(feet.offset(16, 1, -1))) + " can " + companion.hands().canHarvest(Blocks.NETHER_GOLD_ORE.defaultBlockState()), companion);
            return owner.getInventory().countItem(Items.GOLD_NUGGET) >= 8 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " owner has " + owner.getInventory().countItem(Items.GOLD_NUGGET)));
    }

    static void powder() {
        if (System.getenv("ONLY_TIDY") != null) {
            for (int i = 0; i < 8; i++) {
                picksUpWhatLiesAbout();
            }
            return;
        }
        SelfTest.level.setDayTime(6000);
        waitsForNight();
        digsAndHunts();
        picksUpWhatLiesAbout();
    }

    private static void fromTheNether() {
        BlockPos feet = AdventureTest.room();
        SelfTest.fill(feet.offset(8, 0, -8), feet.offset(20, 6, 8), Blocks.NETHERRACK.defaultBlockState());
        SelfTest.fill(feet.offset(8, 0, -2), feet.offset(10, 1, -1), Blocks.NETHER_QUARTZ_ORE.defaultBlockState());
        SelfTest.fill(feet.offset(8, 1, 3), feet.offset(9, 1, 3), Blocks.ANCIENT_DEBRIS.defaultBlockState());
        ServerPlayer owner = AdventureTest.golden(feet, "smith");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 3));
        companion.storage().addItem(new ItemStack(Items.STICK, 24));
        companion.wishes().want(OreKind.QUARTZ, 8);
        companion.wishes().want(OreKind.NETHERITE, 2);
        companion.wishes().want(OreKind.COAL, 5);
        SelfTest.CASES.add(new SelfTest.Case("brings quartz and netherite from the Nether", 4800, () -> {
            if (SelfTest.time == 30) {
                Actions.collect(companion, owner);
                SelfTest.check("makes a diamond pickaxe for the netherite", SelfTest.count(companion, Items.DIAMOND_PICKAXE) == 1 && companion.order() == Order.PROSPECT);
            }
            SelfTest.dbg("NLIST " + companion.wishes().write(null), companion);
            return owner.getInventory().countItem(Items.QUARTZ) >= 8 && owner.getInventory().countItem(Items.ANCIENT_DEBRIS) >= 2 && companion.order() == Order.FOLLOW
                    && companion.wishes().lacks(kind -> kind == OreKind.COAL) && !companion.wishes().lacks(kind -> kind != OreKind.COAL);
        }, () -> SelfTest.describe(companion) + " owner has quartz " + owner.getInventory().countItem(Items.QUARTZ) + " debris " + owner.getInventory().countItem(Items.ANCIENT_DEBRIS)));
    }

    private static void withoutPickaxe() {
        BlockPos feet = AdventureTest.room();
        ServerPlayer owner = AdventureTest.golden(feet, "poor");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.wishes().want(OreKind.NETHERITE, 4);
        Actions.perform(companion, owner, Action.COLLECT);
        SelfTest.check("does not go for netherite with a stone pickaxe", companion.order() == Order.FOLLOW && Voice.REFUSALS.contains(companion.wit().last()));
        companion.wishes().want(OreKind.QUARTZ, 4);
        Actions.perform(companion, owner, Action.COLLECT);
        SelfTest.check("goes for the quartz all the same", companion.order() == Order.PROSPECT);
        companion.discard();
    }

    private static void nothingHere() {
        BlockPos feet = AdventureTest.room();
        ServerPlayer owner = AdventureTest.golden(feet, "lost");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.wishes().want(OreKind.IRON, 4);
        Actions.perform(companion, owner, Action.COLLECT);
        SelfTest.check("does not look for iron in the Nether", companion.order() == Order.FOLLOW && Voice.REFUSALS.contains(companion.wit().last()));
        dev.naparnik.ChatEar.hear(owner, "собери 20 кварца и 4 назирита");
        SelfTest.check("quartz and netherite in the chat", companion.wishes().wanted(OreKind.QUARTZ) == 20 && companion.wishes().wanted(OreKind.NETHERITE) == 4 && companion.wishes().wanted(OreKind.IRON) == 0
                && companion.order() == Order.PROSPECT);
        dev.naparnik.ChatEar.hear(owner, "bring 12 gunpowder");
        SelfTest.check("gunpowder in the chat", companion.wishes().wanted(OreKind.POWDER) == 12 && companion.wishes().wanted(OreKind.QUARTZ) == 0);
        companion.discard();
    }

    private static void ghasts() {
        BlockPos feet = AdventureTest.room();
        ServerPlayer owner = AdventureTest.golden(feet, "gunner");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        AdventureTest.armUp(companion);
        companion.wishes().want(OreKind.POWDER, 1);
        List<Mob> game = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            game.add(AdventureTest.mob(EntityType.GHAST, feet.offset(-14 + i * 7, 6, 14)));
        }
        SelfTest.CASES.add(new SelfTest.Case("shoots ghasts for the powder on the list", 3600, () -> {
            if (SelfTest.time == 30) {
                Actions.collect(companion, owner);
            }
            SelfTest.dbg("GHASTS left " + game.stream().filter(Mob::isAlive).count(), companion);
            return owner.getInventory().countItem(Items.GUNPOWDER) >= 1 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " left " + game.stream().filter(Mob::isAlive).count() + " has " + SelfTest.count(companion, Items.GUNPOWDER)));
    }

    /** What happens to a real player's things is shown in the client; here only that nothing gets lost on the way. */
    private static void snatches() {
        BlockPos feet = AdventureTest.room();
        SelfTest.fill(feet.offset(6, -3, -4), feet.offset(12, -1, 4), Blocks.LAVA.defaultBlockState());
        ServerPlayer owner = AdventureTest.golden(feet, "burnt");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        List<ItemEntity> drops = new ArrayList<>();
        drops.add(new ItemEntity(SelfTest.level, feet.getX() + 8.5D, feet.getY() - 1.0D, feet.getZ() + 0.5D, new ItemStack(Items.DIAMOND_SWORD)));
        drops.add(new ItemEntity(SelfTest.level, feet.getX() + 8.5D, feet.getY() - 1.0D, feet.getZ() + 0.5D, new ItemStack(Items.GOLDEN_APPLE, 7)));
        SelfTest.CASES.add(new SelfTest.Case("keeps what would burn and hands it over", 900, () -> {
            if (SelfTest.time == 40) {
                owner.moveTo(feet.getX() + 5.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
                CommonEvents.onDrops(owner, drops);
                SelfTest.check("nothing is left in the lava", drops.isEmpty());
            }
            return SelfTest.time > 40 && owner.getInventory().countItem(Items.DIAMOND_SWORD) == 1 && owner.getInventory().countItem(Items.GOLDEN_APPLE) == 7;
        }, () -> SelfTest.describe(companion)));
        BlockPos other = AdventureTest.room();
        ServerPlayer safe = AdventureTest.golden(other, "fallen");
        SelfTest.hire(safe);
        List<ItemEntity> there = new ArrayList<>(List.of(new ItemEntity(SelfTest.level, other.getX() + 0.5D, other.getY(), other.getZ() + 0.5D, new ItemStack(Items.DIAMOND))));
        CommonEvents.onDrops(safe, there);
        SelfTest.check("leaves the rest lying to be collected", there.size() == 1);
    }

    // ------------------------------------------------------------------ in the overworld

    /** Only powder is wanted, and it is day. */
    private static void waitsForNight() {
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "sleepy");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        AdventureTest.armUp(companion);
        companion.wishes().want(OreKind.POWDER, 2);
        List<Mob> game = new ArrayList<>();
        boolean[] waited = {false};
        SelfTest.CASES.add(new SelfTest.Case("goes for the powder as soon as it is dark", 4800, () -> {
            if (SelfTest.time == 30) {
                Actions.collect(companion, owner);
            } else if (SelfTest.time == 200) {
                waited[0] = companion.order() == Order.FOLLOW;
                SelfTest.level.setDayTime(14000);
                for (int i = 0; i < 6; i++) {
                    game.add(AdventureTest.mob(EntityType.CREEPER, feet.offset(18 + i % 2 * 4, 0, -10 + i * 4)));
                }
            }
            SelfTest.dbg("NIGHT left " + game.stream().filter(Mob::isAlive).count() + " " + companion.wishes().write(null), companion);
            return SelfTest.time > 220 && waited[0] && owner.getInventory().countItem(Items.GUNPOWDER) >= 2 && companion.order() == Order.FOLLOW && !companion.wishes().lacks(kind -> true);
        }, () -> SelfTest.describe(companion) + " waited " + waited[0] + " left " + game.stream().filter(Mob::isAlive).count() + " owner has " + owner.getInventory().countItem(Items.GUNPOWDER)));
    }

    /** Statistics: how many creepers he gets before they blow up, with a gun and with a sword. */
    static void creepers() {
        SelfTest.level.setDayTime(14000);
        int[] shot = new int[4];
        int[] blown = new int[4];
        int[] all = new int[4];
        for (int n = 0; n < 12; n++) {
            int kind = n % 4;
            BlockPos feet = n % 4 < 2 ? SelfTest.arena() : AdventureTest.cave(7);
            ServerPlayer owner = SelfTest.player(feet.offset(0, 0, n % 4 < 2 ? -14 : 0), "blast" + n);
            owner.setOnGround(true);
            CompanionEntity companion = SelfTest.hire(owner);
            if (kind % 2 == 0) {
                AdventureTest.armUp(companion);
            } else {
                companion.storage().addItem(new ItemStack(Items.IRON_SWORD));
                companion.storage().addItem(new ItemStack(Items.COOKED_BEEF, 32));
            }
            List<Mob> game = new ArrayList<>();
            java.util.Set<Mob> counted = new java.util.HashSet<>();
            int number = n;
            SelfTest.CASES.add(new SelfTest.Case("creepers " + n, 1500, () -> {
                if (SelfTest.time == 30) {
                    for (int i = 0; i < 4; i++) {
                        game.add(AdventureTest.mob(EntityType.CREEPER, number % 4 < 2 ? feet.offset(-9 + i * 6, 0, 12) : feet.offset(-10, 0, -9 + i * 6)));
                    }
                    Actions.perform(companion, owner, Action.POWDER);
                }
                for (Mob mob : game) {
                    if (!mob.isAlive() && counted.add(mob)) {
                        all[kind]++;
                        (mob.isDeadOrDying() ? shot : blown)[kind]++;
                    }
                }
                if (SelfTest.time % 100 == 0 && number == 0) {
                    dev.naparnik.Naparnik.LOG.info("CREEPERS gun: {} of {} blown up, sword: {} of {} blown up, cave gun: {} of {}, cave sword: {} of {}", blown[0], all[0], blown[1], all[1], blown[2], all[2], blown[3], all[3]);
                }
                return SelfTest.time > 1400;
            }, () -> SelfTest.describe(companion)));
        }
    }

    /** Coal in a cave, and creepers in there too. */
    private static void digsAndHunts() {
        BlockPos feet = AdventureTest.cave(7);
        SelfTest.fill(feet.offset(10, 0, -3), feet.offset(12, 1, -2), Blocks.COAL_ORE.defaultBlockState());
        ServerPlayer owner = SelfTest.player(feet, "collier");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        AdventureTest.armUp(companion);
        companion.storage().addItem(new ItemStack(Items.STICK, 24));
        companion.wishes().want(OreKind.COAL, 4);
        companion.wishes().want(OreKind.POWDER, 1);
        List<Mob> game = new ArrayList<>();
        SelfTest.CASES.add(new SelfTest.Case("digs coal and brings the creepers' powder too", 4800, () -> {
            if (SelfTest.time == 30) {
                for (int i = 0; i < 4; i++) {
                    game.add(AdventureTest.mob(EntityType.CREEPER, feet.offset(-10, 0, -9 + i * 6)));
                }
                Actions.collect(companion, owner);
            }
            if ((SelfTest.time == 900 || SelfTest.time == 1700) && SelfTest.count(companion, Items.GUNPOWDER) + owner.getInventory().countItem(Items.GUNPOWDER) == 0) {
                for (int i = 0; i < 3; i++) { // one in three leaves nothing behind, and some blow up
                    game.add(AdventureTest.mob(EntityType.CREEPER, feet.offset(-10, 0, -8 + i * 8)));
                }
            }
            SelfTest.dbg("COLLIER left " + game.stream().filter(Mob::isAlive).count() + " " + companion.wishes().write(null), companion);
            return SelfTest.time > 40 && owner.getInventory().countItem(Items.GUNPOWDER) >= 1 && owner.getInventory().countItem(Items.COAL) >= 4 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " left " + game.stream().filter(Mob::isAlive).count() + " powder " + owner.getInventory().countItem(Items.GUNPOWDER) + " coal " + owner.getInventory().countItem(Items.COAL)));
    }

    private static void picksUpWhatLiesAbout() {
        BlockPos feet = AdventureTest.cave(7);
        SelfTest.fill(feet.offset(10, 0, -3), feet.offset(12, 1, -2), Blocks.COAL_ORE.defaultBlockState());
        ServerPlayer owner = SelfTest.player(feet, "tidy" + SelfTest.slot);
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.STICK, 24));
        companion.wishes().want(OreKind.COAL, 4);
        companion.wishes().want(OreKind.POWDER, 3);
        SelfTest.CASES.add(new SelfTest.Case("fetches powder that lies about", 2400, () -> {
            if (SelfTest.time == 30) {
                ItemEntity item = new ItemEntity(SelfTest.level, feet.getX() - 10.5D, feet.getY(), feet.getZ() + 9.5D, new ItemStack(Items.GUNPOWDER, 3));
                SelfTest.level.addFreshEntity(item);
                Actions.collect(companion, owner);
            }
            SelfTest.dbg("TIDY " + companion.wishes().write(null), companion);
            return owner.getInventory().countItem(Items.GUNPOWDER) >= 3 && owner.getInventory().countItem(Items.COAL) >= 4 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " powder " + owner.getInventory().countItem(Items.GUNPOWDER) + " coal " + owner.getInventory().countItem(Items.COAL)));
    }
}
