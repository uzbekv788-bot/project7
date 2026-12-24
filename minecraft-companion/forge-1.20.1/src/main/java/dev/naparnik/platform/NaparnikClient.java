package dev.naparnik.platform;

import com.mojang.blaze3d.platform.InputConstants;
import dev.naparnik.Naparnik;
import dev.naparnik.client.CompanionRenderer;
import dev.naparnik.client.CompanionScreen;
import dev.naparnik.client.Marker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.MenuScreens;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.EntityRenderersEvent;
import net.minecraftforge.client.event.InputEvent;
import net.minecraftforge.client.event.RegisterKeyMappingsEvent;
import net.minecraftforge.client.event.RenderGuiEvent;
import net.minecraftforge.client.event.RenderLevelStageEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent;

@Mod.EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT, bus = Mod.EventBusSubscriber.Bus.MOD)
public final class NaparnikClient {
    private static final KeyMapping MENU = new KeyMapping("key.naparnik.menu", InputConstants.KEY_K, "key.categories.naparnik");
    private static final KeyMapping CALL = new KeyMapping("key.naparnik.call", InputConstants.KEY_N, "key.categories.naparnik");
    private static final KeyMapping POINT = new KeyMapping("key.naparnik.point", InputConstants.KEY_X, "key.categories.naparnik");

    private NaparnikClient() {
    }

    @SubscribeEvent
    public static void onSetup(FMLClientSetupEvent event) {
        event.enqueueWork(() -> MenuScreens.register(Naparnik.menuType.get(), CompanionScreen::new));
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

    @Mod.EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT)
    public static final class Keys {
        private Keys() {
        }

        @SubscribeEvent
        public static void onTick(TickEvent.ClientTickEvent event) {
            if (event.phase == TickEvent.Phase.END) {
                Marker.onTick();
            }
        }

        @SubscribeEvent
        public static void onWorld(RenderLevelStageEvent event) {
            if (event.getStage() == RenderLevelStageEvent.Stage.AFTER_SKY) {
                Marker.onWorldDrawn(event.getProjectionMatrix());
            }
        }

        @SubscribeEvent
        public static void onHud(RenderGuiEvent.Post event) {
            Marker.draw(event.getGuiGraphics(), event.getPartialTick());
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
