package dev.kratos.selftest;

import com.mojang.blaze3d.platform.NativeImage;
import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.Timer;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.io.OutputStream;
import java.lang.reflect.Field;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;

/**
 * Films him in the real game. Every picture is one and a half of a twentieth of a second after the last, however long the
 * computer needs to draw it, and the server waits for the client, so the film runs as smoothly as the game does on a good machine.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class Film {
    private static final int FPS = 30;
    private static final Semaphore TICKS = new Semaphore(0);
    private static final BlockPos STAGE = new BlockPos(0, -60, 0);
    private static volatile boolean rolling;
    private static int waited;
    private static int time = -1;
    private static OutputStream film;
    private static Process ffmpeg;
    private static Vec3 eye = Vec3.ZERO;
    private static Vec3 look = Vec3.ZERO;

    private Film() {
    }

    private static final class FilmTimer extends Timer {
        private FilmTimer() {
            super(20.0F, 0L);
        }

        @Override
        public int advanceTime(long now) {
            tickDelta = 20.0F / FPS;
            partialTick += tickDelta;
            int ticks = (int) partialTick;
            partialTick -= ticks;
            return ticks;
        }
    }

    @SubscribeEvent
    public static void onServerTick(TickEvent.ServerTickEvent event) throws InterruptedException {
        if (rolling && event.phase == TickEvent.Phase.START) {
            TICKS.tryAcquire(4, TimeUnit.SECONDS);
        }
    }

    @SubscribeEvent
    public static void onClientTick(TickEvent.ClientTickEvent event) throws Exception {
        Minecraft minecraft = Minecraft.getInstance();
        if (System.getenv("FILM") == null || event.phase != TickEvent.Phase.END || minecraft.player == null || minecraft.getSingleplayerServer() == null) {
            return;
        }
        if (time < 0) {
            if (++waited == 40) {
                on(minecraft, (level, player) -> stage(level, player));
            }
            if (waited < 110) {
                return;
            }
            minecraft.options.hideGui = true;
            minecraft.options.fov().set(60);
            minecraft.options.bobView().set(false);
            minecraft.options.fovEffectScale().set(0.0D);
            Field timer = Minecraft.class.getDeclaredField("timer");
            timer.setAccessible(true);
            timer.set(minecraft, new FilmTimer());
            rolling = true;
            time = 0;
            ffmpeg = new ProcessBuilder("ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", minecraft.getMainRenderTarget().width + "x" + minecraft.getMainRenderTarget().height,
                    "-r", String.valueOf(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", System.getenv("FILM")).redirectErrorStream(true).start();
            film = ffmpeg.getOutputStream();
        }
        TICKS.release();
        time++;
        script(minecraft, time);
        // The camera is the player: the game itself glides between two ticks.
        var player = minecraft.player;
        player.setPos(eye.x, eye.y - player.getEyeHeight(), eye.z);
        player.setDeltaMovement(Vec3.ZERO);
        Vec3 way = look.subtract(eye);
        float yaw = (float) Math.toDegrees(Mth.atan2(-way.x, way.z));
        float pitch = (float) -Math.toDegrees(Mth.atan2(way.y, way.horizontalDistance()));
        player.setYRot(player.yRotO + Mth.wrapDegrees(yaw - player.yRotO));
        player.setXRot(pitch);
    }

    @SubscribeEvent
    public static void onFrame(TickEvent.RenderTickEvent event) throws Exception {
        if (event.phase != TickEvent.Phase.END || film == null || time < 3) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        try (NativeImage image = Screenshot.takeScreenshot(minecraft.getMainRenderTarget())) {
            int[] pixels = image.getPixelsRGBA();
            byte[] raw = new byte[pixels.length * 4];
            for (int i = 0; i < pixels.length; i++) {
                raw[i * 4] = (byte) pixels[i];
                raw[i * 4 + 1] = (byte) (pixels[i] >> 8);
                raw[i * 4 + 2] = (byte) (pixels[i] >> 16);
                raw[i * 4 + 3] = (byte) 255;
            }
            film.write(raw);
        }
    }

    private static void on(Minecraft minecraft, BiConsumer<ServerLevel, ServerPlayer> task) {
        var server = minecraft.getSingleplayerServer();
        server.execute(() -> task.accept(server.overworld(), server.getPlayerList().getPlayers().get(0)));
    }

    private static void kratos(Minecraft minecraft, BiConsumer<ServerLevel, KratosEntity> task) {
        on(minecraft, (level, player) -> {
            KratosEntity kratos = KratosStore.live(player);
            if (kratos != null) {
                task.accept(level, kratos);
            }
        });
    }

    private static void cut(Minecraft minecraft) throws Exception {
        rolling = false;
        TICKS.release(1000);
        OutputStream done = film;
        film = null;
        done.close();
        ffmpeg.waitFor();
        KratosMod.LOG.info("FILM done after {} ticks", time);
        minecraft.stop();
    }

    /** Round about him: turn in degrees (0 is in front of him), distance, height of the eye and of what it looks at. */
    private static void orbit(double turn, double far, double high, double at) {
        double a = Math.toRadians(turn);
        Vec3 middle = Vec3.atBottomCenterOf(STAGE);
        eye = middle.add(Math.sin(a) * far, high, -Math.cos(a) * far);
        look = middle.add(0.0D, at, 0.0D);
    }

    /** The combinations, in the order of the film from the game. */
    private static final Move[][] SHOW = {{Move.STAB, Move.WHIRL, Move.WHEEL, Move.RING, Move.WHEELS, Move.RINGS}, {Move.STAB, Move.WHIRL, Move.PLUME}, {Move.HAMMER, Move.HAMMER_LEFT, Move.RINGS},
            {Move.HAMMER, Move.HAMMER_LEFT, Move.SKYFALL}, {Move.FLURRY}, {Move.RISE}, {Move.CYCLONE}, {Move.TARTARUS}, {Move.HYPERION}, {Move.SHOUT}};

    /** From his left side, as in that film. */
    private static void combos(Minecraft minecraft, int t) throws Exception {
        Vec3 middle = Vec3.atBottomCenterOf(STAGE);
        eye = middle.add(-7.2D, 2.3D, 0.2D);
        look = middle.add(0.0D, 1.75D, -1.5D);
        int at = 20;
        for (Move[] combo : SHOW) {
            int home = at - 6;
            for (Move move : combo) {
                if (t == at) {
                    kratos(minecraft, (level, kratos) -> kratos.begin(move, 180.0F));
                }
                at += move == combo[combo.length - 1] ? move.ticks + 14 : move.next;
            }
            if (t == home) {
                kratos(minecraft, (level, kratos) -> kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F));
            }
        }
        if (t == at) {
            cut(minecraft);
        }
    }

    private static void script(Minecraft minecraft, int t) throws Exception {
        String only = System.getenv().getOrDefault("FILM_PART", "all");
        if (only.equals("moves")) {
            combos(minecraft, t);
            return;
        }
        if (only.equals("fight")) {
            t += 210;
        }
        if (t <= 70) {
            double p = t / 70.0D;
            orbit(-35.0D + 70.0D * p, 3.6D, 1.55D, 1.12D);
        } else if (t <= 120) {
            double p = (t - 70) / 50.0D;
            orbit(-22.0D + 44.0D * p, 1.25D, 1.98D, 1.86D);
        } else if (t <= 160) {
            double p = (t - 120) / 40.0D;
            orbit(70.0D + 25.0D * p, 1.6D, 1.05D, 1.05D);
        } else if (t <= 210) {
            double p = (t - 160) / 50.0D;
            orbit(150.0D + 60.0D * p, 2.7D, 1.75D, 1.25D);
        } else {
            fight(minecraft, t - 210);
        }
        if (only.equals("look") && t == 210) {
            cut(minecraft);
        }
    }

    private static Vec3 middle = Vec3.atBottomCenterOf(STAGE);

    /** The camera goes round him slowly and never lets him out of sight. */
    private static void chase(Minecraft minecraft, double turn, double far, double high) {
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof KratosEntity kratos) {
                middle = middle.add(kratos.position().subtract(middle).scale(0.14D));
            }
        }
        double a = Math.toRadians(turn);
        eye = middle.add(Math.sin(a) * far, high, -Math.cos(a) * far);
        look = middle.add(0.0D, 1.15D, 0.0D);
    }

    private static void fight(Minecraft minecraft, int t) throws Exception {
        chase(minecraft, -42.0D + t * 0.42D, 6.6D, 2.9D);
        if (t == 1) {
            kratos(minecraft, (level, kratos) -> kratos.order(true));
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-3, -9}, {2, -10}, {8, -7}}, false));
        }
        if (t == 110) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-7, -5}, {7, -4}, {-5, 6}, {6, 6}, {0, -8}, {0, 8}, {-8, 1}, {8, 1}}, true));
        }
        if (t == 300) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-4, -10}, {5, -10}, {9, 2}, {-9, 3}, {0, 10}}, true));
        }
        if (t == 460) {
            cut(minecraft);
        }
    }

    private static void spawn(ServerLevel level, double[][] places, boolean mixed) {
        int i = 0;
        for (double[] at : places) {
            EntityType<? extends Mob> type = mixed && i % 3 == 1 ? EntityType.HUSK : mixed && i % 3 == 2 ? EntityType.SKELETON : EntityType.ZOMBIE;
            Mob mob = type.create(level);
            mob.moveTo(STAGE.getX() + 0.5D + at[0], STAGE.getY(), STAGE.getZ() + 0.5D + at[1], 0.0F, 0.0F);
            if (type == EntityType.SKELETON) {
                mob.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(Items.IRON_SWORD));
            }
            mob.setPersistenceRequired();
            mob.setDropChance(EquipmentSlot.MAINHAND, 0.0F);
            mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(mixed ? 50.0D : 40.0D); // so that one sees more than one blow
            mob.setHealth(mob.getMaxHealth());
            level.addFreshEntity(mob);
            for (KratosEntity kratos : level.getEntitiesOfClass(KratosEntity.class, new AABB(STAGE).inflate(30.0D))) {
                mob.setTarget(kratos);
            }
            i++;
        }
    }

    /** A round court between columns, braziers in between, in the last light of the day. */
    private static void stage(ServerLevel level, ServerPlayer player) {
        level.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(false, level.getServer());
        level.getGameRules().getRule(GameRules.RULE_DAYLIGHT).set(false, level.getServer());
        level.getGameRules().getRule(GameRules.RULE_WEATHER_CYCLE).set(false, level.getServer());
        level.getServer().setDifficulty(net.minecraft.world.Difficulty.HARD, true);
        level.setDayTime(12750);
        level.setWeatherParameters(100000, 0, false, false);
        level.getEntitiesOfClass(Mob.class, new AABB(STAGE).inflate(60.0D)).forEach(net.minecraft.world.entity.Entity::discard);
        for (int x = -22; x <= 22; x++) {
            for (int z = -22; z <= 22; z++) {
                double far = Math.hypot(x, z);
                BlockPos floor = STAGE.offset(x, -1, z);
                Block block = far > 20.5D ? Blocks.GRASS_BLOCK : Math.abs(far - 15.0D) < 0.6D || Math.abs(far - 6.0D) < 0.5D ? Blocks.CHISELED_STONE_BRICKS
                        : (x + z) % 7 == 0 ? Blocks.CRACKED_STONE_BRICKS : (x * 3 + z) % 5 == 0 ? Blocks.POLISHED_ANDESITE : Blocks.STONE_BRICKS;
                level.setBlock(floor, block.defaultBlockState(), 2);
                for (int y = 0; y < 12; y++) {
                    level.setBlock(STAGE.offset(x, y, z), Blocks.AIR.defaultBlockState(), 2);
                }
            }
        }
        for (int i = 0; i < 14; i++) {
            double a = Math.PI * 2.0D * i / 14.0D;
            BlockPos foot = STAGE.offset((int) Math.round(Math.cos(a) * 18.0D), 0, (int) Math.round(Math.sin(a) * 18.0D));
            level.setBlock(foot, Blocks.CHISELED_QUARTZ_BLOCK.defaultBlockState(), 2);
            for (int y = 1; y < 8; y++) {
                level.setBlock(foot.above(y), Blocks.QUARTZ_PILLAR.defaultBlockState(), 2);
            }
            level.setBlock(foot.above(8), Blocks.CHISELED_QUARTZ_BLOCK.defaultBlockState(), 2);
            double b = a + Math.PI / 14.0D;
            BlockPos fire = STAGE.offset((int) Math.round(Math.cos(b) * 17.0D), 0, (int) Math.round(Math.sin(b) * 17.0D));
            level.setBlock(fire, Blocks.POLISHED_BLACKSTONE_WALL.defaultBlockState(), 2);
            level.setBlock(fire.above(), Blocks.CAMPFIRE.defaultBlockState(), 2);
        }
        for (int x = -12; x <= 12; x += 6) {
            for (int z = -12; z <= 12; z += 6) {
                level.setBlock(STAGE.offset(x, 6, z), Blocks.LIGHT.defaultBlockState().setValue(net.minecraft.world.level.block.LightBlock.LEVEL, 11), 2);
            }
        }
        player.setGameMode(GameType.SPECTATOR);
        player.teleportTo(level, 0.5D, -58.0D, -4.0D, 0.0F, 0.0F);
        KratosEntity kratos = KratosStore.call(player);
        kratos.order(true);
        kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
        kratos.setYBodyRot(180.0F);
        kratos.setYHeadRot(180.0F);
    }
}
