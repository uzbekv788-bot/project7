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
    private static int waited;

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
        if ("lines".equals(System.getenv("SELFTEST_ONLY"))) {
            lines(minecraft);
            return;
        }
        if ("list".equals(System.getenv("SELFTEST_ONLY"))) {
            list(minecraft);
            return;
        }
        if ("live".equals(System.getenv("SELFTEST_ONLY"))) {
            live(minecraft);
            return;
        }
        if ("lava".equals(System.getenv("SELFTEST_ONLY"))) {
            lava(minecraft);
            return;
        }
        if ("adventure".equals(System.getenv("SELFTEST_ONLY"))) {
            adventure(minecraft);
            return;
        }
        if ("marker".equals(System.getenv("SELFTEST_ONLY"))) {
            marker(minecraft);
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
            case 285 -> press(minecraft, 17);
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

    /** How he behaves beside a real player who stands about, ducks, walks, runs and hops. */
    private static void live(Minecraft minecraft) {
        net.minecraft.client.Options keys = minecraft.options;
        if (time == 60) {
            server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getGameRules().getRule(net.minecraft.world.level.GameRules.RULE_DOMOBSPAWNING).set(false, level.getServer());
                player.setGameMode(net.minecraft.world.level.GameType.SURVIVAL);
                player.teleportTo(level, player.getX(), player.getY(), player.getZ(), 0.0F, 8.0F);
                for (int i = 0; i < 2; i++) {
                    var cow = net.minecraft.world.entity.EntityType.COW.create(level);
                    cow.moveTo(player.getX() + 5 - i * 11, player.getY(), player.getZ() + 6);
                    level.addFreshEntity(cow);
                }
                Companions.hire(player, null);
            });
        }
        String act = time < 160 ? "" : time < 460 ? "stands" : time < 520 ? "ducks" : time < 580 ? "stands up" : time < 640 ? "ducks quickly" : time < 760 ? "walks" : time < 800 ? "stops"
                : time < 900 ? "runs" : time < 1000 ? "stops again" : time < 1060 ? "hops" : time < 1500 ? "stands for long" : "";
        keys.keyShift.setDown(act.equals("ducks") || act.equals("ducks quickly") && time % 10 < 5);
        keys.keyUp.setDown(act.equals("walks") || act.equals("runs"));
        keys.keySprint.setDown(act.equals("runs"));
        keys.keyJump.setDown(act.equals("hops") && time % 14 < 3);
        if (time == 1000) {
            keys.setCameraType(net.minecraft.client.CameraType.FIRST_PERSON);
        }
        if (!act.isEmpty() && time % 2 == 0) {
            int now = time;
            net.minecraft.client.multiplayer.ClientLevel world = minecraft.level;
            for (net.minecraft.world.entity.Entity entity : world.entitiesForRendering()) {
                if (entity instanceof CompanionEntity him) {
                    double dx = minecraft.player.getX() - him.getX();
                    double dz = minecraft.player.getZ() - him.getZ();
                    double toMe = Math.toDegrees(Math.atan2(dz, dx)) - 90.0D;
                    dev.naparnik.Naparnik.LOG.info("SELFTEST LIVE {} [{}] body {} head {} pitch {} off me {} pose {} away {} at {} {} {} swing {}", now, act, (int) him.yBodyRot, (int) him.yHeadRot, (int) him.getXRot(),
                            (int) Math.abs(net.minecraft.util.Mth.wrapDegrees(toMe - him.yHeadRot)), him.getPose(), String.format(java.util.Locale.ROOT, "%.1f", him.distanceTo(minecraft.player)),
                            String.format(java.util.Locale.ROOT, "%.2f", him.getX()), String.format(java.util.Locale.ROOT, "%.2f", him.getY()), String.format(java.util.Locale.ROOT, "%.2f", him.getZ()), him.swinging);
                }
            }
        }
        switch (time) {
            case 440 -> shot(minecraft, "live1_stands");
            case 505 -> shot(minecraft, "live2_ducks");
            case 640 -> keys.setCameraType(net.minecraft.client.CameraType.THIRD_PERSON_FRONT);
            case 700, 730, 850, 880 -> shot(minecraft, "live3_walk" + time);
            case 1510 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    /** A real player falls into the lava, first with him beside them, and then so that they die in there. */
    private static void lava(Minecraft minecraft) {
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getServer().setDifficulty(net.minecraft.world.Difficulty.NORMAL, true);
                level.getGameRules().getRule(net.minecraft.world.level.GameRules.RULE_DOMOBSPAWNING).set(false, level.getServer());
                player.setGameMode(net.minecraft.world.level.GameType.SURVIVAL);
                net.minecraft.core.BlockPos feet = player.blockPosition();
                for (net.minecraft.core.BlockPos pos : net.minecraft.core.BlockPos.betweenClosed(feet.offset(4, -3, -4), feet.offset(12, -1, 4))) {
                    level.setBlock(pos, net.minecraft.world.level.block.Blocks.LAVA.defaultBlockState(), 3);
                }
                lake = feet.offset(8, -2, 0);
                player.getInventory().add(new ItemStack(Items.DIAMOND_SWORD));
                player.getInventory().add(new ItemStack(Items.DIAMOND_PICKAXE));
                Companions.hire(player, null);
            });
            case 160 -> report(minecraft, "before");
            case 161, 400 -> server(minecraft, player -> player.teleportTo(player.serverLevel(), lake.getX() + 0.5D, lake.getY(), lake.getZ() + 0.5D, 90.0F, 0.0F));
            case 163, 166, 169, 173, 180, 200 -> report(minecraft, "in the lava " + (time - 161));
            case 172 -> shot(minecraft, "lava1_pulled_out");
            case 403 -> server(minecraft, player -> player.hurt(player.damageSources().genericKill(), 1000.0F));
            case 410 -> report(minecraft, "dead");
            case 440 -> minecraft.player.respawn();
            case 480, 520, 600, 700, 800, 900 -> report(minecraft, "back again " + (time - 440));
            case 901 -> shot(minecraft, "lava2_things_back");
            case 903 -> server(minecraft, player -> {
                player.getInventory().clearOrCountMatchingItems(stack -> stack.is(dev.naparnik.Naparnik.whistleItem.get()), -1, player.inventoryMenu.getCraftSlots());
            });
            case 905 -> report(minecraft, "whistle lost");
            case 907, 909 -> minecraft.player.connection.sendCommand("naparnik whistle");
            case 912 -> report(minecraft, "asked for a whistle twice");
            case 920 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    private static net.minecraft.core.BlockPos lake;

    private static void report(Minecraft minecraft, String when) {
        server(minecraft, player -> {
            CompanionEntity companion = Companions.loaded(player).get(0);
            dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT {}: health {} burning {} in lava {} at {} sword {} pickaxe {} whistles {} he is {} away, {}", when, player.getHealth(), player.isOnFire(), player.isInLava(), player.blockPosition().toShortString(),
                    player.getInventory().countItem(Items.DIAMOND_SWORD), player.getInventory().countItem(Items.DIAMOND_PICKAXE), player.getInventory().countItem(dev.naparnik.Naparnik.whistleItem.get()), (int) companion.distanceTo(player), companion.order());
        });
    }

    /** The page of the menu where the owner writes down what to bring. */
    private static void list(Minecraft minecraft) {
        switch (time) {
            case 60 -> server(minecraft, player -> {
                player.serverLevel().setDayTime(5000);
                player.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
            });
            case 100 -> server(minecraft, player -> Actions.perform(Companions.hire(player, null), player, Action.STAY));
            case 180 -> server(minecraft, player -> {
                Companions.loaded(player).get(0).storage().addItem(new ItemStack(Items.RAW_IRON, 9));
                Compat.openMenu(player, Companions.loaded(player).get(0));
            });
            case 220 -> shot(minecraft, "list1_menu");
            case 225 -> press(minecraft, "naparnik.button.list");
            case 235, 240, 245 -> pressPlus(minecraft, 0);
            case 250, 255 -> pressPlus(minecraft, 1);
            case 260 -> pressPlus(minecraft, 3);
            case 290 -> shot(minecraft, "list2_page");
            case 291 -> press(minecraft, "naparnik.button.nether");
            case 292, 294, 296, 298, 300, 302 -> pressPlus(minecraft, 1);
            case 293, 295, 297, 299 -> pressPlus(minecraft, 0);
            case 301, 303 -> pressPlus(minecraft, 2);
            case 304, 305, 306, 307, 308, 309, 310 -> pressPlus(minecraft, 3);
            case 312 -> shot(minecraft, "list2_nether");
            case 313 -> press(minecraft, "naparnik.button.overworld");
            case 315 -> press(minecraft, "naparnik.action.collect");
            case 330 -> {
                Companions.loaded(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)).stream().findFirst()
                        .ifPresent(c -> dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT order {} list {}", c.order(), c.wishes().write(null)));
                shot(minecraft, "list3_started");
            }
            case 345 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    private static void press(Minecraft minecraft, String key) {
        if (minecraft.screen != null) {
            for (GuiEventListener child : java.util.List.copyOf(minecraft.screen.children())) {
                if (child instanceof Button button && button.getMessage().getString().equals(net.minecraft.network.chat.Component.translatable(key).getString())) {
                    button.onPress();
                    return;
                }
            }
        }
        dev.naparnik.Naparnik.LOG.error("SELFTEST CLIENT no button {}", key);
    }

    private static void pressPlus(Minecraft minecraft, int row) {
        minecraft.screen.children().stream().filter(child -> child instanceof Button button && button.getMessage().getString().equals("+"))
                .skip(row).findFirst().ifPresent(child -> ((Button) child).onPress());
    }

    /** Does the client find and play every line? */
    private static void lines(Minecraft minecraft) {
        dev.naparnik.entity.Voice[] voices = dev.naparnik.entity.Voice.values();
        if (time == 60) {
            server(minecraft, player -> {
                player.serverLevel().setDayTime(5000);
                player.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
            });
        } else if (time == 100) {
            server(minecraft, player -> Actions.perform(Companions.hire(player, null), player, Action.STAY));
        } else if (time >= 200 && (time - 200) % 30 == 0 && (time - 200) / 30 < voices.length) {
            dev.naparnik.entity.Voice voice = voices[(time - 200) / 30];
            server(minecraft, player -> Companions.loaded(player).get(0).shoutNow(voice));
        } else if (time >= 200 && (time - 200) % 30 == 8 && (time - 200) / 30 < voices.length) {
            dev.naparnik.entity.Voice voice = voices[(time - 200) / 30];
            net.minecraft.client.sounds.WeighedSoundEvents event = minecraft.getSoundManager().getSoundEvent(Compat.id(voice.key));
            boolean file = event != null && minecraft.getResourceManager().getResource(event.getSound(minecraft.level.random).getPath()).isPresent();
            dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT sound {} file={} {}", voice, file, minecraft.getSoundManager().getDebugString());
            if (time % 90 == 28 || voice == dev.naparnik.entity.Voice.OUT_OF_ORDER) {
                shot(minecraft, "line_" + voice);
            }
        } else if (time == 220 + voices.length * 30) {
            dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
            minecraft.stop();
        }
    }

    /** The new page of the menu, and the key that points at an ore. */
    private static void adventure(Minecraft minecraft) {
        double x = 1003.5D;
        double z = -34.5D;
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
                player.teleportTo(level, x, level.getMinBuildHeight() + 4, z, 0.0F, -35.0F);
                net.minecraft.core.BlockPos ore = player.blockPosition().offset(0, 9, 11);
                for (net.minecraft.core.BlockPos pos : net.minecraft.core.BlockPos.betweenClosed(ore.offset(-4, 0, -3), ore.offset(4, 2, 4))) {
                    level.setBlock(pos, net.minecraft.world.level.block.Blocks.STONE.defaultBlockState(), 2);
                }
                level.setBlock(ore.offset(0, 0, -3), net.minecraft.world.level.block.Blocks.DIAMOND_ORE.defaultBlockState(), 2);
            });
            case 140 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.hire(player, null);
                companion.storage().addItem(new ItemStack(Items.IRON_PICKAXE));
                companion.storage().addItem(new ItemStack(Items.COBBLESTONE, 40));
                Compat.openMenu(player, companion);
            });
            case 180 -> shot(minecraft, "adv1_menu");
            case 185 -> press(minecraft, "naparnik.button.adventure");
            case 200 -> shot(minecraft, "adv2_page");
            case 205 -> press(minecraft, "naparnik.button.back");
            case 210 -> press(minecraft, "naparnik.button.build");
            case 225 -> shot(minecraft, "adv3_build");
            case 230 -> minecraft.player.closeContainer();
            case 240 -> {
                net.minecraft.world.phys.Vec3 eye = minecraft.player.getEyePosition();
                net.minecraft.world.phys.Vec3 way = new net.minecraft.world.phys.Vec3(x, minecraft.player.getY() + 9.5D, z + 8.0D).subtract(eye);
                minecraft.player.setYRot((float) Math.toDegrees(Math.atan2(-way.x, way.z)));
                minecraft.player.setXRot((float) -Math.toDegrees(Math.atan2(way.y, Math.sqrt(way.x * way.x + way.z * way.z))));
            }
            case 250 -> dev.naparnik.client.Pointer.point(minecraft);
            case 262 -> {
                Companions.loaded(minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0)).stream().findFirst()
                        .ifPresent(c -> dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT order after pointing {} {}", c.order(), c.busyWith()));
                shot(minecraft, "adv4_point");
            }
            case 330 -> shot(minecraft, "adv5_climb");
            case 600 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT diamonds {}", minecraft.getSingleplayerServer().getPlayerList().getPlayers().get(0).getInventory().countItem(Items.DIAMOND));
                shot(minecraft, "adv6_done");
            }
            case 615 -> {
                dev.naparnik.Naparnik.LOG.info("SELFTEST CLIENT done");
                minecraft.stop();
            }
            default -> {
            }
        }
    }

    /** Where is he? Behind a wall, behind the player's back, on the way home, right here. */
    private static void marker(Minecraft minecraft) {
        double x = 1003.5D;
        double z = -34.5D;
        if (time == 200 && waited++ < 1200 && (!minecraft.level.getBlockState(minecraft.player.blockPosition().offset(0, 1, 6)).is(net.minecraft.world.level.block.Blocks.DEEPSLATE)
                || java.util.stream.StreamSupport.stream(minecraft.level.entitiesForRendering().spliterator(), false).noneMatch(e -> e instanceof CompanionEntity c && c.isCalling()))) {
            time--; // the world is still on its way
            return;
        }
        switch (time) {
            case 60 -> server(minecraft, player -> {
                ServerLevel level = player.serverLevel();
                level.setDayTime(5000);
                level.getServer().setDifficulty(net.minecraft.world.Difficulty.PEACEFUL, true);
                player.teleportTo(level, x, level.getMinBuildHeight() + 4, z, 8.0F, 0.0F);
                for (net.minecraft.core.BlockPos pos : net.minecraft.core.BlockPos.betweenClosed(player.blockPosition().offset(-12, 0, 6), player.blockPosition().offset(12, 7, 7))) {
                    level.setBlock(pos, net.minecraft.world.level.block.Blocks.DEEPSLATE.defaultBlockState(), 2);
                }
            });
            case 140 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.hire(player, null);
                Actions.perform(companion, player, Action.STAY);
                companion.teleportTo(x, player.getY(), z + 19.0D);
                companion.shoutOnDemand();
            });
            case 200 -> shot(minecraft, "marker1_wall");
            case 205 -> minecraft.player.setYRot(100.0F);
            case 220 -> shot(minecraft, "marker2_side");
            case 225 -> minecraft.player.setYRot(180.0F);
            case 240 -> shot(minecraft, "marker3_behind");
            case 245 -> server(minecraft, player -> {
                CompanionEntity companion = Companions.loaded(player).get(0);
                companion.setHome(player.blockPosition().offset(-22, 0, -40));
                companion.teleportTo(x - 3.0D, player.getY(), z - 7.0D);
                player.teleportTo(player.serverLevel(), x, player.getY(), z, 165.0F, 0.0F);
                Actions.perform(companion, player, Action.LEAD_HOME);
            });
            case 262 -> shot(minecraft, "marker4_lead");
            case 300 -> {
                server(minecraft, player -> {
                    CompanionEntity companion = Companions.loaded(player).get(0);
                    Actions.perform(companion, player, Action.STAY);
                    companion.teleportTo(x + 1.0D, player.getY(), z - 3.5D);
                    companion.shoutOnDemand();
                });
                minecraft.player.setYRot(180.0F);
            }
            case 330 -> shot(minecraft, "marker5_near");
            case 380 -> shot(minecraft, "marker6_found");
            case 385 -> server(minecraft, player -> Compat.openMenu(player, Companions.loaded(player).get(0)));
            case 410 -> shot(minecraft, "marker7_menu");
            case 415 -> {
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
