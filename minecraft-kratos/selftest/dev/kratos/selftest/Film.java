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
import net.minecraft.world.entity.LivingEntity;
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
import java.util.List;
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
                if (!"rite".equals(System.getenv("FILM_PART"))) {
                    on(minecraft, (level, player) -> stage(level, player));
                }
            }
            boolean end = String.valueOf(System.getenv("FILM_PART")).startsWith("dragon");
            if (end && waited == 80) {
                on(minecraft, (level, player) -> intoTheEnd(level.getServer().getLevel(net.minecraft.world.level.Level.END), player));
            }
            boolean rite = "rite".equals(System.getenv("FILM_PART"));
            if (rite && waited == 60) {
                on(minecraft, Film::meadow);
            }
            if (rite && !found) {
                waited = Math.min(waited, 100);
                return;
            }
            if (waited < (end ? 420 : rite ? 330 : 110)) {
                return;
            }
            minecraft.options.hideGui = !end;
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
            sounds = new java.io.PrintWriter(System.getenv("FILM") + ".snd", java.nio.charset.StandardCharsets.UTF_8);
            minecraft.getSoundManager().addListener(Film::heard);
        }
        TICKS.release();
        time++;
        script(minecraft, time);
        if (System.getenv("FILM_ROOF") != null && time % 10 == 0) {
            KratosMod.LOG.info("FILM pieces {}", dev.kratos.client.Probe.hanging(STAGE.getY() + 1.2D));
        } else if (System.getenv("FILM_ROOF") != null && time % 10 == 9) {
            dev.kratos.client.Probe.hanging(STAGE.getY() + 1.2D);
        }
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
            frames++;
            for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                if (entity instanceof KratosEntity kratos) {
                    broken(kratos.move());
                    dev.kratos.client.Probe.write(System.getenv("FILM") + ".csv", kratos, minecraft.getFrameTime());
                }
            }
        }
    }

    private static dev.kratos.entity.Move doing = dev.kratos.entity.Move.NONE;
    private static int begun;

    /** A great move that does not come to its end takes its recording with it. */
    private static void broken(dev.kratos.entity.Move move) {
        if (move != doing) {
            if (time - begun < doing.next - 1 && doing.axe() && move != dev.kratos.entity.Move.RECALL) {
                sounds.printf(java.util.Locale.ROOT, "%.4f,stop:%s,0,1,0,0%n", frames / (double) FPS, doing.name().toLowerCase(java.util.Locale.ROOT));
            }
            doing = move;
            begun = time;
        }
    }

    private static java.io.PrintWriter sounds;
    private static int frames;

    /** Which recording is heard, when, how loud and from which side: tools of the workshop put them under the film afterwards. */
    private static void heard(net.minecraft.client.resources.sounds.SoundInstance sound, net.minecraft.client.sounds.WeighedSoundEvents all) {
        if (sounds == null || sound.getSource() == net.minecraft.sounds.SoundSource.MUSIC) {
            return;
        }
        var camera = Minecraft.getInstance().gameRenderer.getMainCamera();
        Vec3 way = new Vec3(sound.getX(), sound.getY(), sound.getZ()).subtract(camera.getPosition());
        Vec3 ahead = new Vec3(camera.getLookVector()).multiply(1.0D, 0.0D, 1.0D).normalize();
        double far = sound.isRelative() ? 0.0D : way.length();
        double side = far < 0.01D ? 0.0D : (way.z * ahead.x - way.x * ahead.z) / far;
        double reach = Math.max(1.0F, sound.getVolume()) * sound.getSound().getAttenuationDistance();
        sounds.printf(java.util.Locale.ROOT, "%.4f,%s,%.3f,%.3f,%.3f,%.3f%n", frames / (double) FPS, sound.getSound().getPath(), Math.min(1.0F, sound.getVolume()) * Math.max(0.0D, 1.0D - far / reach), sound.getPitch(), side, far);
        sounds.flush();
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
            axeCombos(minecraft, t);
            return;
        }
        if (only.equals("close")) {
            close(minecraft, t);
            return;
        }
        if (only.equals("mobs")) {
            mobs(minecraft, t);
            return;
        }
        if (only.equals("finales")) {
            finales(minecraft, t);
            return;
        }
        if (only.equals("dragonend")) {
            dragonEnd(minecraft, t);
            return;
        }
        if (only.equals("dragon")) {
            dragon(minecraft, t);
            return;
        }
        if (only.equals("grip")) {
            grip(minecraft, t);
            return;
        }
        if (only.equals("near")) {
            near(minecraft, t);
            return;
        }
        if (only.equals("rite")) {
            rite(minecraft, t);
            return;
        }
        if (only.equals("night")) {
            night(minecraft, t);
            return;
        }
        if (only.equals("figure")) {
            figure(minecraft, t);
            return;
        }
        if (only.equals("warden")) {
            warden(minecraft, t);
            return;
        }
        if (only.equals("hunt")) {
            hunt(minecraft, t);
            return;
        }
        if (only.equals("back")) {
            back(minecraft, t);
            return;
        }
        if (only.equals("rage")) {
            rage(minecraft, t);
            return;
        }
        if (only.equals("speak")) {
            speak(minecraft, t);
            return;
        }
        if (only.equals("axecombos")) {
            axeCombos(minecraft, t);
            return;
        }
        if (only.equals("runes")) {
            runes(minecraft, t);
            return;
        }
        if (only.equals("axe")) {
            axe(minecraft, t);
            return;
        }
        if (only.equals("hands")) {
            hands(minecraft, t);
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

    private static final java.util.List<EntityType<? extends Mob>> CAUGHT = java.util.List.of(EntityType.CREEPER, EntityType.SPIDER, EntityType.PIGLIN, EntityType.HOGLIN, EntityType.ENDERMAN, EntityType.SKELETON, EntityType.SLIME, EntityType.WITCH);

    /** All sorts of them, one after the other. */
    private static void mobs(Minecraft minecraft, int t) throws Exception {
        int length = 58;
        int number = (t - 10) / length;
        int since = (t - 10) % length;
        if (t >= 10 && since == 0 && number < CAUGHT.size()) {
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                Mob mob = doll(level, CAUGHT.get(number), 0.0D, -2.2D, 8.0F);
                if (mob instanceof net.minecraft.world.entity.monster.Slime slime) {
                    slime.setSize(2, true);
                }
            });
        }
        if (t >= 10 && since == 8 && number < CAUGHT.size()) {
            kratos(minecraft, (level, kratos) -> kratos.seize(number % 4 == 2 ? Move.STOMP : Move.TEAR, DOLLS.get(DOLLS.size() - 1)));
        }
        hurry = 0.2D;
        chase(minecraft, 34.0D, 5.0D, 2.0D);
        look = look.add(0.0D, 0.35D, 0.0D);
        if (t == 10 + length * CAUGHT.size()) {
        }
    }

    /** The rage breaks out in the middle of a crowd. */
    private static void rage(Minecraft minecraft, int t) throws Exception {
        if (t < 64) { // first close by, to see the red on his skin
            chase(minecraft, -14.0D + t * 0.5D, 2.7D, 1.8D);
        } else {
            chase(minecraft, 18.0D + (t - 64) * 0.55D, Math.min(5.2D, 2.7D + (t - 64) * 0.05D), Math.min(2.8D, 1.8D + (t - 64) * 0.03D));
        }
        if (t == 1) {
            kratos(minecraft, (level, kratos) -> kratos.order(true));
        }
        if (t == 14) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-6, 6}, {5, 7}, {8, 0}, {-8, 2}, {6, -8}, {-5, -9}}, true));
        }
        if (t == 24) {
            kratos(minecraft, (level, kratos) -> kratos.enrage(level));
        }
        if (t == 150 || t == 230) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-7, -5}, {7, -4}, {-5, 6}, {6, 6}, {0, -9}, {0, 9}}, true));
        }
        if (t == 330) {
            cut(minecraft);
        }
    }

    /** From behind: what hangs on his back while he stands and while he walks. */
    private static void back(Minecraft minecraft, int t) throws Exception {
        if (t == 1) {
            kratos(minecraft, (level, kratos) -> kratos.order(true));
        }
        if (t <= 90) {
            orbit(180.0D + 62.0D * Math.sin(t / 90.0D * Math.PI * 2.0D), 2.5D, 1.9D, 1.15D);
            return;
        }
        if (t == 91) {
            kratos(minecraft, (level, kratos) -> kratos.getNavigation().moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 11.5D, 1.0D));
        }
        if (t == 150) {
            kratos(minecraft, (level, kratos) -> kratos.getNavigation().moveTo(STAGE.getX() + 9.5D, STAGE.getY(), STAGE.getZ() + 4.5D, 1.35D));
        }
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof KratosEntity kratos) {
                double a = Math.toRadians(kratos.yBodyRot + 180.0F + 35.0F * Math.sin(t / 14.0D));
                Vec3 at = kratos.position();
                eye = eye.lerp(at.add(-Math.sin(a) * 2.6D, 1.8D, Math.cos(a) * 2.6D), 0.45D);
                look = look.lerp(at.add(0.0D, 1.2D, 0.0D), 0.7D);
            }
        }
        if (t == 220) {
            cut(minecraft);
        }
    }

    /** All he has to say, one after the other, while the camera walks round him. */
    private static void speak(Minecraft minecraft, int t) throws Exception {
        double p = t / 420.0D;
        orbit(-30.0D + 55.0D * Math.sin(p * Math.PI * 2.0D), (1.75D + 0.55D * Math.cos(p * 3.1D)) * Double.parseDouble(System.getenv().getOrDefault("FILM_NEAR", "1")), 1.85D, 1.72D);
        if (System.getenv("FILM_FACE") != null) { // right before his face, wherever he looks
            double far = Double.parseDouble(System.getenv("FILM_FACE"));
            for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                if (entity instanceof KratosEntity kratos) {
                    Vec3 head = kratos.position().add(0.0D, 1.90D, 0.0D); // he turns to it by himself: it is his owner who looks at him
                    double turn = Math.toRadians(20.0D * Math.sin(t / 60.0D));
                    eye = head.add(-Math.sin(turn) * far, 0.04D, Math.cos(turn) * far);
                    look = head;
                }
            }
        }
        int at = 20;
        java.util.List<dev.kratos.entity.Voice> some = java.util.Arrays.stream(dev.kratos.entity.Voice.values()).filter(dev.kratos.entity.Voice::isWords).toList();
        if (System.getenv("FILM_WORDS") != null) { // only these, and also what is no word
            some = java.util.Arrays.stream(System.getenv("FILM_WORDS").split(",")).map(dev.kratos.entity.Voice::valueOf).toList();
        }
        for (dev.kratos.entity.Voice voice : some) {
            if (t == at) {
                kratos(minecraft, (level, kratos) -> kratos.throat().recite(voice));
            }
            at += voice.ticks + 14;
        }
        if (t == at + 10) {
            cut(minecraft);
        }
    }

    /** With the axe against a crowd, and everything he does is his own choice. */
    private static final int[] ENDS = java.util.Arrays.stream(System.getenv().getOrDefault("FILM_ENDS", "0,1,2,3").split(",")).mapToInt(Integer::parseInt).toArray();
    private static int scene = -1, sceneAt = -1000, deadAt = -1;
    private static LivingEntity loser;
    private static double axis = 180.0D;

    /** The three ends of a Warden, one after the other, and a small one on his knees. */
    private static void finales(Minecraft minecraft, int t) throws Exception {
        if (t < 12) {
            return;
        }
        if (scene < 0 || deadAt > 0 && t > deadAt + 150) {
            if (++scene == ENDS.length) {
                cut(minecraft);
                return;
            }
            sceneAt = t;
            deadAt = -1;
            axis = 180.0D;
            loser = null;
            int end = ENDS[scene];
            middle = Vec3.atBottomCenterOf(STAGE);
            kratos(minecraft, (level, kratos) -> {
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 4.0D, 180.0F, 0.0F);
                kratos.setHealth(kratos.getMaxHealth());
                Check.wield(kratos, end == 1);
                kratos.begin(end == 1 ? Move.REAP : Move.STAB, 180.0F); // so that he keeps to that weapon
                Mob mob;
                if (end == 3) {
                    mob = EntityType.PIGLIN_BRUTE.create(level);
                    ((net.minecraft.world.entity.monster.piglin.AbstractPiglin) mob).setImmuneToZombification(true);
                    mob.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() - 3.0D, 0.0F, 0.0F);
                    mob.setItemSlot(net.minecraft.world.entity.EquipmentSlot.MAINHAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.GOLDEN_AXE));
                    level.addFreshEntity(mob);
                } else {
                    mob = Check.warden(level, STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() - 3.0D);
                    ((net.minecraft.world.entity.monster.warden.Warden) mob).increaseAngerAt(kratos, 100, false);
                }
                mob.setHealth(end == 3 ? 24.0F : 45.0F);
                mob.setTarget(kratos);
                kratos.choose(mob, end == 3 ? 2 : end);
                kratos.setTarget(mob);
                loser = mob;
            });
        }
        kratos(minecraft, (level, kratos) -> {
            if (loser != null && deadAt < 0 && !loser.isAlive()) {
                deadAt = t;
                KratosMod.LOG.info("FILM end {} {} at {} with {}", scene, ENDS[scene], t, kratos.move());
            } else if (loser != null && deadAt < 0 && t > sceneAt + 500) {
                KratosMod.LOG.info("FILM end {} {} NEVER: {} health {} doomed {}", scene, ENDS[scene], kratos.move(), loser.getHealth(), kratos.doomed());
                loser.discard();
                deadAt = t;
            }
        });
        Vec3 sum = Vec3.ZERO;
        int many = 0;
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if ((entity instanceof KratosEntity || entity instanceof Mob && deadAt < 0) && entity.distanceToSqr(Vec3.atBottomCenterOf(STAGE)) < 400.0D) {
                sum = sum.add(entity.position());
                many++;
            }
        }
        if (many > 0) {
            middle = middle.add(sum.scale(1.0D / many).subtract(middle).scale(deadAt > 0 ? 0.0D : 0.2D));
        }
        // Over his shoulder, a little from the side, so that one sees the front of the other one.
        Vec3 a = null, b = null;
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity.distanceToSqr(Vec3.atBottomCenterOf(STAGE)) < 400.0D) {
                a = entity instanceof KratosEntity ? entity.position() : a;
                b = entity instanceof Mob && !(entity instanceof KratosEntity) ? entity.position() : b;
            }
        }
        if (a != null && b != null && deadAt < 0 && a.distanceTo(b) > 0.7D) {
            double to = Math.toDegrees(Math.atan2(a.x - b.x, -(a.z - b.z)));
            axis = axis + Mth.clamp(Mth.wrapDegrees(to - axis) * 0.12D, -4.0D, 4.0D);
        }
        double turn = Math.toRadians(axis + 58.0D);
        double far = ENDS[scene] == 3 ? 4.2D : 5.4D;
        Vec3 there = middle.add(Math.sin(turn) * far, ENDS[scene] == 3 ? 1.8D : 2.3D, -Math.cos(turn) * far);
        eye = eye == null || t - sceneAt < 3 ? there : eye.lerp(there, 0.3D);
        look = middle.add(0.0D, ENDS[scene] == 3 ? 0.9D : ENDS[scene] == 1 ? 1.6D : 1.2D, 0.0D);
    }

    private static net.minecraft.world.entity.monster.warden.Warden warden;
    private static int over = -1;
    private static volatile Vec3 seen = Vec3.ZERO;

    /** One against one, and nobody is helped. The hearts of both are written down, to be drawn over the film. */
    private static BlockPos ALTAR = new BlockPos(70, -60, 0);
    private static volatile boolean found;
    private static volatile Vec3 away;
    private static volatile Vec3 hole;
    private static BlockPos clearing = BlockPos.ZERO;
    private static List<BlockPos> order;

    /** A level place on the grass, with trees round about but none too near. */
    private static void meadow(ServerLevel level, ServerPlayer player) {
        level.getGameRules().getRule(GameRules.RULE_DOMOBSPAWNING).set(false, level.getServer());
        level.getGameRules().getRule(GameRules.RULE_DAYLIGHT).set(false, level.getServer());
        level.getGameRules().getRule(GameRules.RULE_WEATHER_CYCLE).set(false, level.getServer());
        level.setWeatherParameters(100000, 0, false, false);
        level.setDayTime(10800);
        var top = net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING;
        String[] near = System.getenv().getOrDefault("FILM_AT", "0,0").split(",");
        BlockPos spawn = new BlockPos(Integer.parseInt(near[0]), 0, Integer.parseInt(near[1]));
        double best = -1.0E9D;
        for (int x = -76; x <= 76; x += 3) {
            for (int z = -76; z <= 76; z += 3) {
                BlockPos foot = level.getHeightmapPos(top, spawn.offset(x, 0, z));
                if (!level.getBlockState(foot.below()).is(Blocks.GRASS_BLOCK)) {
                    continue;
                }
                if (Math.abs(level.getHeightmapPos(top, foot.offset(4, 0, 0)).getY() - foot.getY()) + Math.abs(level.getHeightmapPos(top, foot.offset(-4, 0, 0)).getY() - foot.getY()) + Math.abs(level.getHeightmapPos(top, foot.offset(0, 0, 4)).getY() - foot.getY()) > 1) {
                    continue;
                }
                double worth = -0.02D * Math.hypot(x, z);
                for (int dx = -30; dx <= 30; dx += 3) {
                    for (int dz = -30; dz <= 30; dz += 3) {
                        double far = Math.hypot(dx, dz);
                        BlockPos there = level.getHeightmapPos(top, foot.offset(dx, 0, dz));
                        int up = there.getY() - foot.getY();
                        boolean tree = level.getBlockState(there.below()).is(net.minecraft.tags.BlockTags.LEAVES), wet = !level.getFluidState(there.below()).isEmpty();
                        worth -= far < 11.0D ? 9.0D * Math.abs(up) + (tree || wet ? 30.0D : 0.0D) : wet ? 0.3D : 0.0D;
                        worth += far > 12.0D && tree ? 0.35D : far > 14.0D && up > 1 && up < 14 ? 0.12D : 0.0D;
                    }
                }
                if (worth > best) {
                    best = worth;
                    ALTAR = foot;
                }
            }
        }
        KratosMod.LOG.info("FILM meadow {} worth {}", ALTAR, best);
        for (int x = -7; x <= 7; x++) { // flowers and grass in the way
            for (int z = -7; z <= 7; z++) {
                for (int y = 0; y < 3; y++) {
                    if (Math.hypot(x, z) < 3.6D) {
                        level.setBlock(ALTAR.offset(x, y, z), Blocks.AIR.defaultBlockState(), 2 | 16);
                    }
                }
            }
        }
        player.setGameMode(GameType.CREATIVE);
        player.getAbilities().flying = true;
        player.onUpdateAbilities();
        player.teleportTo(level, ALTAR.getX() + 3.2D, ALTAR.getY() + 1.1D, ALTAR.getZ() + 3.2D, 135.0F, 20.0F);
        double open = -1.0E9D;
        for (int i = 0; i < 160; i++) { // another open place, some way off, for the horn
            double a = i * 2.399D, far = 31.0D + i % 14;
            BlockPos foot = level.getHeightmapPos(top, ALTAR.offset((int) (Math.cos(a) * far), 0, (int) (Math.sin(a) * far)));
            double worth = level.getBlockState(foot.below()).is(Blocks.GRASS_BLOCK) ? 0.0D : -500.0D;
            for (int dx = -7; dx <= 7; dx++) {
                for (int dz = -7; dz <= 7; dz++) {
                    worth -= Math.min(6, Math.abs(level.getHeightmapPos(top, foot.offset(dx, 0, dz)).getY() - foot.getY()));
                }
            }
            if (worth > open) {
                open = worth;
                clearing = foot;
            }
        }
        KratosMod.LOG.info("FILM clearing {} worth {}", clearing, open);
        found = true;
    }

    /** Somebody builds the Gates of Hades, and then one sees what he sees. Afterwards he goes away and blows the horn. */
    private static void rite(Minecraft minecraft, int t) throws Exception {
        Vec3 at = Vec3.atBottomCenterOf(ALTAR);
        if (t == 1) {
            minecraft.options.fov().set(70);
            order = new java.util.ArrayList<>(dev.kratos.rite.Altar.PIECES.keySet());
            order.sort(java.util.Comparator.comparingInt((BlockPos pos) -> pos.getY()).thenComparingInt(pos -> pos.getX() == 0 && pos.getZ() == 0 ? 1 : pos.getX() == 0 || pos.getZ() == 0 ? 0 : -1));
            on(minecraft, (level, player) -> {
                KratosEntity before = KratosStore.live(player);
                if (before != null) {
                    before.discard();
                }
                level.setDayTime(11000);
                player.setGameMode(GameType.CREATIVE);
                player.getAbilities().flying = true;
                player.onUpdateAbilities();
                player.getInventory().clearContent();
                player.getInventory().selected = 0;
                player.connection.send(new net.minecraft.network.protocol.game.ClientboundSetCarriedItemPacket(0));
            });
        }
        if (t == 4 || t == 52) { // a picture of the whole altar, without anything beginning
            boolean stands = t == 4;
            on(minecraft, (level, player) -> dev.kratos.rite.Altar.PIECES.forEach((pos, block) -> level.setBlock(ALTAR.offset(pos), stands ? block.defaultBlockState() : Blocks.AIR.defaultBlockState(), 2 | 16)));
        }
        int first = 70, each = 9;
        if (away == null) {
            eye = at.add(2.75D, 2.72D, 2.75D);
            look = at.add(0.0D, 0.55D, 0.0D);
            minecraft.options.hideGui = !dev.kratos.client.Curtain.isUp() && t < 380 && hole == null;
            minecraft.options.gamma().set(0.6D);
        }
        int number = (t - first) / each;
        if (t >= first && number < order.size() && (t - first) % each == 0) {
            BlockPos piece = order.get(number);
            ItemStack stack = new ItemStack(dev.kratos.rite.Altar.PIECES.get(piece));
            on(minecraft, (level, player) -> player.getInventory().setItem(0, stack.copyWithCount(64)));
        }
        if (t >= first && number < order.size() && (t - first) % each == 5) {
            BlockPos on = ALTAR.offset(order.get(number)).below();
            minecraft.player.swing(net.minecraft.world.InteractionHand.MAIN_HAND);
            on(minecraft, (level, player) -> player.getMainHandItem().useOn(new net.minecraft.world.item.context.UseOnContext(level, player, net.minecraft.world.InteractionHand.MAIN_HAND, player.getMainHandItem(),
                    new net.minecraft.world.phys.BlockHitResult(Vec3.atCenterOf(on).add(0.0D, 0.5D, 0.0D), net.minecraft.core.Direction.UP, on, false))));
        }
        int begins = first + each * order.size();
        if (t == begins + 4) {
            KratosMod.LOG.info("FILM the rite has begun at {}: {}", t, dev.kratos.client.Curtain.isUp());
        }
        int over = begins + dev.kratos.rite.Rite.END;
        if (t == over - 30) { // when it is over he stands at the edge, and then goes down to what is left
            hole = null;
        }
        if (t >= over - 8 && t < over + 72) {
            if (hole == null) {
                hole = new Vec3(at.x, minecraft.level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING, ALTAR.getX(), ALTAR.getZ()), at.z);
            }
            if (hole != null && t >= over + 2) {
                double near = Math.min(1.0D, (t - over - 2) / 16.0D);
                eye = hole.add(4.6D - 2.7D * near, 1.62D + 2.0D * (1.0D - near), 0.9D);
                look = hole.add(0.0D, 0.5D, 0.0D);
                minecraft.options.hideGui = false;
            }
        }
        if (t == over - 12) { // he stays where he is, behind the horn
            on(minecraft, (level, player) -> {
                KratosEntity kratos = KratosStore.live(player);
                if (kratos != null) {
                    kratos.order(true);
                }
            });
        }
        if (t == over + 6) {
            on(minecraft, (level, player) -> {
                player.getInventory().clearContent();
                player.teleportTo(level, hole.x + 2.4D, hole.y, hole.z + 0.9D, 90.0F, 10.0F);
            });
        }
        if (t == over + 40) { // one blow, and it comes loose
            minecraft.player.swing(net.minecraft.world.InteractionHand.MAIN_HAND);
            on(minecraft, (level, player) -> level.getEntitiesOfClass(dev.kratos.rite.StuckHorn.class, new net.minecraft.world.phys.AABB(player.blockPosition()).inflate(8.0D)).forEach(player::attack));
        }
        if (t == over + 60) {
            on(minecraft, (level, player) -> level.getEntitiesOfClass(net.minecraft.world.entity.item.ItemEntity.class, new net.minecraft.world.phys.AABB(player.blockPosition()).inflate(8.0D)).forEach(item -> item.playerTouch(player)));
        }
        if (t == over + 72) { // far away from him
            on(minecraft, (level, player) -> {
                KratosEntity kratos = KratosStore.live(player);
                if (kratos != null) {
                    kratos.order(true);
                }
                away = Vec3.atBottomCenterOf(clearing);
                player.teleportTo(level, away.x, away.y, away.z, 0.0F, 0.0F);
                player.getInventory().setItem(0, new ItemStack(KratosMod.HORN.get()));
            });
        }
        if (t >= over + 76 && away != null) {
            minecraft.options.hideGui = false;
            eye = away.add(0.0D, 1.62D, 0.0D);
            look = eye.add(0.2D, -0.12D, 3.0D);
            for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                if (entity instanceof KratosEntity && entity.distanceToSqr(eye) < 400.0D) {
                    look = eye.add(entity.position().add(0.0D, 1.3D, 0.0D).subtract(eye).normalize().scale(3.0D));
                }
            }
        }
        if (t == over + 94) {
            minecraft.player.startUsingItem(net.minecraft.world.InteractionHand.MAIN_HAND);
            on(minecraft, (level, player) -> player.getMainHandItem().use(level, player, net.minecraft.world.InteractionHand.MAIN_HAND));
        }
        if (t == over + 206) {
            cut(minecraft);
        }
    }

    private static final Move[] NEAR = {Move.STAB, Move.WHIRL, Move.WHEEL, Move.RISE, Move.CYCLONE, Move.HYPERION, Move.SKYFALL, Move.FROSTWHEEL, Move.HEL, Move.DOWNFALL, Move.RAKE};

    /** Blow after blow, so near that every piece of cloth can be seen: now from in front of him, now from behind. */
    private static void near(Minecraft minecraft, int t) throws Exception {
        int at = 12;
        for (int i = 0; i < NEAR.length; i++) {
            Move move = NEAR[i];
            int length = Math.min(46, move.ticks) + 4;
            if (t == at) {
                KratosMod.LOG.info("FILM {} from {}", move, t);
                kratos(minecraft, (level, kratos) -> {
                    kratos.goalSelector.removeAllGoals(goal -> true);
                    kratos.targetSelector.removeAllGoals(goal -> true);
                    level.setDayTime(5000);
                    kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
                    kratos.begin(move, 180.0F);
                });
            }
            if (t >= at && t < at + length) {
                Vec3 he = Vec3.atBottomCenterOf(STAGE);
                for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                    if (entity instanceof KratosEntity) {
                        he = entity.position();
                    }
                }
                middle = t < 14 ? he : middle.lerp(he, 0.5D);
                double turn = Math.toRadians(i % 2 == 0 ? 35.0D : 150.0D);
                eye = middle.add(Math.sin(turn) * 3.1D, 1.0D, -Math.cos(turn) * 3.1D);
                look = middle.add(0.0D, 0.95D, 0.0D);
            }
            at += length;
        }
        if (t == at) {
            cut(minecraft);
        }
    }

    private static final double[][] GRIP = {{84, 3.0, 1.6}, {84, 3.0, 1.6}, {40, 2.6, 1.6}, {0, 2.8, 1.6}, {-70, 2.8, 1.6}, {20, 1.6, 2.5}};

    /** How his hands hold the sword that is in the diamond, then in the ground, and how he pulls it out: from all sides, near by. */
    private static void grip(Minecraft minecraft, int t) throws Exception {
        int each = 28, number = (t - 10) / each, tick = (t - 10) % each;
        if (t < 10 || number >= GRIP.length + 5) {
            if (t > 20) {
                cut(minecraft);
            }
            return;
        }
        boolean diamond = number < GRIP.length;
        int from = diamond ? 0 : number < GRIP.length + 3 ? 30 : 60;
        if (diamond ? tick == 0 : tick == 0 && (number == GRIP.length || number == GRIP.length + 3)) {
            on(minecraft, (level, player) -> level.setBlock(STAGE.offset(0, 0, -1), (diamond ? Blocks.DIAMOND_BLOCK : Blocks.AIR).defaultBlockState(), 3));
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                level.setDayTime(5000);
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() - 0.5D + Move.REACH, 180.0F, 0.0F);
                kratos.showSword();
                kratos.begin(Move.LAND, 180.0F);
            });
        }
        double[] way = GRIP[diamond ? number : (number - GRIP.length) % 3 * 2 % GRIP.length];
        double turn = Math.toRadians(way[0]);
        Vec3 heart = new Vec3(STAGE.getX() + 0.5D, STAGE.getY() + (diamond ? 1.45D : 1.2D), STAGE.getZ() - 0.5D + 0.55D);
        eye = heart.add(Math.sin(turn) * way[1], way[2] - 1.3D, -Math.cos(turn) * way[1]);
        look = heart;
    }

    /** The sun goes down, and he begins to shine; he walks through the dark; then his back and his face near by. */
    private static void night(Minecraft minecraft, int t) throws Exception {
        BlockPos field = STAGE.offset(4, 0, 62);
        Vec3 stage = Vec3.atBottomCenterOf(field);
        if (t == 1) {
            on(minecraft, (level, player) -> {
                int[][] trees = {{-8, 7}, {9, 8}, {-15, 3}, {2, 14}, {-22, 9}, {17, 3}, {-28, -4}, {12, -12}, {-21, -14}};
                for (int[] tree : trees) {
                    BlockPos root = field.offset(tree[0], 0, tree[1]);
                    for (BlockPos pos : BlockPos.betweenClosed(root.offset(-2, 3, -2), root.offset(2, 5, 2))) {
                        level.setBlock(pos, Blocks.OAK_LEAVES.defaultBlockState().setValue(net.minecraft.world.level.block.LeavesBlock.PERSISTENT, true), 2);
                    }
                    for (int i = 0; i < 5; i++) {
                        level.setBlock(root.above(i), Blocks.OAK_LOG.defaultBlockState(), 2);
                    }
                }
            });
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                kratos.moveTo(stage.x, stage.y, stage.z, 180.0F, 0.0F);
            });
        }
        if (t <= 70) {
            long now = 11600L + t * 92L;
            on(minecraft, (level, player) -> level.setDayTime(now));
        }
        if (t == 125) {
            kratos(minecraft, (level, kratos) -> kratos.getNavigation().moveTo(stage.x - 15.0D, stage.y, stage.z - 1.0D, 0.9D));
        }
        Vec3 he = stage;
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof KratosEntity) {
                he = entity.position();
            }
        }
        middle = t < 3 ? he : middle.lerp(he, 0.2D);
        if (t < 215) {
            double turn = Math.toRadians(20.0D + t * 0.08D);
            eye = middle.add(Math.sin(turn) * 16.0D, 9.5D, -Math.cos(turn) * 16.0D);
            look = middle.add(0.0D, 0.6D, 0.0D);
        } else {
            double turn = Math.toRadians(t < 265 ? 90.0D + 0.4D * (t - 215) : -65.0D - 0.4D * (t - 265)), far = t < 265 ? 3.4D : 2.6D;
            eye = he.add(Math.sin(turn) * far, 1.5D, -Math.cos(turn) * far);
            look = he.add(0.0D, 1.25D, 0.0D);
        }
        if (t == 315) {
            cut(minecraft);
        }
    }

    /** All round him, near by; then his back, his arm and his face. */
    private static void figure(Minecraft minecraft, int t) throws Exception {
        if (t == 2) {
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
                kratos.yBodyRot = 180.0F;
                kratos.setYHeadRot(180.0F);
                level.setDayTime(6000);
            });
        }
        double part = Math.min(1.0D, t / 170.0D);
        double turn = t < 170 ? 360.0D * part : t < 215 ? 180.0D : t < 260 ? 115.0D : 20.0D;
        double far = t < 170 ? 3.4D : t < 215 ? 2.1D : t < 260 ? 2.0D : 1.7D;
        double at = t < 170 ? 1.15D : t < 260 ? 1.45D : 1.75D;
        orbit(turn, far, at + 0.25D, at);
        if (t == 300) {
            cut(minecraft);
        }
    }

    private static BlockPos island = BlockPos.ZERO;

    /** The End as it is; only that some of the crystals are gone already, or it would be a long film. */
    private static void intoTheEnd(ServerLevel end, ServerPlayer player) {
        KratosEntity before = KratosStore.live(player);
        if (before != null) {
            before.discard();
        }
        for (int x = -4; x <= 4; x++) {
            for (int z = -4; z <= 4; z++) {
                end.setChunkForced(x, z, true);
                end.getChunk(x, z);
            }
        }
        island = end.getHeightmapPos(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, new BlockPos(12, 0, 12));
        player.setGameMode(GameType.CREATIVE);
        player.teleportTo(end, island.getX() + 0.5D, island.getY() + 1.0D, island.getZ() - 4.5D, 0.0F, 0.0F);
        player.getAbilities().flying = true;
        player.onUpdateAbilities();
        player.getInventory().clearContent();
        player.getInventory().setItem(0, new ItemStack(KratosMod.HORN.get()));
        player.getInventory().selected = 0;
        player.connection.send(new net.minecraft.network.protocol.game.ClientboundSetCarriedItemPacket(0));
    }

    private static void inTheEnd(Minecraft minecraft, BiConsumer<ServerLevel, ServerPlayer> task) {
        on(minecraft, (level, player) -> task.accept(player.serverLevel(), player));
    }

    /** The last blow against the dragon, and what becomes of it; seen as his owner sees it. */
    private static void dragonEnd(Minecraft minecraft, int t) throws Exception {
        Vec3 at = Vec3.atBottomCenterOf(island);
        if (t < 40) {
            eye = at.add(5.0D, 2.4D, -6.0D);
            look = at.add(0.0D, 1.4D, 0.0D);
        }
        if (t == 5) {
            inTheEnd(minecraft, (end, player) -> {
                for (var crystal : end.getEntities(EntityType.END_CRYSTAL, crystal -> true)) {
                    crystal.discard();
                }
                KratosStore.place(player, at);
            });
        }
        if (t == 34) {
            inTheEnd(minecraft, (end, player) -> {
                KratosEntity kratos = KratosStore.live(player);
                var dragon = end.getDragons().get(0);
                KratosMod.LOG.info("FILM the last blow: dragon at {} he at {} player {}", dragon.position(), kratos.position(), player.position());
                dragon.setHealth(8.0F);
                kratos.finish(dragon);
            });
        }
        if (t == 40) {
            KratosMod.LOG.info("FILM the scene is on: {}", dev.kratos.client.Curtain.isUp());
        }
        if (t > 40 && !dev.kratos.client.Curtain.isUp()) {
            minecraft.options.hideGui = false;
            for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                if (entity instanceof KratosEntity) {
                    eye = minecraft.player.getEyePosition();
                    look = eye.add(entity.position().add(0.0D, 1.3D, 0.0D).subtract(eye).normalize().scale(3.0D));
                }
            }
        }
        if (t == 34 + dev.kratos.rite.Flight.END + 60) {
            cut(minecraft);
        }
    }

    /** Out of the egg, and at once at the dragon. */
    private static void dragon(Minecraft minecraft, int t) throws Exception {
        Vec3 at = Vec3.atBottomCenterOf(island);
        if (t < 60) {
            eye = at.add(0.0D, 1.9D, -4.6D);
            look = at.add(0.0D, 0.7D + 0.35D * Mth.clamp((t - 22) / 12.0D, 0.0D, 1.0D), 0.0D);
        }
        if (t == 5) {
            inTheEnd(minecraft, (end, player) -> {
                int left = 3;
                for (var crystal : end.getEntities(EntityType.END_CRYSTAL, crystal -> true)) {
                    if (left-- <= 0) {
                        crystal.discard();
                    }
                }
                KratosMod.LOG.info("FILM dragons {} player {}", end.getDragons().size(), player.blockPosition());
            });
        }
        if (t == 22) {
            minecraft.player.swing(net.minecraft.world.InteractionHand.MAIN_HAND);
            inTheEnd(minecraft, (end, player) -> KratosStore.place(player, Vec3.atBottomCenterOf(island)));
        }
        if (t == 60) {
            minecraft.options.hideGui = true;
            inTheEnd(minecraft, (end, player) -> player.setGameMode(GameType.SPECTATOR));
            middle = at;
        }
        if (t % 20 == 0 && t > 60) {
            inTheEnd(minecraft, (end, player) -> {
                KratosEntity kratos = KratosStore.live(player);
                var dragon = end.getDragons().isEmpty() ? null : end.getDragons().get(0);
                KratosMod.LOG.info("FILM dragon {} {} {} {} crystals {} he {} {} {}", t, dragon == null ? -1 : dragon.getHealth(), dragon == null ? "" : dragon.getPhaseManager().getCurrentPhase().getPhase(), dragon == null ? "" : dragon.blockPosition().toShortString(),
                        end.getEntities(EntityType.END_CRYSTAL, crystal -> true).size(), kratos == null ? -1 : kratos.getHealth(), kratos == null ? "" : kratos.move(), kratos == null ? "" : kratos.blockPosition().toShortString());
                if (over < 0 && dragon != null && dragon.getPhaseManager().getCurrentPhase().getPhase() == net.minecraft.world.entity.boss.enderdragon.phases.EnderDragonPhase.DYING && dragon.getHealth() <= 0.0F) {
                    over = t + 190;
                }
            });
        }
        if (t >= 60) {
            KratosEntity he = null;
            net.minecraft.world.entity.Entity it = null;
            for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
                if (entity instanceof KratosEntity kratos) {
                    he = kratos;
                } else if (entity instanceof net.minecraft.world.entity.boss.enderdragon.EnderDragon) {
                    it = entity;
                }
            }
            if (he != null) {
                Vec3 a = he.position();
                boolean throwing = he.hooked() instanceof net.minecraft.world.entity.boss.enderdragon.EndCrystal && (he.move() == Move.THROW || he.move() == Move.RECALL);
                Vec3 b = throwing ? he.hooked().position() : it == null ? a.add(0.0D, 6.0D, 10.0D) : it.position();
                middle = middle.add(a.subtract(middle).scale(0.14D));
                double to = Math.toDegrees(Math.atan2(-(b.x - a.x), b.z - a.z));
                axis += Mth.clamp(Mth.wrapDegrees(to - axis) * 0.08D, -4.0D, 4.0D);
                double turn = Math.toRadians(axis + 24.0D);
                double far = Math.max(1.0D, a.distanceTo(b));
                Vec3 want = middle.add(Math.sin(turn) * 7.0D, 2.0D, -Math.cos(turn) * 7.0D);
                int floor = minecraft.level.getHeight(net.minecraft.world.level.levelgen.Heightmap.Types.MOTION_BLOCKING, Mth.floor(want.x), Mth.floor(want.z));
                want = new Vec3(want.x, Mth.clamp(floor + 0.9D, want.y, want.y + 5.0D), want.z);
                eye = eye.lerp(want, 0.12D);
                Vec3 up = b.subtract(eye).normalize().scale(9.0D);
                Vec3 near = a.add(0.0D, 1.4D, 0.0D).subtract(eye);
                look = look.lerp(eye.add(near.lerp(up, Mth.clamp((far - 6.0D) / 60.0D, 0.0D, 0.46D))), 0.14D);
            }
        }
        if (t == 1700 || over > 0 && t >= over) {
            cut(minecraft);
        }
    }

    private static void warden(Minecraft minecraft, int t) throws Exception {
        if (t == 12) {
            middle = Vec3.atBottomCenterOf(STAGE);
            kratos(minecraft, (level, kratos) -> {
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 6.5D, 180.0F, 0.0F);
                kratos.setHealth(kratos.getMaxHealth());
                warden = Check.warden(level, STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() - 7.5D);
                warden.setAttackTarget(kratos);
            });
        }
        if (t > 14) {
            kratos(minecraft, (level, kratos) -> {
                if (warden == null) {
                    return;
                }
                if (t % 20 == 0 && warden.isAlive()) {
                    warden.increaseAngerAt(kratos, 60, false);
                }
                KratosMod.LOG.info("FILM at {} server {} {} speed {} move {} {} client {}", t, kratos.position(), kratos.getDeltaMovement(), kratos.getNavigation().isInProgress(), kratos.move(), kratos.tickCount, seen);
                KratosMod.LOG.info("FILM hp {} {} {} {} {} {} {}", t, kratos.getHealth(), kratos.getMaxHealth(), warden.getHealth(), warden.getMaxHealth(), kratos.isRaging(), kratos.isKneeling());
                if (over < 0 && (!warden.isAlive() || kratos.isKneeling() || !kratos.isAlive())) {
                    over = t + 100;
                }
            });
        }
        Vec3 a = null;
        Vec3 b = null;
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof KratosEntity) {
                a = entity.position();
                seen = a;
            } else if (entity instanceof net.minecraft.world.entity.monster.warden.Warden) {
                b = entity.position();
            }
        }
        if (a != null) {
            Vec3 both = b == null ? a : a.lerp(b, 0.45D);
            double apart = b == null ? 2.0D : a.distanceTo(b);
            middle = middle.add(both.subtract(middle).scale(0.10D));
            if (b != null && a.distanceTo(b) > 0.9D) { // from the side, wherever they go
                double to = Math.toDegrees(Math.atan2(a.x - b.x, -(a.z - b.z)));
                axis += Mth.clamp(Mth.wrapDegrees(to - axis) * 0.07D, -2.5D, 2.5D);
            }
            double turn = Math.toRadians(axis + 64.0D);
            double far = 4.6D + 0.45D * Math.min(14.0D, apart);
            eye = eye.lerp(middle.add(Math.sin(turn) * far, 2.9D + 0.10D * apart, -Math.cos(turn) * far), t < 16 ? 1.0D : 0.14D);
            look = middle.add(0.0D, 1.35D, 0.0D);
        }
        if (t == 2400 || over > 0 && t >= over) {
            cut(minecraft);
        }
    }

    private static void hunt(Minecraft minecraft, int t) throws Exception {
        if (t == 12) {
            middle = Vec3.atBottomCenterOf(STAGE);
            kratos(minecraft, (level, kratos) -> {
                Check.wield(kratos, true);
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
                for (int i = 0; i < 9; i++) {
                    double a = Math.PI * (0.75D + 1.5D * i / 8.0D);
                    double far = i % 3 == 2 ? 12.0D : 7.5D;
                    EntityType<? extends Mob> type = i % 4 == 0 ? EntityType.HUSK : i % 4 == 1 ? EntityType.DROWNED : i % 4 == 2 ? EntityType.SKELETON : EntityType.ZOMBIE;
                    Mob mob = type.create(level);
                    mob.moveTo(STAGE.getX() + 0.5D + Math.sin(a) * far, STAGE.getY(), STAGE.getZ() + 0.5D + Math.cos(a) * far, 0.0F, 0.0F);
                    mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(75.0D);
                    mob.setHealth(75.0F);
                    if (type == EntityType.SKELETON) {
                        mob.setItemSlot(net.minecraft.world.entity.EquipmentSlot.MAINHAND, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.BOW));
                    }
                    mob.setItemSlot(net.minecraft.world.entity.EquipmentSlot.HEAD, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.LEATHER_HELMET));
                    mob.setTarget(kratos);
                    mob.setPersistenceRequired();
                    level.addFreshEntity(mob);
                }
            });
        }
        if (t >= 12 && t < 440) {
            hurry = 0.12D;
            chase(minecraft, 150.0D - 0.16D * t, 6.6D, 2.9D);
        }
        if (t == 440) {
            cut(minecraft);
        }
    }

    static final Move[][] COMBOS = {
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.WHIRLWIND, Move.FLOURISH},
            {Move.MAELSTROM, Move.CROSSCUT, Move.UPSWEEP, Move.FLOURISH},
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.ICEFALL, Move.FLOURISH},
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.ICEFALL, Move.HAMMERFALL, Move.DOOMFALL, Move.FLOURISH},
            {Move.REAP, Move.FLOURISH, Move.DANCE},
            {Move.REAP, Move.FLOURISH, Move.THROW},
            {Move.REAP, Move.FLOURISH, Move.AWAKEN, Move.FROSTWHEEL, Move.AWAKEN, Move.FROSTFALL},
            {Move.SUNDER, Move.RIME, Move.WINTERWHEEL},
    };

    /** FILM_SET=sword: with the Blade of Olympus. FILM_SET=blades: with the Blades of Chaos. */
    private static final Move[][] SWORDS = {
            {Move.SEVER, Move.REND, Move.GYRE, Move.VERDICT},
            {Move.REND, Move.SEVER, Move.SOAR, Move.DOWNFALL},
    };
    private static final Move[][] BLADES = {
            {Move.STAB, Move.WHIRL, Move.WHEEL, Move.RING, Move.WHEELS, Move.RINGS},
            {Move.HAMMER, Move.HAMMER_LEFT, Move.SKYFALL},
            {Move.RISE, Move.WHEEL, Move.PLUME},
            {Move.FLURRY},
            {Move.CYCLONE},
    };

    private static Move[][] combos() {
        return switch (System.getenv().getOrDefault("FILM_SET", "axe")) {
            case "sword" -> SWORDS;
            case "blades" -> BLADES;
            default -> COMBOS;
        };
    }

    /** The combinations his owner has played, seen from behind as in the game. FILM_DOLLS=0: nobody there; FILM_YAW: from another side. */
    private static void axeCombos(Minecraft minecraft, int t) throws Exception {
        Move[][] ALL = combos();
        boolean sword = ALL == SWORDS;
        int first = Integer.parseInt(System.getenv().getOrDefault("FILM_FROM", "0"));
        int last = Math.min(ALL.length, Integer.parseInt(System.getenv().getOrDefault("FILM_TO", "99")));
        boolean dolls = !System.getenv().getOrDefault("FILM_DOLLS", "1").equals("0");
        double side = Double.parseDouble(System.getenv().getOrDefault("FILM_YAW", "194"));
        int at = 12;
        for (int i = first; i < last; i++) {
            if (t == at) {
                KratosMod.LOG.info("FILM combo {} from {}", i + 1, t);
                middle = Vec3.atBottomCenterOf(STAGE);
                kratos(minecraft, (level, kratos) -> {
                    kratos.goalSelector.removeAllGoals(goal -> true);
                    kratos.targetSelector.removeAllGoals(goal -> true);
                    DOLLS.forEach(net.minecraft.world.entity.Entity::discard);
                    DOLLS.clear();
                    kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
                    kratos.setTarget(null);
                    if (sword) {
                        kratos.enrage(level);
                    }
                    if (dolls) {
                        doll(level, EntityType.ZOMBIE, 0.0D, -2.2D, 60.0F);
                        doll(level, EntityType.HUSK, 1.7D, -2.6D, 42.0F);
                        doll(level, EntityType.DROWNED, -1.7D, -2.4D, 42.0F);
                        kratos.setTarget(DOLLS.get(0));
                    }
                });
            }
            int begins = at + (sword ? 25 : 6);
            for (Move move : ALL[i]) {
                if (t == begins) {
                    KratosMod.LOG.info("FILM {} from {}", move, t);
                    kratos(minecraft, (level, kratos) -> {
                        DOLLS.removeIf(doll -> !doll.isAlive());
                        if (!DOLLS.isEmpty()) {
                            kratos.setTarget(DOLLS.get(0));
                        }
                        float yaw = DOLLS.isEmpty() ? 180.0F : kratos.yawTo(DOLLS.get(0));
                        if (move == Move.THROW) {
                            if (DOLLS.isEmpty()) {
                                doll(level, EntityType.HUSK, 0.0D, -9.0D, 60.0F);
                            }
                            kratos.hurl(move, DOLLS.get(DOLLS.size() - 1));
                        } else {
                            kratos.begin(move, yaw);
                        }
                    });
                }
                begins += move == Move.THROW ? 62 : move.next;
            }
            if (t >= at && t < begins + 12) {
                hurry = 0.30D;
                double far = Double.parseDouble(System.getenv().getOrDefault("FILM_FAR", "4.3"));
                chase(minecraft, side, far, far < 4.0D ? 1.7D : 2.3D);
                look = look.add(0.0D, 0.1D, -0.6D);
            }
            at = begins + 12;
        }
        if (t == at) {
            cut(minecraft);
        }
    }

    /** Every blow of these combinations. */
    static final Move[] BLOWS = {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.WHIRLWIND, Move.FLOURISH, Move.MAELSTROM, Move.CROSSCUT, Move.UPSWEEP, Move.ICEFALL, Move.HAMMERFALL, Move.DOOMFALL,
            Move.SUNDER, Move.RIME, Move.WINTERWHEEL, Move.FROSTWHEEL, Move.FROSTFALL, Move.DANCE, Move.THROW};

    static final Move[] RUNES = {Move.HEL, Move.TEMPEST, Move.WRATH, Move.ANVIL, Move.HELHEIM, Move.THAMUR, Move.BITE, Move.FOG, Move.SKADI, Move.LANCE, Move.ASCENT, Move.RAKE, Move.ROAR, Move.STORM};

    /** The runic attacks in a row, seen over his shoulder as in the film from the game. FILM_FROM and FILM_TO choose some of them. */
    private static void runes(Minecraft minecraft, int t) throws Exception {
        int at = 12;
        int first = Integer.parseInt(System.getenv().getOrDefault("FILM_FROM", "0"));
        int last = Math.min(RUNES.length, Integer.parseInt(System.getenv().getOrDefault("FILM_TO", "99")));
        for (int i = first; i < last; i++) {
            Move move = RUNES[i];
            boolean thrown = move.release() > 0 && !move.orbits() || move == Move.STORM;
            int length = move == Move.HELHEIM ? 110 : move == Move.FOG ? 90 : move == Move.STORM ? 88 : thrown ? 72 : move.ticks + 8;
            if (t == at) {
                KratosMod.LOG.info("FILM {} from {}", move, t);
                middle = Vec3.atBottomCenterOf(STAGE);
                kratos(minecraft, (level, kratos) -> {
                    kratos.goalSelector.removeAllGoals(goal -> true);
                    kratos.targetSelector.removeAllGoals(goal -> true);
                    DOLLS.forEach(net.minecraft.world.entity.Entity::discard);
                    DOLLS.clear();
                    kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
                    double far = thrown ? -8.0D : move == Move.WRATH || move == Move.FOG ? -6.0D : move == Move.ANVIL ? -4.6D : -2.4D;
                    doll(level, EntityType.ZOMBIE, 0.0D, far, 100.0F);
                    doll(level, EntityType.HUSK, 1.3D, far - 1.2D, 100.0F);
                    if (move == Move.THAMUR || move == Move.HELHEIM || move == Move.TEMPEST || move == Move.ROAR) {
                        doll(level, EntityType.HUSK, -2.6D, -1.0D, 100.0F);
                        doll(level, EntityType.ZOMBIE, 2.4D, 1.6D, 100.0F);
                    }
                    kratos.setTarget(DOLLS.get(0));
                });
            }
            if (t == at + 6) {
                kratos(minecraft, (level, kratos) -> {
                    if (thrown) {
                        kratos.hurl(move, DOLLS.get(0));
                    } else {
                        kratos.begin(move, 180.0F);
                    }
                });
            }
            if (t >= at && t < at + length) {
                hurry = 0.22D;
                boolean wide = move == Move.THAMUR || move == Move.HELHEIM || move == Move.ANVIL || move == Move.FOG;
                chase(minecraft, 78.0D, wide ? 7.6D : 5.6D, wide ? 3.0D : 2.0D);
                look = look.add(0.0D, 0.2D, thrown ? -2.6D : -1.3D);
            }
            at += length;
        }
        if (t == at) {
            cut(minecraft);
        }
    }

    /** The Leviathan Axe: near by, on some who stand about, and through the air. */
    private static void axe(Minecraft minecraft, int t) throws Exception {
        if (t == 5) {
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                kratos.begin(Move.WHIRLWIND, 180.0F);
            });
        }
        if (t == 75) {
            kratos(minecraft, (level, kratos) -> {
                doll(level, EntityType.ZOMBIE, 0.0D, -2.2D, 60.0F);
                doll(level, EntityType.HUSK, 1.5D, -2.0D, 60.0F);
            });
        }
        Move[] moves = {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.ICEFALL, Move.STAB, Move.WHIRL, Move.WHIRLWIND};
        int at = 90;
        for (Move move : moves) {
            if (t == at) {
                kratos(minecraft, (level, kratos) -> kratos.begin(move, 180.0F));
            }
            at += move == Move.ICEFALL ? 34 : move.next;
        }
        at += 14;
        if (t == at) {
            kratos(minecraft, (level, kratos) -> {
                DOLLS.forEach(net.minecraft.world.entity.Entity::discard);
                DOLLS.clear();
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 6.5D, 180.0F, 0.0F);
                doll(level, EntityType.ZOMBIE, 0.0D, -7.0D, 60.0F);
                doll(level, EntityType.SKELETON, 0.3D, -1.0D, 60.0F);
            });
        }
        if (t == at + 12 || t == at + 62) {
            kratos(minecraft, (level, kratos) -> kratos.hurl(Move.THROW, DOLLS.get(0)));
        }
        hurry = 0.3D;
        if (t < 75) {
            chase(minecraft, -20.0D + t * 0.9D, 3.0D, 1.7D);
        } else if (t < at) {
            chase(minecraft, 60.0D, 4.6D, 2.0D);
        } else if (t < at + 60) {
            Vec3 middle = Vec3.atBottomCenterOf(STAGE);
            eye = middle.add(9.5D, 3.2D, 1.5D);
            look = middle.add(0.0D, 1.2D, -0.3D);
        } else {
            chase(minecraft, 155.0D, 3.4D, 2.2D);
            look = look.add(0.0D, 0.3D, -2.0D);
        }
        if (t == at + 115) {
            cut(minecraft);
        }
    }

    private record Beat(Move move, float yaw) {
    }

    /** From near by: one blow after the other, and enemies on all sides of him, so that he has to turn. */
    private static final Beat[] BEATS = {new Beat(Move.STAB, 180), new Beat(Move.WHIRL, 180), new Beat(Move.WHEEL, 180), new Beat(Move.STAB, 95), new Beat(Move.HAMMER, 95), new Beat(Move.HAMMER_LEFT, 160),
            new Beat(Move.PLUME, 230), new Beat(Move.STAB, 180), new Beat(Move.WHEELS, 180), new Beat(Move.RINGS, 180), new Beat(Move.FLURRY, 200), new Beat(Move.RISE, 160), new Beat(Move.HYPERION, 180), new Beat(Move.PARRY, 180), new Beat(Move.ERUPTION, 180)};

    private static void close(Minecraft minecraft, int t) throws Exception {
        hurry = 0.3D;
        int at = 20;
        for (Beat beat : BEATS) {
            if (t == at) {
                kratos(minecraft, (level, kratos) -> {
                    kratos.goalSelector.removeAllGoals(goal -> true);
                    kratos.targetSelector.removeAllGoals(goal -> true);
                    kratos.begin(beat.move, beat.yaw);
                });
            }
            at += beat.move.next;
        }
        chase(minecraft, 52.0D, 3.7D, 1.75D);
        if (t == at + 25) {
            cut(minecraft);
        }
    }

    private static final java.util.List<Mob> DOLLS = new java.util.ArrayList<>();

    /** Somebody who only stands there. */
    private static Mob doll(ServerLevel level, EntityType<? extends Mob> type, double x, double z, float health) {
        Mob mob = type.create(level);
        mob.moveTo(STAGE.getX() + 0.5D + x, STAGE.getY(), STAGE.getZ() + 0.5D + z, 0.0F, 0.0F);
        mob.goalSelector.removeAllGoals(goal -> true);
        mob.targetSelector.removeAllGoals(goal -> true);
        mob.setPersistenceRequired();
        // FILM_TOUGH: so many hearts more, to see what happens to somebody who lives through it all.
        float tough = Float.parseFloat(System.getenv().getOrDefault("FILM_TOUGH", "0")) * 2.0F;
        mob.getAttribute(net.minecraft.world.entity.ai.attributes.Attributes.MAX_HEALTH).setBaseValue(60.0D + tough);
        mob.setHealth(health + tough);
        level.addFreshEntity(mob);
        DOLLS.add(mob);
        return mob;
    }

    /** One after the other: what he does with the chains and with his hands. He looks to -z. */
    private static void hands(Minecraft minecraft, int t) throws Exception {
        int[] starts = {20, 95, 165, 230, 310, 370, 410};
        int scene = 0;
        while (scene + 1 < starts.length && t >= starts[scene + 1]) {
            scene++;
        }
        int since = t - starts[scene];
        if (since == 0 || t == 5) {
            int now = t == 5 ? -1 : scene;
            middle = Vec3.atBottomCenterOf(STAGE);
            kratos(minecraft, (level, kratos) -> {
                kratos.goalSelector.removeAllGoals(goal -> true);
                kratos.targetSelector.removeAllGoals(goal -> true);
                DOLLS.forEach(net.minecraft.world.entity.Entity::discard);
                DOLLS.clear();
                kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D + (now == 0 || now == 3 ? 6.0D : 0.0D), 180.0F, 0.0F);
                kratos.setDeltaMovement(Vec3.ZERO);
                switch (now) {
                    case 0 -> {
                        doll(level, EntityType.HUSK, 0.0D, -6.0D, 60.0F);
                        doll(level, EntityType.ZOMBIE, 1.4D, -7.0D, 60.0F);
                    }
                    case 1 -> doll(level, EntityType.ZOMBIE, 0.0D, -2.0D, 8.0F);
                    case 2 -> doll(level, EntityType.HUSK, 0.0D, -2.0D, 8.0F);
                    case 3 -> {
                        doll(level, EntityType.ZOMBIE, 0.0D, 4.0D, 8.0F);
                        for (double[] at : new double[][]{{-.4, 0}, {.5, -1.5}, {0, -3.2}, {.6, -5}}) {
                            doll(level, EntityType.HUSK, at[0], at[1], 60.0F);
                        }
                    }
                    case 4 -> {
                        for (int i = 0; i < 5; i++) {
                            doll(level, i % 2 == 0 ? EntityType.ZOMBIE : EntityType.SKELETON, (i % 2) * 0.8D - 0.4D, -2.8D - 1.9D * i, 60.0F);
                        }
                    }
                    default -> {
                    }
                }
            });
        }
        if (since == 8) {
            int now = scene;
            kratos(minecraft, (level, kratos) -> {
                switch (now) {
                    case 0 -> kratos.chain(Move.ZIP, DOLLS.get(0));
                    case 1 -> kratos.seize(Move.TEAR, DOLLS.get(0));
                    case 2 -> kratos.seize(Move.STOMP, DOLLS.get(0));
                    case 3 -> kratos.seize(Move.RAM, DOLLS.get(0));
                    case 4 -> kratos.begin(Move.ERUPTION, 180.0F);
                    default -> kratos.begin(Move.ROLL, 180.0F);
                }
            });
        }
        if (scene == 0 && since == 25) {
            kratos(minecraft, (level, kratos) -> kratos.begin(Move.RINGS, 180.0F));
        }
        hurry = scene == 0 || scene == 3 ? 0.42D : 0.14D;
        switch (scene) {
            case 0 -> chase(minecraft, 100.0D, 6.4D, 2.0D);
            case 1 -> chase(minecraft, 28.0D, 4.0D, 1.9D);
            case 2 -> chase(minecraft, 60.0D, 3.9D, 1.7D);
            case 3 -> chase(minecraft, 95.0D, 6.2D, 2.1D);
            case 4 -> {
                chase(minecraft, 118.0D, 6.8D, 2.7D);
                look = middle.add(0.0D, 1.0D, -3.0D);
            }
            default -> chase(minecraft, 80.0D, 4.6D, 1.7D);
        }
        if (t == 412) {
            cut(minecraft);
        }
    }

    private static Vec3 middle = Vec3.atBottomCenterOf(STAGE);

    /** The camera goes round him slowly and never lets him out of sight. */
    private static double hurry = 0.14D;

    private static void chase(Minecraft minecraft, double turn, double far, double high) {
        for (net.minecraft.world.entity.Entity entity : minecraft.level.entitiesForRendering()) {
            if (entity instanceof KratosEntity kratos) {
                middle = middle.add(kratos.position().subtract(middle).scale(hurry));
            }
        }
        double a = Math.toRadians(turn);
        eye = middle.add(Math.sin(a) * far, high, -Math.cos(a) * far);
        look = middle.add(0.0D, 1.15D, 0.0D);
    }

    private static void fight(Minecraft minecraft, int t) throws Exception {
        chase(minecraft, -42.0D + t * 0.42D, 6.0D, 3.3D);
        if (t == 1) {
            kratos(minecraft, (level, kratos) -> kratos.order(true));
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-3, -9}, {2, -10}, {8, -7}}, false));
        }
        if (t == 110) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-7, -5}, {7, -4}, {-5, 6}, {6, 6}, {0, -8}, {0, 8}, {-8, 1}, {8, 1}}, true));
        }
        if (t % 200 == 100 && t > 400) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-8, -6}, {5, -10}, {9, 4}, {-9, 3}, {1, 10}, {3, -11}}, true));
        }
        if (t == 300) {
            on(minecraft, (level, player) -> spawn(level, new double[][]{{-4, -10}, {5, -10}, {9, 2}, {-9, 3}, {0, 10}}, true));
        }
        if (t == 460 + 200 * Integer.parseInt(System.getenv().getOrDefault("FILM_MORE", "0"))) {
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
        if (System.getenv("FILM_ROOF") != null) { // a low room: whatever flies up has to come down again
            for (int x = -22; x <= 22; x++) {
                for (int z = -22; z <= 22; z++) {
                    level.setBlock(STAGE.offset(x, 4, z), Blocks.BARRIER.defaultBlockState(), 2);
                }
            }
        }
        player.setGameMode(GameType.SPECTATOR);
        player.teleportTo(level, 0.5D, -58.0D, -4.0D, 0.0F, 0.0F);
        KratosEntity kratos = KratosStore.call(player);
        kratos.order(true);
        if ("1".equals(System.getenv("FILM_PATRICK"))) {
            // Somebody nobody sees stands in the middle: that is whom Patrick keeps to.
            var host = new net.minecraftforge.common.util.FakePlayer(level, new com.mojang.authlib.GameProfile(java.util.UUID.randomUUID(), "host"));
            host.moveTo(STAGE.getX() + 2.5D, STAGE.getY(), STAGE.getZ() + 1.5D, 180.0F, 0.0F);
            level.addNewPlayer(host);
            Mob patrick = Check.patrick(host);
            patrick.moveTo(STAGE.getX() + 3.5D, STAGE.getY(), STAGE.getZ() + 2.0D, 180.0F, 0.0F);
            patrick.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(Items.DIAMOND_SWORD));
            patrick.setItemSlot(EquipmentSlot.CHEST, new ItemStack(Items.NETHERITE_CHESTPLATE));
            patrick.setItemSlot(EquipmentSlot.LEGS, new ItemStack(Items.NETHERITE_LEGGINGS));
            patrick.setItemSlot(EquipmentSlot.FEET, new ItemStack(Items.NETHERITE_BOOTS));
        }
        kratos.moveTo(STAGE.getX() + 0.5D, STAGE.getY(), STAGE.getZ() + 0.5D, 180.0F, 0.0F);
        kratos.setYBodyRot(180.0F);
        kratos.setYHeadRot(180.0F);
    }
}
