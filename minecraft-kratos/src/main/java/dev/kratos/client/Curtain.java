package dev.kratos.client;

import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import dev.kratos.rite.Net;
import dev.kratos.rite.Rite;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityDimensions;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Marker;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.ClientPlayerNetworkEvent;
import net.minecraftforge.client.event.RenderGuiEvent;
import net.minecraftforge.client.event.RenderHandEvent;
import net.minecraftforge.client.event.ViewportEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/**
 * What the one who has called him sees: his eyes leave his body, go round the altar, look up into the storm, see him fall, and come back.
 * Whoever does not want to wait sneaks.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public final class Curtain {
    private static final int BARS = 14;
    private static Curtain now;

    /** Nothing but a place to look from. */
    private static final class Eye extends Marker {
        private Eye(Level level) {
            super(EntityType.MARKER, level);
        }

        @Override
        protected float getEyeHeight(Pose pose, EntityDimensions size) {
            return 1.62F; // the same as his, so that the picture does not sink
        }
    }

    private final Level level;
    private final Vec3 middle;
    /** Which way it is from the altar to the one who has called him, in radians. */
    private final double side;
    private final Eye eye;
    private final CameraType before;
    private final float rain, thunder;
    private final float yaw, pitch;
    private int time;
    private int left = -1;
    private Vec3 at, look;
    private Vec3 leftAt, leftLook;
    private double fov = 1.0D;
    /** What would pop up in the corner waits until it is over. */
    private final java.util.List<net.minecraft.client.gui.components.toasts.Toast> later = new java.util.ArrayList<>();

    private Curtain(Minecraft minecraft, Net.Begin begin) {
        LocalPlayer player = minecraft.player;
        level = player.level();
        middle = Vec3.atBottomCenterOf(begin.middle());
        side = Math.toRadians(begin.yaw());
        eye = new Eye(level);
        before = minecraft.options.getCameraType();
        rain = level.getRainLevel(1.0F);
        thunder = rain > 0.01F ? level.getThunderLevel(1.0F) / rain : 0.0F;
        yaw = player.getYRot();
        pitch = player.getXRot();
        at = player.getEyePosition();
        look = at.add(player.getLookAngle().scale(4.0D));
        minecraft.options.setCameraType(CameraType.FIRST_PERSON);
        put();
        minecraft.setCameraEntity(eye);
    }

    public static void rise(Net.Begin begin) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player != null && minecraft.level != null) {
            fall();
            minecraft.getToasts().clear();
            now = new Curtain(minecraft, begin);
        }
    }

    public static boolean isUp() {
        return now != null;
    }

    private static void fall() {
        if (now == null) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        minecraft.options.setCameraType(now.before);
        now.level.setRainLevel(now.rain);
        now.level.setThunderLevel(now.thunder);
        if (minecraft.player != null) {
            minecraft.setCameraEntity(minecraft.player);
        }
        var later = now.later;
        now = null;
        later.forEach(minecraft.getToasts()::addToast);
    }

    @SubscribeEvent
    public static void onLeave(ClientPlayerNetworkEvent.LoggingOut event) {
        now = null;
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ClientTickEvent event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (now == null || event.phase != TickEvent.Phase.START || minecraft.isPaused()) {
            return;
        }
        LocalPlayer player = minecraft.player;
        if (player == null || player.level() != now.level || !player.isAlive() || minecraft.getCameraEntity() != now.eye) {
            fall();
            return;
        }
        now.time++;
        player.setYRot(now.yaw);
        player.setXRot(now.pitch);
        if (now.left < 0 && (now.time > 12 && minecraft.options.keyShift.isDown() || now.time >= Rite.END - 24)) {
            now.left = now.time;
            now.leftAt = now.at;
            now.leftLook = now.look;
        }
        if (now.left >= 0 && now.time - now.left >= 24) {
            fall();
            return;
        }
        float dark = Move.smooth((now.time - 36) / 34.0F) * (1.0F - Move.smooth((now.time - Rite.HORN + 2) / 26.0F));
        if (now.left >= 0) {
            dark *= 1.0F - (now.time - now.left) / 24.0F;
        }
        now.level.setRainLevel(Math.max(now.rain, dark));
        now.level.setThunderLevel(Math.max(now.thunder, dark));
        if (now.time == Rite.SEEN + 2 && dev.kratos.entity.Voice.RECORDED) { // it fills the whole sky: from everywhere, and not from a point high above
            minecraft.getSoundManager().play(new net.minecraft.client.resources.sounds.SimpleSoundInstance(KratosMod.VOICES.get(dev.kratos.entity.Voice.FROM_THE_SKY).get().getLocation(), net.minecraft.sounds.SoundSource.NEUTRAL,
                    1.0F, 1.0F, net.minecraft.client.resources.sounds.SoundInstance.createUnseededRandom(), false, 0, net.minecraft.client.resources.sounds.SoundInstance.Attenuation.NONE, 0.0D, 0.0D, 0.0D, true));
        }
        if (now.time > Rite.SEEN + 2 && now.time < Rite.SEEN + 8) { // and his mouth goes with it
            KratosEntity he = now.him();
            if (he != null && !Lips.speaks(he)) {
                Lips.say(he, "sounds/from_the_sky.ogg", now.time - Rite.SEEN - 2);
            }
        }
        if (now.time == Rite.IMPACT + 2) {
            Shake.now(3.2F, 34.0F);
        }
    }

    /** Just before a picture is drawn: exactly where the eyes are at that moment. */
    @SubscribeEvent
    public static void onFrame(TickEvent.RenderTickEvent event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (now != null && event.phase == TickEvent.Phase.START && minecraft.player != null && !minecraft.isPaused()) {
            now.move(minecraft, now.time + event.renderTickTime);
            now.put();
        }
    }

    private static double ease(double t) {
        double p = Mth.clamp(t, 0.0D, 1.0D);
        return p * p * (3.0D - 2.0D * p);
    }

    /** Round the altar, or him: so far to the side (in degrees) of where the player stands. */
    private Vec3 round(double degrees, double far, double high) {
        double a = side + Math.toRadians(degrees);
        return middle.add(-Math.sin(a) * far, high, Math.cos(a) * far);
    }

    private KratosEntity him() {
        KratosEntity best = null;
        for (Entity entity : Minecraft.getInstance().level.entitiesForRendering()) {
            if (entity instanceof KratosEntity kratos && (kratos.clientMove == Move.FALL || kratos.clientMove == Move.LAND || time > Rite.IMPACT)
                    && Math.hypot(kratos.getX() - middle.x, kratos.getZ() - middle.z) < 3.0D && (best == null || kratos.tickCount < best.tickCount)) {
                best = kratos;
            }
        }
        return best;
    }

    private void move(Minecraft minecraft, float t) {
        LocalPlayer player = minecraft.player;
        float partial = t - time;
        Vec3 home = player.getEyePosition(partial), homeLook = home.add(Vec3.directionFromRotation(pitch, yaw).scale(4.0D));
        KratosEntity he = time >= Rite.SEEN ? him() : null;
        Vec3 his = he == null ? middle.add(0.0D, time < Rite.IMPACT ? Rite.high(middle.y) : -1.0D, 0.0D) : he.getPosition(partial);
        // Round the altar while the torches go out.
        double out = ease(t / 34.0D);
        double turn = Mth.lerp(ease(t / 70.0D), 0.0D, 52.0D);
        Vec3 a = home.lerp(round(turn, 4.9D, 2.1D), out), b = homeLook.lerp(middle.add(0.0D, 1.1D, 0.0D), out);
        // Down to the ground, and up to the sky.
        double low = ease((t - 50.0D) / 36.0D);
        a = a.lerp(round(turn, 7.6D, 0.75D), low);
        double up = ease((t - 60.0D) / 34.0D);
        b = b.lerp(middle.add(0.0D, 26.0D, 0.0D), up);
        fov = 1.0D;
        if (t > Rite.SEEN - 6) { // him, all the way down
            double catches = ease((t - Rite.SEEN + 6) / 16.0D);
            b = b.lerp(his.add(0.0D, 1.4D, 0.0D), catches);
            if (t > Rite.SEEN + 13 && t < Rite.IMPACT - 19 && he != null) { // for a moment one falls beside him
                double since = t - Rite.SEEN - 13;
                double round = side + Math.toRadians(48.0D - 0.9D * since);
                at = his.add(-Math.sin(round) * (4.5D - 0.04D * since), 3.0D - 0.06D * since, Math.cos(round) * (4.5D - 0.04D * since));
                look = his.add(0.0D, 2.25D, 0.0D);
                fov = 1.0D;
                return;
            }
            double far = Mth.clamp((his.y - middle.y) / 90.0D, 0.0D, 1.0D);
            fov = Mth.lerp(catches, 1.0D, Mth.lerp(ease(far), 1.08D, 0.36D));
        }
        if (t > Rite.IMPACT) { // the blow throws one back; when the dust settles one goes up to him
            double since = t - Rite.IMPACT;
            a = round(turn, 7.6D + 1.5D * (1.0D - Math.exp(-since * 0.35D)), 1.15D + 2.9D * ease((since - 2.0D) / 14.0D));
            b = his.add(0.0D, 0.9D, 0.0D);
            double near = ease((since - 14.0D) / 30.0D);
            double round = 82.0D - 52.0D * ease((since - 30.0D) / 80.0D); // from the side one sees the blade in the ground
            Vec3 close = round(round, 3.9D, 0.0D).multiply(1.0D, 0.0D, 1.0D).add(0.0D, Math.max(his.y + 1.35D + 0.35D * ease((since - 50.0D) / 40.0D), middle.y - 0.6D), 0.0D);
            a = a.lerp(close, near);
            b = b.lerp(his.add(0.0D, 1.05D + 0.55D * ease((since - 46.0D) / 18.0D), 0.0D), near);
            fov = Mth.lerp(ease(since / 6.0D), 1.08D, 1.0D);
        }
        a = clear(player, b, a);
        if (left >= 0) {
            double back = ease((t - left) / 24.0D);
            a = leftAt.lerp(home, back);
            b = leftLook.lerp(homeLook, back);
            fov = Mth.lerp(back, fov, 1.0D);
        }
        at = a;
        look = b;
    }

    /** Neither a hill nor a tree in between. */
    private Vec3 clear(LocalPlayer player, Vec3 target, Vec3 from) {
        Vec3 near = time < Rite.IMPACT ? middle.add(0.0D, 2.7D, 0.0D) : target.add(0.0D, 0.5D, 0.0D); // not from within the altar
        HitResult hit = level.clip(new ClipContext(near, from, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, player));
        if (hit.getType() == HitResult.Type.MISS || time < 34) {
            return from;
        }
        Vec3 way = from.subtract(near).normalize();
        return hit.getLocation().subtract(way.scale(0.35D));
    }

    private void put() {
        Vec3 way = look.subtract(at);
        eye.setPos(at.x, at.y - 1.62D, at.z);
        eye.xo = eye.xOld = eye.getX();
        eye.yo = eye.yOld = eye.getY();
        eye.zo = eye.zOld = eye.getZ();
        eye.setYRot((float) Math.toDegrees(Mth.atan2(-way.x, way.z)));
        eye.setXRot((float) -Math.toDegrees(Mth.atan2(way.y, way.horizontalDistance())));
        eye.yRotO = eye.getYRot();
        eye.xRotO = eye.getXRot();
    }

    /** His own body does not stand in his own way. */
    @SubscribeEvent
    public static void onBody(net.minecraftforge.client.event.RenderPlayerEvent.Pre event) {
        if (now != null && event.getEntity() == Minecraft.getInstance().player && now.at.distanceTo(event.getEntity().getEyePosition()) < 2.6D) {
            event.setCanceled(true);
        }
    }

    @SubscribeEvent
    public static void onName(net.minecraftforge.client.event.RenderNameTagEvent event) {
        if (now != null) {
            event.setResult(net.minecraftforge.eventbus.api.Event.Result.DENY);
        }
    }

    @SubscribeEvent
    public static void onToast(net.minecraftforge.client.event.ToastAddEvent event) {
        if (now != null) {
            now.later.add(event.getToast());
            event.setCanceled(true);
        }
    }

    /** While he shouts out of the sky the lightning only flashes: one is to understand him. */
    @SubscribeEvent
    public static void onThunder(net.minecraftforge.client.event.sound.PlaySoundEvent event) {
        if (now != null && now.time > Rite.SEEN + 2 && now.time < Rite.IMPACT - 2 && event.getName().startsWith("entity.lightning_bolt")) {
            event.setSound(null);
        }
    }

    @SubscribeEvent
    public static void onZoom(ViewportEvent.ComputeFov event) {
        if (now != null) {
            event.setFOV(event.getFOV() * now.fov);
        }
    }

    @SubscribeEvent
    public static void onHand(RenderHandEvent event) {
        if (now != null) {
            event.setCanceled(true);
        }
    }

    /** Two black bars instead of hearts and tools, and between them what he says. */
    @SubscribeEvent(priority = EventPriority.HIGHEST)
    public static void onGui(RenderGuiEvent.Pre event) {
        if (now == null) {
            return;
        }
        event.setCanceled(true);
        GuiGraphics gui = event.getGuiGraphics();
        Minecraft minecraft = Minecraft.getInstance();
        int wide = minecraft.getWindow().getGuiScaledWidth(), high = minecraft.getWindow().getGuiScaledHeight();
        float t = now.time + event.getPartialTick();
        double in = ease(t / BARS) * (now.left < 0 ? 1.0D : 1.0D - ease((t - now.left - 6) / (double) BARS));
        int bar = (int) Math.round(high * 0.115D * in);
        gui.fill(0, 0, wide, bar, 0xFF000000);
        gui.fill(0, high - bar, wide, high, 0xFF000000);
        float white = t < Rite.IMPACT + 1 ? 0.0F : 0.85F * (float) Math.exp(-(t - Rite.IMPACT - 1) * 0.42D);
        if (white > 0.02F) {
            gui.fill(0, 0, wide, high, (int) (white * 255.0F) << 24 | 0xFFF4E0);
        }
        if (now.left >= 0) {
            return;
        }
        String says = t >= Rite.SEEN + 2 && t < Rite.IMPACT + 4 ? "from_the_sky" : t >= Rite.RISES && t < Rite.RISES + 66 ? "destruction" : null;
        if (says != null) {
            Component text = Component.translatable("subtitles.kratos." + says + ".words");
            gui.drawCenteredString(minecraft.font, text, wide / 2, high - bar / 2 - 4, 0xFFFFFF);
        } else if (t > 18 && t < 80) {
            gui.drawCenteredString(minecraft.font, Component.translatable("kratos.altar.skip", minecraft.options.keyShift.getTranslatedKeyMessage()), wide / 2, high - bar / 2 - 4, 0x707070);
        }
    }
}
