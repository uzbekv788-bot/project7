package dev.kratos.selftest;

import com.mojang.authlib.GameProfile;
import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.animal.Wolf;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.AABB;
import net.minecraftforge.common.util.FakePlayer;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;

/** Checks on a test server (KCHECK=1) that he fights whom he should, spares whom he should, and never gets lost. */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Check {
    private record Case(String name, int limit, BooleanSupplier done, Supplier<String> state) {
    }

    private static final List<Case> CASES = new ArrayList<>();
    private static ServerLevel level;
    private static int time;
    private static int warm;
    private static int slot;
    private static int passed;
    private static int failed;

    private Check() {
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ServerTickEvent event) {
        if (System.getenv("KCHECK") == null || event.phase != TickEvent.Phase.END || !event.getServer().isDedicatedServer()) {
            return;
        }
        if (level == null) {
            level = event.getServer().overworld();
            level.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(false, event.getServer());
            level.getGameRules().getRule(GameRules.RULE_DAYLIGHT).set(false, event.getServer());
            event.getServer().setDifficulty(net.minecraft.world.Difficulty.HARD, true);
            level.setDayTime(18000);
            crowd();
            hook();
            bigOnes();
            kneels();
            souls();
            follows();
            worlds();
        }
        if (++warm < 60) {
            return; // until the chunks he stands in are awake
        }
        time++;
        for (Case each : new ArrayList<>(CASES)) {
            boolean done;
            try {
                done = each.done.getAsBoolean();
            } catch (RuntimeException e) {
                KratosMod.LOG.error("KCHECK FAIL {}", each.name, e);
                failed++;
                CASES.remove(each);
                continue;
            }
            if (done) {
                KratosMod.LOG.info("KCHECK PASS {} at tick {}", each.name, time);
                passed++;
                CASES.remove(each);
            } else if (time > each.limit) {
                KratosMod.LOG.error("KCHECK FAIL {}: {}", each.name, each.state.get());
                failed++;
                CASES.remove(each);
            }
        }
        if (CASES.isEmpty()) {
            KratosMod.LOG.info("KCHECK DONE passed={} failed={}", passed, failed);
            level = null;
            event.getServer().halt(false);
            return;
        }
        try {
            net.minecraftforge.fml.util.ObfuscationReflectionHelper.findField(net.minecraft.server.MinecraftServer.class, "f_129726_").setLong(event.getServer(), net.minecraft.Util.getMillis() - 50L);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private static BlockPos arena() {
        BlockPos feet = new BlockPos(2000 + 200 * slot++, -60, 0);
        for (int x = -5; x <= 5; x++) {
            for (int z = -5; z <= 5; z++) {
                level.setChunkForced((feet.getX() >> 4) + x, (feet.getZ() >> 4) + z, true);
                level.getChunk((feet.getX() >> 4) + x, (feet.getZ() >> 4) + z);
            }
        }
        return feet;
    }

    private static FakePlayer player(BlockPos at, String name) {
        FakePlayer player = new FakePlayer(level, new GameProfile(UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8)), name));
        player.moveTo(at.getX() + 0.5D, at.getY(), at.getZ() + 0.5D, 0.0F, 0.0F);
        player.setOnGround(true);
        level.addNewPlayer(player);
        return player;
    }

    private static <T extends Mob> T mob(EntityType<T> type, BlockPos at) {
        T mob = type.create(level);
        mob.moveTo(at.getX() + 0.5D, at.getY(), at.getZ() + 0.5D, 0.0F, 0.0F);
        mob.setPersistenceRequired();
        level.addFreshEntity(mob);
        return mob;
    }

    /** Ten monsters, and in between a villager, a golem, a dog and an enderman who has done nothing. */
    private static void crowd() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "crowd");
        KratosEntity kratos = KratosStore.call(owner);
        List<LivingEntity> monsters = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            double a = Math.PI * 2.0D * i / 10.0D;
            EntityType<? extends Mob> type = i % 3 == 0 ? EntityType.HUSK : i % 3 == 1 ? EntityType.SKELETON : EntityType.ZOMBIE;
            monsters.add(mob(type, feet.offset((int) (Math.cos(a) * 9), 0, (int) (Math.sin(a) * 9))));
        }
        List<LivingEntity> spared = new ArrayList<>();
        Mob villager = mob(EntityType.VILLAGER, feet.offset(2, 0, 2));
        Mob golem = mob(EntityType.IRON_GOLEM, feet.offset(-3, 0, 2));
        Wolf dog = mob(EntityType.WOLF, feet.offset(1, 0, -2));
        dog.tame(owner);
        dog.setNoAi(true);
        Mob enderman = mob(EntityType.ENDERMAN, feet.offset(-2, 0, -3));
        for (Mob each : List.of(villager, golem, enderman)) {
            each.setNoAi(true);
        }
        spared.addAll(List.of(villager, golem, dog, enderman));
        float[] before = {villager.getHealth(), golem.getHealth(), dog.getHealth(), enderman.getHealth()};
        CASES.add(new Case("beats ten monsters and spares his friends", 900, () -> {
            if (monsters.stream().anyMatch(LivingEntity::isAlive)) {
                return false;
            }
            for (int i = 0; i < 4; i++) {
                if (spared.get(i).getHealth() < before[i] && !(spared.get(i) == dog || spared.get(i) == villager)) { // the zombies may have got at those two
                    throw new IllegalStateException("he has hurt " + spared.get(i));
                }
                if (spared.get(i).getLastHurtByMob() == kratos) {
                    throw new IllegalStateException("he has hit " + spared.get(i));
                }
            }
            return !kratos.isKneeling() && kratos.souls() >= 20;
        }, () -> "left " + monsters.stream().filter(LivingEntity::isAlive).count() + " " + kratos + " health " + kratos.getHealth() + " souls " + kratos.souls()));
    }

    /** A skeleton on a pillar across a trench: he gets it down with the chain. */
    private static void hook() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "hook");
        KratosEntity kratos = KratosStore.call(owner);
        kratos.order(true);
        Mob skeleton = mob(EntityType.STRAY, feet.offset(0, 0, 12));
        skeleton.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MOVEMENT_SPEED).setBaseValue(0.0D); // it stays where it is
        skeleton.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(90.0D);
        skeleton.setHealth(90.0F);
        double[] nearest = {99.0D};
        boolean[] thrown = {false};
        CASES.add(new Case("drags one who stays away to himself", 400, () -> {
            thrown[0] |= kratos.move() == Move.HOOK;
            if (thrown[0]) {
                nearest[0] = Math.min(nearest[0], kratos.distanceTo(skeleton));
            }
            return thrown[0] && nearest[0] < 3.6D;
        }, () -> "thrown " + thrown[0] + " nearest " + nearest[0] + " move " + kratos.move()));
    }

    private static void bigOnes() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "big"));
        Mob ravager = mob(EntityType.RAVAGER, feet.offset(0, 0, 9));
        Mob warden = mob(EntityType.WARDEN, feet.offset(60, 0, 0));
        warden.setNoAi(true);
        Mob zombie = mob(EntityType.ZOMBIE, feet.offset(60, 0, 4));
        zombie.setNoAi(true);
        CASES.add(new Case("beats a ravager, and knows whom he can drag", 1500, () -> {
            if (kratos.canDrag(ravager) || kratos.canDrag(warden) || !kratos.canDrag(zombie)) {
                throw new IllegalStateException("drags the wrong ones");
            }
            return !ravager.isAlive();
        }, () -> "ravager " + ravager.getHealth() + " he " + kratos.getHealth() + " " + kratos.isKneeling()));
    }

    private static void kneels() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "kneel"));
        boolean[] down = {false};
        CASES.add(new Case("goes down on his knee and gets up again", 400, () -> {
            if (time == 30) {
                kratos.hurt(level.damageSources().generic(), 5000.0F);
                down[0] = kratos.isKneeling() && kratos.isAlive();
            }
            return down[0] && time > 60 && !kratos.isKneeling() && kratos.getHealth() >= 60.0F && !kratos.isRemoved();
        }, () -> "down " + down[0] + " health " + kratos.getHealth() + " removed " + kratos.isRemoved()));
    }

    private static void souls() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "souls");
        KratosEntity kratos = KratosStore.call(owner);
        CASES.add(new Case("the blades grow with the souls, and he keeps it when he is called from afar", 200, () -> {
            if (time == 20) {
                kratos.addSouls(60 + 160 + 5);
                if (kratos.bladeLevel() != 3 || kratos.souls() != 5) {
                    throw new IllegalStateException("level " + kratos.bladeLevel() + " souls " + kratos.souls());
                }
                owner.setPos(owner.getX(), owner.getY(), owner.getZ() + 60.0D);
            }
            if (time == 40) {
                KratosEntity fresh = KratosStore.call(owner);
                return fresh.bladeLevel() == 3 && fresh.souls() == 5 && fresh.distanceTo(owner) < 5.0F && kratos.isRemoved() && fresh != kratos
                        && level.getEntitiesOfClass(KratosEntity.class, new AABB(feet).inflate(90.0D)).size() == 1;
            }
            return false;
        }, () -> "live " + KratosStore.live(owner)));
    }

    private static void follows() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "walker");
        KratosEntity kratos = KratosStore.call(owner);
        for (int x = -3; x <= 3; x++) {
            level.setBlock(feet.offset(x, 0, 12), Blocks.STONE.defaultBlockState(), 2);
            level.setBlock(feet.offset(x, 1, 12), Blocks.STONE.defaultBlockState(), 2);
        }
        CASES.add(new Case("runs after his owner, round a wall", 260, () -> {
            if (time == 20) {
                owner.setPos(owner.getX(), owner.getY(), owner.getZ() + 24.0D);
            }
            return time > 30 && kratos.distanceTo(owner) < 4.0F && !kratos.isRemoved();
        }, () -> "distance " + kratos.distanceTo(owner) + " at " + kratos.blockPosition()));
    }

    /** The owner is in the Nether and calls. */
    private static void worlds() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "wanderer");
        KratosEntity kratos = KratosStore.call(owner);
        kratos.addSouls(70);
        ServerLevel nether = level.getServer().getLevel(Level.NETHER);
        BlockPos there = new BlockPos(40, 70, 40);
        FakePlayer[] self = {null};
        CASES.add(new Case("comes to the Nether when he is called there", 200, () -> {
            if (time == 20) {
                nether.setChunkForced(there.getX() >> 4, there.getZ() >> 4, true);
                nether.getChunk(there);
                for (BlockPos pos : BlockPos.betweenClosed(there.offset(-5, -1, -5), there.offset(5, 4, 5))) {
                    nether.setBlock(pos, pos.getY() == there.getY() - 1 ? Blocks.NETHERRACK.defaultBlockState() : Blocks.AIR.defaultBlockState(), 2);
                }
                owner.remove(net.minecraft.world.entity.Entity.RemovalReason.CHANGED_DIMENSION);
                self[0] = new FakePlayer(nether, owner.getGameProfile());
                self[0].moveTo(there.getX() + 0.5D, there.getY(), there.getZ() + 0.5D, 0.0F, 0.0F);
                nether.addNewPlayer(self[0]);
            }
            if (time == 60) {
                KratosEntity fresh = KratosStore.call(self[0]);
                return fresh.level() == nether && fresh.bladeLevel() == 2 && kratos.isRemoved() && KratosStore.live(self[0]) == fresh;
            }
            return false;
        }, () -> "live " + (self[0] == null ? "" : KratosStore.live(self[0]))));
    }
}
