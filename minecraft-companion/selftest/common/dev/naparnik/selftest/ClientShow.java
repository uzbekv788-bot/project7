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
        if ("move".equals(System.getenv("SELFTEST_ONLY"))) {
            swim(minecraft);
            return;
        }
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
                player.teleportTo(level, 1634.5D, level.getMinBuildHeight() + 5, -9.5D, -22.0F, 2.0F);
            });
            case 140 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.hire(player, null);
                Actions.perform(companion, player, Action.STAY);
                companion.teleportTo(player.getX() + 1.0D, player.getY(), player.getZ() + 3.0D);
                companion.storage().addItem(new ItemStack(Items.IRON_CHESTPLATE));
                companion.setItemSlot(EquipmentSlot.MAINHAND, GunRange.gun("ak47"));
                companion.storage().addItem(GunRange.ammo("ak47"));
                companion.storage().addItem(new ItemStack(Items.RAW_IRON, 23));
            });
            case 230 -> shot(minecraft, "squad");
            case 240 -> server(minecraft, player -> Compat.openMenu(player, Companions.loaded(player).get(0)));
            case 280 -> shot(minecraft, "menu");
            case 285 -> press(minecraft, 12);
            case 310 -> shot(minecraft, "menu_build");
            case 315 -> press(minecraft, 6); // tower, bridge or wall: the order must reach the server
            case 345 -> {
                Companions.loaded(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)).stream().findFirst()
                        .ifPresent(c -> dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT order after click: {} {}", c.order(), c.blueprint()));
                minecraft.player.closeContainer();
            }
            case 350 -> server(minecraft, player -> player.teleportTo(player.serverLevel(), 1808.5D, player.serverLevel().getMinBuildHeight() + 9, -9.5D, 30.0F, 5.0F));
            case 430 -> shot(minecraft, "tower");
            // The diamond arena of the self-test: he must shout and glow.
            case 440 -> server(minecraft, player -> {
                double x = arena("lisbon", 0.5D);
                player.teleportTo(player.serverLevel(), x, player.serverLevel().getMinBuildHeight() + 4, 0.5D, -10.0F, 5.0F);
                Companions.callAll(player);
                CompanionEntity companion = Companions.loaded(player).get(0);
                companion.teleportTo(x + 0.5D, player.getY(), 4.5D);
                Actions.perform(companion, player, Action.FOLLOW);
            });
            case 480, 500, 520 -> shot(minecraft, "call" + time);
            case 640 -> server(minecraft, player -> {
                double x = arena("camper", 2.5D);
                player.teleportTo(player.serverLevel(), x, player.serverLevel().getMinBuildHeight() + 4, 3.5D, -60.0F, 25.0F);
                player.serverLevel().setDayTime(14000);
            });
            case 700 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.loaded(player).get(0);
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT sleep: {}", player.startSleepInBed(net.minecraft.core.BlockPos.containing(arena("camper", 4.5D), player.getY(), 5.5D)).left().map(Object::toString).orElse("ok"));
            });
            case 760 -> {
                minecraft.setScreen(null);
                minecraft.options.setCameraType(net.minecraft.client.CameraType.THIRD_PERSON_BACK);
            }
            case 770 -> shot(minecraft, "sleep");
            case 900 -> {
                minecraft.options.setCameraType(net.minecraft.client.CameraType.FIRST_PERSON);
                CompanionEntity companion = Companions.loaded(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)).get(0);
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT morning: time={} napping={} pose={} bed={}", companion.level().getDayTime() % 24000,
                        companion.isNapping(), companion.getPose(), companion.hands().count(stack -> stack.is(Items.RED_BED)));
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    /** The lake of the self-test: he swims to the player, then waits in the water beside them. */
    private static void swim(Minecraft minecraft) {
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
                player.teleportTo(level, 1003.5D, level.getMinBuildHeight() + 12.2D, 5.5D, 25.0F, 30.0F);
            });
            case 140 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.hire(player, null);
                companion.teleportTo(999.5D, player.getY() - 1.5D, 24.5D);
            });
            case 160, 170, 180, 190, 200, 210, 220, 240 -> {
                shot(minecraft, "swim" + time);
                server(minecraft, player -> dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT swim {} {}", player.server.getTickCount(),
                        Companions.loaded(player).get(0).position()));
            }
            case 270 -> server(minecraft, player -> {
                player.teleportTo(player.serverLevel(), 1003.5D, player.getY() - 1.5D, 10.5D, 0.0F, 0.0F);
                Companions.loaded(player).get(0).teleportTo(1002.5D, player.getY(), 13.5D);
            });
            case 310 -> shot(minecraft, "tread");
            case 320 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    /** Arena positions follow from the order of the cases in SelfTest. */
    private static double arena(String name, double offset) {
        // The world may come from a run with another set of guns.
        String arenas = System.getenv("GUN_ARENAS");
        int guns = arenas == null ? GunRange.GUNS.size() : Integer.parseInt(arenas);
        int slot = name.equals("lisbon") ? 15 + guns : 18 + guns;
        return 1000 + slot * 160 + offset;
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
