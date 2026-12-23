package dev.naparnik.selftest;

import dev.naparnik.Naparnik;
import net.minecraft.client.Minecraft;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

@Mod.EventBusSubscriber(modid = Naparnik.MOD_ID, value = Dist.CLIENT)
public final class ClientShowHook {
    @SubscribeEvent
    public static void onTick(TickEvent.ClientTickEvent event) {
        if (event.phase == TickEvent.Phase.END) {
            ClientShow.tick(Minecraft.getInstance());
        }
    }
}
