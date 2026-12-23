package dev.naparnik.selftest;

import com.mojang.authlib.GameProfile;
import dev.naparnik.Naparnik;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerPlayer;
import net.minecraftforge.common.util.FakePlayer;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.registries.RegisterEvent;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Mod.EventBusSubscriber(modid = Naparnik.MOD_ID)
public final class SelfTestHook {
    @SubscribeEvent
    public static void onTick(TickEvent.ServerTickEvent event) {
        if (event.phase == TickEvent.Phase.END && event.getServer().isDedicatedServer()) {
            SelfTest.playerFactory = (level, name) -> {
                ServerPlayer player = new FakePlayer(level, new GameProfile(UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8)), name));
                level.addNewPlayer(player);
                return player;
            };
            SelfTest.tick(event.getServer());
        }
    }

    @Mod.EventBusSubscriber(modid = Naparnik.MOD_ID, bus = Mod.EventBusSubscriber.Bus.MOD)
    public static final class Registration {
        @SubscribeEvent
        public static void onRegister(RegisterEvent event) {
            event.register(Registries.ITEM, helper -> {
                FakeGunItem gun = new FakeGunItem();
                FakeAmmoItem ammo = new FakeAmmoItem();
                helper.register(dev.naparnik.platform.Compat.id("test_gun"), gun);
                helper.register(dev.naparnik.platform.Compat.id("test_ammo"), ammo);
                SelfTest.gun = () -> gun;
                SelfTest.ammo = () -> ammo;
            });
        }
    }
}
