package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Scout;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Goes off on his own, digs for ore block by block like {@link MineJob}, walks back the way he came, hands everything to the
 * owner and sets out again, until he gets another order.
 */
public final class ProspectJob implements Job {
    private enum Stage { SEEK, DIG, RETURN, REPORT, BACK_DOWN }

    /** Enough for one trip. */
    private static final int LOAD = 80;
    private static final int DIAMONDS = 4;
    private static final int LONG_TRIP = 12000;
    private static final int TORCH_COAL = 8;
    /** So much filler he keeps for steps and bridges, and so many slots he wants to have free. */
    private static final int RUBBLE = 192;
    private static final int ROOM = 6;
    /** Ticks he spends on cutting a way to one point of the thread, and all the way to the owner, before he is fetched. */
    private static final int SHORT_CUT = 300;
    private static final int LONG_CUT = 1200;
    /** Blocks his last pickaxe must still be good for, so that he gets out again. */
    private static final int RESERVE = 60;

    private final CompanionEntity companion;
    private final Hands hands;
    private final Level level;
    /** The way he has come, from the entrance to the face. */
    private final List<BlockPos> thread = new ArrayList<>();

    private Stage stage = Stage.SEEK;
    @Nullable
    private BlockPos site;
    private MineJob mine;
    private int index;
    private int time;
    private int stuck;
    private int failures;
    private int pause;
    private int goodsBefore;
    private int diamondsBefore;
    /** What was in his bag when he set out: that is not his to throw away. */
    private final Map<Item, Integer> luggage = new HashMap<>();
    private int trips;
    private int cutting;
    /** The closest he has come to the owner on a way of his own making. */
    private double nearest;
    /** He has set out with a pickaxe that breaks diamonds. */
    private boolean deep;

    public ProspectJob(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
    }

    /** How many times he has come back. */
    public int trips() {
        return trips;
    }

    @Override
    public boolean tick() {
        switch (stage) {
            case SEEK -> seek();
            case DIG -> dig();
            case RETURN -> comeBack();
            case REPORT -> report();
            case BACK_DOWN -> goBackDown();
        }
        return true;
    }

    // ------------------------------------------------------------------ where to dig

    private void seek() {
        if (isRunningOutOfPickaxes()) { // and not even sticks to make one
            companion.say("no_pickaxe", 0);
            companion.setOrder(Order.FOLLOW);
            return;
        }
        if (site == null) {
            site = findSite();
        }
        if (hands.walkTo(site, 1.9D) == Hands.Walk.MOVING) {
            return;
        }
        site = null;
        thread.clear();
        companion.setAnchor(companion.blockPosition());
        // Diamonds are only worth the way with a pickaxe that can break them; iron is higher up.
        deep = canDigDiamonds();
        if (!deep && level.dimension() == Level.OVERWORLD) {
            companion.say("prospect_shallow", 6000);
        }
        companion.setMiningDepth(level.dimension() != Level.OVERWORLD ? Integer.MIN_VALUE : deep ? -54 : 14);
        mine = MineJob.prospecting(companion);
        setOut();
    }

