package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.job.Blueprint;
import dev.naparnik.job.OreKind;
import dev.naparnik.job.OreList;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

import java.util.Locale;
import java.util.function.Predicate;

/** Carries out what the owner asked for. */
public final class Actions {
    private Actions() {
    }

    public static void perform(CompanionEntity companion, ServerPlayer player, Action action) {
        if (!companion.isOwner(player) || companion.isDowned()) {
            return;
        }
        companion.wakeUp();
        Direction ahead = player.getDirection();
        switch (action) {
            case FOLLOW -> order(companion, Order.FOLLOW, "follow");
            case STAY -> order(companion, Order.STAY, "stay");
            case CHOP -> order(companion, Order.CHOP, "chop");
            case FARM -> order(companion, Order.FARM, "farm");
            case HUNT -> order(companion, Order.HUNT, "hunt");
            case MINE -> {
                companion.startMining(player.getDirection(), Integer.MIN_VALUE);
                companion.say("mine", 0);
                companion.wit().answer(Voice.POINT_TAKEN);
            }
            case DIAMONDS -> fetch(companion, player, OreKind.DIAMOND, 5);
            case GOLD -> fetch(companion, player, OreKind.GOLD, 16);
            case IRON -> fetch(companion, player, OreKind.IRON, 32);
            case COAL -> fetch(companion, player, OreKind.COAL, 32);
            case PROSPECT -> {
                companion.startProspecting(ahead);
                companion.say("prospect", 0);
                companion.wit().answer(Voice.GREAT_TIME);
            }
            case COLLECT -> collect(companion, player);
            case CLEAR_LIST -> {
                if (companion.errand() == companion.wishes()) {
                    companion.setOrder(Order.FOLLOW);
                }
                companion.wishes().clear();
                companion.syncOreList();
                companion.wit().answer(Voice.WHY_NOT);
            }
            case PHRASE -> companion.wit().recite();
            case BUILD_HOUSE -> build(companion, player, Blueprint.Type.HOUSE, 3, ahead);
            case BUILD_TOWER -> build(companion, player, Blueprint.Type.TOWER, 3, ahead);
            case BUILD_BRIDGE -> build(companion, player, Blueprint.Type.BRIDGE, 1, ahead);
            case BUILD_WALL -> build(companion, player, Blueprint.Type.WALL, 3, ahead);
            case SET_HOME -> {
                companion.setHome(player.blockPosition());
                companion.say("home_set", 0);
                companion.wit().answer(Voice.POINT_TAKEN);
                Companions.track(companion);
            }
            case DEPOSIT -> {
                if (companion.homeHere() == null) {
                    companion.say("no_home", 0);
                    companion.wit().answer(Voice.MAYBE_NOT);
                } else {
                    companion.goDeposit();
                    companion.wit().answer(Voice.POINT_TAKEN);
                }
            }
            case LEAD_HOME -> leadHome(companion, player);
            case GIVE_ALL -> hand(companion, player, stack -> !ItemSense.isPersonal(stack, companion), Integer.MAX_VALUE);
            case CALL -> Companions.callAll(player);
            case STANCE -> {
                companion.setStance(companion.stance().next());
                companion.say("stance_" + companion.stance().name().toLowerCase(Locale.ROOT), 0);
                companion.wit().answer(Voice.POINT_TAKEN);
            }
            case PICKUP -> {
                companion.setPicksUpItems(!companion.picksUpItems());
                companion.wit().answer(Voice.POINT_TAKEN);
            }
            case TORCHES -> {
                companion.setPlacesTorches(!companion.placesTorches());
                companion.wit().answer(Voice.POINT_TAKEN);
            }
            case SHOUT -> {
                companion.wit().answer(Voice.POINT_TAKEN); // his last word, if he is told to be quiet
                companion.setShouts(!companion.shouts());
                companion.say(companion.shouts() ? "shout_on" : "shout_off", 0);
                if (companion.shouts()) {
                    companion.shoutOnDemand(); // so that the owner hears what they have switched on
                }
            }
            case SKIN -> companion.changeSkin((companion.skin() + 1) % CompanionEntity.SKINS);
            case STATUS -> {
                companion.wit().answer(Voice.NO_PROBLEM);
                status(companion);
            }
        }
    }

