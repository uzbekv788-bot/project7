package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.job.Blueprint;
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
            case MINE -> mine(companion, player, Integer.MIN_VALUE);
            // Depths where the ore is most common in the Overworld.
            case DIAMONDS -> mine(companion, player, -54);
            case GOLD -> mine(companion, player, -16);
            case IRON -> mine(companion, player, 16);
            case COAL -> mine(companion, player, 45);
            case PROSPECT -> {
                companion.startProspecting(ahead);
                companion.say("prospect", 0);
                companion.wit().say(Voice.POINT_TAKEN);
            }
            case PHRASE -> companion.wit().recite();
            case BUILD_HOUSE -> build(companion, player, Blueprint.Type.HOUSE, 3, ahead);
            case BUILD_TOWER -> build(companion, player, Blueprint.Type.TOWER, 3, ahead);
            case BUILD_BRIDGE -> build(companion, player, Blueprint.Type.BRIDGE, 1, ahead);
            case BUILD_WALL -> build(companion, player, Blueprint.Type.WALL, 3, ahead);
            case SET_HOME -> {
                companion.setHome(player.blockPosition());
                companion.say("home_set", 0);
                companion.wit().say(Voice.POINT_TAKEN);
                Companions.track(companion);
            }
            case DEPOSIT -> {
                if (companion.homeHere() == null) {
                    companion.say("no_home", 0);
                    companion.wit().say(Voice.NO_YOU_CANT);
                } else {
                    companion.goDeposit();
                    companion.wit().say(Voice.POINT_TAKEN);
                }
            }
            case LEAD_HOME -> leadHome(companion, player);
            case GIVE_ALL -> hand(companion, player, stack -> !ItemSense.isPersonal(stack, companion), Integer.MAX_VALUE);
            case CALL -> Companions.callAll(player);
            case STANCE -> {
                companion.setStance(companion.stance().next());
                companion.say("stance_" + companion.stance().name().toLowerCase(Locale.ROOT), 0);
                companion.wit().say(Voice.POINT_TAKEN);
            }
            case PICKUP -> {
                companion.setPicksUpItems(!companion.picksUpItems());
                companion.wit().say(Voice.POINT_TAKEN);
            }
            case TORCHES -> {
                companion.setPlacesTorches(!companion.placesTorches());
                companion.wit().say(Voice.POINT_TAKEN);
            }
            case SHOUT -> {
                companion.wit().say(Voice.POINT_TAKEN); // his last word, if he is told to be quiet
                companion.setShouts(!companion.shouts());
                companion.say(companion.shouts() ? "shout_on" : "shout_off", 0);
                if (companion.shouts()) {
                    companion.shoutOnDemand(); // so that the owner hears what they have switched on
                }
            }
            case SKIN -> companion.changeSkin((companion.skin() + 1) % CompanionEntity.SKINS);
            case STATUS -> {
                companion.wit().say(Voice.OKAY_WELL);
                status(companion);
            }
        }
    }

    private static void order(CompanionEntity companion, Order order, String phrase) {
        companion.setOrder(order);
        companion.say(phrase, 0);
        if (order == Order.STAY) {
            companion.wit().say(Voice.OKAY_WELL);
        } else {
            companion.wit().say(Voice.POINT_TAKEN);
        }
    }

    private static void leadHome(CompanionEntity companion, ServerPlayer player) {
        if (!companion.hasHome()) {
            companion.say("no_home", 0);
            companion.wit().say(Voice.NO_YOU_CANT);
            return;
        }
        if (companion.homeHere() != null && companion.homeHere().closerThan(player.blockPosition(), 8.0D)) {
            companion.say("home_here", 0);
            companion.wit().say(Voice.OKAY_WELL);
            return;
        }
        order(companion, Order.LEAD, "lead");
    }

    private static void mine(CompanionEntity companion, ServerPlayer player, int depth) {
        int target = companion.level().dimension() == Level.OVERWORLD ? depth : Integer.MIN_VALUE;
        companion.startMining(player.getDirection(), target);
        companion.say("mine", 0);
        companion.wit().say(Voice.POINT_TAKEN);
    }

    private static void build(CompanionEntity companion, ServerPlayer player, Blueprint.Type type, int distance, Direction ahead) {
        BlockPos origin = player.blockPosition().relative(ahead, distance);
        Blueprint blueprint = new Blueprint(type, origin, ahead);
        companion.startBuilding(blueprint);
        companion.say("build", 0, Component.translatable(blueprint.key()));
        companion.wit().say(Voice.POINT_TAKEN);
    }

    /** Hands matching items to the player. */
    public static void hand(CompanionEntity companion, ServerPlayer player, Predicate<ItemStack> filter, int limit) {
        int given = 0;
        for (int i = 0; i < companion.storage().getContainerSize() && given < limit; i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && filter.test(stack)) {
                ItemStack part = companion.storage().removeItem(i, limit - given);
                given += part.getCount();
                Companions.give(player, part);
            }
        }
        companion.say(given > 0 ? "take_it" : "nothing", 0);
        companion.wit().say(given > 0 ? Voice.POINT_TAKEN : Voice.NO_YOU_CANT);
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
