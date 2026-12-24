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
            AdventureTest.fireResistancePotion = () -> net.minecraft.world.item.alchemy.PotionUtils.setPotion(new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.SPLASH_POTION), net.minecraft.world.item.alchemy.Potions.FIRE_RESISTANCE);
            SelfTest.thrower = (item, player) -> item.setThrower(player.getUUID());
            SelfTest.tick(event.getServer());
            if (System.getenv("FAST_TICKS") != null) {
                hurry(event.getServer());
            }
        }
    }

    /** There is no "tick sprint" in 1.20.1: tells the server that the next tick is due already. */
    private static void hurry(net.minecraft.server.MinecraftServer server) {
        try {
            net.minecraftforge.fml.util.ObfuscationReflectionHelper.findField(net.minecraft.server.MinecraftServer.class, "f_129726_").setLong(server, net.minecraft.Util.getMillis() - 50L);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    @Mod.EventBusSubscriber(modid = Naparnik.MOD_ID, bus = Mod.EventBusSubscriber.Bus.MOD)
    public static final class Registration {
        @SubscribeEvent
        public static void onRegister(RegisterEvent event) {
            event.register(Registries.ITEM, helper -> GunRange.register(helper::register));
        }
    }
}
