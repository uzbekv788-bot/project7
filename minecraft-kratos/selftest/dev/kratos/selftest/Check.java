package dev.kratos.selftest;

import com.mojang.authlib.GameProfile;
import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
import dev.kratos.entity.Doom;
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
            if ("rage".equals(System.getenv("KCHECK_ONLY"))) { // the others take their time
                for (int i = 0; i < 8; i++) {
                    rage();
                }
            } else if ("weapons".equals(System.getenv("KCHECK_ONLY"))) {
                for (int i = 0; i < 6; i++) {
                    oneWeapon();
                }
            } else if ("finales".equals(System.getenv("KCHECK_ONLY"))) {
                finales();
            } else if ("warden".equals(System.getenv("KCHECK_ONLY"))) {
                for (int i = 0; i < 10; i++) {
                    duel(i);
                }
            } else if ("altar".equals(System.getenv("KCHECK_ONLY"))) {
                altar();
                altarAtHome();
                worlds();
            } else if (String.valueOf(System.getenv("KCHECK_ONLY")).startsWith("dragonend")) {
                dragonEnd();
            } else if ("dragon".equals(System.getenv("KCHECK_ONLY"))) {
                dragon();
            } else if ("wither".equals(System.getenv("KCHECK_ONLY"))) {
                for (int i = 0; i < 3; i++) {
                    wither(i);
                }
            } else if ("prey".equals(System.getenv("KCHECK_ONLY"))) {
                prey();
                closer();
            } else if ("light".equals(System.getenv("KCHECK_ONLY"))) {
                light();
            } else if ("zoo".equals(System.getenv("KCHECK_ONLY"))) {
                zoo();
            } else if ("creepers".equals(System.getenv("KCHECK_ONLY"))) {
                creepers();
            } else if ("market".equals(System.getenv("KCHECK_ONLY"))) {
                hunts();
                market();
            } else {
                altar();
                altarAtHome();
                crowd();
                hands();
                ramStops();
                zips();
                aims();
                parries();
                both();
                watches();
                hunts();
                market();
                prey();
                closer();
                disguised();
                creepers();
                everybody();
                lowTunnel();
                axe();
                runes();
                chooses();
                oneWeapon();
                onlyTheAxe();
                rage();
                flies(Move.DANCE);
                olympus();
                flies(Move.ROAR);
                hook();
                bigOnes();
                kneels();
                souls();
                follows();
                worlds();
            }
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
            KratosMod.LOG.info("KCHECK blows {}", BLOWS);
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

    /** Ten monsters, and in between a villager, a golem, a dog and a cow. */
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
        Mob cow = mob(EntityType.COW, feet.offset(-2, 0, -3));
        for (Mob each : List.of(villager, golem, cow)) {
            each.setNoAi(true);
        }
        spared.addAll(List.of(villager, golem, dog, cow));
        float[] before = {villager.getHealth(), golem.getHealth(), dog.getHealth(), cow.getHealth()};
        CASES.add(new Case("beats ten monsters and spares his friends", 900, () -> {
            for (LivingEntity each : spared) { // in every tick: who has done it
                net.minecraft.world.damagesource.DamageSource by = each.getLastDamageSource();
                if (by != null && (by.getEntity() == kratos || by.getDirectEntity() == kratos)) {
                    throw new IllegalStateException("he has hurt " + each + " with " + kratos.move());
                }
            }
            if (monsters.stream().anyMatch(LivingEntity::isAlive)) {
                return false;
            }
            for (int i = 0; i < 4; i++) {
                if (spared.get(i).getHealth() < before[i] && spared.get(i) == cow) { // zombies and skeletons go for the other three by themselves
                    throw new IllegalStateException("somebody has hurt " + spared.get(i) + ": " + spared.get(i).getLastDamageSource());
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
        wield(kratos, false);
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

    /** What he fights with is a matter of mood: here it is settled. */
    static void wield(KratosEntity kratos, boolean axe) {
        kratos.goalSelector.getAvailableGoals().forEach(wrapped -> {
            Object goal = wrapped.getGoal();
            if (goal.getClass().getSimpleName().equals("BladeGoal")) {
                try {
                    var kind = goal.getClass().getDeclaredField("axe");
                    var fought = goal.getClass().getDeclaredField("foughtAt");
                    kind.setAccessible(true);
                    fought.setAccessible(true);
                    kind.setBoolean(goal, axe);
                    fought.setInt(goal, 1000000);
                } catch (ReflectiveOperationException e) {
                    throw new IllegalStateException(e);
                }
            }
        });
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
        CASES.add(new Case("follows his owner into the Nether by himself", 200, () -> {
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
                self[0].setOnGround(true);
                KratosStore.follow(self[0]); // nobody has called him: he comes after his owner by himself
                KratosEntity fresh = KratosStore.live(self[0]);
                return fresh.level() == nether && fresh.bladeLevel() == 2 && kratos.isRemoved() && KratosStore.live(self[0]) == fresh;
            }
            return false;
        }, () -> "live " + (self[0] == null ? "" : KratosStore.live(self[0]))));
    }

    // ------------------------------------------------------------------ what he does with his hands, and his instincts

    /** Patrick from the other mod, if it is here. */
    static Mob patrick(net.minecraft.server.level.ServerPlayer owner) {
        try {
            return (Mob) Class.forName("dev.naparnik.data.Companions").getMethod("hire", net.minecraft.server.level.ServerPlayer.class, String.class).invoke(null, owner, null);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private static final java.util.Map<String, Integer> BLOWS = new java.util.HashMap<>();

    @SubscribeEvent(priority = net.minecraftforge.eventbus.api.EventPriority.HIGHEST)
    public static void onBlow(net.minecraftforge.event.entity.living.LivingAttackEvent event) {
        if (event.getSource().getEntity() != null) {
            BLOWS.merge(event.getSource().getEntity().getType().toShortString() + ">" + event.getEntity().getType().toShortString(), 1, Integer::sum);
        }
    }

    /** Somebody who only stands there. */
    private static Mob doll(EntityType<? extends Mob> type, BlockPos at, float health) {
        Mob mob = mob(type, at);
        mob.goalSelector.removeAllGoals(goal -> true);
        mob.targetSelector.removeAllGoals(goal -> true);
        mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(100.0D);
        mob.setHealth(health);
        return mob;
    }

    /** He does nothing of his own accord. */
    private static KratosEntity puppet(BlockPos feet, String name) {
        KratosEntity kratos = KratosStore.call(player(feet.offset(0, 0, -9), name));
        kratos.goalSelector.removeAllGoals(goal -> true);
        kratos.targetSelector.removeAllGoals(goal -> true);
        kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
        kratos.setYBodyRot(0.0F);
        return kratos;
    }

    private static void hands() {
        for (Move move : new Move[]{Move.TEAR, Move.STOMP, Move.RAM}) {
            BlockPos feet = arena();
            KratosEntity kratos = puppet(feet, "hands" + move);
            Mob victim = doll(EntityType.ZOMBIE, feet.offset(0, 0, 2), 9.0F);
            Mob next = doll(EntityType.HUSK, feet.offset(0, 0, 6), 100.0F);
            boolean[] held = {false};
            CASES.add(new Case("has somebody in his hands: " + move, 160, () -> {
                if (time == 20) {
                    if (kratos.canSeize(next) || !kratos.canSeize(victim)) {
                        throw new IllegalStateException("seizes the wrong ones");
                    }
                    kratos.seize(move, victim);
                }
                held[0] |= victim.getVehicle() == kratos;
                if (time > 24 && time < 40 && move != Move.RAM && victim.getVehicle() != kratos) {
                    throw new IllegalStateException("lost him at " + time);
                }
                return held[0] && !victim.isAlive() && !kratos.isVehicle() && kratos.move() == Move.NONE && (move != Move.RAM || next.getHealth() < 100.0F && kratos.getZ() > feet.getZ() + 4.0D);
            }, () -> "held " + held[0] + " victim " + victim + " he " + kratos + " " + kratos.move() + " next " + next.getHealth()));
        }
    }

    /** With somebody before him he runs neither into a wall nor into an abyss, and not into lava. */
    private static void ramStops() {
        for (int kind = 0; kind < 3; kind++) {
            BlockPos feet = arena();
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-4, kind == 0 ? 0 : kind == 1 ? -3 : -1, 6), feet.offset(4, kind == 0 ? 4 : -1, 11))) {
                level.setBlock(pos, (kind == 0 ? Blocks.STONE : kind == 1 ? Blocks.AIR : Blocks.LAVA).defaultBlockState(), 2);
            }
            KratosEntity kratos = puppet(feet, "ram" + kind);
            Mob victim = doll(EntityType.ZOMBIE, feet.offset(0, 0, 2), 9.0F);
            int which = kind;
            CASES.add(new Case("stops running with him at " + (kind == 0 ? "a wall" : kind == 1 ? "a pit" : "lava"), 160, () -> {
                if (time == 20) {
                    kratos.seize(Move.RAM, victim);
                }
                if (kratos.getY() < feet.getY() - 0.5D || kratos.getZ() > feet.getZ() + 6.3D) {
                    throw new IllegalStateException("he went on to " + kratos.position());
                }
                return time > 70 && !victim.isAlive() && kratos.move() == Move.NONE;
            }, () -> which + " " + kratos.position() + " " + kratos.move() + " " + victim));
        }
    }

    /** On the chains to one whom he cannot drag. */
    private static void zips() {
        BlockPos feet = arena();
        KratosEntity kratos = puppet(feet, "zip");
        Mob ravager = doll(EntityType.RAVAGER, feet.offset(0, 0, 13), 100.0F);
        CASES.add(new Case("pulls himself to a big one", 120, () -> {
            if (time == 20) {
                kratos.chain(Move.ZIP, ravager);
            }
            return time > 20 && time < 60 && kratos.distanceTo(ravager) < 4.2F && ravager.getHealth() < 90.0F;
        }, () -> "far " + kratos.distanceTo(ravager) + " health " + ravager.getHealth()));
    }

    /** The heavy blow comes down on the one it is meant for, however close he stands, and he turns round without a jump. */
    private static void aims() {
        for (int i = 0; i < 4; i++) {
            BlockPos feet = arena();
            KratosEntity kratos = puppet(feet, "aim" + i);
            int[][] places = {{0, 3}, {0, 5}, {4, 0}, {-2, -3}};
            Mob enemy = doll(EntityType.HUSK, feet.offset(places[i][0], 0, places[i][1]), 100.0F);
            float[] most = {0.0F, 0.0F};
            int which = i;
            CASES.add(new Case("strikes where the enemy stands, " + i, 90, () -> {
                if (time == 20) {
                    kratos.setTarget(enemy);
                    kratos.begin(Move.HAMMER, kratos.yawTo(enemy));
                    most[1] = kratos.yBodyRot;
                }
                if (time > 20) {
                    most[0] = Math.max(most[0], Math.abs(net.minecraft.util.Mth.wrapDegrees(kratos.yBodyRot - most[1])));
                    most[1] = kratos.yBodyRot;
                }
                if (most[0] > 29.0F) {
                    throw new IllegalStateException("jerks by " + most[0]);
                }
                if (kratos.move() == Move.HAMMER && kratos.moveTick() == 12) {
                    double off = kratos.position().add(kratos.impact(Move.HAMMER, Move.HAMMER.strikes[0], kratos.heading())).distanceTo(enemy.position());
                    if (off > 1.5D) {
                        throw new IllegalStateException("comes down " + off + " beside him");
                    }
                }
                return time > 45 && enemy.getHealth() < 100.0F;
            }, () -> which + " turned " + most[0] + " health " + enemy.getHealth()));
        }
    }

    /** Blows from the front: over a hundred of them he catches many, and arrows fly back. */
    private static void parries() {
        BlockPos feet = arena();
        KratosEntity kratos = puppet(feet, "parry");
        Mob brute = doll(EntityType.VINDICATOR, feet.offset(0, 0, 2), 100.0F);
        BlockPos there = arena();
        KratosEntity other = puppet(there, "arrows");
        Mob archer = doll(EntityType.SKELETON, there.offset(0, 0, 9), 100.0F);
        int[] caught = {0, 0};
        CASES.add(new Case("catches blows and sends arrows back", 1400, () -> {
            if (time > 20 && time % 60 == 0 && caught[1] < 20) {
                brute.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 2.5D, 0.0F, 0.0F);
                kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
                kratos.setYBodyRot(0.0F);
                float before = kratos.getHealth();
                kratos.hurt(level.damageSources().mobAttack(brute), 6.0F);
                caught[0] += kratos.getHealth() == before && kratos.move() == Move.PARRY ? 1 : 0;
                caught[1]++;
                other.moveTo(there.getX() + 0.5D, there.getY(), there.getZ() + 0.5D, 0.0F, 0.0F);
                other.setYBodyRot(0.0F);
                net.minecraft.world.entity.projectile.Arrow arrow = new net.minecraft.world.entity.projectile.Arrow(level, archer);
                arrow.shoot(0.0D, 0.02D, -1.0D, 1.6F, 0.0F);
                level.addFreshEntity(arrow);
            }
            return caught[1] == 20 && caught[0] >= 6 && archer.getHealth() < 100.0F;
        }, () -> "caught " + caught[0] + " of " + caught[1] + " archer " + archer.getHealth()));
    }

    /** He and Patrick in the same fight, side by side. */
    private static void both() {
        if (!net.minecraftforge.fml.ModList.get().isLoaded("naparnik")) {
            KratosMod.LOG.info("KCHECK (without Patrick)");
            return;
        }
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "both");
        KratosEntity kratos = KratosStore.call(owner);
        Mob patrick = patrick(owner);
        patrick.setItemSlot(net.minecraft.world.entity.EquipmentSlot.MAINHAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.IRON_SWORD));
        List<Mob> monsters = new ArrayList<>();
        CASES.add(new Case("fights side by side with Patrick", 700, () -> {
            if (time == 10 || time == 200) {
                for (int i = 0; i < 9; i++) {
                    double a = Math.PI * 2.0D * i / 9.0D;
                    EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
                    monsters.add(mob(type, feet.offset((int) (Math.cos(a) * 8), 0, (int) (Math.sin(a) * 8))));
                }
            }
            if (time >= 60 && time % 40 == 0 && kratos.distanceTo(patrick) > 1.0F && kratos.mayStrike()) { // the worst that can happen: a whirl with Patrick right beside him
                patrick.moveTo(kratos.getX() + 1.5D, kratos.getY(), kratos.getZ(), 0.0F, 0.0F);
                kratos.begin(Move.CYCLONE, 0.0F);
            }
            if (patrick.getTarget() == kratos || kratos.getTarget() == patrick || kratos.getLastHurtByMob() == patrick || patrick.getLastHurtByMob() == kratos) {
                throw new IllegalStateException("they are at each other's throats");
            }
            return time > 260 && monsters.stream().noneMatch(LivingEntity::isAlive);
        }, () -> "left " + monsters.stream().filter(LivingEntity::isAlive).count() + " patrick " + patrick.getHealth() + " " + BLOWS));
    }

    /** None of these has done anything to anybody yet. He does not wait for it; but an animal is no enemy. */
    private static void hunts() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "hunter");
        KratosEntity kratos = KratosStore.call(owner);
        List<Mob> monsters = new ArrayList<>(), animals = new ArrayList<>();
        List<EntityType<? extends Mob>> kinds = List.of(EntityType.ZOMBIFIED_PIGLIN, EntityType.PIGLIN, EntityType.PIGLIN_BRUTE, EntityType.ENDERMAN, EntityType.SPIDER, EntityType.HOGLIN, EntityType.WITHER_SKELETON);
        for (int i = 0; i < kinds.size(); i++) {
            double a = Math.PI * 2.0D * i / kinds.size();
            monsters.add(doll(kinds.get(i), feet.offset((int) (Math.cos(a) * 13), 0, (int) (Math.sin(a) * 13)), 20.0F));
        }
        for (EntityType<? extends Mob> kind : List.of(EntityType.COW, EntityType.WOLF, EntityType.BEE, EntityType.VILLAGER, EntityType.POLAR_BEAR, EntityType.STRIDER)) {
            animals.add(doll(kind, feet.offset(4 - animals.size() * 2, 0, 5), 10.0F));
        }
        CASES.add(new Case("attacks every monster by himself, whether it has done anything or not, and no animal", 1400, () -> {
            for (Mob each : animals) {
                if (!each.isAlive() || each.getLastHurtByMob() == kratos) {
                    throw new IllegalStateException("he has hurt " + each);
                }
            }
            return monsters.stream().noneMatch(LivingEntity::isAlive) && time > 100 && experience(level, owner)[0] > 0;
        }, () -> "left " + monsters.stream().filter(LivingEntity::isAlive).toList() + " target " + kratos.getTarget()));
    }

    /** One monster of every kind after the other, and he stands there and does nothing: they go for him as they go for a player, and hurt him. Then those who leave players alone. */
    private static void prey() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet.offset(0, 0, -60), "bait"));
        kratos.goalSelector.removeAllGoals(goal -> true);
        kratos.targetSelector.removeAllGoals(goal -> true);
        List<EntityType<? extends Mob>> kinds = List.of(EntityType.ZOMBIE, EntityType.SKELETON, EntityType.SPIDER, EntityType.CAVE_SPIDER, EntityType.CREEPER, EntityType.WITCH, EntityType.PILLAGER, EntityType.VINDICATOR,
                EntityType.EVOKER, EntityType.RAVAGER, EntityType.BLAZE, EntityType.SLIME, EntityType.MAGMA_CUBE, EntityType.PHANTOM, EntityType.GUARDIAN, EntityType.HOGLIN, EntityType.PIGLIN, EntityType.PIGLIN_BRUTE,
                EntityType.SILVERFISH, EntityType.ENDERMITE, EntityType.VEX, EntityType.WITHER_SKELETON, EntityType.HUSK, EntityType.STRAY, EntityType.DROWNED, EntityType.GHAST, EntityType.SHULKER, EntityType.ZOGLIN);
        List<EntityType<? extends Mob>> calm = List.of(EntityType.ENDERMAN, EntityType.ZOMBIFIED_PIGLIN, EntityType.WOLF, EntityType.POLAR_BEAR, EntityType.IRON_GOLEM, EntityType.COW, EntityType.BEE);
        Mob[] now = {null};
        int[] at = {0, 0};
        List<String> times = new ArrayList<>(), failed = new ArrayList<>();
        java.util.Set<EntityType<?>> hurt = new java.util.HashSet<>();
        CASES.add(new Case("is a player to every monster", 12000, () -> {
            boolean wild = at[0] < kinds.size();
            if (at[0] >= kinds.size() + calm.size()) {
                KratosMod.LOG.info("KCHECK they have seen him after {}", times);
                KratosMod.LOG.info("KCHECK {} of {} have hurt him, not {}", hurt.size(), kinds.size(), kinds.stream().filter(kind -> !hurt.contains(kind)).map(kind -> EntityType.getKey(kind).getPath()).toList());
                if (!failed.isEmpty() || kinds.stream().anyMatch(kind -> !hurt.contains(kind) && !List.of(EntityType.CREEPER, EntityType.BLAZE, EntityType.GHAST, EntityType.GUARDIAN, EntityType.VEX, EntityType.SHULKER).contains(kind))) { // he puts the creeper out, fire does nothing to him, a guardian is no good on land, and the last two take their time
                    throw new IllegalStateException("wrong: " + failed + " hurt " + hurt.size());
                }
                return true;
            }
            EntityType<? extends Mob> kind = wild ? kinds.get(at[0]) : calm.get(at[0] - kinds.size());
            kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
            if (now[0] == null) {
                kratos.setHealth(kratos.getMaxHealth());
                kratos.setLastHurtByMob(null);
                now[0] = mob(kind, feet.offset(0, kind == EntityType.PHANTOM ? 12 : kind == EntityType.GHAST ? 2 : 0, 8));
                if (now[0] instanceof net.minecraft.world.entity.monster.piglin.AbstractPiglin piglin) {
                    piglin.setImmuneToZombification(true);
                    piglin.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.GOLDEN_SWORD));
                } else if (now[0] instanceof net.minecraft.world.entity.monster.hoglin.Hoglin hoglin) {
                    hoglin.setImmuneToZombification(true);
                } else if (now[0] instanceof net.minecraft.world.entity.monster.Slime slime) {
                    slime.setSize(3, true);
                } else if (now[0] instanceof net.minecraft.world.entity.monster.AbstractSkeleton) {
                    now[0].setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, new net.minecraft.world.item.ItemStack(kind == EntityType.WITHER_SKELETON ? net.minecraft.world.item.Items.STONE_SWORD : net.minecraft.world.item.Items.BOW));
                    ((net.minecraft.world.entity.monster.AbstractSkeleton) now[0]).reassessWeaponGoal();
                } else if (kind == EntityType.PILLAGER) {
                    now[0].setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.CROSSBOW));
                }
                at[1] = time;
                return false;
            }
            int since = time - at[1];
            var memory = net.minecraft.world.entity.ai.memory.MemoryModuleType.ATTACK_TARGET; // hoglins do not say it in any other way
            boolean seen = now[0].getTarget() == kratos || now[0].getBrain().hasMemoryValue(memory) && now[0].getBrain().getMemory(memory).orElse(null) == kratos;
            if (seen && wild && times.size() == at[0]) {
                times.add(EntityType.getKey(kind).getPath() + "=" + since);
            }
            net.minecraft.world.damagesource.DamageSource by = kratos.getLastDamageSource();
            if (kratos.getHealth() < kratos.getMaxHealth() && by != null && by.getEntity() == now[0]) {
                hurt.add(kind);
            }
            if (kind == EntityType.GHAST) {
                now[0].setPos(feet.getX() + 0.5D, feet.getY() + 2.0D, feet.getZ() + 16.5D); // from higher up it does not see anybody
            }
            boolean over = wild ? seen && hurt.contains(kind) || since > (times.size() > at[0] ? 900 : 400) : seen || since > 120;
            if (over) {
                if (wild ? times.size() == at[0] : seen) {
                    failed.add(EntityType.getKey(kind).getPath() + (wild ? " does not care" : " goes for him"));
                    if (wild) {
                        times.add(EntityType.getKey(kind).getPath() + "=never");
                    }
                }
                now[0].discard();
                level.getEntitiesOfClass(net.minecraft.world.entity.Entity.class, new AABB(feet).inflate(40.0D), each -> each != kratos && !(each instanceof net.minecraft.world.entity.player.Player)).forEach(net.minecraft.world.entity.Entity::discard);
                now[0] = null;
                at[0]++;
            }
            return false;
        }, () -> "at " + at[0] + " " + times + " " + failed));
    }

    /** They run up to him now to blow themselves up, one after the other and two at a time, and his owner stands beside him. */
    private static void creepers() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "fuse");
        KratosEntity kratos = KratosStore.call(owner);
        List<Mob> now = new ArrayList<>();
        int[] count = {0, 0, 0}; // rounds, killed, gone off
        int[] quiet = {40};
        CASES.add(new Case("does not let creepers blow up", 9000, () -> {
            for (Mob each : List.copyOf(now)) {
                if (each.isDeadOrDying()) {
                    count[1]++;
                    now.remove(each);
                } else if (each.isRemoved()) {
                    count[2]++;
                    now.remove(each);
                }
            }
            if (!now.isEmpty() || --quiet[0] > 0) {
                return false;
            }
            if (count[0] == 12) {
                KratosMod.LOG.info("KCHECK creepers: {} killed, {} gone off, he has {}", count[1], count[2], kratos.getHealth());
                if (count[2] > 1) {
                    throw new IllegalStateException(count[2] + " of " + (count[1] + count[2]) + " have gone off");
                }
                return true;
            }
            count[0]++;
            quiet[0] = 70;
            double turn = count[0] * 2.4D;
            for (int i = 0; i < (count[0] % 3 == 0 ? 2 : 1); i++) {
                now.add(mob(EntityType.CREEPER, feet.offset((int) Math.round(Math.cos(turn + i) * 14), 0, (int) Math.round(Math.sin(turn + i) * 14))));
            }
            return false;
        }, () -> "round " + count[0] + " killed " + count[1] + " gone off " + count[2] + " left " + now));
    }

    /** A cow that hunts players is no cow. The game does not call it a monster, but it is made like one. */
    private static void disguised() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "masks"));
        net.minecraft.world.entity.animal.Cow wolf = EntityType.COW.create(level), cow = (net.minecraft.world.entity.animal.Cow) mob(EntityType.COW, feet.offset(-6, 0, 6));
        wolf.targetSelector.addGoal(2, new net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal<>(wolf, net.minecraft.world.entity.player.Player.class, true));
        wolf.moveTo(feet.getX() + 12.5D, feet.getY(), feet.getZ() + 0.5D);
        wolf.setPersistenceRequired();
        level.addFreshEntity(wolf);
        CASES.add(new Case("knows whoever is made to hunt players, whatever it looks like", 500, () -> {
            if (cow.getLastHurtByMob() == kratos) {
                throw new IllegalStateException("he has hurt a real cow");
            }
            return !wolf.isAlive();
        }, () -> "it has " + wolf.getHealth() + " he goes for " + kratos.getTarget()));
    }

    /** Everybody out of the other mods that are there, one after the other: is it a danger to a player, does it go for Kratos, and what does he do about it. */
    private static void zoo() {
        List<EntityType<?>> kinds = new ArrayList<>();
        for (var entry : net.minecraftforge.registries.ForgeRegistries.ENTITY_TYPES.getEntries()) {
            if (!List.of("minecraft", "kratos", "naparnik", "tacz", "forge").contains(entry.getKey().location().getNamespace())) {
                kinds.add(entry.getValue());
            }
        }
        BlockPos feet = arena();
        FakePlayer owner = player(feet.offset(0, 0, -3), "keeper");
        KratosEntity[] he = {KratosStore.call(owner)};
        Mob[] now = {null};
        int[] at = {0, 0}, sum = {0, 0, 0};
        boolean[] seen = new boolean[4];
        float[] had = {0.0F};
        CASES.add(new Case("fights whatever comes out of the other mods", 200000, () -> {
            if (he[0].isRemoved() || !he[0].isAlive()) {
                KratosMod.LOG.info("KCHECK zoo LOST: he is gone, {} health {} at {} while {} was there, the owner {} {}", he[0].getRemovalReason(), he[0].getHealth(), he[0].position(), now[0] == null ? "nobody" : EntityType.getKey(now[0].getType()), owner.position(), owner.isAlive());
                he[0] = KratosStore.live(owner) != null ? KratosStore.live(owner) : KratosStore.call(owner);
            }
            KratosEntity kratos = he[0];
            if (now[0] == null) {
                if (at[0] >= kinds.size()) {
                    KratosMod.LOG.info("KCHECK zoo: {} dangers, he has fought {}, {} of them are dead", sum[0], sum[1], sum[2]);
                    if (sum[1] < sum[0] * 0.92F) { // some fall to dust by themselves before he is there
                        throw new IllegalStateException("he has let " + (sum[0] - sum[1]) + " of them be");
                    }
                    return true;
                }
                EntityType<?> kind = kinds.get(at[0]++);
                net.minecraft.world.entity.Entity made;
                try {
                    made = kind.create(level);
                } catch (RuntimeException e) {
                    KratosMod.LOG.info("KCHECK zoo {} cannot be made: {}", EntityType.getKey(kind), e.toString());
                    return false;
                }
                if (!(made instanceof Mob mob)) {
                    return false;
                }
                level.getEntitiesOfClass(net.minecraft.world.entity.Entity.class, new AABB(feet).inflate(60.0D), each -> !(each instanceof KratosEntity) && !(each instanceof net.minecraft.world.entity.player.Player)).forEach(net.minecraft.world.entity.Entity::discard);
                kratos.refresh();
                kratos.setTarget(null);
                kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
                owner.setHealth(20.0F);
                mob.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 12.5D, 180.0F, 0.0F);
                mob.setPersistenceRequired();
                level.addFreshEntity(mob);
                now[0] = mob;
                at[1] = time;
                had[0] = mob.getHealth();
                java.util.Arrays.fill(seen, false);
                return false;
            }
            Mob mob = now[0];
            int since = time - at[1];
            seen[0] |= mob.getTarget() == owner;
            seen[1] |= mob.getTarget() == kratos;
            seen[2] |= kratos.getTarget() == mob;
            seen[3] |= mob.getLastHurtByMob() == kratos || mob.getHealth() < had[0];
            if (since < 260 && !mob.isRemoved() && !mob.isDeadOrDying()) {
                return false;
            }
            boolean monster = mob instanceof net.minecraft.world.entity.monster.Enemy || mob.getType().getCategory() == net.minecraft.world.entity.MobCategory.MONSTER, hunter = dev.kratos.Prey.hunts(mob);
            boolean dangerous = monster || hunter || seen[0];
            boolean gone = mob.isRemoved() && !mob.isDeadOrDying() && !seen[2]; // it has vanished before he could do anything
            if (dangerous && !gone && (seen[2] || seen[3] || mob.canBeSeenAsEnemy())) { // there are shadows that nobody can do anything to
                sum[0]++;
                sum[1] += seen[2] || seen[3] ? 1 : 0;
                sum[2] += mob.isDeadOrDying() ? 1 : 0;
            }
            KratosMod.LOG.info("KCHECK zoo {} {}{}{}: goes for {}{}, he {}{} after {}, it has {} of {}{}", EntityType.getKey(mob.getType()), monster ? "monster " : "", hunter ? "hunter " : "", dangerous ? "" : "harmless",
                    seen[0] ? "the owner " : "", seen[1] ? "him" : "", seen[2] ? "fights it " : dangerous ? "LETS IT BE " : "leaves it alone ", seen[3] ? "and hits" : "", since, mob.getHealth(), mob.getMaxHealth(), gone ? " and has vanished" : mob.isRemoved() ? " and is gone" : "");
            if (dangerous && !gone && !seen[3] && !mob.isRemoved()) { // what is it that hurts it, then
                StringBuilder tried = new StringBuilder();
                var sources = java.util.Map.of("he", level.damageSources().mobAttack(kratos), "player", level.damageSources().playerAttack(owner), "his owner by him",
                        new net.minecraft.world.damagesource.DamageSource(level.damageSources().playerAttack(owner).typeHolder(), kratos, owner), "arrow", level.damageSources().arrow(EntityType.ARROW.create(level), owner), "magic", level.damageSources().magic());
                for (var each : sources.entrySet()) {
                    mob.invulnerableTime = 0;
                    float before = mob.getHealth();
                    boolean hit = !mob.isRemoved() && mob.hurt(each.getValue(), 6.0F);
                    tried.append(each.getKey()).append('=').append(hit).append(' ').append(before - mob.getHealth()).append("; ");
                }
                KratosMod.LOG.info("KCHECK zoo hurts {}: {} seen as an enemy {} invulnerable {} attackable {} invisible {}", EntityType.getKey(mob.getType()), tried, mob.canBeSeenAsEnemy(), mob.isInvulnerable(), mob.isAttackable(), mob.isInvisible());
            }
            mob.discard();
            now[0] = null;
            return false;
        }, () -> "at " + at[0] + " of " + kinds.size() + " " + now[0]));
    }

    private static int shining(BlockPos middle) {
        return (int) BlockPos.betweenClosedStream(middle.offset(-60, -6, -60), middle.offset(60, 12, 60)).filter(pos -> level.getBlockState(pos).is(KratosMod.SHINE.get())).count();
    }

    /** It is night. He is the light, sixteen blocks to all sides, it goes with him, not through walls, it is out by day, and nothing of it is left behind. */
    private static void light() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "lantern");
        KratosEntity kratos = KratosStore.call(owner);
        kratos.goalSelector.removeAllGoals(goal -> true);
        kratos.targetSelector.removeAllGoals(goal -> true);
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-40, 0, -6), feet.offset(-34, 4, 6))) { // a house without a window
            boolean wall = pos.getX() == feet.getX() - 40 || pos.getX() == feet.getX() - 34 || Math.abs(pos.getZ() - feet.getZ()) == 6 || pos.getY() == feet.getY() + 4;
            level.setBlock(pos, wall ? net.minecraft.world.level.block.Blocks.STONE.defaultBlockState() : net.minecraft.world.level.block.Blocks.AIR.defaultBlockState(), 2);
        }
        int[] start = {-1};
        java.util.function.BiFunction<Integer, Integer, Integer> bright = (x, z) -> level.getBrightness(net.minecraft.world.level.LightLayer.BLOCK, feet.offset(x, 1, z));
        CASES.add(new Case("is the light in the dark", 1500, () -> {
            if (start[0] < 0) {
                start[0] = time;
            }
            int since = time - start[0];
            if (since < 100) {
                kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D);
                return false;
            }
            if (since == 100) {
                StringBuilder all = new StringBuilder();
                int least = 15;
                for (int i = 0; i < 16; i++) {
                    double a = Math.PI * i / 8.0D;
                    int near = bright.apply((int) Math.round(Math.cos(a) * 16.0D), (int) Math.round(Math.sin(a) * 16.0D));
                    least = Math.min(least, near);
                    all.append(near).append(' ');
                }
                int[] east = new int[23];
                for (int i = 0; i < east.length; i++) {
                    east[i] = bright.apply(i, 0);
                }
                KratosMod.LOG.info("KCHECK light: at 16 blocks {}; from him outwards {}; lights {}; he shines {}", all, java.util.Arrays.toString(east), shining(feet), kratos.shines());
                if (!kratos.shines() || least < 3 || bright.apply(0, 0) < 14 || bright.apply(16, 0) < 1) {
                    throw new IllegalStateException("too dark: " + all + " " + java.util.Arrays.toString(east));
                }
            }
            if (since > 100 && since < 200) { // he walks thirty blocks to the west, to the wall of the house
                kratos.moveTo(feet.getX() + 0.5D - 0.31D * (since - 100), feet.getY(), feet.getZ() + 0.5D);
                return false;
            }
            if (since == 230) {
                int inside = bright.apply(-37, 0), there = bright.apply(-30, 0), here = bright.apply(0, 0), lights = shining(feet);
                KratosMod.LOG.info("KCHECK light: thirty blocks on {}, where he was {}, in the house {}, lights {}", there, here, inside, lights);
                if (there < 14 || here > 0 || inside > 0 || lights > 13) {
                    throw new IllegalStateException("there " + there + " here " + here + " inside " + inside + " lights " + lights);
                }
                level.setDayTime(6000);
            }
            if (since == 300) {
                int lights = shining(feet);
                level.setDayTime(18000);
                if (lights > 0 || kratos.shines()) {
                    throw new IllegalStateException("by day: " + lights + " " + kratos.shines());
                }
            }
            if (since == 380) {
                if (shining(feet) < 3) {
                    throw new IllegalStateException("not lit again: " + shining(feet));
                }
                level.setBlock(feet.offset(3, 2, 3), KratosMod.SHINE.get().defaultBlockState(), 2); // one that has been left behind
                kratos.discard();
            }
            if (since < 440) {
                return false;
            }
            if (shining(feet) > 0) {
                throw new IllegalStateException("left behind: " + shining(feet));
            }
            return true;
        }, () -> "since " + (time - start[0]) + " lights " + shining(feet)));
    }

    /** Between the two of them it is the closer one. */
    private static void closer() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "nearer");
        KratosEntity kratos = KratosStore.call(owner);
        kratos.goalSelector.removeAllGoals(goal -> true);
        kratos.targetSelector.removeAllGoals(goal -> true);
        kratos.moveTo(feet.getX() + 12.5D, feet.getY(), feet.getZ() + 0.5D);
        Mob his = mob(EntityType.ZOMBIE, feet.offset(17, 0, 0)), mine = mob(EntityType.ZOMBIE, feet.offset(-5, 0, 0));
        boolean[] seen = {false, false};
        CASES.add(new Case("the closer one of his owner and him is the prey", 400, () -> {
            seen[0] |= his.getTarget() == kratos;
            seen[1] |= mine.getTarget() == owner;
            if (time < 80 && (his.getTarget() == owner || mine.getTarget() == kratos)) {
                throw new IllegalStateException("his " + his.getTarget() + " mine " + mine.getTarget());
            }
            return seen[0] && seen[1];
        }, () -> "his " + his.getTarget() + " mine " + mine.getTarget()));
    }

    /** As long as his owner has got gold in the hand he leaves the piglins alone, and only them. (Unless he strikes a brute beside them: then they start it.) */
    private static void market() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "trader");
        owner.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.GOLD_INGOT, 8));
        owner.setItemSlot(net.minecraft.world.entity.EquipmentSlot.FEET, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.GOLDEN_BOOTS)); // or they start it
        KratosEntity kratos = KratosStore.call(owner);
        Mob piglin = doll(EntityType.PIGLIN, feet.offset(7, 0, 3), 20.0F), husk = doll(EntityType.HUSK, feet.offset(-9, 0, 3), 20.0F);
        int[] sold = {-1};
        ((net.minecraft.world.entity.monster.piglin.Piglin) piglin).setImmuneToZombification(true);
        CASES.add(new Case("leaves the piglins alone while his owner trades with them", 1200, () -> {
            if (sold[0] < 0 && time > 300) {
                if (!piglin.isAlive() || piglin.getHealth() < 20.0F || husk.isAlive()) {
                    throw new IllegalStateException("piglin " + piglin.getHealth() + " alive " + piglin.isAlive() + " by " + piglin.getLastDamageSource() + " removed " + piglin.getRemovalReason() + " he " + kratos.isAlive() + " owner holds " + owner.getMainHandItem() + " husk " + husk.getHealth());
                }
                sold[0] = time;
                owner.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, net.minecraft.world.item.ItemStack.EMPTY);
            }
            if (piglin.getHealth() < 20.0F && sold[0] < 0) {
                throw new IllegalStateException("at " + time + " " + kratos.move() + " target " + kratos.getTarget() + " by " + piglin.getLastDamageSource() + " owner " + kratos.getOwner() + " " + owner.getMainHandItem());
            }
            return sold[0] > 0 && !piglin.isAlive();
        }, () -> "sold " + sold[0] + " piglin " + piglin.getHealth() + " husk " + husk.getHealth()));
        try { // what he asks the other mod for is really there
            Class<?> order = Class.forName("dev.naparnik.entity.Order");
            if (Class.forName("dev.naparnik.entity.CompanionEntity").getMethod("order").getReturnType() != order || java.util.Arrays.stream(order.getEnumConstants()).noneMatch(each -> "BARTER".equals(each.toString()))) {
                throw new IllegalStateException("Patrick does not say any more what he is doing");
            }
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    /** He goes for the monsters he sees by himself: far away, from his post and back again; and not for one he cannot get at. */
    private static void watches() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "sees");
        KratosEntity kratos = KratosStore.call(owner);
        Mob far = doll(EntityType.ZOMBIE, feet.offset(28, 0, 6), 20.0F);
        Mob calm = doll(EntityType.ZOMBIFIED_PIGLIN, feet.offset(-8, 0, 6), 20.0F);
        CASES.add(new Case("goes for a monster he sees 28 blocks away and comes back, and for a calm one as well", 700, () ->
                !far.isAlive() && !calm.isAlive() && kratos.distanceTo(owner) < 6.0F, () -> "monster " + far.getHealth() + " calm " + calm.getHealth() + " he " + kratos.position() + " target " + kratos.getTarget()));

        BlockPos there = arena();
        KratosEntity guard = KratosStore.call(player(there, "guard"));
        guard.order(true);
        net.minecraft.world.phys.Vec3 post = guard.position();
        Mob thief = doll(EntityType.HUSK, there.offset(0, 0, 20), 20.0F);
        CASES.add(new Case("goes for one from his post and returns to it", 500, () -> !thief.isAlive() && guard.position().distanceTo(post) < 2.0D && guard.isStaying(),
                () -> "thief " + thief.getHealth() + " he " + guard.position() + " post " + post + " target " + guard.getTarget()));

        BlockPos edge = arena();
        for (BlockPos pos : BlockPos.betweenClosed(edge.offset(-30, -3, 5), edge.offset(30, -1, 33))) {
            level.setBlock(pos, (pos.getY() == edge.getY() - 1 ? Blocks.AIR : Blocks.LAVA).defaultBlockState(), 2);
        }
        BlockPos island = edge.offset(0, -1, 26);
        level.setBlock(island, Blocks.STONE.defaultBlockState(), 2);
        FakePlayer waiting = player(edge.offset(0, 0, -4), "edge");
        KratosEntity wise = KratosStore.call(waiting);
        Mob beyond = doll(EntityType.ZOMBIE, island.above(), 20.0F);
        boolean[] looked = {false};
        CASES.add(new Case("gives up one beyond an abyss", 600, () -> {
            looked[0] |= wise.getTarget() == beyond;
            return time > 300 && looked[0] && wise.getTarget() == null && wise.distanceTo(waiting) < 6.0F && wise.getY() > edge.getY() - 0.5D;
        }, () -> "looked " + looked[0] + " he " + wise.position() + " target " + wise.getTarget() + " it " + beyond.getHealth()));

        BlockPos pit = arena();
        for (BlockPos pos : BlockPos.betweenClosed(pit.offset(-1, -3, 6), pit.offset(1, -1, 8))) {
            level.setBlock(pos, Blocks.AIR.defaultBlockState(), 2);
        }
        FakePlayer above = player(pit, "pit");
        KratosStore.call(above).moveTo(pit.getX() + 0.5D, pit.getY() - 3, pit.getZ() + 7.5D, 0.0F, 0.0F);
        CASES.add(new Case("gets out of a pit beside his owner", 300, () -> KratosStore.live(above).getY() > pit.getY() - 0.5D && KratosStore.live(above).distanceTo(above) < 5.0F,
                () -> "he " + KratosStore.live(above).position()));
    }

    private static final List<EntityType<? extends Mob>> KINDS = List.of(EntityType.CREEPER, EntityType.SPIDER, EntityType.CAVE_SPIDER, EntityType.SKELETON, EntityType.WITCH, EntityType.SILVERFISH, EntityType.SLIME,
            EntityType.ENDERMAN, EntityType.PIGLIN, EntityType.HOGLIN, EntityType.WITHER_SKELETON, EntityType.MAGMA_CUBE, EntityType.PILLAGER, EntityType.DROWNED, EntityType.BLAZE, EntityType.ENDERMITE, EntityType.ZOMBIFIED_PIGLIN);

    /** One after the other, whoever lives in caves and in the Nether and is not too big: he gets hold of all of them. */
    private static void everybody() {
        BlockPos feet = arena();
        KratosEntity kratos = puppet(feet, "everybody");
        Mob[] now = {null};
        boolean[] held = {false};
        int[] number = {0};
        int[] since = {0};
        CASES.add(new Case("tears apart everybody of his size", 70 * KINDS.size() + 60, () -> {
            if (now[0] == null) {
                if (number[0] == KINDS.size()) {
                    return true;
                }
                if (kratos.move() != Move.NONE || time < 20) {
                    return false;
                }
                now[0] = doll(KINDS.get(number[0]), feet.offset(0, 0, 2), 6.0F);
                if (now[0] instanceof net.minecraft.world.entity.monster.Slime slime) {
                    slime.setSize(2, false);
                    slime.setHealth(1.0F);
                }
                held[0] = false;
                since[0] = 0;
                return false;
            }
            if (++since[0] == 2) {
                if (!kratos.canDrag(now[0])) {
                    throw new IllegalStateException("cannot seize " + now[0]);
                }
                kratos.seize(number[0] % 3 == 2 ? Move.STOMP : Move.TEAR, now[0]);
            }
            held[0] |= now[0].getVehicle() == kratos;
            if (since[0] > 60) {
                throw new IllegalStateException("not " + now[0] + " held " + held[0]);
            }
            if (since[0] > 3 && !now[0].isAlive() && kratos.move() == Move.NONE) {
                if (!held[0] || kratos.isVehicle()) {
                    throw new IllegalStateException("never held " + now[0]);
                }
                level.getEntitiesOfClass(net.minecraft.world.entity.monster.Slime.class, new AABB(feet).inflate(20.0D)).forEach(net.minecraft.world.entity.Entity::discard);
                now[0] = null;
                number[0]++;
            }
            return false;
        }, () -> "at " + number[0] + " " + now[0]));
    }

    /** A mine, two blocks high and one wide: he comes along on his own feet. */
    private static void lowTunnel() {
        BlockPos feet = arena();
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-8, 0, 4), feet.offset(8, 5, 14))) {
            boolean inside = pos.getX() == feet.getX() && pos.getY() < feet.getY() + 2;
            level.setBlock(pos, (inside ? Blocks.AIR : Blocks.STONE).defaultBlockState(), 2);
        }
        FakePlayer owner = player(feet, "miner");
        KratosEntity kratos = KratosStore.call(owner);
        boolean[] inside = {false};
        CASES.add(new Case("follows through a mine two blocks high", 260, () -> {
            if (time == 20) {
                owner.setPos(owner.getX(), owner.getY(), owner.getZ() + 18.0D);
            }
            inside[0] |= kratos.getZ() > feet.getZ() + 7 && kratos.getZ() < feet.getZ() + 12 && Math.abs(kratos.getX() - feet.getX() - 0.5D) < 0.4D;
            return time > 30 && inside[0] && !kratos.isRemoved() && kratos.distanceTo(owner) < 5.0F;
        }, () -> "inside " + inside[0] + " he " + kratos.position() + " removed " + kratos.isRemoved()));
    }

    /** The Leviathan Axe: it flies, freezes, comes back through whoever stands there; fire bursts the ice; and he takes it against the fire. */
    private static void axe() {
        BlockPos feet = arena();
        KratosEntity kratos = puppet(feet, "axe");
        Mob far = doll(EntityType.ZOMBIE, feet.offset(0, 0, 13), 100.0F);
        Mob between = doll(EntityType.HUSK, feet.offset(0, 0, 6), 100.0F);
        int[] ice = {0};
        CASES.add(new Case("throws the axe, and it comes back to him", 160, () -> {
            if (time == 20) {
                kratos.hurl(Move.THROW, far);
            }
            ice[0] = Math.max(ice[0], far.getTicksFrozen());
            return time > 40 && kratos.move() == Move.NONE && ice[0] > KratosEntity.ICE && far.getHealth() < 95.0F && between.getHealth() < 100.0F && kratos.hasAxe();
        }, () -> "ice " + ice[0] + " far " + far.getHealth() + " between " + between.getHealth() + " " + kratos.move()));

        BlockPos there = arena();
        KratosEntity other = puppet(there, "ice");
        Mob husk = doll(EntityType.HUSK, there.offset(0, 0, 2), 100.0F);
        int[] seen = {0};
        CASES.add(new Case("freezes with the ground, and fire bursts the ice", 160, () -> {
            if (time == 20) {
                other.setTarget(husk);
                other.begin(Move.ICEFALL, 0.0F);
            }
            if (time == 40) {
                seen[0] = husk.getTicksFrozen();
            }
            if (time == 45) {
                other.begin(Move.STAB, 0.0F);
            }
            return time > 58 && seen[0] > KratosEntity.ICE && husk.getTicksFrozen() < 20 && husk.isOnFire() && !other.hasAxe();
        }, () -> "ice " + seen[0] + " now " + husk.getTicksFrozen() + " fire " + husk.isOnFire() + " health " + husk.getHealth()));

        BlockPos fire = arena();
        KratosEntity hunter = KratosStore.call(player(fire, "fire"));
        Mob blaze = mob(EntityType.BLAZE, fire.offset(0, 0, 9));
        boolean[] took = {false};
        CASES.add(new Case("takes the axe against a blaze", 600, () -> {
            took[0] |= hunter.hasAxe();
            return took[0] && !blaze.isAlive();
        }, () -> "took " + took[0] + " blaze " + blaze.getHealth() + " at " + blaze.position() + " he " + hunter.position() + " " + hunter.move()));
    }

    /** With the axe in his hand and a crowd round him he uses the runic attacks by himself, more than one kind of them. */
    private static void chooses() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "chooses"));
        wield(kratos, true);
        List<Mob> crowd = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            double a = Math.PI * 2.0D * i / 7.0D;
            EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
            Mob mob = mob(type, feet.offset((int) (Math.cos(a) * 7), 0, (int) (Math.sin(a) * 7)));
            mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(110.0D);
            mob.setHealth(110.0F);
            crowd.add(mob);
        }
        java.util.Set<Move> used = java.util.EnumSet.noneOf(Move.class);
        CASES.add(new Case("chooses runic attacks by himself", 900, () -> {
            if (kratos.move().runic()) {
                used.add(kratos.move());
            }
            return crowd.stream().noneMatch(LivingEntity::isAlive) && used.size() >= 2;
        }, () -> "used " + used + " left " + crowd.stream().filter(LivingEntity::isAlive).count() + " health " + kratos.getHealth()));
    }

    /** In his rage he has the Blade of Olympus in his hand and nothing else, one blow is enough, and afterwards it is gone. */
    private static void olympus() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "olympus"));
        List<Mob> crowd = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            double a = Math.PI * 2.0D * i / 6.0D;
            EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
            Mob mob = mob(type, feet.offset((int) (Math.cos(a) * 6), 0, (int) (Math.sin(a) * 6)));
            mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(90.0D);
            mob.setHealth(90.0F);
            crowd.add(mob);
        }
        java.util.Set<Move> used = java.util.EnumSet.noneOf(Move.class);
        int[] slow = {0};
        float[] health = {90.0F, 90.0F, 90.0F, 90.0F, 90.0F, 90.0F};
        CASES.add(new Case("in his rage he cuts everybody down with the Blade of Olympus", 700, () -> {
            if (time == 20) {
                kratos.enrage(level);
            }
            if (time >= 60 && time <= 220 && time % 40 == 20 && kratos.isRaging()) { // the next ones come, before he has cooled down
                for (int i = 0; i < 6; i++) {
                    double a = Math.PI * 2.0D * i / 6.0D + time;
                    crowd.get(i).discard();
                    Mob mob = mob(EntityType.HUSK, feet.offset((int) (Math.cos(a) * 5), 0, (int) (Math.sin(a) * 5)));
                    mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(90.0D);
                    mob.setHealth(90.0F);
                    crowd.set(i, mob);
                    health[i] = 90.0F;
                }
            }
            if (time > 22 && kratos.isRaging()) {
                used.add(kratos.move());
                for (int i = 0; i < 6; i++) {
                    Mob mob = crowd.get(i);
                    slow[0] += time > 26 && mob.isAlive() && mob != kratos.doomed() && mob.getHealth() < health[i] - 4.0F ? 1 : 0; // hurt by a blow (and not by the fire on him), and still standing
                    health[i] = mob.getHealth();
                }
            }
            if (time > 40 && !kratos.isRaging()) {
                used.remove(Move.NONE);
                if (crowd.stream().anyMatch(LivingEntity::isAlive) || slow[0] > 0 || used.size() < 4 || used.stream().anyMatch(move -> !move.sword()) || kratos.move().sword()) {
                    throw new IllegalStateException("used " + used + " still standing after a blow " + slow[0] + " alive " + crowd.stream().filter(LivingEntity::isAlive).count() + " now " + kratos.move());
                }
                KratosMod.LOG.info("KCHECK with the Blade of Olympus: {}", used);
                return true;
            }
            return false;
        }, () -> "used " + used + " alive " + crowd.stream().filter(LivingEntity::isAlive).count() + " raging " + kratos.isRaging() + " " + kratos.position()));
    }

    /** Whoever the axe goes through while it circles is hurt by it, every time it passes, near him and further away. */
    private static void flies(Move move) {
        BlockPos feet = arena();
        KratosEntity kratos = puppet(feet, "flies" + move);
        Mob[] all = {doll(EntityType.ZOMBIE, feet.offset(0, 0, 2), 400.0F), doll(EntityType.HUSK, feet.offset(-3, 0, 0), 400.0F),
                doll(EntityType.ZOMBIE, feet.offset(2, 0, -3), 400.0F), doll(EntityType.SPIDER, feet.offset(4, 0, 1), 400.0F)};
        int flights = move.flights().length;
        int[][] hits = new int[all.length][flights];
        float[] health = new float[all.length];
        CASES.add(new Case("the flying axe hurts whom it touches: " + move, 160, () -> {
            if (time == 20) {
                kratos.begin(move, 0.0F);
            }
            for (int i = 0; i < all.length; i++) {
                Move.Flight flight = kratos.move() == move ? move.aloft(kratos.moveTick()) : null;
                if (flight != null && all[i].getHealth() < health[i]) {
                    hits[i][java.util.Arrays.asList(move.flights()).indexOf(flight)]++;
                }
                health[i] = all[i].getHealth();
            }
            if (time > 25 && kratos.move() != move) {
                for (int[] each : hits) {
                    int first = java.util.Arrays.stream(each).sum() - each[flights - 1];
                    if (each[flights - 1] < 2 || flights > 1 && first < 1) {
                        throw new IllegalStateException("hits " + java.util.Arrays.deepToString(hits));
                    }
                }
                KratosMod.LOG.info("KCHECK hits of the flying axe in {}: {}", move, java.util.Arrays.deepToString(hits));
                return true;
            }
            return false;
        }, () -> "hits " + java.util.Arrays.deepToString(hits) + " move " + kratos.move() + " " + kratos.moveTick()));
    }

    static net.minecraft.world.entity.monster.warden.Warden warden(ServerLevel level, double x, double y, double z) {
        net.minecraft.world.entity.monster.warden.Warden warden = EntityType.WARDEN.create(level);
        warden.getBrain().setMemoryWithExpiry(net.minecraft.world.entity.ai.memory.MemoryModuleType.DIG_COOLDOWN, net.minecraft.util.Unit.INSTANCE, 6000L);
        warden.setPersistenceRequired();
        warden.moveTo(x, y, z, 0.0F, 0.0F);
        level.addFreshEntity(warden);
        return warden;
    }

    /** The three ends of a great one, of small ones on their knees, and what happens if he does not get that far. */
    private static void finales() {
        for (int i = 0; i < 6; i++) {
            finale(i % 3, i, i < 3 ? EntityType.WARDEN : i == 3 ? EntityType.RAVAGER : i == 4 ? EntityType.ENDERMAN : EntityType.WITHER_SKELETON, false);
        }
        finale(Doom.KNEES, 6, EntityType.WARDEN, true);
        finale(Doom.KNEES, 7, EntityType.CREEPER, false); // has no knees: into his hands with him
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "spared"));
        net.minecraft.world.entity.monster.warden.Warden warden = warden(level, feet.getX() + 0.5D, feet.getY(), feet.getZ() + 4.5D);
        warden.setHealth(30.0F);
        kratos.choose(warden, Doom.KNEES);
        kratos.setTarget(warden);
        int[] at = {-1};
        boolean[] held = {false};
        CASES.add(new Case("lets go of somebody he cannot finish: he can move and be hurt again", 700, () -> {
            if (at[0] < 0 && kratos.doomed() == warden) {
                held[0] = warden.isNoAi() && !warden.hurt(level.damageSources().magic(), 5.0F) && warden.isAlive();
                kratos.discard();
                at[0] = time;
            }
            return at[0] > 0 && time > at[0] + 5 && held[0] && !warden.isNoAi() && warden.hurt(level.damageSources().magic(), 0.5F);
        }, () -> "held " + held[0] + " at " + at[0] + " ai " + !warden.isNoAi()));
    }

    private static void finale(int fate, int number, EntityType<? extends Mob> type, boolean rage) {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "finale" + number));
        Mob enemy = type.create(level);
        if (enemy instanceof net.minecraft.world.entity.monster.warden.Warden) {
            enemy = warden(level, feet.getX() + 0.5D, feet.getY(), feet.getZ() + 5.5D);
        } else {
            enemy.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 5.5D, 180.0F, 0.0F);
            enemy.setPersistenceRequired();
            enemy.setItemSlot(net.minecraft.world.entity.EquipmentSlot.HEAD, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.CARVED_PUMPKIN));
            level.addFreshEntity(enemy);
        }
        Mob victim = enemy;
        victim.setHealth(Math.min(victim.getMaxHealth(), 45.0F));
        kratos.choose(victim, fate);
        kratos.setTarget(victim);
        if (rage) {
            kratos.enrage(level);
        }
        java.util.Set<Move> seen = java.util.EnumSet.noneOf(Move.class);
        int[] dead = {-1};
        double[] near = {99.0D, 0.0D};
        boolean hands = fate == Doom.HANDS && type != EntityType.RAVAGER || fate == Doom.KNEES && !Doom.kneels(victim);
        boolean knees = fate == Doom.KNEES && Doom.kneels(victim);
        CASES.add(new Case("makes an end of a " + EntityType.getKey(type).getPath() + (knees ? " on its knees" : hands ? " with his hands" : " in pieces") + (rage ? " in his rage" : ""), 900, () -> {
            seen.add(kratos.move());
            if (kratos.move() == Move.IMPALE && victim.isAlive()) {
                near[1] = kratos.distanceTo(victim);
            }
            if (dead[0] < 0 && !victim.isAlive()) {
                dead[0] = time;
                KratosMod.LOG.info("KCHECK end {} after {} ticks: {}", number, time, seen);
            }
            boolean right = seen.contains(Move.IMPALE) == knees && (!hands || seen.contains(Move.TEAR));
            return dead[0] > 0 && right && kratos.doomed() == null && kratos.doomedId() == 0 && kratos.hasSword() == kratos.isRaging() && time > dead[0] + 60 && (!knees || near[1] > 1.2D && near[1] < 2.2D);
        }, () -> "dead " + dead[0] + " with " + seen + " far " + near[1] + " doomed " + kratos.doomed() + " sword " + kratos.hasSword() + " he has " + victim.getHealth()));
    }

    /** One against one with a Warden. It is not decided here who has to win: it is written down. */
    private static void duel(int number) {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "duel" + number));
        net.minecraft.world.entity.monster.warden.Warden warden = warden(level, feet.getX() + 0.5D, feet.getY(), feet.getZ() + 8.5D);
        int[] raged = {0};
        CASES.add(new Case("duel " + number, 5000, () -> {
            if (time % 20 == 0 && warden.isAlive()) {
                warden.increaseAngerAt(kratos, 60, false);
                warden.setAttackTarget(kratos);
            }
            raged[0] += kratos.isRaging() ? 1 : 0;
            if (!warden.isAlive() || kratos.isKneeling() || !kratos.isAlive()) {
                KratosMod.LOG.info("KCHECK duel {}: {} after {} ticks, he has {} of {}, the Warden {} of {}, raging for {}", number, warden.isAlive() ? "THE WARDEN WINS" : "KRATOS WINS", time, kratos.getHealth(), kratos.getMaxHealth(), warden.getHealth(), warden.getMaxHealth(), raged[0]);
                warden.discard();
                return true;
            }
            return false;
        }, () -> "he " + kratos.getHealth() + " the Warden " + warden.getHealth() + " far " + kratos.distanceTo(warden)));
    }

    /** Puts the altar together, block by block, as a player does; the last one is the diamond. */
    private static void build(FakePlayer owner, BlockPos middle) {
        List<BlockPos> order = new ArrayList<>(dev.kratos.rite.Altar.PIECES.keySet());
        order.sort(java.util.Comparator.comparingInt((BlockPos pos) -> pos.getY()).thenComparingInt(pos -> pos.getX() == 0 && pos.getZ() == 0 ? 1 : 0));
        for (BlockPos piece : order) {
            if (dev.kratos.rite.Rite.isCalling(owner)) {
                throw new IllegalStateException("it has begun without " + piece);
            }
            net.minecraft.world.item.ItemStack stack = new net.minecraft.world.item.ItemStack(dev.kratos.rite.Altar.PIECES.get(piece));
            owner.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, stack);
            click(owner, stack, middle.offset(piece).below());
            if (!level.getBlockState(middle.offset(piece)).is(dev.kratos.rite.Altar.PIECES.get(piece))) {
                throw new IllegalStateException("cannot put down " + piece);
            }
        }
        owner.setItemInHand(net.minecraft.world.InteractionHand.MAIN_HAND, net.minecraft.world.item.ItemStack.EMPTY);
    }

    /** The whole way: the horn is silent, the altar is built, he falls out of the sky and leaves a crater and the horn, and then the horn calls him. */
    private static void altar() {
        BlockPos feet = arena();
        FakePlayer owner = player(feet.offset(5, 0, 0), "altar");
        owner.setGameMode(net.minecraft.world.level.GameType.SURVIVAL);
        int[] at = {-1, 0, 0};
        CASES.add(new Case("comes out of the Gates of Hades, and when the horn is blown", 900, () -> {
            net.minecraft.world.item.ItemStack horn = new net.minecraft.world.item.ItemStack(KratosMod.HORN.get());
            if (at[0] < 0) {
                at[0] = time;
                if (horn.use(level, owner, net.minecraft.world.InteractionHand.MAIN_HAND).getResult().consumesAction() || KratosStore.live(owner) != null) {
                    throw new IllegalStateException("the horn works before he has come");
                }
                owner.getCooldowns().removeCooldown(KratosMod.HORN.get());
                build(owner, feet);
                return false;
            }
            int since = time - at[0];
            KratosEntity kratos = KratosStore.live(owner);
            if (since == 3 && !dev.kratos.rite.Rite.isCalling(owner)) {
                throw new IllegalStateException("nothing happens");
            }
            if (since == 120 && (kratos == null || !kratos.isFalling() || !kratos.hasSword() || kratos.getY() < feet.getY() + 15)) {
                throw new IllegalStateException("he does not fall: " + kratos);
            }
            if (since == 120 && kratos.hurt(level.damageSources().generic(), 50.0F)) {
                throw new IllegalStateException("hurt while he falls");
            }
            if (since == 170 && (kratos.move() != Move.LAND || !level.getBlockState(feet.above()).is(net.minecraft.world.level.block.Blocks.DIAMOND_BLOCK) || !level.getBlockState(feet.offset(1, 0, 1)).is(net.minecraft.world.level.block.Blocks.GOLD_BLOCK))) {
                throw new IllegalStateException("he does not stand there with the sword in the diamond, or the earth has burst too early: " + kratos.move() + " " + level.getBlockState(feet.above()));
            }
            if (since == 198) {
                at[1] = feet.getY() - kratos.blockPosition().getY();
                long left = dev.kratos.rite.Altar.PIECES.keySet().stream().filter(piece -> piece.getY() == 1 && !level.getBlockState(feet.offset(piece)).isAir()).count();
                long gold = BlockPos.betweenClosedStream(feet.offset(-6, -4, -6), feet.offset(6, 3, 6)).filter(pos -> level.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.GOLD_BLOCK)).count();
                long magma = BlockPos.betweenClosedStream(feet.offset(-6, -4, -6), feet.offset(6, 3, 6)).filter(pos -> level.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.MAGMA_BLOCK)).count();
                long fire = BlockPos.betweenClosedStream(feet.offset(-6, -4, -6), feet.offset(6, 3, 6)).filter(pos -> level.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.FIRE)).count();
                if (BlockPos.betweenClosedStream(feet.offset(-7, -4, -7), feet.offset(7, 5, 7)).anyMatch(pos -> level.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.FIRE) && (Math.hypot(pos.getX() - feet.getX(), pos.getZ() - feet.getZ()) > 3.2D || pos.getY() >= feet.getY()))) {
                    throw new IllegalStateException("fire so near to the edge that it could reach the wood");
                }
                KratosMod.LOG.info("KCHECK the crater is {} deep, {} blocks of magma, {} fires", at[1], magma, fire);
                double off = Math.hypot(feet.getX() + 0.5D - kratos.getX(), feet.getZ() + 0.5D - kratos.getZ());
                if (BlockPos.betweenClosedStream(feet.offset(-2, -1, -2), feet.offset(2, 0, 2)).anyMatch(pos -> level.getBlockState(pos).canOcclude())) {
                    throw new IllegalStateException("something still stands in the crater");
                }
                if (at[1] < 1 || left > 0 || gold > 0 || magma < 6 || fire < 1 || kratos.move() != Move.LAND || Math.abs(off - Move.REACH) > 0.1D) {
                    throw new IllegalStateException("deep " + at[1] + " left " + left + " gold " + gold + " magma " + magma + " fire " + fire + " move " + kratos.move() + " off " + off);
                }
            }
            if (since == 320 && !level.getEntitiesOfClass(dev.kratos.rite.StuckHorn.class, new AABB(feet).inflate(12.0D)).isEmpty()) {
                throw new IllegalStateException("the horn is there while he is still being shown");
            }
            if (since == 345) {
                List<dev.kratos.rite.StuckHorn> stuck = level.getEntitiesOfClass(dev.kratos.rite.StuckHorn.class, new AABB(feet).inflate(12.0D));
                if (stuck.size() != 1 || stuck.get(0).position().distanceTo(net.minecraft.world.phys.Vec3.atBottomCenterOf(feet.below(at[1]))) > 0.2D || kratos.isFalling() || kratos.isNoGravity() || dev.kratos.rite.Rite.isCalling(owner)) {
                    throw new IllegalStateException("horns in the ground " + stuck + " falling " + kratos.isFalling() + " " + kratos.move());
                }
                owner.attack(stuck.get(0)); // it does not come by itself: one has to strike it
                List<net.minecraft.world.entity.item.ItemEntity> horns = level.getEntitiesOfClass(net.minecraft.world.entity.item.ItemEntity.class, new AABB(feet).inflate(12.0D), item -> item.getItem().is(KratosMod.HORN.get()));
                if (!stuck.get(0).isRemoved() || horns.size() != 1) {
                    throw new IllegalStateException("struck, and there are " + horns);
                }
                horns.get(0).setNoPickUpDelay();
                horns.get(0).playerTouch(owner);
                if (!dev.kratos.HornItem.has(owner)) {
                    throw new IllegalStateException("he cannot take the horn");
                }
                if (kratos.hasSword()) {
                    throw new IllegalStateException("he still has the sword");
                }
                kratos.order(true); // he stays there, and his owner goes away
                owner.moveTo(feet.getX() + 40.5D, feet.getY(), feet.getZ() + 40.5D, 0.0F, 0.0F);
            }
            if (since == 355) {
                owner.getInventory().getItem(owner.getInventory().findSlotMatchingItem(horn)).use(level, owner, net.minecraft.world.InteractionHand.MAIN_HAND);
            }
            if (since < 505) {
                return false;
            }
            List<KratosEntity> all = level.getEntitiesOfClass(KratosEntity.class, new AABB(feet).inflate(90.0D), each -> owner.getUUID().equals(each.getOwnerUUID()));
            if (all.size() != 1 || all.get(0).distanceTo(owner) > 8.0F || all.get(0).isStaying() || all.get(0).isFalling() || all.get(0).isNoGravity()) {
                throw new IllegalStateException("after the horn: " + all + " far " + (all.isEmpty() ? -1 : all.get(0).distanceTo(owner)));
            }
            return true;
        }, () -> "since " + (time - at[0]) + " deep " + at[1]));
    }

    /** What somebody has built is not broken by him; and under a roof the Gates do not open. */
    private static void altarAtHome() {
        BlockPos feet = arena();
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-7, -1, -7), feet.offset(7, -1, 7))) {
            level.setBlock(pos, Blocks.OAK_PLANKS.defaultBlockState(), 2);
        }
        BlockPos roofed = feet.offset(40, 0, 0);
        level.setBlock(roofed.above(6), Blocks.OAK_PLANKS.defaultBlockState(), 2);
        FakePlayer owner = player(feet.offset(4, 0, 0), "home"), other = player(roofed.offset(4, 0, 0), "roof");
        int[] at = {-1};
        CASES.add(new Case("leaves a floor of planks alone, and needs the sky", 700, () -> {
            if (at[0] < 0) {
                at[0] = time;
                build(owner, feet);
                build(other, roofed);
            }
            if (time == at[0] + 5 && dev.kratos.rite.Rite.isCalling(other)) {
                throw new IllegalStateException("under a roof");
            }
            if (time < at[0] + 200) {
                return false;
            }
            for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-7, -1, -7), feet.offset(7, -1, 7))) {
                if (!level.getBlockState(pos).is(Blocks.OAK_PLANKS)) {
                    throw new IllegalStateException("broken " + pos);
                }
            }
            return KratosStore.live(owner) != null && Math.abs(KratosStore.live(owner).getY() - feet.getY()) < 0.1D && KratosStore.live(other) == null && dev.kratos.rite.Altar.stands(level, roofed);
        }, () -> "he " + KratosStore.live(owner) + " other " + KratosStore.live(other)));
    }

    private static void click(FakePlayer owner, net.minecraft.world.item.ItemStack stack, BlockPos on) {
        stack.useOn(new net.minecraft.world.item.context.UseOnContext(level, owner, net.minecraft.world.InteractionHand.MAIN_HAND, stack,
                new net.minecraft.world.phys.BlockHitResult(net.minecraft.world.phys.Vec3.atCenterOf(on).add(0.0D, 0.5D, 0.0D), net.minecraft.core.Direction.UP, on, false)));
    }

    /** The real one, in the real End, with its crystals: his owner only stands there and watches. */
    private static void dragon() {
        ServerLevel end = level.getServer().getLevel(Level.END);
        for (int x = -9; x <= 9; x++) {
            for (int z = -9; z <= 9; z++) {
                end.setChunkForced(x, z, true);
                end.getChunk(x, z);
            }
        }
        BlockPos feet = end.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, new BlockPos(14, 0, 14));
        FakePlayer owner = new FakePlayer(end, new GameProfile(UUID.nameUUIDFromBytes("dragon".getBytes(StandardCharsets.UTF_8)), "dragon"));
        owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
        owner.setOnGround(true);
        end.addNewPlayer(owner);
        KratosStore.place(owner, net.minecraft.world.phys.Vec3.atBottomCenterOf(feet));
        int[] at = {-1, 0, 0, 0};
        float[] last = {200.0F};
        CASES.add(new Case("beats the dragon", 14000, () -> {
            KratosEntity kratos = KratosStore.live(owner);
            var dragons = end.getDragons();
            var crystals = end.getEntities(EntityType.END_CRYSTAL, crystal -> true);
            if (kratos == null) {
                throw new IllegalStateException("he is gone");
            }
            if (at[0] < 0 && !dragons.isEmpty()) {
                at[0] = time;
                at[1] = crystals.size();
                KratosMod.LOG.info("KCHECK the dragon is there at {}, {} crystals", time, crystals.size());
            }
            at[2] += kratos.isRaging() ? 1 : 0;
            at[3] += kratos.isKneeling() ? 1 : 0;
            if (at[0] >= 0 && time % 200 == 0) {
                var dragon = dragons.isEmpty() ? null : dragons.get(0);
                KratosMod.LOG.info("KCHECK dragon {} at {}: {} in {}, {} crystals; he {} at {} move {} target {} raging {} kneeling {}", time - at[0], dragon == null ? "" : dragon.blockPosition().toShortString(), dragon == null ? -1 : dragon.getHealth(),
                        dragon == null ? "" : dragon.getPhaseManager().getCurrentPhase().getPhase(), crystals.size(), kratos.getHealth(), kratos.blockPosition().toShortString(), kratos.move(), kratos.getTarget() == null ? "none" : kratos.getTarget().getType().toShortString(), kratos.isRaging(), kratos.isKneeling());
            }
            if (at[0] >= 0 && end.getDragonFight() != null && end.getDragonFight().hasPreviouslyKilledDragon()) {
                KratosMod.LOG.info("KCHECK THE DRAGON IS DEAD after {} ticks, {} of {} crystals are left, he has {} of {}, raging for {}, on his knees for {}", time - at[0], crystals.size(), at[1], kratos.getHealth(), kratos.getMaxHealth(), at[2], at[3]);
                return true;
            }
            return false;
        }, () -> "dragons " + end.getDragons().size() + " " + (end.getDragons().isEmpty() ? "" : end.getDragons().get(0).getHealth())));
    }

    /** The blow that would kill it does not: he rides on it, drives the sword into its neck, and stands on its head while it dies. Afterwards everything is as it has to be. */
    /** How much experience lies about, how much of it where nobody can get at it, and how much so near to that player that it comes to him by itself. */
    private static int[] experience(ServerLevel world, net.minecraft.world.entity.player.Player player) {
        int[] sum = {0, 0, 0};
        for (var orb : world.getEntities(EntityType.EXPERIENCE_ORB, each -> true)) {
            var tag = orb.saveWithoutId(new net.minecraft.nbt.CompoundTag());
            int worth = tag.getShort("Value") * Math.max(1, tag.getInt("Count"));
            sum[0] += worth;
            sum[1] += world.noCollision(orb) && world.getBlockState(orb.blockPosition().above()).isAir() ? 0 : worth;
            sum[2] += orb.distanceTo(player) < 8.0F ? worth : 0;
        }
        return sum;
    }

    private static void dragonEnd() {
        ServerLevel end = level.getServer().getLevel(Level.END);
        for (int x = -6; x <= 6; x++) {
            for (int z = -6; z <= 6; z++) {
                end.setChunkForced(x, z, true);
                end.getChunk(x, z);
            }
        }
        BlockPos feet = end.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, new BlockPos(14, 0, 14));
        FakePlayer owner = new FakePlayer(end, new GameProfile(UUID.nameUUIDFromBytes("dragonend".getBytes(StandardCharsets.UTF_8)), "dragonend"));
        owner.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
        owner.setOnGround(true);
        end.addNewPlayer(owner);
        KratosEntity[] he = {KratosStore.place(owner, net.minecraft.world.phys.Vec3.atBottomCenterOf(feet))};
        int[] at = {-1};
        net.minecraft.world.entity.boss.enderdragon.EnderDragon[] it = {null};
        double[] most = {0.0D, 0.0D};
        CASES.add(new Case("makes an end of the dragon on its back", 2400, () -> {
            var dragons = end.getDragons();
            KratosEntity kratos = he[0];
            if (at[0] < 0) {
                if (dragons.isEmpty() || time < 80) {
                    return false;
                }
                var dragon = it[0] = dragons.get(0);
                KratosMod.LOG.info("KCHECK the last blow, the dragon at {} in {}", dragon.position(), dragon.getPhaseManager().getCurrentPhase().getPhase());
                dragon.setHealth(6.0F);
                if ("dragonendown".equals(System.getenv("KCHECK_ONLY"))) { // his owner has shot it: the end belongs to him all the same
                    dragon.hurt(dragon.head, end.damageSources().playerAttack(owner), 60.0F);
                } else {
                    kratos.finish(dragon);
                }
                if (!dragon.isAlive() || dragon.getPhaseManager().getCurrentPhase().getPhase() == net.minecraft.world.entity.boss.enderdragon.phases.EnderDragonPhase.DYING) {
                    throw new IllegalStateException("it has died at once");
                }
                at[0] = time;
                return false;
            }
            int since = time - at[0] - 1;
            var dragon = it[0] == null || it[0].isRemoved() ? null : it[0]; // the world does not count a dying one any more
            if (dragon != null && since > dev.kratos.rite.Flight.MOUNTED && since < dev.kratos.rite.Flight.LEAVES - 2) {
                most[0] = Math.max(most[0], kratos.position().distanceTo(dragon.position()));
                most[1] = Math.max(most[1], dragon.position().horizontalDistance());
                for (BlockPos pos : BlockPos.betweenClosed(BlockPos.containing(dragon.position().add(-1.5D, 0.5D, -1.5D)), BlockPos.containing(dragon.position().add(1.5D, 2.5D, 1.5D)))) {
                    if (since < dev.kratos.rite.Flight.FALLS && end.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.OBSIDIAN)) {
                        throw new IllegalStateException("they have flown into a tower at " + pos + " after " + since);
                    }
                }
            }
            if (since == 60 && (dragon == null || kratos.move() != Move.RIDE || kratos.hurt(end.damageSources().generic(), 30.0F) || dragon.hurt(dragon.head, end.damageSources().playerAttack(owner), 50.0F) && dragon.getHealth() < 1.0F)) {
                throw new IllegalStateException("on its back: " + dragon + " " + kratos.move());
            }
            if (since == dev.kratos.rite.Flight.STABS && (kratos.move() != Move.SLAY || !kratos.hasSword())) {
                throw new IllegalStateException("no sword: " + kratos.move() + " " + kratos.hasSword());
            }
            if (since == dev.kratos.rite.Flight.DIES + 30 && (dragon == null || !dragon.isDeadOrDying() || kratos.move() != Move.REIGN)) {
                throw new IllegalStateException("it does not die: " + dragon + " " + kratos.move());
            }
            if (since < dev.kratos.rite.Flight.END + 60) {
                return false;
            }
            int[] light = experience(end, owner);
            KratosMod.LOG.info("KCHECK experience of the dragon: {} in all, {} of it stuck in the ground, {} of it beside his owner, who is {} away from it", light[0], light[1], light[2], owner.distanceTo(he[0]));
            boolean dead = end.getDragonFight() == null || end.getDragonFight().hasPreviouslyKilledDragon();
            long portal = BlockPos.betweenClosedStream(new BlockPos(-4, 40, -4), new BlockPos(4, 90, 4)).filter(pos -> end.getBlockState(pos).is(net.minecraft.world.level.block.Blocks.END_PORTAL)).count();
            boolean stands = kratos.level() == end && kratos.isAlive() && !kratos.isNoGravity() && !kratos.isFalling() && !kratos.noPhysics && !kratos.hasSword() && kratos.onGround();
            KratosMod.LOG.info("KCHECK the dragon is dead {}, {} blocks of portal, never further than {} from it, it never further out than {}, he stands {} at {}, orbs {}", dead, portal, most[0], most[1], stands, kratos.position(),
                    end.getEntities(EntityType.EXPERIENCE_ORB, orb -> true).size());
            if (light[0] < 11900 || light[1] > 0 || light[2] < light[0]) {
                throw new IllegalStateException("experience " + light[0] + ", in the ground " + light[1] + ", beside him " + light[2]);
            }
            if (!dead || dragon != null || portal < 10 || !stands || most[0] > 8.5D) {
                throw new IllegalStateException("dead " + dead + " dragon " + dragon + " portal " + portal + " stands " + stands + " far " + most[0]);
            }
            return true;
        }, () -> "since " + (time - at[0]) + " dragons " + end.getDragons().size() + " he " + he[0].move() + " " + he[0].position()));
    }

    private static void wither(int number) {
        BlockPos feet = arena();
        FakePlayer owner = player(feet, "wither" + number);
        KratosStore.call(owner);
        var wither = EntityType.WITHER.create(level);
        wither.moveTo(feet.getX() + 0.5D, feet.getY() + 1.0D, feet.getZ() + 12.5D, 0.0F, 0.0F);
        level.addFreshEntity(wither);
        int[] at = {0, 0};
        CASES.add(new Case("beats the Wither " + number, 6000, () -> {
            KratosEntity kratos = KratosStore.live(owner);
            at[0] += kratos.isRaging() ? 1 : 0;
            at[1] += kratos.isKneeling() ? 1 : 0;
            if (time % 200 == 0) {
                KratosMod.LOG.info("KCHECK wither {} at {}: {} high {}, he {} far {} move {} target {}", number, time, wither.getHealth(), wither.getY() - kratos.getY(), kratos.getHealth(), kratos.distanceTo(wither), kratos.move(), kratos.getTarget() == null ? "none" : kratos.getTarget().getType().toShortString());
            }
            if (!wither.isAlive()) {
                KratosMod.LOG.info("KCHECK THE WITHER IS DEAD after {} ticks, he has {}, raging for {}, on his knees for {}", time, kratos.getHealth(), at[0], at[1]);
                return true;
            }
            return false;
        }, () -> "it has " + wither.getHealth()));
    }

    /** It breaks out by itself in a long fight, nothing hurts him in it, it ends, and rock flies apart while a chest and planks stay. */
    private static void rage() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "rage" + slot));
        List<Mob> crowd = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            double a = Math.PI * 2.0D * i / 5.0D;
            EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
            Mob mob = mob(type, feet.offset((int) (Math.cos(a) * 7), 0, (int) (Math.sin(a) * 7)));
            mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(900.0D);
            mob.setHealth(900.0F);
            crowd.add(mob);
        }
        int[] from = {-1, -1};
        CASES.add(new Case("falls into a rage in a long fight, and nothing hurts him then", 2600, () -> {
            if (kratos.isRemoved()) {
                throw new IllegalStateException("he has gone too far from his owner, to " + kratos.position());
            }
            if (from[0] < 0 && kratos.isRaging()) {
                from[0] = time;
            }
            if (System.getenv("KCHECK_ONLY") != null && time % 100 == 0) {
                KratosMod.LOG.info("KCHECK {} at {}: fury {} raging {} move {} axe {} target {} far {} crowd {} at {}", kratos.getId(), time, kratos.fury(), kratos.isRaging(), kratos.move(), kratos.hasAxe(), kratos.getTarget() == null ? null : kratos.getTarget().getId(),
                        kratos.getTarget() == null ? -1 : kratos.distanceTo(kratos.getTarget()), crowd.stream().filter(LivingEntity::isAlive).count(), kratos.position());
            }
            if (from[0] >= 0 && kratos.isRaging()) {
                float before = kratos.getHealth();
                boolean hurt = kratos.hurt(level.damageSources().generic(), 40.0F) | kratos.hurt(level.damageSources().mobAttack(crowd.get(0)), 40.0F) | kratos.hurt(level.damageSources().explosion(null, null), 40.0F);
                if (hurt || kratos.getHealth() < before) {
                    throw new IllegalStateException("hurt in his rage: " + before + " " + kratos.getHealth());
                }
            }
            if (from[0] >= 0 && from[1] < 0 && !kratos.isRaging()) {
                from[1] = time;
                KratosMod.LOG.info("KCHECK rage after {} ticks, for {} ticks", from[0] - 60, from[1] - from[0]);
                crowd.forEach(net.minecraft.world.entity.Entity::discard);
                // Ten seconds of fight before it (KratosEntity.breaksOut); the crowd may have seen him at any moment of the sixty ticks before this clock counts.
                if (from[0] < 200 || from[0] > 1300 || from[1] - from[0] < 200 || from[1] - from[0] > 360) {
                    throw new IllegalStateException("rage from " + from[0] + " to " + from[1]);
                }
                return true;
            }
            return false;
        }, () -> "fury " + kratos.fury() + " raging " + kratos.isRaging() + " health " + kratos.getHealth()));

        BlockPos cave = arena();
        KratosEntity miner = puppet(cave, "smash" + slot);
        BlockPos rock = cave.offset(0, 1, 2);
        BlockPos chest = cave.offset(1, 1, 2);
        BlockPos planks = cave.offset(-1, 1, 2);
        int[] calm = {0};
        CASES.add(new Case("in his rage rock flies apart, and what somebody has built stays", 200, () -> {
            if (time == 70) {
                level.setBlockAndUpdate(rock, net.minecraft.world.level.block.Blocks.STONE.defaultBlockState());
                level.setBlockAndUpdate(chest, net.minecraft.world.level.block.Blocks.CHEST.defaultBlockState());
                level.setBlockAndUpdate(planks, net.minecraft.world.level.block.Blocks.OAK_PLANKS.defaultBlockState());
                miner.begin(Move.STAB, 0.0F);
            }
            if (time == 100) {
                calm[0] = level.getBlockState(rock).isAir() ? -1 : 1;
                miner.enrage(level);
            }
            if (time == 140) {
                miner.begin(Move.STAB, 0.0F);
            }
            if (time == 165) {
                boolean broken = level.getBlockState(rock).isAir();
                boolean kept = level.getBlockState(chest).is(net.minecraft.world.level.block.Blocks.CHEST) && level.getBlockState(planks).is(net.minecraft.world.level.block.Blocks.OAK_PLANKS);
                if (calm[0] != 1 || !broken || !kept) {
                    throw new IllegalStateException("calm " + calm[0] + " broken " + broken + " kept " + kept);
                }
                return true;
            }
            return false;
        }, () -> "calm " + calm[0]));
    }

    /** Four fights with some peace between them: each with one weapon only, not all with the same, and the combinations gone through to the end. */
    /** With the axe in his hand he does not touch the blades: not for somebody high up, not in his rage, not when he parries. */
    private static void onlyTheAxe() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "only the axe"));
        wield(kratos, true);
        List<Mob> crowd = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            double a = Math.PI * 2.0D * i / 5.0D;
            EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
            Mob mob = mob(type, feet.offset((int) (Math.cos(a) * 7), 0, (int) (Math.sin(a) * 7)));
            mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(700.0D);
            mob.setHealth(700.0F);
            crowd.add(mob);
        }
        for (int y = 0; y < 8; y++) {
            level.setBlockAndUpdate(feet.offset(6, y, 6), net.minecraft.world.level.block.Blocks.STONE.defaultBlockState());
        }
        Mob above = doll(EntityType.HUSK, feet.offset(6, 8, 6), 400.0F);
        java.util.Set<Move> seen = new java.util.TreeSet<>();
        CASES.add(new Case("with the axe he does not touch the blades", 1100, () -> {
            Move move = kratos.move();
            if (move.axe()) {
                seen.add(move);
            }
            if (time == 260) {
                kratos.enrage(level);
            }
            if (time > 600 && time < 900 && above.isAlive()) {
                crowd.forEach(net.minecraft.world.entity.Entity::discard); // only the one up there is left
                kratos.setTarget(above);
            }
            if (!seen.isEmpty() && (!kratos.hasAxe() || move.chained() || !move.fist() && move.strikes.length > 0)) {
                throw new IllegalStateException("at " + time + " " + move + ", axe " + kratos.hasAxe() + ", after " + seen);
            }
            return time > 1000 && seen.size() >= 4;
        }, () -> "used " + seen));
    }

    private static int owners;

    private static void oneWeapon() {
        BlockPos feet = arena();
        KratosEntity kratos = KratosStore.call(player(feet, "one weapon" + owners++));
        List<Mob> crowd = new ArrayList<>();
        List<String> fights = new ArrayList<>();
        java.util.Set<String> now = new java.util.TreeSet<>();
        int[] peace = {80};
        CASES.add(new Case("fights each fight with one weapon and ends his combinations", 4200, () -> {
            Move move = kratos.move();
            if (move != Move.NONE && !move.sword() && (move.strikes.length > 0 || move == Move.DANCE || move == Move.THROW) && move.grabs() < 0) {
                now.add(move.axe() ? "axe" : "blades");
            }
            if (crowd.stream().anyMatch(LivingEntity::isAlive)) {
                return false;
            }
            if (!crowd.isEmpty()) {
                fights.add(String.join("+", now));
                crowd.clear();
                peace[0] = 230;
            }
            if (--peace[0] > 0) {
                return false;
            }
            now.clear();
            if (fights.size() == 4) {
                KratosMod.LOG.info("KCHECK fights {} combinations {} ended {}", fights, kratos.tally[0], kratos.tally[1]);
                if (fights.stream().anyMatch(fight -> fight.contains("+")) || new java.util.HashSet<>(fights).size() < 2 || kratos.tally[1] < kratos.tally[0] * 0.6D) {
                    throw new IllegalStateException(fights + " began " + kratos.tally[0] + " ended " + kratos.tally[1]);
                }
                return true;
            }
            for (int i = 0; i < 5; i++) {
                double a = Math.PI * 2.0D * i / 5.0D;
                EntityType<? extends Mob> type = i % 2 == 0 ? EntityType.HUSK : EntityType.ZOMBIE;
                Mob mob = mob(type, feet.offset((int) (Math.cos(a) * 8), 0, (int) (Math.sin(a) * 8)));
                mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(120.0D);
                mob.setHealth(120.0F);
                crowd.add(mob);
            }
            return false;
        }, () -> fights + " now " + now + " left " + crowd.stream().filter(LivingEntity::isAlive).count() + " tally " + kratos.tally[0] + "/" + kratos.tally[1]));
    }

    /** Every runic attack once: it hurts the enemy, it leaves a villager beside him alone, and he is himself again afterwards. */
    private static void runes() {
        for (int lane = 0; lane < 5; lane++) {
            BlockPos feet = arena();
            KratosEntity kratos = puppet(feet, "runes" + lane);
            Move[] all = lane < 2 ? Film.RUNES : Film.BLOWS;
            List<Move> moves = new ArrayList<>();
            for (int i = lane < 2 ? lane : lane - 2; i < all.length; i += lane < 2 ? 2 : 3) {
                moves.add(all[i]);
            }
            Mob villager = doll(EntityType.VILLAGER, feet.offset(-2, 0, 1), 100.0F);
            Mob dog = doll(EntityType.WOLF, feet.offset(2, 0, 1), 100.0F);
            ((Wolf) dog).setOwnerUUID(kratos.getOwnerUUID());
            ((Wolf) dog).setTame(true); // this gives it a health of its own
            float sound = dog.getHealth();
            Mob[] enemy = {null};
            int[] at = {0, 0};
            StringBuilder said = new StringBuilder();
            CASES.add(new Case((all == Film.RUNES ? "the runic attacks, " : "the blows of the combinations, ") + moves, 230 * moves.size(), () -> {
                if (time < 20) {
                    return false;
                }
                if (villager.getHealth() < 100.0F || dog.getHealth() < sound || villager.getTicksFrozen() > 0) {
                    throw new IllegalStateException("hurts his friends with " + moves.get(Math.min(at[0], moves.size() - 1)) + ": " + villager.getHealth() + " " + villager.getTicksFrozen() + " " + dog.getHealth() + "/" + sound);
                }
                if (at[0] == moves.size()) {
                    KratosMod.LOG.info("KCHECK runes{}", said);
                    return true;
                }
                Move move = moves.get(at[0]);
                boolean thrown = move.release() > 0 && !move.orbits() || move == Move.STORM;
                if (at[1]++ == 0) {
                    kratos.moveTo(feet.getX() + 0.5D, feet.getY(), feet.getZ() + 0.5D, 0.0F, 0.0F);
                    kratos.setYBodyRot(0.0F);
                    enemy[0] = doll(EntityType.HUSK, feet.offset(0, 0, thrown ? 8 : 2), 100.0F);
                    kratos.setTarget(enemy[0]);
                    if (thrown) {
                        kratos.hurl(move, enemy[0]);
                    } else {
                        kratos.begin(move, 0.0F);
                    }
                    return false;
                }
                if (at[1] > 200) {
                    throw new IllegalStateException(move + " does not end: " + kratos.move());
                }
                if (at[1] > 30 && kratos.move() == Move.NONE) {
                    float lost = 100.0F - enemy[0].getHealth();
                    said.append(' ').append(move).append('=').append(Math.round(lost));
                    if (lost < 5.0F) {
                        throw new IllegalStateException(move + " does nothing, " + kratos.position());
                    }
                    if (kratos.getY() < feet.getY() - 0.1D) {
                        throw new IllegalStateException(move + " leaves him at " + kratos.position());
                    }
                    enemy[0].discard();
                    at[0]++;
                    at[1] = 0;
                }
                return false;
            }, () -> "at " + at[0] + "/" + at[1] + " " + kratos.move() + said));
        }
    }
}
