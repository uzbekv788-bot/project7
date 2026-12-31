package dev.naparnik.selftest;

import dev.naparnik.ChatEar;
import dev.naparnik.Knowledge;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Stance;
import dev.naparnik.entity.Voice;
import dev.naparnik.job.OreKind;
import dev.naparnik.platform.Compat;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.piglin.Piglin;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** The Nether, what the owner points at, and what he knows. */
final class AdventureTest {
    private static final BlockState AIR = Blocks.AIR.defaultBlockState();
    private static final BlockState STONE = Blocks.STONE.defaultBlockState();
    private static final BlockState LAVA = Blocks.LAVA.defaultBlockState();
    private static final BlockState NETHERRACK = Blocks.NETHERRACK.defaultBlockState();

    private AdventureTest() {
    }

    // ------------------------------------------------------------------ in the Nether

    static void nether() {
        fallsIntoLava(false);
        fallsIntoLava(true);
        acrossALake();
        standsAtTheEdge();
        leavesPiglinsAlone();
        trades();
        goldForTheOwner();
        potionForTheOwner();
        rods();
        pearls();
        luresThemOver();
    }

    /** Endermen on the other side of a lake of lava, and nothing to build a bridge with. */
    private static void luresThemOver() {
        BlockPos feet = room();
        SelfTest.fill(feet.offset(-2, -3, -24), feet.offset(10, -1, 24), LAVA);
        SelfTest.fill(feet.offset(-24, 0, -24), feet.offset(-20, 6, 24), Blocks.NETHER_BRICKS.defaultBlockState());
        ServerPlayer owner = golden(feet.offset(-12, 0, 0), "staring");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        armUp(companion);
        List<Mob> game = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            game.add(mob(EntityType.ENDERMAN, feet.offset(16 + i % 2 * 4, 0, -12 + i * 6)));
        }
        SelfTest.CASES.add(new SelfTest.Case("looks endermen in the eyes and lets them come", 1600, () -> {
            if (SelfTest.time == 30) {
                Actions.perform(companion, owner, Action.PEARLS);
            }
            SelfTest.dbg("LURE left " + game.stream().filter(Mob::isAlive).count(), companion);
            if (companion.isInLava()) {
                throw new IllegalStateException("into the lava at " + SelfTest.time);
            }
            return game.stream().filter(Mob::isAlive).count() <= 1;
        }, () -> SelfTest.describe(companion) + " left " + game.stream().filter(Mob::isAlive).count()));
    }

    // ------------------------------------------------------------------ through portals

    /** In a world of their own, where nobody but these owners keeps the overworld awake. */
    static void portals() {
        comesAlong();
        staysAtWork();
        comesWhenCalled();
        goesBackToWork();
        bringsWhatHeHas(false);
        bringsWhatHeHas(true);
        ownsUpToNothing();
    }

    private static ServerLevel netherWorld() {
        return SelfTest.level.getServer().getLevel(Level.NETHER);
    }

    /** Four blocks of a lit portal, and room in front of it. */
    static BlockPos portal(ServerLevel level, BlockPos feet) {
        for (int cx = -2; cx <= 2; cx++) {
            for (int cz = -2; cz <= 2; cz++) {
                level.getChunk((feet.getX() >> 4) + cx, (feet.getZ() >> 4) + cz);
            }
        }
        if (level.dimension() == Level.NETHER) {
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-9, -3, -9), feet.offset(9, 8, 9))) {
                level.setBlock(pos, pos.getY() < feet.getY() || Math.abs(pos.getX() - feet.getX()) == 9 || Math.abs(pos.getZ() - feet.getZ()) == 9 ? NETHERRACK : AIR, 2);
            }
        }
        for (int x = -1; x <= 2; x++) {
            for (int y = -1; y <= 3; y++) {
                boolean frame = x == -1 || x == 2 || y == -1 || y == 3;
                level.setBlock(feet.offset(x, y, 0), frame ? Blocks.OBSIDIAN.defaultBlockState() : Blocks.NETHER_PORTAL.defaultBlockState(), 2 | 16);
            }
        }
        return feet;
    }

    /** A player the server knows, so that he is looked for in every world. */
    @SuppressWarnings("unchecked")
    static ServerPlayer member(BlockPos feet, String name) {
        ServerPlayer owner = SelfTest.player(feet, name);
        var list = SelfTest.level.getServer().getPlayerList();
        try {
            for (var field : net.minecraft.server.players.PlayerList.class.getDeclaredFields()) {
                if (java.util.Map.class.isAssignableFrom(field.getType())) {
                    field.setAccessible(true);
                    ((java.util.Map<java.util.UUID, ServerPlayer>) field.get(list)).put(owner.getUUID(), owner);
                    break;
                }
            }
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
        if (list.getPlayer(owner.getUUID()) != owner) {
            throw new IllegalStateException("the server does not know " + name);
        }
        return owner;
    }

    static void goThrough(ServerPlayer owner, ServerLevel to, BlockPos exit) {
        ServerLevel before = owner.serverLevel();
        before.removePlayerImmediately(owner, net.minecraft.world.entity.Entity.RemovalReason.CHANGED_DIMENSION);
        try {
            for (var field : net.minecraft.world.entity.Entity.class.getDeclaredFields()) {
                if (field.getType() == net.minecraft.world.entity.Entity.RemovalReason.class) {
                    field.setAccessible(true);
                    field.set(owner, null);
                }
            }
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
        owner.setServerLevel(to);
        owner.moveTo(exit.getX() + 0.5D, exit.getY(), exit.getZ() + 0.5D, 0.0F, 0.0F);
        to.addNewPlayer(owner);
        if (owner.level() != to || before.players().contains(owner)) {
            throw new IllegalStateException("the owner has not gone through");
        }
        owner.moveTo(exit.getX() + 0.5D, exit.getY(), exit.getZ() + 0.5D, 0.0F, 0.0F);
        for (long chunk : before.getForcedChunks().toLongArray()) { // nothing but he himself keeps that world awake
            before.setChunkForced(net.minecraft.world.level.ChunkPos.getX(chunk), net.minecraft.world.level.ChunkPos.getZ(chunk), false);
        }
        dev.naparnik.data.Companions.watch(owner);
    }

    /** What the server does for the players on its list. */
    static void lookAfter(ServerPlayer owner) {
        if (SelfTest.time % 5 == 0) {
            dev.naparnik.data.Companions.watch(owner);
        }
        if (SelfTest.time % 20 == 0) {
            dev.naparnik.data.Companions.stayTogether(owner);
        }
    }

    private static CompanionEntity his(ServerPlayer owner) {
        List<CompanionEntity> found = dev.naparnik.data.Companions.loaded(owner);
        return found.isEmpty() ? null : found.get(0);
    }

    /** The owner goes into the Nether: he walks to the portal and comes out of the other one. */
    private static void comesAlong() {
        BlockPos here = portal(SelfTest.level, SelfTest.arena());
        BlockPos there = portal(netherWorld(), new BlockPos(3000, 70, 0));
        ServerPlayer owner = member(here, "traveller");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(here.getX() + 0.5D, here.getY(), here.getZ() + 14.5D);
        companion.storage().addItem(new ItemStack(Items.EMERALD, 7));
        double[] last = {99.0D, 0.0D};
        SelfTest.CASES.add(new SelfTest.Case("walks through the portal after the owner", 700, () -> {
            lookAfter(owner);
            if (SelfTest.time == 100) {
                goThrough(owner, netherWorld(), there);
            }
            if (!companion.isRemoved()) {
                last[0] = companion.position().distanceTo(Vec3.atBottomCenterOf(here));
                last[1] = SelfTest.time;
                return false;
            }
            CompanionEntity now = his(owner);
            if (last[0] > 2.5D) {
                throw new IllegalStateException("he has vanished " + last[0] + " blocks from the portal at tick " + last[1]);
            }
            return now != null && now.level() == netherWorld() && now.tickCount > 20 && now.distanceTo(owner) < 8.0F && SelfTest.count(now, Items.EMERALD) == 7 && now.order() == dev.naparnik.entity.Order.FOLLOW;
        }, () -> "vanished " + last[0] + " blocks from it at " + last[1] + " now " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** He has got a list of ores when the owner goes into the Nether: he stays, digs, and brings it through the portal. */
    private static void staysAtWork() {
        BlockPos here = portal(SelfTest.level, SelfTest.arena());
        BlockPos there = portal(netherWorld(), new BlockPos(3300, 70, 0));
        SelfTest.fill(here.offset(-6, 0, 18), here.offset(6, 4, 24), STONE);
        SelfTest.fill(here.offset(-1, 0, 17), here.offset(1, 2, 18), Blocks.COAL_ORE.defaultBlockState());
        ServerPlayer owner = member(here, "far away");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(here.getX() + 0.5D, here.getY(), here.getZ() + 12.5D);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.wishes().clear();
        companion.wishes().want(dev.naparnik.job.OreKind.COAL, 8);
        int[] away = {0};
        SelfTest.CASES.add(new SelfTest.Case("goes on digging without the owner and brings it through the portal", 5000, () -> {
            lookAfter(owner);
            SelfTest.dbg("ACROSS", his(owner) == null ? companion : his(owner));
            if (SelfTest.time == 30) {
                dev.naparnik.entity.Actions.collect(companion, owner);
            }
            if (SelfTest.time == 130) { // he has set to work
                goThrough(owner, netherWorld(), there);
            }
            CompanionEntity now = his(owner);
            away[0] += now != null && now.level() != owner.level() && SelfTest.time > 130 ? 1 : 0;
            if (companion.isRemoved() && away[0] < 100) {
                throw new IllegalStateException("he has left his work after " + away[0] + " ticks: " + companion.getRemovalReason() + " " + companion.door() + " " + SelfTest.describe(companion) + " now " + (now == null ? null : SelfTest.describe(now)));
            }
            return owner.getInventory().countItem(Items.COAL) >= 8 && now != null && now.level() == netherWorld() && now.order() == dev.naparnik.entity.Order.FOLLOW;
        }, () -> "ticks alone " + away[0] + " coal " + owner.getInventory().countItem(Items.COAL) + " " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** The owner went through it long ago, when nobody was watching. */
    static void findsAnOldPortal() {
        BlockPos here = portal(SelfTest.level, SelfTest.arena().offset(0, 0, 0));
        BlockPos there = portal(netherWorld(), new BlockPos(here.getX() / 8 + 5, 70, here.getZ() / 8 - 4));
        ServerPlayer owner = member(there, "old hand");
        goThrough(owner, netherWorld(), there);
        owner.moveTo(there.getX() + 6.5D, there.getY(), there.getZ() + 5.5D, 0.0F, 0.0F);
        double[] last = {99.0D};
        CompanionEntity[] him = {null};
        SelfTest.CASES.add(new SelfTest.Case("finds an old portal by himself", 900, () -> {
            if (him[0] == null) { // he has been in the overworld all the time
                him[0] = dev.naparnik.data.Companions.hire(owner, null);
                CompanionEntity first = him[0];
                him[0] = dev.naparnik.data.Companions.putInto(first, SelfTest.level, here.offset(0, 0, 18));
                return false;
            }
            lookAfter(owner);
            if (!him[0].isRemoved()) {
                last[0] = him[0].position().distanceTo(Vec3.atBottomCenterOf(here));
                return false;
            }
            CompanionEntity now = his(owner);
            if (last[0] > 2.5D) {
                throw new IllegalStateException("he has vanished " + last[0] + " blocks from the portal");
            }
            return now != null && now.level() == netherWorld() && now.distanceTo(owner) < 8.0F;
        }, () -> "vanished " + last[0] + " blocks from it, now " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** The game was closed while he was at work in the overworld and the owner in the Nether. */
    static void afterRestart() {
        SelfTest.level = netherWorld();
        ServerPlayer owner = member(new BlockPos(3900, 70, 0), "patient one");
        int[] seen = {0};
        SelfTest.CASES.add(new SelfTest.Case("goes on with his work in the other world after a restart", 900, () -> {
            lookAfter(owner);
            CompanionEntity now = his(owner);
            if (now != null && now.level() == owner.level()) {
                throw new IllegalStateException("he was brought here at " + SelfTest.time + " " + SelfTest.describe(now));
            }
            seen[0] += now != null && now.busyWith().contains("ProspectJob") ? 1 : 0;
            return seen[0] > 400;
        }, () -> "seen at work for " + seen[0] + " " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** The owner calls from the Nether: he drops his work and comes on foot, too. */
    private static void comesWhenCalled() {
        BlockPos here = portal(SelfTest.level, SelfTest.arena());
        BlockPos there = portal(netherWorld(), new BlockPos(3600, 70, 0));
        ServerPlayer owner = member(here, "caller");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(here.getX() + 0.5D, here.getY(), here.getZ() + 16.5D);
        double[] last = {99.0D};
        SelfTest.CASES.add(new SelfTest.Case("comes through the portal when he is called", 900, () -> {
            lookAfter(owner);
            if (SelfTest.time == 30) {
                companion.setOrder(dev.naparnik.entity.Order.STAY);
            }
            if (SelfTest.time == 100) {
                goThrough(owner, netherWorld(), there);
            }
            if (SelfTest.time > 100 && SelfTest.time < 160 && (companion.isRemoved() || companion.door() != null)) {
                throw new IllegalStateException("he was told to stay");
            }
            if (SelfTest.time == 160) {
                dev.naparnik.data.Companions.callAll(owner);
            }
            if (!companion.isRemoved()) {
                last[0] = companion.position().distanceTo(Vec3.atBottomCenterOf(here));
                return false;
            }
            CompanionEntity now = his(owner);
            if (last[0] > 2.5D) {
                throw new IllegalStateException("he has vanished " + last[0] + " blocks from the portal");
            }
            return now != null && now.level() == netherWorld() && now.distanceTo(owner) < 8.0F && now.order() == dev.naparnik.entity.Order.FOLLOW;
        }, () -> "vanished " + last[0] + " blocks from it, now " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** Called back before he is done: he hands over what he has got until then, also if there is no portal he knows of. */
    private static void bringsWhatHeHas(boolean otherWorld) {
        BlockPos here = SelfTest.arena();
        BlockPos there = new BlockPos(otherWorld ? 3900 : 4200, 70, 600);
        if (otherWorld) {
            portal(netherWorld(), there); // only for the room around it
            for (int x = 0; x <= 1; x++) {
                for (int y = 0; y <= 2; y++) {
                    netherWorld().setBlock(there.offset(x, y, 0), AIR, 2 | 16);
                }
            }
        }
        ServerPlayer owner = member(here, otherWorld ? "calls from afar" : "calls him back");
        CompanionEntity companion = SelfTest.hire(owner);
        armUp(companion);
        SelfTest.level.setDayTime(18000);
        SelfTest.CASES.add(new SelfTest.Case(otherWorld ? "brings what he has got into the other world when he is called" : "hands over what he has got when he is called", 1200, () -> {
            lookAfter(owner);
            if (SelfTest.time == 30) {
                companion.setOrder(Order.PEARLS);
            }
            if (SelfTest.time == 60) {
                companion.storage().addItem(new ItemStack(Items.ENDER_PEARL, 7));
                companion.teleportTo(here.getX() + 0.5D, here.getY(), here.getZ() + 20.5D);
                if (otherWorld) {
                    goThrough(owner, netherWorld(), there.offset(0, 0, 4));
                }
            }
            if (SelfTest.time == 100) {
                dev.naparnik.data.Companions.callAll(owner);
            }
            return SelfTest.time > 100 && owner.getInventory().countItem(Items.ENDER_PEARL) == 7 && SelfTest.TOLD.getOrDefault(owner, List.of()).contains("so_far");
        }, () -> "told " + SelfTest.TOLD.get(owner) + " pearls " + owner.getInventory().countItem(Items.ENDER_PEARL) + " " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** With empty hands he says so. */
    private static void ownsUpToNothing() {
        BlockPos here = SelfTest.arena();
        ServerPlayer owner = member(here, "gets nothing");
        CompanionEntity companion = SelfTest.hire(owner);
        armUp(companion);
        SelfTest.CASES.add(new SelfTest.Case("says so when he has got nothing yet", 400, () -> {
            lookAfter(owner);
            if (SelfTest.time == 30) { // at night, see above: he goes and looks for endermen
                companion.setOrder(Order.PEARLS);
            }
            if (SelfTest.time == 50) {
                dev.naparnik.data.Companions.callAll(owner);
            }
            return SelfTest.time > 50 && companion.order() == Order.FOLLOW && !companion.isDelivering() && SelfTest.TOLD.getOrDefault(owner, List.of()).contains("nothing_yet");
        }, () -> SelfTest.describe(companion) + " told " + SelfTest.TOLD.get(owner)));
    }

    /** What he has got for the owner so far is not all of the list: he hands it over and goes back through the portal. */
    private static void goesBackToWork() {
        BlockPos here = portal(SelfTest.level, SelfTest.arena());
        BlockPos there = portal(netherWorld(), new BlockPos(3900, 70, 0));
        ServerPlayer owner = member(here, "patient one");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(here.getX() + 0.5D, here.getY(), here.getZ() + 8.5D);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.RAW_IRON, 9));
        companion.wishes().clear();
        companion.wishes().want(dev.naparnik.job.OreKind.IRON, 64);
        int[] seen = {0};
        SelfTest.CASES.add(new SelfTest.Case("brings the first load to the other world and goes back to work", 1500, () -> {
            lookAfter(owner);
            if (SelfTest.time == 30) {
                dev.naparnik.entity.Actions.collect(companion, owner);
            }
            if (SelfTest.time == 100) {
                goThrough(owner, netherWorld(), there);
            }
            if (SelfTest.time == 130 && !companion.bringAcross(java.util.Map.of(Items.RAW_IRON, 9))) {
                throw new IllegalStateException("he does not know the way");
            }
            CompanionEntity now = his(owner);
            seen[0] |= now != null && now.level() == netherWorld() ? 1 : 0;
            return seen[0] == 1 && owner.getInventory().countItem(Items.RAW_IRON) == 9 && now != null && now.level() == SelfTest.level && now.tickCount > 60
                    && now.order() == dev.naparnik.entity.Order.PROSPECT && now.busyWith().contains("ProspectJob") && now.errand() == now.wishes();
        }, () -> "been there " + seen[0] + " iron " + owner.getInventory().countItem(Items.RAW_IRON) + " " + dev.naparnik.data.Companions.loaded(owner).stream().map(SelfTest::describe).toList()));
    }

    /** A room in the rock, away from everything that grows there by itself. */
    static BlockPos room() {
        int x = 1000 + SelfTest.slot++ * 160;
        for (int cx = -3; cx <= 3; cx++) {
            for (int cz = -3; cz <= 3; cz++) {
                SelfTest.level.setChunkForced((x >> 4) + cx, cz, true);
                SelfTest.level.getChunk((x >> 4) + cx, cz);
            }
        }
        BlockPos feet = new BlockPos(x, 64, 0);
        SelfTest.fill(feet.offset(-26, -5, -26), feet.offset(26, 16, 26), NETHERRACK);
        SelfTest.fill(feet.offset(-24, 0, -24), feet.offset(24, 13, 24), AIR);
        SelfTest.level.getEntitiesOfClass(Mob.class, new net.minecraft.world.phys.AABB(feet).inflate(60.0D), mob -> !(mob instanceof CompanionEntity)).forEach(net.minecraft.world.entity.Entity::discard);
        return feet;
    }

    static ServerPlayer golden(BlockPos feet, String name) {
        ServerPlayer owner = SelfTest.player(feet, name);
        owner.setItemSlot(EquipmentSlot.HEAD, new ItemStack(Items.GOLDEN_HELMET));
        return owner;
    }

    static Mob mob(EntityType<? extends Mob> type, BlockPos pos) {
        Mob mob = type.create(SelfTest.level);
        mob.moveTo(pos.getX() + 0.5D, pos.getY(), pos.getZ() + 0.5D, 0.0F, 0.0F);
        mob.setPersistenceRequired();
        SelfTest.level.addFreshEntity(mob);
        return mob;
    }

    private static void fallsIntoLava(boolean deep) {
        BlockPos feet = room();
        SelfTest.fill(feet.offset(4, -3, -4), feet.offset(12, -1, 4), LAVA);
        ServerPlayer owner = golden(feet, deep ? "deep" : "shallow");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 9));
        int[] wet = {0};
        SelfTest.CASES.add(new SelfTest.Case(deep ? "gets out of a lake of lava though he has never stood anywhere" : "gets out of the lava", 400, () -> {
            if (SelfTest.time == (deep ? 31 : 60)) {
                companion.teleportTo(feet.getX() + 8.5D, feet.getY() - 2.0D, feet.getZ() + 0.5D);
            }
            wet[0] += companion.isInLava() ? 1 : 0;
            if (companion.isDowned()) {
                throw new IllegalStateException("the lava has knocked him out");
            }
            return SelfTest.time > 200 && wet[0] > 0 && wet[0] < 40 && !companion.isInLava() && !companion.isOnFire() && SelfTest.count(companion, Items.DIAMOND) == 9 && companion.onGround();
        }, () -> SelfTest.describe(companion) + " ticks in lava " + wet[0]));
    }

    /** A narrow ledge above the lava, somebody to fight right below it, and somebody who pushes him. */
    private static void standsAtTheEdge() {
        BlockPos feet = room();
        SelfTest.fill(feet.offset(-10, -3, -10), feet.offset(16, -1, 10), LAVA);
        SelfTest.fill(feet.offset(-2, 9, -2), feet.offset(2, 9, 2), Blocks.NETHER_BRICKS.defaultBlockState());
        SelfTest.fill(feet.offset(6, -1, -2), feet.offset(9, 0, 2), Blocks.NETHER_BRICKS.defaultBlockState());
        BlockPos ledge = feet.above(10);
        ServerPlayer owner = golden(ledge.offset(-1, 0, -1), "ledge");
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(ledge.getX() + 1.5D, ledge.getY(), ledge.getZ() + 0.5D);
        net.minecraft.world.entity.monster.hoglin.Hoglin hoglin = EntityType.HOGLIN.create(SelfTest.level);
        hoglin.setImmuneToZombification(true);
        hoglin.setPersistenceRequired();
        hoglin.moveTo(feet.getX() + 8.5D, feet.getY() + 1.0D, feet.getZ() + 0.5D, 0.0F, 0.0F);
        SelfTest.level.addFreshEntity(hoglin);
        int[] seen = {0, 0};
        SelfTest.CASES.add(new SelfTest.Case("does not follow an enemy over the edge", 500, () -> {
            if (SelfTest.time == 20) {
                dev.naparnik.entity.Actions.attack(companion, hoglin);
            }
            if (SelfTest.time > 200 && SelfTest.time % 10 == 0) { // walks and shoves him outwards, but not off his feet
                Vec3 out = companion.position().subtract(Vec3.atBottomCenterOf(ledge)).multiply(1.0D, 0.0D, 1.0D).normalize().scale(0.35D);
                companion.setDeltaMovement(out.x, companion.getDeltaMovement().y, out.z);
            }
            seen[0] += companion.getTarget() == hoglin ? 1 : 0;
            seen[1] += companion.isInLava() ? 1 : 0;
            if (seen[1] > 0 || companion.getY() < ledge.getY() - 2.0D) {
                throw new IllegalStateException("he has gone over the edge at tick " + SelfTest.time + " " + SelfTest.describe(companion));
            }
            return SelfTest.time > 420 && seen[0] > 0;
        }, () -> SelfTest.describe(companion) + " target " + seen[0]));
    }

    /** The owner is on the other side of a lake of lava, and there is no way round. */
    private static void acrossALake() {
        BlockPos feet = room();
        SelfTest.fill(feet.offset(3, -3, -24), feet.offset(14, -1, 24), LAVA);
        ServerPlayer owner = golden(feet.offset(18, 0, 0), "far side");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.teleportTo(feet.getX() - 4.5D, feet.getY(), feet.getZ() + 0.5D);
        companion.storage().addItem(new ItemStack(Items.NETHERRACK, 64));
        owner.setOnGround(true);
        int[] wet = {0};
        SelfTest.CASES.add(new SelfTest.Case("builds a bridge over the lava, wide enough for two", 1500, () -> {
            SelfTest.dbg("LAKE", companion);
            wet[0] += companion.isInLava() ? 1 : 0;
            int widest = 0;
            for (int x = 4; x <= 13; x++) {
                int row = 0;
                for (int z = -24; z <= 24; z++) {
                    row += SelfTest.level.getBlockState(feet.offset(x, -1, z)).is(Blocks.NETHERRACK) ? 1 : 0;
                }
                widest += row >= 2 ? 1 : 0;
            }
            return companion.distanceTo(owner) < 5.0F && widest >= 7 && wet[0] == 0;
        }, () -> SelfTest.describe(companion) + " ticks in lava " + wet[0]));
    }

    private static void leavesPiglinsAlone() {
        BlockPos feet = room();
        ServerPlayer owner = golden(feet, "peacemaker");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.setStance(Stance.AGGRESSIVE);
        Mob piglin = mob(EntityType.PIGLIN, feet.offset(4, 0, 2));
        Mob zombie = mob(EntityType.ZOMBIFIED_PIGLIN, feet.offset(-4, 0, 3));
        SelfTest.CASES.add(new SelfTest.Case("leaves calm piglins alone", 260, () -> {
            if (piglin.getHealth() < piglin.getMaxHealth() || zombie.getHealth() < zombie.getMaxHealth()) {
                throw new IllegalStateException("he has started a fight with " + companion.getTarget());
            }
            return SelfTest.time > 240;
        }, () -> SelfTest.describe(companion)));
    }

    private static void trades() {
        BlockPos feet = room();
        ServerPlayer owner = golden(feet, "merchant");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.GOLD_INGOT, 8));
        List<Mob> piglins = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            Piglin piglin = (Piglin) mob(EntityType.PIGLIN, feet.offset(10, 0, -4 + i * 4));
            piglin.setBaby(false);
            piglins.add(piglin);
        }
        Actions.perform(companion, owner, Action.BARTER);
        int[] most = {0};
        SelfTest.CASES.add(new SelfTest.Case("trades gold with the piglins", 3600, () -> {
            SelfTest.dbg("TRADE", companion);
            int kinds = (int) java.util.stream.IntStream.range(0, companion.storage().getContainerSize()).mapToObj(i -> companion.storage().getItem(i))
                    .filter(stack -> !stack.isEmpty()).map(ItemStack::getItem).distinct().count();
            most[0] = Math.max(most[0], kinds);
            return companion.order() == Order.FOLLOW && SelfTest.count(companion, Items.GOLD_INGOT) == 0 && piglins.stream().allMatch(Mob::isAlive) && most[0] >= 8;
        }, () -> SelfTest.describe(companion) + " kinds of things " + most[0] + " owner " + owner.getInventory().items.stream().filter(stack -> !stack.isEmpty()).toList()));
    }

    private static void goldForTheOwner() {
        BlockPos feet = room();
        ServerPlayer owner = SelfTest.player(feet, "bareheaded");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.GOLD_INGOT, 5));
        Mob piglin = mob(EntityType.PIGLIN, feet.offset(14, 0, 0));
        piglin.setNoAi(true);
        SelfTest.CASES.add(new SelfTest.Case("makes golden boots for the owner", 200, () -> owner.getItemBySlot(EquipmentSlot.FEET).is(Items.GOLDEN_BOOTS), () -> SelfTest.describe(companion)));
    }

    private static void potionForTheOwner() {
        BlockPos feet = room();
        ServerPlayer owner = golden(feet, "burning");
        CompanionEntity companion = SelfTest.hire(owner);
        ItemStack potion = AdventureTest.fireResistance();
        SelfTest.check("knows a potion of fire resistance", !Compat.potionEffects(potion).isEmpty() && Compat.potionEffects(potion).stream().anyMatch(Compat::isFireResistance));
        companion.storage().addItem(potion);
        SelfTest.CASES.add(new SelfTest.Case("throws the burning owner a potion", 200, () -> {
            owner.setHealth(9.0F);
            owner.setRemainingFireTicks(60);
            return owner.getActiveEffects().stream().anyMatch(Compat::isFireResistance) && SelfTest.count(companion, Items.SPLASH_POTION) == 0;
        }, () -> SelfTest.describe(companion)));
    }

    /** Set by the loader-specific part: how a potion is made differs. */
    static java.util.function.Supplier<ItemStack> fireResistancePotion;

    private static ItemStack fireResistance() {
        return fireResistancePotion.get();
    }

    static void armUp(CompanionEntity companion) {
        companion.storage().addItem(GunRange.gun("glock_17"));
        for (int i = 0; i < 6; i++) {
            companion.storage().addItem(GunRange.ammo("glock_17"));
        }
        companion.storage().addItem(new ItemStack(Items.DIAMOND_SWORD));
        companion.storage().addItem(new ItemStack(Items.DIAMOND_CHESTPLATE));
        companion.storage().addItem(new ItemStack(Items.DIAMOND_LEGGINGS));
        companion.storage().addItem(new ItemStack(Items.DIAMOND_HELMET));
        companion.storage().addItem(new ItemStack(Items.DIAMOND_BOOTS));
        companion.storage().addItem(new ItemStack(Items.COOKED_BEEF, 32));
    }

    private static void raid(String name, Action action, EntityType<? extends Mob> type, int amount, Item trophy, BlockPos feet) {
        ServerPlayer owner = golden(feet, name.length() > 14 ? name.substring(0, 14) : name);
        owner.setOnGround(true);
        CompanionEntity companion = SelfTest.hire(owner);
        armUp(companion);
        List<Mob> game = new ArrayList<>();
        for (int i = 0; i < amount; i++) {
            game.add(mob(type, feet.offset(12 + i % 3 * 3, 0, -10 + i * 3)));
        }
        SelfTest.CASES.add(new SelfTest.Case(name, 4800, () -> {
            if (SelfTest.time == 30) { // the game does not see them before the room is there
                Actions.perform(companion, owner, action);
            }
            SelfTest.dbg("RAID " + action + " left " + game.stream().filter(Mob::isAlive).count() + " owner has " + owner.getInventory().countItem(trophy) + " he has " + SelfTest.count(companion, trophy)
                    + " lying " + SelfTest.level.getEntitiesOfClass(net.minecraft.world.entity.item.ItemEntity.class, new net.minecraft.world.phys.AABB(feet).inflate(40.0D)).size(), companion);
            return owner.getInventory().countItem(trophy) > 0 && companion.order() == Order.FOLLOW;
        }, () -> SelfTest.describe(companion) + " left " + game.stream().filter(Mob::isAlive).count() + " owner has " + owner.getInventory().countItem(trophy)));
    }

    private static void rods() {
        raid("brings blaze rods", Action.RODS, EntityType.BLAZE, 7, Items.BLAZE_ROD, room());
    }

    private static void pearls() {
        raid("brings ender pearls", Action.PEARLS, EntityType.ENDERMAN, 6, Items.ENDER_PEARL, room());
    }

    // ------------------------------------------------------------------ in the open

    static void overworld() {
        knowledge();
        keepsHisThings();
        oreOnTheCeiling();
        oreAcrossTheLava();
        severalAtOnce();
        tooHard();
        goesOnWithTheList();
        pointsAtAMonster();
        portal();
        twoGuns();
        raid("brings gunpowder and copper", Action.POWDER, EntityType.CREEPER, 6, Items.GUNPOWDER, SelfTest.arena());
    }

    private static void knowledge() {
        com.google.gson.JsonObject english = lang("en_us");
        com.google.gson.JsonObject russian = lang("ru_ru");
        for (String topic : Knowledge.topics()) {
            SelfTest.check("knows about " + topic, english.has("naparnik.say.know_" + topic + ".0") && russian.has("naparnik.say.know_" + topic + ".0"));
        }
        for (String step : List.of("get_iron", "get_diamonds", "get_obsidian", "build_portal", "return_to_nether", "find_fortress", "get_rods", "get_pearls", "craft_eyes", "go_back",
                "find_stronghold", "fight_dragon", "dragon_dead")) {
            SelfTest.check("can tell the step " + step, english.has("naparnik.say.next_" + step + ".0") && russian.has("naparnik.say.next_" + step + ".0"));
        }
        for (String[] question : new String[][]{{"как найти крепость", "fortress"}, {"где взять огненные стержни", "blaze"}, {"как победить дракона", "dragon"}, {"how do i beat the dragon", "dragon"},
                {"what is a blaze", "blaze"}, {"how to make a portal", "portal"}, {"как сделать патроны", "ammo"}, {"what do piglins do", "piglin"}, {"как попасть в незер", "portal"},
                {"where is the end portal", "stronghold"}, {"как сделать око эндера", "eye"}, {"что будет если я умру", null}}) {
            String topic = Knowledge.topicOf(question[0]);
            SelfTest.check("understands \"" + question[0] + "\"", question[1] == null || question[1].equals(topic));
        }
        SelfTest.check("an order is no question", Knowledge.topicOf("копай алмазы") == null && Knowledge.topicOf("find ore") == null && Knowledge.topicOf("за мной") == null);
        SelfTest.check("new orders", ChatEar.understand("добудь стержни") == Action.RODS && ChatEar.understand("get blaze rods") == Action.RODS && ChatEar.understand("принеси жемчуг") == Action.PEARLS
                && ChatEar.understand("поторгуй с пиглинами") == Action.BARTER && ChatEar.understand("find the fortress") == Action.FORTRESS && ChatEar.understand("построй портал") == Action.BUILD_PORTAL
                && ChatEar.understand("принеси порох") == Action.POWDER && ChatEar.understand("построй дом") == Action.BUILD_HOUSE && ChatEar.understand("охоться") == Action.HUNT);
        SelfTest.check("orders to lead the way", ChatEar.understand("веди в крепость") == Action.FORTRESS && ChatEar.understand("веди в искажённый лес") == Action.WARPED_FOREST
                && ChatEar.understand("веди к порталу края") == Action.STRONGHOLD && ChatEar.understand("веди домой") == Action.LEAD_HOME && ChatEar.understand("торгуй") == Action.BARTER
                && ChatEar.understand("принеси стержни") == Action.RODS && Knowledge.asksForNextStep("что дальше?"));
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "beginner");
        CompanionEntity companion = SelfTest.hire(owner);
        SelfTest.check("first of all iron", Knowledge.nextStep(owner, companion).equals("get_iron"));
        owner.getInventory().add(new ItemStack(Items.IRON_PICKAXE));
        SelfTest.check("then diamonds", Knowledge.nextStep(owner, companion).equals("get_diamonds"));
        owner.getInventory().add(new ItemStack(Items.DIAMOND_PICKAXE));
        SelfTest.check("then obsidian", Knowledge.nextStep(owner, companion).equals("get_obsidian"));
        companion.storage().addItem(new ItemStack(Items.OBSIDIAN, 10));
        SelfTest.check("then the portal", Knowledge.nextStep(owner, companion).equals("build_portal"));
        companion.storage().addItem(new ItemStack(Items.BLAZE_ROD, 7));
        companion.storage().addItem(new ItemStack(Items.ENDER_PEARL, 12));
        SelfTest.check("then the eyes", Knowledge.nextStep(owner, companion).equals("craft_eyes"));
        companion.storage().addItem(new ItemStack(Items.ENDER_EYE, 12));
        SelfTest.check("then the stronghold", Knowledge.nextStep(owner, companion).equals("find_stronghold"));
    }

    private static com.google.gson.JsonObject lang(String name) {
        try (Reader reader = new InputStreamReader(CompanionEntity.class.getResourceAsStream("/assets/naparnik/lang/" + name + ".json"), StandardCharsets.UTF_8)) {
            return com.google.gson.JsonParser.parseReader(reader).getAsJsonObject();
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Knocked out for good measure: nothing of his is lost, and he gets up again. */
    private static void keepsHisThings() {
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "worried");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.DIAMOND, 21));
        companion.setItemSlot(EquipmentSlot.CHEST, new ItemStack(Items.DIAMOND_CHESTPLATE));
        companion.hurt(SelfTest.level.damageSources().generic(), 1000.0F);
        SelfTest.check("is knocked out, not dead", companion.isAlive() && companion.isDowned());
        SelfTest.CASES.add(new SelfTest.Case("gets up with all his things", 700, () -> !companion.isDowned() && companion.isAlive() && SelfTest.count(companion, Items.DIAMOND) == 21
                && companion.getItemBySlot(EquipmentSlot.CHEST).is(Items.DIAMOND_CHESTPLATE), () -> SelfTest.describe(companion)));
    }

    /** A cave twenty blocks wide and so high that nobody reaches the ceiling. */
    static BlockPos cave(int height) {
        BlockPos feet = SelfTest.arena();
        SelfTest.fill(feet.offset(-14, 0, -14), feet.offset(14, height + 4, 14), STONE);
        SelfTest.fill(feet.offset(-12, 0, -12), feet.offset(12, height - 1, 12), AIR);
        return feet;
    }

    private static void oreOnTheCeiling() {
        BlockPos feet = cave(13);
        SelfTest.fill(feet.offset(5, 13, 5), feet.offset(6, 13, 6), Blocks.DIAMOND_ORE.defaultBlockState());
        ServerPlayer owner = SelfTest.player(feet, "pointer");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 20));
        Actions.mark(companion, owner, feet.offset(4, 13, 5)); // a little off
        SelfTest.check("says yes to an ore", companion.order() == Order.FETCH && companion.wit().last() == Voice.NO_PROBLEM);
        SelfTest.CASES.add(new SelfTest.Case("gets the ore from the ceiling", 1800, () -> SelfTest.dbg("CEILING", companion) && owner.getInventory().countItem(Items.DIAMOND) >= 4
                && companion.order() == Order.FOLLOW && companion.blockPosition().getY() <= feet.getY() + 1, () -> SelfTest.describe(companion) + " owner " + owner.getInventory().countItem(Items.DIAMOND)));
    }

    private static void oreAcrossTheLava() {
        BlockPos feet = cave(8);
        SelfTest.fill(feet.offset(0, -3, -12), feet.offset(12, -1, 12), LAVA);
        SelfTest.fill(feet.offset(13, 3, 0), feet.offset(13, 4, 0), Blocks.GOLD_ORE.defaultBlockState());
        ServerPlayer owner = SelfTest.player(feet.offset(-6, 0, 0), "beyond");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
        Actions.mark(companion, owner, feet.offset(13, 3, 0));
        int[] wet = {0};
        SelfTest.CASES.add(new SelfTest.Case("gets the ore from the other side of the lava", 3000, () -> {
            wet[0] += companion.isInLava() ? 1 : 0;
            return SelfTest.dbg("BEYOND", companion) && owner.getInventory().countItem(Items.RAW_GOLD) >= 2 && companion.order() == Order.FOLLOW && wet[0] < 20;
        }, () -> SelfTest.describe(companion) + " owner " + owner.getInventory().countItem(Items.RAW_GOLD) + " ticks in lava " + wet[0]));
    }

    private static void severalAtOnce() {
        BlockPos feet = cave(7);
        SelfTest.level.setBlock(feet.offset(13, 2, 4), Blocks.IRON_ORE.defaultBlockState(), 3);
        SelfTest.level.setBlock(feet.offset(-4, 7, -6), Blocks.COAL_ORE.defaultBlockState(), 3);
        SelfTest.level.setBlock(feet.offset(3, 5, -13), Blocks.COPPER_ORE.defaultBlockState(), 3);
        ServerPlayer owner = SelfTest.player(feet, "collector");
        CompanionEntity companion = SelfTest.hire(owner);
        Actions.mark(companion, owner, feet.offset(13, 2, 4));
        Actions.mark(companion, owner, feet.offset(-4, 7, -6));
        Actions.mark(companion, owner, feet.offset(3, 5, -13));
        SelfTest.CASES.add(new SelfTest.Case("gets three things one after the other", 2600, () -> SelfTest.dbg("THREE", companion) && owner.getInventory().countItem(Items.RAW_IRON) > 0
                && owner.getInventory().countItem(Items.COAL) > 0 && owner.getInventory().countItem(Items.RAW_COPPER) > 0 && companion.order() == Order.FOLLOW, () -> SelfTest.describe(companion)));
    }

    private static void tooHard() {
        BlockPos feet = cave(6);
        SelfTest.level.setBlock(feet.offset(3, 6, 0), Blocks.DIAMOND_ORE.defaultBlockState(), 3);
        SelfTest.level.setBlock(feet.offset(-3, 0, 0), Blocks.OAK_PLANKS.defaultBlockState(), 3);
        ServerPlayer owner = SelfTest.player(feet, "impatient");
        CompanionEntity companion = SelfTest.hire(owner);
        Actions.mark(companion, owner, feet.offset(3, 6, 0));
        SelfTest.check("needs a better pickaxe for a diamond", companion.order() == Order.FOLLOW && Voice.REFUSALS.contains(companion.wit().last()));
        Actions.mark(companion, owner, feet.offset(-3, 0, 0));
        SelfTest.check("does not break somebody's planks", companion.order() == Order.FOLLOW && Voice.REFUSALS.contains(companion.wit().last()));
    }

    private static void goesOnWithTheList() {
        BlockPos feet = cave(7);
        SelfTest.level.setBlock(feet.offset(5, 7, 0), Blocks.LAPIS_ORE.defaultBlockState(), 3);
        ServerPlayer owner = SelfTest.player(feet, "planner");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.wishes().want(OreKind.COAL, 30);
        Actions.collect(companion, owner);
        Actions.mark(companion, owner, feet.offset(5, 7, 0));
        SelfTest.check("drops the list for a moment", companion.order() == Order.FETCH);
        SelfTest.CASES.add(new SelfTest.Case("goes on with the list afterwards", 1500, () -> SelfTest.dbg("LATER", companion) && owner.getInventory().countItem(Items.LAPIS_LAZULI) > 0 && companion.order() == Order.PROSPECT
                && companion.errand() == companion.wishes() && companion.wishes().wanted(OreKind.COAL) == 30, () -> SelfTest.describe(companion)));
    }

    private static void pointsAtAMonster() {
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "commander");
        CompanionEntity companion = SelfTest.hire(owner);
        Mob golem = mob(EntityType.ZOMBIFIED_PIGLIN, feet.offset(9, 0, 0)); // a calm one he would not touch by himself
        Actions.attack(companion, golem);
        SelfTest.CASES.add(new SelfTest.Case("attacks whom the owner points at", 600, () -> !golem.isAlive(), () -> SelfTest.describe(companion) + " golem " + golem.getHealth()));
    }

    /** First one gun, then the other, and the sword when both are empty. */
    private static void twoGuns() {
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "gunsmith");
        CompanionEntity companion = SelfTest.hire(owner);
        for (String gun : List.of("glock_17", "ak47")) {
            companion.storage().addItem(GunRange.gun(gun));
            ItemStack rounds = GunRange.ammo(gun);
            rounds.setCount(5);
            companion.storage().addItem(rounds);
        }
        List<Mob> zombies = new ArrayList<>();
        java.util.Set<String> used = new java.util.LinkedHashSet<>();
        int[] slow = {0};
        SelfTest.CASES.add(new SelfTest.Case("one gun, the other gun, then the sword", 2400, () -> {
            if (SelfTest.time == 260) { // both of them are loaded by now
                for (int i = 0; i < 4; i++) {
                    Mob husk = mob(EntityType.HUSK, feet.offset(-6 + i * 4, 0, 14));
                    husk.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(40.0D);
                    husk.setHealth(40.0F);
                    zombies.add(husk);
                }
            }
            if (companion.getTarget() != null) {
                ItemStack held = companion.getMainHandItem();
                used.add(dev.naparnik.entity.GunBridge.isGun(held) ? "gun " + dev.naparnik.entity.GunBridge.kind(held) : "blade");
                slow[0] += dev.naparnik.entity.GunBridge.isGun(held) && !dev.naparnik.entity.GunBridge.isLoaded(held) ? 1 : 0;
            }
            return used.size() == 3 && used.stream().reduce((a, b) -> b).orElse("").equals("blade") && SelfTest.time > 260 && zombies.stream().noneMatch(Mob::isAlive);
        }, () -> SelfTest.describe(companion) + " used " + used + " with an empty gun " + slow[0] + " left " + zombies.stream().map(Mob::getHealth).toList()));
    }

    private static void portal() {
        BlockPos feet = SelfTest.arena();
        ServerPlayer owner = SelfTest.player(feet, "traveller");
        CompanionEntity companion = SelfTest.hire(owner);
        companion.storage().addItem(new ItemStack(Items.OBSIDIAN, 10));
        companion.storage().addItem(new ItemStack(Items.FLINT));
        companion.storage().addItem(new ItemStack(Items.IRON_INGOT));
        Actions.perform(companion, owner, Action.BUILD_PORTAL);
        SelfTest.CASES.add(new SelfTest.Case("builds and lights a portal", 900, () -> SelfTest.level.getBlockStates(new net.minecraft.world.phys.AABB(feet).inflate(8.0D)).filter(state -> state.is(Blocks.NETHER_PORTAL)).count() == 6
                && companion.order() == Order.FOLLOW, () -> SelfTest.describe(companion) + " obsidian " + SelfTest.level.getBlockStates(new net.minecraft.world.phys.AABB(feet).inflate(8.0D)).filter(state -> state.is(Blocks.OBSIDIAN)).count()));
    }
}
