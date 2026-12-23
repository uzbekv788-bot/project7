package dev.naparnik.selftest;

import dev.naparnik.Naparnik;
import net.minecraft.client.Minecraft;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.ClientTickEvent;

@EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT)
public final class ClientShowHook {
    @SubscribeEvent
    public static void onTick(ClientTickEvent.Post event) {
        ClientShow.tick(Minecraft.getInstance());
    }
}
