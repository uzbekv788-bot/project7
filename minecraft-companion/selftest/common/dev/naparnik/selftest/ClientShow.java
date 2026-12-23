package dev.naparnik.selftest;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.platform.Compat;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.util.function.Consumer;

/** Opens a world made by {@link SelfTest} in a real client and takes screenshots of the results. Dev only. */
public final class ClientShow {
    private static int time;

    private ClientShow() {
    }

    public static void tick(Minecraft minecraft) {
        if (minecraft.player == null || minecraft.getSingleplayerServer() == null) {
            return;
        }
        time++;
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                player.teleportTo(level, 1634.5D, level.getMinBuildHeight() + 5, -9.5D, -22.0F, 2.0F);
            });
            case 140 -> server(minecraft, player -> {
                for (int i = 0; i < 3; i++) {
                    CompanionEntity companion = Companions.hire(player, null);
                    if (companion != null) {
                        Actions.perform(companion, player, Action.STAY);
                        companion.teleportTo(player.getX() - 1.2D + i * 1.9D, player.getY(), player.getZ() + 4.0D);
                        if (i == 2) {
                            companion.storage().addItem(new ItemStack(Items.IRON_CHESTPLATE));
                            companion.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(Items.IRON_PICKAXE));
                        }
                        companion.storage().addItem(new ItemStack(Items.DIAMOND, 5));
                        companion.storage().addItem(new ItemStack(Items.RAW_IRON, 23));
                    }
                }
            });
            case 230 -> shot(minecraft, "squad");
            case 240 -> server(minecraft, player -> Compat.openMenu(player, Companions.loaded(player).get(0)));
            case 280 -> shot(minecraft, "menu");
            case 285 -> press(minecraft, 11);
            case 310 -> shot(minecraft, "menu_build");
            case 315 -> press(minecraft, 5); // tower, bridge or wall: the order must reach the server
            case 345 -> {
                Companions.loaded(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)).stream().findFirst()
                        .ifPresent(c -> dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT order after click: {} {}", c.order(), c.blueprint()));
                minecraft.player.closeContainer();
            }
            case 350 -> server(minecraft, player -> player.teleportTo(player.serverLevel(), 1808.5D, player.serverLevel().getMinBuildHeight() + 9, -9.5D, 30.0F, 5.0F));
            case 430 -> shot(minecraft, "tower");
            case 450 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    private static void press(Minecraft minecraft, int index) {
        int seen = 0;
        if (minecraft.screen != null) {
            for (GuiEventListener widget : minecraft.screen.children()) {
                if (widget instanceof Button button && seen++ == index) {
                    dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT press {}", button.getMessage().getString());
                    button.onPress();
                    return;
                }
            }
        }
    }

    private static void server(Minecraft minecraft, Consumer<ServerPlayer> work) {
        minecraft.getSingleplayerServer().execute(() -> work.accept(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)));
    }

    private static void shot(Minecraft minecraft, String name) {
        Screenshot.grab(minecraft.gameDirectory, name + ".png", minecraft.getMainRenderTarget(), message -> { });
    }
}
