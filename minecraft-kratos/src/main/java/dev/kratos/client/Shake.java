package dev.kratos.client;

import dev.kratos.KratosMod;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.ViewportEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/** The ground trembles for whoever stands near when the Blade of Olympus comes down. */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
final class Shake {
    private static float power;
    private static float since;
    private static long last;
    private static float lasts = 14.0F;

    private Shake() {
    }

    /** Each blow counts once, whoever draws it how often. */
    static void at(Vec3 place, float strong, long blow) {
        if (blow == last) {
            return;
        }
        last = blow;
        double far = Minecraft.getInstance().gameRenderer.getMainCamera().getPosition().distanceTo(place);
        float near = (float) Mth.clamp(1.0D - (far - 3.0D) / 15.0D, 0.0D, 1.0D) * strong;
        if (near > left()) {
            power = near;
            since = now();
            lasts = 14.0F;
        }
    }

    /** Whoever watches from elsewhere feels it all the same, and longer. */
    static void now(float strong, float ticks) {
        power = strong;
        since = now();
        lasts = ticks;
    }

    private static float now() {
        Minecraft minecraft = Minecraft.getInstance();
        return minecraft.level == null ? 0.0F : minecraft.level.getGameTime() % 100000L + minecraft.getFrameTime();
    }

    private static float left() {
        float age = now() - since;
        return age < 0.0F || age > lasts ? 0.0F : power * (float) Math.exp(-age * 3.36F / lasts);
    }

    @SubscribeEvent
    public static void onCamera(ViewportEvent.ComputeCameraAngles event) {
        float left = left() * Minecraft.getInstance().options.screenEffectScale().get().floatValue(); // whoever has turned such things down is left in peace
        if (left > 0.01F) {
            float time = now();
            event.setPitch(event.getPitch() + left * 1.3F * Mth.sin(time * 2.9F));
            event.setYaw(event.getYaw() + left * 0.9F * Mth.sin(time * 2.3F + 1.0F));
            event.setRoll(event.getRoll() + left * 1.1F * Mth.sin(time * 2.6F + 2.0F));
        }
    }
}
