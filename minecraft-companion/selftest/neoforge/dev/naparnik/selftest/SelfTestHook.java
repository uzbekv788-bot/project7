package dev.naparnik.selftest;

import com.mojang.authlib.GameProfile;
import dev.naparnik.Naparnik;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.common.util.FakePlayer;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.registries.RegisterEvent;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

@EventBusSubscriber(modid = Naparnik.MOD_ID)
public final class SelfTestHook {
    @SubscribeEvent
    public static void onTick(ServerTickEvent.Post event) {
        if (event.getServer().isDedicatedServer()) {
            SelfTest.playerFactory = (level, name) -> {
                ServerPlayer player = new FakePlayer(level, new GameProfile(UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8)), name)) {
                    @Override
                    public void sendSystemMessage(net.minecraft.network.chat.Component message, boolean overlay) {
                        SelfTest.heard(this, message);
                    }

                    @Override
                    public void sendSystemMessage(net.minecraft.network.chat.Component message) {
                        SelfTest.heard(this, message);
                    }
                };
                level.addNewPlayer(player);
                return player;
            };
            AdventureTest.fireResistancePotion = () -> net.minecraft.world.item.alchemy.PotionContents.createItemStack(net.minecraft.world.item.Items.SPLASH_POTION, net.minecraft.world.item.alchemy.Potions.FIRE_RESISTANCE);
            SelfTest.thrower = (item, player) -> item.setThrower(player);
            SelfTest.tick(event.getServer());
        }
    }

    @EventBusSubscriber(modid = Naparnik.MOD_ID, bus = EventBusSubscriber.Bus.MOD)
    public static final class Registration {
        @SubscribeEvent
        public static void onRegister(RegisterEvent event) {
            event.register(Registries.ITEM, helper -> GunRange.register(helper::register));
        }
    }
}
