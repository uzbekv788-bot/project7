package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.job.Blueprint;
import dev.naparnik.job.OreKind;
import dev.naparnik.job.OreList;
import dev.naparnik.job.ProspectJob;
import net.minecraft.core.BlockPos;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.sounds.SoundSource;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.core.particles.ParticleTypes;
import dev.naparnik.job.Place;
import dev.naparnik.job.RaidJob;
import dev.naparnik.job.FetchJob;
import dev.naparnik.Knowledge;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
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
                companion.wit().answer(companion.wit().turn(Voice.POINT_TAKEN, Voice.TAKE_IT_FROM_HERE));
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
            case NEXT_STEP -> {
                companion.tell("next_" + Knowledge.nextStep(player, companion));
                companion.wit().answer(Voice.REVEALED);
            }
            case RODS -> raid(companion, Order.RODS, "rods");
            case PEARLS -> raid(companion, Order.PEARLS, "pearls");
            case POWDER -> order(companion, Order.POWDER, "powder");
            case BARTER -> {
                if (companion.level().dimension() == Level.NETHER) {
                    order(companion, Order.BARTER, "barter");
                } else {
                    refuse(companion, "only_nether");
                }
            }
            case FORTRESS -> guide(companion, Place.FORTRESS, null);
            case WARPED_FOREST -> guide(companion, Place.WARPED_FOREST, null);
            case STRONGHOLD -> guide(companion, Place.STRONGHOLD, null);
            case BUILD_PORTAL -> build(companion, player, Blueprint.Type.PORTAL, 3, ahead);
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
                    companion.wit().refuse();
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
        boolean hunting = java.util.EnumSet.of(Order.HUNT, Order.RODS, Order.PEARLS, Order.POWDER).contains(companion.order());
        if (order == Order.FOLLOW) {
            companion.breakOff();
        } else {
            companion.setOrder(order);
        }
        companion.say(phrase, 0);
        companion.wit().answer(switch (order) {
            case FOLLOW -> hunting ? Voice.CHASE : companion.wit().turn(Voice.NO_PROBLEM, Voice.MY_PLEASURE, Voice.OF_COURSE, Voice.AGREE);
            case STAY -> Voice.OKAY_WELL;
            case HUNT, RODS, PEARLS, POWDER -> Voice.GREAT_TIME;
            case BARTER -> Voice.NO_PROBLEM;
            default -> companion.wit().turn(Voice.POINT_TAKEN, Voice.TAKE_IT_FROM_HERE);
        });
    }

    private static void refuse(CompanionEntity companion, String phrase) {
        companion.say(phrase, 0);
        companion.wit().refuse();
    }

    private static void raid(CompanionEntity companion, Order order, String phrase) {
        boolean nether = companion.level().dimension() == Level.NETHER;
        if (order == Order.RODS && !nether) {
            refuse(companion, "only_nether");
        } else {
            order(companion, order, phrase);
        }
    }

    /** Leads the owner to the nearest one. */
    private static void guide(CompanionEntity companion, Place place, @Nullable Order purpose) {
        if (companion.level().dimension() != place.dimension) {
            refuse(companion, place.dimension == Level.NETHER ? "only_nether" : "only_overworld");
            return;
        }
        companion.startGuiding(place, purpose);
        if (!companion.hands().canHarvest(Blocks.NETHERRACK.defaultBlockState())) {
            companion.say("guide_pickaxe", 0);
        }
        companion.wit().answer(Voice.POINT_TAKEN);
    }

    /** The owner has pointed at a block and pressed the key: he gets it, however high up it may be. */
    public static void mark(CompanionEntity companion, ServerPlayer player, BlockPos pointed) {
        if (companion.isDowned()) {
            companion.say("downed", 40);
            return;
        }
        Level level = companion.level();
        BlockPos pos = nearestOre(level, pointed);
        BlockState state = level.getBlockState(pos);
        if (state.isAir() || !FetchJob.isFetchable(state)) {
            refuse(companion, "mark_no");
            return;
        }
        if (companion.isMarked(pos)) {
            companion.say("mark_again", 40);
            return;
        }
        if (!companion.hands().canHarvest(state)) {
            refuse(companion, "mark_tool");
            return;
        }
        companion.wakeUp();
        companion.fetchMark(pos);
        ServerLevel server = companion.serverLevel();
        Vec3 center = Vec3.atCenterOf(pos);
        server.sendParticles(player, ParticleTypes.HAPPY_VILLAGER, true, center.x, center.y, center.z, 24, 0.45D, 0.45D, 0.45D, 0.0D);
        server.playSound(null, player.blockPosition(), SoundEvents.NOTE_BLOCK_PLING.value(), SoundSource.PLAYERS, 0.6F, 1.6F);
        companion.say("mark_ok", 0, state.getBlock().getName(), (int) Math.sqrt(pos.distSqr(companion.blockPosition())));
        companion.wit().answer(Voice.NO_PROBLEM);
    }

    /** What the owner meant: an ore right beside the block they have hit counts, too. */
    private static BlockPos nearestOre(Level level, BlockPos pointed) {
        if (BlockSense.isOre(level.getBlockState(pointed))) {
            return pointed;
        }
        BlockPos best = null;
        for (BlockPos pos : BlockPos.betweenClosed(pointed.offset(-1, -1, -1), pointed.offset(1, 1, 1))) {
            if (BlockSense.isOre(level.getBlockState(pos)) && BlockSense.isExposed(level, pos) && (best == null || pos.distSqr(pointed) < best.distSqr(pointed))) {
                best = pos.immutable();
            }
        }
        return best == null ? pointed : best;
    }

    /** The owner has pointed at somebody instead. */
    public static void attack(CompanionEntity companion, LivingEntity victim) {
        if (companion.stance() == Stance.PASSIVE) {
            companion.setStance(Stance.AGGRESSIVE);
        }
        if (companion.assistNow(victim)) {
            companion.say("attack_ok", 0, victim.getName());
            companion.wit().answer(Voice.POINT_TAKEN);
        } else {
            refuse(companion, "attack_no");
        }
    }

    private static void leadHome(CompanionEntity companion, ServerPlayer player) {
        if (!companion.hasHome()) {
            companion.say("no_home", 0);
            companion.wit().refuse();
            return;
        }
        if (companion.homeHere() != null && companion.homeHere().closerThan(player.blockPosition(), 8.0D)) {
            companion.say("home_here", 0);
            companion.wit().refuse();
            return;
        }
        order(companion, Order.LEAD, "lead");
    }

    /** Off for one kind of ore, again and again until he gets another order. */
    private static void fetch(CompanionEntity companion, ServerPlayer player, OreKind kind, int amount) {
        if (!kind.isIn(companion.level().dimension())) {
            companion.startProspecting(player.getDirection());
        } else {
            companion.startErrand(player.getDirection(), OreList.endless(kind, amount));
        }
        companion.say("fetch", 0, Component.translatable(kind.key()));
        companion.wit().answer(kind == OreKind.DIAMOND ? Voice.DIAMOND_RING : Voice.GREAT_TIME);
    }

    /** Off for everything on the list. He does not come back before he has got it all. */
    public static void collect(CompanionEntity companion, ServerPlayer player) {
        OreList list = companion.wishes();
        if (list.isEmpty()) {
            companion.say("list_empty", 0);
            companion.wit().refuse();
            return;
        }
        if (list.isDone()) {
            list.restart();
        }
        ResourceKey<Level> world = companion.level().dimension();
        if (!list.lacks(kind -> kind.isIn(world))) {
            if (world == Level.OVERWORLD || world == Level.NETHER) {
                companion.say(world == Level.NETHER ? "list_rest_overworld" : "list_rest_nether", 0, list.describeRest(kind -> true));
            } else {
                companion.say("list_elsewhere", 0);
            }
            companion.wit().refuse();
            return;
        }
        if (world == Level.NETHER && list.lacks(kind -> kind == OreKind.NETHERITE) && !companion.hands().canHarvest(Blocks.ANCIENT_DEBRIS.defaultBlockState())) {
            companion.say("need_diamond_pickaxe", 0);
            if (!list.lacks(kind -> kind != OreKind.NETHERITE && kind.isIn(world))) {
                companion.wit().refuse();
                return;
            }
        }
        if (world == Level.OVERWORLD && !list.lacks(kind -> kind.hunt() == null && kind.isIn(world)) && !ProspectJob.isHuntingTime(companion)) {
            companion.setOrder(Order.FOLLOW);
            companion.waitForNight();
            companion.say("powder_tonight", 0);
            companion.wit().answer(Voice.POINT_TAKEN);
            return;
        }
        companion.startErrand(player.getDirection(), list);
        companion.say("list_go", 0, list.describe());
        if (world == Level.NETHER && list.lacks(kind -> kind == OreKind.NETHERITE) && companion.hands().canHarvest(Blocks.ANCIENT_DEBRIS.defaultBlockState())) {
            companion.say(ProspectJob.hasBeds(companion) ? "netherite_beds" : "beds_for_netherite", 2400);
        }
        if (world == Level.NETHER && list.lacks(kind -> kind == OreKind.NETHERITE) && companion.hands().canHarvest(Blocks.ANCIENT_DEBRIS.defaultBlockState())
                && companion.hands().count(stack -> stack.is(ItemTags.STONE_TOOL_MATERIALS)) < 24) {
            companion.say("stones_for_netherite", 2400);
        }
        companion.wit().answer(companion.wit().turn(Voice.COME_ON, Voice.NEED_TIME, Voice.NEED_REST));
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
        companion.wit().answer(type == Blueprint.Type.HOUSE ? Voice.BUILDING_HOUSE : companion.wit().turn(Voice.POINT_TAKEN, Voice.TAKE_IT_FROM_HERE));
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
        if (given > 0) {
            companion.wit().answer(Voice.POINT_TAKEN);
        } else {
            companion.wit().refuse();
        }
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
