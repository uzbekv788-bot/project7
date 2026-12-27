package dev.kratos.client;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.sound.PlaySoundSourceEvent;
import net.minecraftforge.client.event.sound.SoundEvent;
import net.minecraftforge.client.event.sound.PlayStreamingSourceEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.WeakHashMap;

/** His mouth goes with his voice: how wide it is open is written down for every recording, twenty times a second (tools/make_voice.py). */
@Mod.EventBusSubscriber(modid = KratosMod.ID, value = Dist.CLIENT)
final class Lips {
    private static final Map<String, String> OPEN = read();
    private static final Map<KratosEntity, Line> SPEAKING = new WeakHashMap<>();

    /** What he is saying, and since when. */
    private record Line(String open, float from) {
    }

    private Lips() {
    }

    private static Map<String, String> read() {
        Map<String, String> open = new HashMap<>();
        try (InputStream file = Lips.class.getResourceAsStream("/assets/kratos/lips.json")) {
            if (file != null) { // it lies with the recordings, and like them it may be missing
                JsonObject all = JsonParser.parseReader(new InputStreamReader(file, StandardCharsets.UTF_8)).getAsJsonObject();
                all.entrySet().forEach(line -> open.put(line.getKey(), line.getValue().getAsString()));
            }
        } catch (IOException e) {
            KratosMod.LOG.warn("he will speak with his mouth shut", e);
        }
        return open;
    }

    @SubscribeEvent
    public static void onSound(PlaySoundSourceEvent event) {
        heard(event);
    }

    @SubscribeEvent
    public static void onStream(PlayStreamingSourceEvent event) {
        heard(event);
    }

    /** One hears it from this moment on. That is told on the thread of the sounds. */
    private static void heard(SoundEvent.SoundSourceEvent event) {
        SoundInstance sound = event.getSound();
        if (!sound.getLocation().getNamespace().equals(KratosMod.ID)) {
            return;
        }
        String open = OPEN.get(sound.getSound().getPath().getPath());
        if (open != null) {
            Vec3 at = new Vec3(sound.getX(), sound.getY(), sound.getZ());
            Minecraft.getInstance().execute(() -> begin(at, open));
        }
    }

    static void begin(Vec3 at, String open) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.level == null) {
            return;
        }
        KratosEntity nearest = null;
        for (KratosEntity kratos : minecraft.level.getEntitiesOfClass(KratosEntity.class, new AABB(at, at).inflate(4.0D))) {
            if (nearest == null || kratos.distanceToSqr(at) < nearest.distanceToSqr(at)) {
                nearest = kratos;
            }
        }
        if (nearest != null) {
            SPEAKING.put(nearest, new Line(open, nearest.tickCount + minecraft.getFrameTime()));
        }
    }

    static boolean speaks(KratosEntity kratos) {
        return SPEAKING.containsKey(kratos);
    }

    /** For a voice that does not come from where he is: he has begun with it so many ticks ago. */
    static void say(KratosEntity kratos, String recording, int ago) {
        String open = OPEN.get(recording);
        if (open != null) {
            SPEAKING.put(kratos, new Line(open, kratos.tickCount - ago));
        }
    }

    /** How wide his mouth is open at this moment, from 0 to 1. */
    static float open(KratosEntity kratos, float now) {
        Line line = SPEAKING.get(kratos);
        if (line == null) {
            return 0.0F;
        }
        float time = now - line.from;
        if (time < -1.0F || time > line.open.length() + 2.0F) {
            SPEAKING.remove(kratos);
            return 0.0F;
        }
        int i = Mth.floor(time);
        float part = time - i;
        // Between four moments, so that it glides.
        float a = level(line.open, i - 1), b = level(line.open, i), c = level(line.open, i + 1), d = level(line.open, i + 2);
        float open = 0.5F * (2.0F * b + (c - a) * part + (2.0F * a - 5.0F * b + 4.0F * c - d) * part * part + (3.0F * b - a - 3.0F * c + d) * part * part * part);
        return Mth.clamp(open, 0.0F, 1.0F);
    }

    private static float level(String open, int i) {
        return i < 0 || i >= open.length() ? 0.0F : (open.charAt(i) - '0') / 9.0F;
    }
}