    private static void order(CompanionEntity companion, Order order, String phrase) {
        companion.setOrder(order);
        companion.say(phrase, 0);
        companion.wit().answer(switch (order) {
            case FOLLOW -> Voice.NO_PROBLEM;
            case STAY -> Voice.OKAY_BYE;
            case HUNT -> Voice.GREAT_TIME;
            default -> Voice.POINT_TAKEN;
        });
    }

    private static void leadHome(CompanionEntity companion, ServerPlayer player) {
        if (!companion.hasHome()) {
            companion.say("no_home", 0);
            companion.wit().answer(Voice.MAYBE_NOT);
            return;
        }
        if (companion.homeHere() != null && companion.homeHere().closerThan(player.blockPosition(), 8.0D)) {
            companion.say("home_here", 0);
            companion.wit().answer(Voice.MAYBE_NOT);
            return;
        }
        order(companion, Order.LEAD, "lead");
    }

    /** Off for one kind of ore, again and again until he gets another order. */
    private static void fetch(CompanionEntity companion, ServerPlayer player, OreKind kind, int amount) {
        if (companion.level().dimension() != Level.OVERWORLD) {
            companion.startProspecting(player.getDirection());
        } else {
            companion.startErrand(player.getDirection(), OreList.endless(kind, amount));
        }
        companion.say("fetch", 0, Component.translatable(kind.key()));
        companion.wit().answer(Voice.GREAT_TIME);
    }

    /** Off for everything on the list. He does not come back before he has got it all. */
    public static void collect(CompanionEntity companion, ServerPlayer player) {
        OreList list = companion.wishes();
        boolean here = companion.level().dimension() == Level.OVERWORLD;
        if (list.isEmpty() || !here) {
            companion.say(here ? "list_empty" : "list_elsewhere", 0);
            companion.wit().answer(Voice.MAYBE_NOT);
            return;
        }
        if (list.isDone()) {
            list.restart();
        }
        companion.startErrand(player.getDirection(), list);
        companion.say("list_go", 0, list.describe());
        companion.wit().answer(Voice.COME_ON);
    }

    /** Buttons of the list: one more or one less of an ore. Their numbers come after those of all actions. */
    public static final int LIST_BUTTONS = 64;

    static void changeList(CompanionEntity companion, ServerPlayer player, int button) {
        OreKind kind = OreKind.byId(button / 4);
        if (kind != null && companion.isOwner(player)) {
            int step = kind.step * (button % 4 < 2 ? 1 : 8);
            companion.wishes().want(kind, companion.wishes().wanted(kind) + (button % 2 == 0 ? step : -step));
            companion.syncOreList();
        }
    }

    private static void build(CompanionEntity companion, ServerPlayer player, Blueprint.Type type, int distance, Direction ahead) {
        BlockPos origin = player.blockPosition().relative(ahead, distance);
        Blueprint blueprint = new Blueprint(type, origin, ahead);
        companion.startBuilding(blueprint);
        companion.say("build", 0, Component.translatable(blueprint.key()));
        companion.wit().answer(Voice.POINT_TAKEN);
    }

    /** Hands matching items to the player. */
    public static void hand(CompanionEntity companion, ServerPlayer player, Predicate<ItemStack> filter, int limit) {
        int given = 0;
        for (int i = 0; i < companion.storage().getContainerSize() && given < limit; i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                ItemStack part = companion.storage().removeItem(i, limit - given);
                given += part.getCount();
                companion.countDelivery(part);
                Companions.give(player, part);
            }
        }
        companion.say(given > 0 ? "take_it" : "nothing", 0);
        companion.wit().answer(given > 0 ? Voice.POINT_TAKEN : Voice.MAYBE_NOT);
    }

    /** The owner used up a stack while building: pass them the same block. */
    public static void restock(CompanionEntity companion, ServerPlayer player, Item item) {
        if (companion.distanceToSqr(player) > 256.0D || !player.getMainHandItem().isEmpty()) {
            return;
        }
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.is(item)) {
                player.getInventory().setItem(player.getInventory().selected, companion.storage().removeItemNoUpdate(i));
                companion.storage().setChanged();
                companion.say("restock", 200);
                return;
            }
        }
    }

    private static void status(CompanionEntity companion) {
        companion.say("status", 0, Component.translatable(companion.order().key()), (int) companion.getHealth(),
                (int) companion.getMaxHealth(), companion.companionLevel(), companion.where(companion.blockPosition()));
    }
}