    private void setOut() {
        stage = Stage.DIG;
        time = 0;
        stuck = 0;
        failures = 0;
        goodsBefore = goods();
        diamondsBefore = hands.count(stack -> stack.is(Items.DIAMOND));
        luggage.clear();
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (ItemSense.isRubble(stack)) {
                luggage.merge(stack.getItem(), stack.getCount(), Integer::sum);
            }
        }
    }

    /** In a mine right where he stands, otherwise a bit of open country away from anything somebody has built. */
    private BlockPos findSite() {
        BlockPos feet = companion.blockPosition();
        if (Scout.isUnderground(level, feet) && BlockSense.isNatural(level.getBlockState(feet.below()))) {
            return feet;
        }
        RandomSource random = companion.getRandom();
        BlockPos best = null;
        for (int i = 0; i < 60; i++) {
            int x = feet.getX() + (6 + random.nextInt(14)) * (random.nextBoolean() ? 1 : -1);
            int z = feet.getZ() + (6 + random.nextInt(14)) * (random.nextBoolean() ? 1 : -1);
            BlockPos pos = new BlockPos(x, level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z), z);
            if (Math.abs(pos.getY() - feet.getY()) < 10 && (best == null || pos.distSqr(feet) < best.distSqr(feet)) && isWild(pos)) {
                Path path = companion.getNavigation().createPath(pos, 1);
                best = path != null && path.canReach() ? pos : best;
            }
        }
        return best == null ? feet : best;
    }

    private boolean isWild(BlockPos center) {
        BlockPos home = companion.homeHere();
        if (home != null && home.closerThan(center, 9.0D)) {
            return false;
        }
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-3, -2, -3), center.offset(3, 2, 3))) {
            BlockState state = level.getBlockState(pos);
            if (!state.getFluidState().isEmpty() || pos.getY() < center.getY() ? !BlockSense.isNatural(state) : !state.isAir()
                    && !BlockSense.isNatural(state) && !BlockSense.isNaturalLeaves(state)) {
                return false;
            }
        }
        return true;
    }

    // ------------------------------------------------------------------ digging

    private void dig() {
        time++;
        remember();
        throwRubbleAway();
        if (hasEnough()) {
            hands.stopDigging();
            companion.say("prospect_return", 200);
            stage = Stage.RETURN;
            index = thread.size() - 1;
            stuck = 0;
            cutting = 0;
            return;
        }
        if (!mine.tick()) { // lava, water or somebody's walls on all sides: a few steps back and another direction
            failures++;
            companion.setAnchor(thread.isEmpty() ? companion.blockPosition() : thread.get(Math.max(0, thread.size() - 1 - 4 * failures)));
            companion.setWorkDirection(Direction.Plane.HORIZONTAL.getRandomDirection(companion.getRandom()));
            mine = MineJob.prospecting(companion);
        }
    }

    private boolean isRunningOutOfPickaxes() {
        if (!hands.canHarvest(Blocks.STONE.defaultBlockState())) {
            return true;
        }
        if (hands.count(stack -> stack.is(Items.STICK)) >= 2) {
            return false;
        }
        int uses = usesOf(companion.getMainHandItem());
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            uses += usesOf(companion.storage().getItem(i));
        }
        return uses < RESERVE + 4 * climb();
    }

    /** How far he has dropped into caves on his way: there he has to cut steps to get up again. */
    private int climb() {
        int height = 0;
        for (int i = 1; i < thread.size(); i++) {
            int drop = thread.get(i - 1).getY() - thread.get(i).getY();
            height += drop > 4 ? drop : 0;
        }
        return height;
    }

    private static int usesOf(ItemStack stack) {
        return !ItemSense.isPickaxe(stack) ? 0 : stack.isDamageableItem() ? stack.getMaxDamage() - stack.getDamageValue() : 10000;
    }

    private boolean canDigDiamonds() {
        return hands.canHarvest(Blocks.DIAMOND_ORE.defaultBlockState());
    }

    private boolean hasEnough() {
        if (deep && companion.tickCount % 20 == 0 && !canDigDiamonds()) {
            deep = false;
            failures = 99; // there is no point in going back down to the same place
            companion.say("prospect_pickaxe", 0);
            return true;
        }
        if (companion.tickCount % 20 == 0 && isRunningOutOfPickaxes()) {
            failures = 99;
            return true;
        }
        int gained = goods() - goodsBefore;
        return companion.isStorageFull() || gained >= LOAD || hands.count(stack -> stack.is(Items.DIAMOND)) - diamondsBefore >= DIAMONDS
                || time > LONG_TRIP && gained > 0 || time > LONG_TRIP * 3 / 2 || failures > 3
                || companion.getHealth() < companion.getMaxHealth() * 0.35F && companion.getTarget() == null;
    }

    private int goods() {
        return hands.count(ItemSense::isMined);
    }

    /** Keeps the way short: where he comes past a place again, the loop in between is dropped. */
    private void remember() {
        BlockPos feet = companion.blockPosition();
        if (!companion.onGround() || !thread.isEmpty() && thread.get(thread.size() - 1).distSqr(feet) < 9.0D) {
            return;
        }
        for (int i = 0; i < thread.size() - 3; i++) {
            if (thread.get(i).distSqr(feet) <= 3.0D) {
                thread.subList(i + 1, thread.size()).clear();
                return;
            }
        }
        thread.add(feet);
    }

    private void throwRubbleAway() {
        if (companion.tickCount % 20 != 0) {
            return;
        }
        int filler = hands.count(ItemSense::isFiller);
        int room = hands.freeSlots();
        for (int i = companion.storage().getContainerSize() - 1; i >= 0; i--) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || !ItemSense.isRubble(stack) || room >= ROOM && filler <= RUBBLE + 64) {
                continue;
            }
            Item item = stack.getItem();
            boolean dug = hands.count(other -> other.is(item)) - luggage.getOrDefault(item, 0) >= stack.getCount();
            boolean needed = ItemSense.isFiller(stack) && filler - stack.getCount() < RUBBLE;
            if (dug && !needed) {
                companion.storage().setItem(i, ItemStack.EMPTY);
                return;
            }
        }
    }

    // ------------------------------------------------------------------ there and back

    private void comeBack() {
        Player owner = companion.owner();
        if (owner == null) {
            companion.getNavigation().stop();
            return; // waits until they are back in the game
        }
        if (companion.distanceTo(owner) < 6.0F && Math.abs(owner.getY() - companion.getY()) < 3.0D) {
            stage = Stage.REPORT;
            pause = 0;
            return;
        }
        if (companion.tickCount % 20 == 0 && companion.distanceTo(owner) < 24.0F) {
            Path path = companion.getNavigation().createPath(owner, 1);
            if (path != null && path.canReach()) {
                companion.goToOwner();
                return;
            }
        }
        boolean lost = index < 0 || stuck > 2;
        if (lost && companion.distanceTo(owner) > 100.0F && companion.blockPosition().getY() > owner.getY() - 24.0D || cutting > LONG_CUT) {
            Companions.catchUp(companion, owner); // the owner has gone far away in the meantime
            companion.goToOwner();
            cutting = 0;
            return;
        }
        if (lost) {
            measureCut(owner.position());
            companion.makeWay(owner.position());
            return;
        }
        BlockPos next = thread.get(index);
        if (cutting > 0) { // the steps are gone, or he has fallen into a cave: up again
            if (hands.distanceTo(next, false) <= 1.9D || companion.tickCount % 40 == 0 && companion.onGround() && canWalkTo(next)) {
                stopCutting();
            } else if (measureCut(Vec3.atCenterOf(next)) > SHORT_CUT) {
                stopCutting();
                index--;
            } else {
                companion.makeWay(Vec3.atBottomCenterOf(next));
            }
            return;
        }
        Hands.Walk walk = walkAlong(next);
        if (walk == Hands.Walk.ARRIVED) {
            index--;
            stuck = 0;
        } else if (walk == Hands.Walk.STUCK) {
            stuck++;
            for (int i = Math.max(0, index - 8); i < index; i++) {
                if (canWalkTo(thread.get(i))) {
                    index = i;
                    return;
                }
            }
            cutting = 1;
            nearest = Double.MAX_VALUE;
        }
    }

    /** Ticks without getting any closer to the goal by digging and building. */
    private int measureCut(Vec3 goal) {
        double distance = companion.position().distanceTo(goal);
        if (cutting == 0 || distance < nearest - 2.0D) {
            nearest = distance;
            cutting = 0;
        }
        cutting += hands.canHarvest(Blocks.STONE.defaultBlockState()) ? 1 : 4;
        return cutting;
    }

    private Hands.Walk walkAlong(BlockPos next) {
        return companion.blockPosition().distManhattan(next) <= 2 ? Hands.Walk.ARRIVED : hands.walkTo(next, 1.9D);
    }

    private void stopCutting() {
        cutting = 0;
        companion.stopMakingWay();
    }

    private boolean canWalkTo(BlockPos pos) {
        Path path = companion.getNavigation().createPath(pos, 1);
        return path != null && path.canReach();
    }

    private void goBackDown() {
        if (index >= thread.size()) {
            setOut();
            return;
        }
        Hands.Walk walk = walkAlong(thread.get(index));
        if (walk == Hands.Walk.ARRIVED) {
            index++;
        } else if (walk == Hands.Walk.STUCK && ++stuck > 1) {
            stage = Stage.SEEK;
        }
    }

    private void report() {
        Player owner = companion.owner();
        if (owner == null) {
            stage = Stage.RETURN;
            return;
        }
        companion.getLookControl().setLookAt(owner, 60.0F, 60.0F);
        if (pause++ == 0) {
            companion.getNavigation().stop();
            trips++;
            companion.wit().say(Voice.HI);
        } else if (pause == 20) {
            deliver((ServerPlayer) owner);
        } else if (pause == 60 && companion.isStorageFull()) { // no room for anything, there or here
            companion.say("full", 0);
            companion.setOrder(Order.FOLLOW);
        } else if (pause > 120 && (companion.getHealth() > companion.getMaxHealth() * 0.6F || pause > 2400)) {
            BlockPos entrance = thread.isEmpty() ? null : thread.get(0);
            boolean near = entrance != null && failures <= 3 && entrance.closerThan(companion.blockPosition(), 40.0D);
            stage = near ? Stage.BACK_DOWN : Stage.SEEK;
            index = 0;
            stuck = 0;
        }
    }

    /** Everything he has dug up, except for a little coal for his own torches. */
    private void deliver(ServerPlayer owner) {
        Map<Item, Integer> given = new LinkedHashMap<>();
        boolean noRoom = false;
        int coal = hands.count(stack -> stack.is(Items.COAL)) - TORCH_COAL;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || !ItemSense.isMined(stack) || stack.is(Items.COAL) && coal <= 0) {
                continue;
            }
            Item item = stack.getItem();
            int wanted = stack.is(Items.COAL) ? Math.min(coal, stack.getCount()) : stack.getCount();
            ItemStack part = companion.storage().removeItem(i, wanted);
            owner.getInventory().add(part);
            int taken = wanted - part.getCount();
            coal -= item == Items.COAL ? taken : 0;
            if (taken > 0) {
                given.merge(item, taken, Integer::sum);
            }
            if (!part.isEmpty()) {
                companion.stash(part);
                noRoom = true;
            }
        }
        if (!given.isEmpty()) {
            MutableComponent list = Component.empty();
            given.forEach((item, count) -> list.append(list.getSiblings().isEmpty() ? "" : ", ").append(count + " × ").append(item.getDescription()));
            companion.say("prospect_brought", 0, list);
        } else {
            companion.say(noRoom ? "prospect_no_room" : "prospect_nothing", 0);
        }
        if (noRoom && !given.isEmpty()) {
            companion.say("prospect_no_room", 0);
        }
    }
}
