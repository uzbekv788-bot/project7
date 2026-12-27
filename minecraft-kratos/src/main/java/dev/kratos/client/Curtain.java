package dev.kratos.client;

import dev.kratos.KratosMod;
import dev.kratos.rite.Net;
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

/** A scene that is looked at: the eyes of the player leave his body, two black bars come down, and at the end he is himself again. There is no way round it. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
public abstract class Curtain {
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

    final Level level;
    private final Eye eye;
    private final CameraType before;
    float yaw, pitch;
    int time;
    int left = -1;
    Vec3 at, look;
    private Vec3 leftAt, leftLook;
    double fov = 1.0D;
    /** What would pop up in the corner waits until it is over. */
    private final java.util.List<net.minecraft.client.gui.components.toasts.Toast> later = new java.util.ArrayList<>();

    Curtain(Minecraft minecraft) {
        LocalPlayer player = minecraft.player;
        level = player.level();
        eye = new Eye(level);
        before = minecraft.options.getCameraType();
        yaw = player.getYRot();
        pitch = player.getXRot();
        at = player.getEyePosition();
        look = at.add(player.getLookAngle().scale(4.0D));
        minecraft.options.setCameraType(CameraType.FIRST_PERSON);
        put();
        minecraft.setCameraEntity(eye);
    }

    public static void rise(Net.Begin begin) {
        up(minecraft -> new Returning(minecraft, begin));
    }

    static void up(java.util.function.Function<Minecraft, Curtain> scene) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player != null && minecraft.level != null) {
            fall();
            minecraft.getToasts().clear();
            now = scene.apply(minecraft);
        }
    }

    static boolean isRiding() {
        return now instanceof Riding;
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
        now.over();
        if (minecraft.player != null) {
            minecraft.player.setInvisible(minecraft.player.hasEffect(net.minecraft.world.effect.MobEffects.INVISIBILITY));
            minecraft.setCameraEntity(minecraft.player);
        }
        var later = now.later;
        now = null;
        later.forEach(minecraft.getToasts()::addToast);
    }

    @SubscribeEvent
    public static void onLeave(ClientPlayerNetworkEvent.LoggingOut event) {
        if (now != null) {
            now.over();
        }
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
        player.setInvisible(true); // he is not in the picture
        if (now.left < 0 && now.time >= now.end() - 24) {
            now.left = now.time;
            now.leftAt = now.at;
            now.leftLook = now.look;
        }
        if (now.left >= 0 && now.time - now.left >= 24) {
            fall();
            return;
        }
        now.step(minecraft, player);
    }

    /** From now on he looks at that, when he is himself again. */
    final void turnTo(LocalPlayer player, Vec3 what) {
        Vec3 way = what.subtract(player.getEyePosition());
        yaw = (float) Math.toDegrees(Mth.atan2(-way.x, way.z));
        pitch = (float) -Math.toDegrees(Mth.atan2(way.y, way.horizontalDistance()));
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

    static double ease(double t) {
        double p = Mth.clamp(t, 0.0D, 1.0D);
        return p * p * (3.0D - 2.0D * p);
    }

    // ------------------------------------------------------------------ what a scene is made of

    /** How many ticks it has. In the last ones the eyes go back into the body. */
    abstract int end();

    /** Where the eyes are at that moment, and what they look at: it writes that into at, look and fov. */
    abstract void picture(Minecraft minecraft, LocalPlayer player, float t, Vec3 home, Vec3 homeLook);

    /** What happens in every tick besides. */
    abstract void step(Minecraft minecraft, LocalPlayer player);

    /** What he says at that moment, or null: the name of the words. */
    abstract String says(float t);

    /** How white everything is, from 0 to 1. */
    abstract float white(float t);

    void over() {
    }

    private void move(Minecraft minecraft, float t) {
        LocalPlayer player = minecraft.player;
        Vec3 home = player.getEyePosition(t - time), homeLook = home.add(Vec3.directionFromRotation(pitch, yaw).scale(4.0D));
        fov = 1.0D;
        picture(minecraft, player, t, home, homeLook);
        if (left >= 0) {
            double back = ease((t - left) / 24.0D);
            at = leftAt.lerp(home, back).add(0.0D, 1.5D * Math.sin(Math.PI * back), 0.0D); // over whoever is in the way
            look = leftLook.lerp(homeLook, back);
            fov = Mth.lerp(back, fov, 1.0D);
        }
    }

    /** Neither a hill nor a tree between there and the eyes. */
    final Vec3 clear(LocalPlayer player, Vec3 near, Vec3 from) {
        HitResult hit = level.clip(new ClipContext(near, from, ClipContext.Block.VISUAL, ClipContext.Fluid.NONE, player));
        if (hit.getType() == HitResult.Type.MISS) {
            return from;
        }
        return hit.getLocation().subtract(from.subtract(near).normalize().scale(0.35D));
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

    /** Whoever looks on is not in the picture himself. */
    @SubscribeEvent
    public static void onBody(net.minecraftforge.client.event.RenderPlayerEvent.Pre event) {
        if (now != null && event.getEntity() == Minecraft.getInstance().player) {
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

    /** Which sounds would only drown the words. */
    boolean drowns(String sound) {
        return false;
    }

    @SubscribeEvent
    public static void onSound(net.minecraftforge.client.event.sound.PlaySoundEvent event) {
        if (now != null && now.drowns(event.getName())) {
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
        float white = now.white(t);
        if (white > 0.02F) {
            gui.fill(0, 0, wide, high, (int) (white * 255.0F) << 24 | 0xFFF4E0);
        }
        if (now.left >= 0) {
            return;
        }
        String says = now.says(t);
        if (says != null) {
            Component text = Component.translatable("subtitles.kratos." + says + ".words");
            gui.drawCenteredString(minecraft.font, text, wide / 2, high - bar / 2 - 4, 0xFFFFFF);
        }
    }
}
