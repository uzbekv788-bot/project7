package dev.naparnik.platform;

import com.mojang.blaze3d.platform.InputConstants;
import dev.naparnik.Naparnik;
import dev.naparnik.client.CompanionRenderer;
import dev.naparnik.client.CompanionScreen;
import dev.naparnik.client.Marker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.InputEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.RegisterMenuScreensEvent;
import net.neoforged.neoforge.client.event.RenderGuiEvent;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;

@EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT, bus = EventBusSubscriber.Bus.MOD)
public final class NaparnikClient {
    private static final KeyMapping MENU = new KeyMapping("key.naparnik.menu", InputConstants.KEY_K, "key.categories.naparnik");
    private static final KeyMapping CALL = new KeyMapping("key.naparnik.call", InputConstants.KEY_N, "key.categories.naparnik");
    private static final KeyMapping POINT = new KeyMapping("key.naparnik.point", InputConstants.KEY_X, "key.categories.naparnik");

    private NaparnikClient() {
    }

    @SubscribeEvent
    public static void onScreens(RegisterMenuScreensEvent event) {
        event.register(Naparnik.menuType.get(), CompanionScreen::new);
    }

    @SubscribeEvent
    public static void onRenderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerEntityRenderer(Naparnik.companionType.get(), CompanionRenderer::new);
    }

    @SubscribeEvent
    public static void onKeys(RegisterKeyMappingsEvent event) {
        event.register(MENU);
        event.register(CALL);
        event.register(POINT);
    }

    @EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT)
    public static final class Keys {
        private Keys() {
        }

        @SubscribeEvent
        public static void onTick(ClientTickEvent.Post event) {
            Marker.onTick();
        }

        @SubscribeEvent
        public static void onWorld(RenderLevelStageEvent event) {
            if (event.getStage() == RenderLevelStageEvent.Stage.AFTER_SKY) {
                Marker.onWorldDrawn(event.getProjectionMatrix());
            }
        }

        @SubscribeEvent
        public static void onHud(RenderGuiEvent.Post event) {
            Marker.draw(event.getGuiGraphics(), event.getPartialTick().getGameTimeDeltaPartialTick(false));
        }

        @SubscribeEvent
        public static void onKey(InputEvent.Key event) {
            Minecraft minecraft = Minecraft.getInstance();
            if (minecraft.player == null || minecraft.screen != null) {
                return;
            }
            while (MENU.consumeClick()) {
                minecraft.player.connection.sendCommand("naparnik menu");
            }
            while (CALL.consumeClick()) {
                minecraft.player.connection.sendCommand("naparnik call");
            }
            while (POINT.consumeClick()) {
                dev.naparnik.client.Pointer.point(minecraft);
            }
        }
    }
}
