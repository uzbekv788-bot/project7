package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Crafter;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Order;
import dev.naparnik.entity.Scout;
import dev.naparnik.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.SectionPos;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.RandomSource;
import net.minecraft.world.Difficulty;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Goes off on his own, digs for ore block by block like {@link MineJob}, walks back the way he came, hands everything to the
 * owner and sets out again, until he gets another order.
 */
public final class ProspectJob implements Job {
    private enum Stage { SEEK, DIG, FETCH, CLIMB, RETURN, WOOD, REPORT, BACK_DOWN, HUNT }

    /** Enough for one trip. */
    private static final int LOAD = 80;
    private static final int DIAMONDS = 4;
    private static final int LONG_TRIP = 12000;
    /** Without a list he does not fill his bag with the cheap stuff. */
    private static final int PLENTY = 24;
    /** Sticks for new pickaxes he wants to have when he sets out, and logs he cuts for them. */
    private static final int STICKS = 20;
    private static final int LOGS = 8;
    /** So much filler he keeps for steps and bridges, and so many slots he wants to have free. */
    private static final int RUBBLE = 192;
    private static final int ROOM = 6;
    /** Ticks he spends on cutting a way to one point of the thread, and all the way to the owner, before he is fetched. */
    private static final int SHORT_CUT = 300;
    private static final int LONG_CUT = 1200;
    /** Blocks his last pickaxe must still be good for, so that he gets out again. */
    private static final int RESERVE = 60;
    /** From how far away he spots diamonds, and how far he digs for them. */
    private static final int SIGHT = 20;
    private static final int DETOURS = 5;
    /** So many walks without finding anything, and he takes his pickaxe. */
    private static final int LONG_STROLL = 10;
    private static final int IDLE = 200;
    /** How far he sees in a cave, and how many times he looks somewhere each time. */
    private static final double VIEW = 40.0D;
    private static final int GLANCES = 150;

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
    /** He is going back for wood, or for a better place, and not to the owner. */
    private boolean toEntrance;
    @Nullable
    private ChopJob wood;
    private boolean woodless;
    @Nullable
    private Trek trek;
    private BlockPos landing;
    /** He is not on his way up to a layer, but away from water, lava or walls. */
    private boolean aside;
    private int detours;
    private int lastDetour;
    /** Precious ore he has seen but could not walk up to, and all of it he has tried to get at. */
    @Nullable
    private BlockPos prize;
    private final Set<BlockPos> tried = new HashSet<>();
    /** Stones he wants to have before he sets out for it. */
    private int need;
    /** Something has drawn him away from the face, and he is on his way back to it. */
    private boolean resuming;
    private boolean resting;
    private final Set<OreKind> found = EnumSet.noneOf(OreKind.class);
    /** Ores he cannot get at, and until when he leaves them alone. */
    private final Map<BlockPos, Integer> skipped = new HashMap<>();
    /** Powder he has gone for once: that is enough. */
    private final Set<Integer> powderLeft = new HashSet<>();
    private int diamondsSeen;
    private int nextShout;
    /** After creepers or ghasts, for the powder on the list. */
    @Nullable
    private RaidJob hunt;
    /** No pickaxe left, and nothing to make one of. */
    private boolean pickless;
    private final BedMining beds;
    private int brokenBefore;
    private int idleDigging;
    @Nullable
    private BlockPos stroll;
    private int strolls;
    private int nextStroll;
    /** Where he has had a look already. */
    private final List<BlockPos> seen = new ArrayList<>();
    /** Only a few steps aside to pick up some powder. */
    private boolean brief;
    /** He has looked for powder long enough and found nobody to take it from. */
    private final Set<OreKind> huntedOut = EnumSet.noneOf(OreKind.class);
    @Nullable
    private OreKind hunted;
    /** He has roamed the country, so there is no thread that would take him back. */
    private boolean roamed;
    @Nullable
    private Journey home;

    public ProspectJob(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.beds = new BedMining(companion);
    }

    @Override
    public String state() {
        return stage + (stage == Stage.DIG && beds.isBusy() ? " " + beds : "") + (stage == Stage.DIG ? (resting ? " resting" : resuming ? " resuming " + index : " " + mine.state()) : wood != null ? " " + wood.state() : " " + index)
                + (hunt != null ? " " + hunt.state() : "") + (stage == Stage.CLIMB || stage == Stage.FETCH ? " to " + (stage == Stage.FETCH ? prize : landing) + " " + trek : "") + (cutting > 0 ? " cutting " + cutting : "") + " y" + companion.targetY();
    }

    /** How many times he has come back. */
    public int trips() {
        return trips;
    }

    @Override
    public boolean tick() {
        if (level.dimension() == Level.NETHER && companion.tickCount % 4 == 0 && stage != Stage.HUNT && stage != Stage.REPORT && companion.getY() < 34.0D && companion.onGround()) {
            hands.coverLava(3);
        }
        switch (stage) {
            case SEEK -> seek();
            case DIG -> dig();
            case FETCH -> fetch();
            case CLIMB -> climb();
            case WOOD -> fetchWood();
            case RETURN -> comeBack();
            case REPORT -> report();
            case BACK_DOWN -> goBackDown();
            case HUNT -> hunt();
        }
        return true;
    }

    // ------------------------------------------------------------------ powder

    private boolean lacksPowder() {
        return lacks(OreKind.POWDER);
    }

    private boolean lacks(OreKind kind) {
        return list() != null && kind.isIn(level.dimension()) && list().missing(kind, hands) > 0;
    }

    /** Whom he goes after next, for the list, or null if there is nobody to be had right now. */
    @Nullable
    private OreKind nextHunt() {
        for (OreKind kind : new OreKind[]{OreKind.RODS, OreKind.PEARLS, OreKind.POWDER}) {
            if (lacks(kind) && !huntedOut.contains(kind) && (kind != OreKind.POWDER || isHuntingTime(companion))) {
                return kind;
            }
        }
        return null;
    }

    public static boolean hasBeds(CompanionEntity companion) {
        return BedMining.hasBeds(companion);
    }

    /** Creepers come out at night, and sit in dark caves all day long. Ghasts are always about. */
    public static boolean isHuntingTime(CompanionEntity companion) {
        Level level = companion.level();
        return level.dimension() != Level.OVERWORLD || level.isNight() || Scout.isUnderground(level, companion.blockPosition());
    }

    private void startHunt(OreKind kind, boolean aside) {
        hands.stopDigging();
        companion.stopMakingWay();
        brief = aside;
        hunted = kind;
        hunt = RaidJob.forTheList(companion, kind, list().missing(kind, hands), aside);
        companion.setHunting(aside ? null : kind.hunt());
        stage = Stage.HUNT;
        if (!aside) {
            companion.say(kind == OreKind.RODS ? "rods" : kind == OreKind.PEARLS ? "pearls" : level.dimension() == Level.NETHER ? "powder_ghasts" : "powder_go", 1200);
            thread.clear();
        }
    }

    private void hunt() {
        if (companion.tickCount % 20 == 0) {
            takeStock();
        }
        if (!brief && hunted != OreKind.RODS && rests()) {
            return;
        }
        if (lacks(hunted) && hunt.tick()) {
            return;
        }
        hunt = null;
        companion.setHunting(null);
        companion.stopMakingWay();
        if (brief) {
            stage = Stage.DIG; // and back to the face
            return;
        }
        if (lacks(hunted)) {
            huntedOut.add(hunted);
        }
        roamed = true;
        site = null;
        if ((isAnythingToDig() || nextHunt() != null) && !companion.isStorageFull()) {
            stage = Stage.SEEK;
        } else {
            goBack(false);
        }
    }

    /** Somebody has left powder behind, not far from here. */
    private boolean seesPowder() {
        return lacksPowder() && companion.getTarget() == null && !level.getEntitiesOfClass(ItemEntity.class, companion.getBoundingBox().inflate(24.0D, 12.0D, 24.0D),
                item -> item.isAlive() && item.getItem().is(Items.GUNPOWDER) && !powderLeft.contains(item.getId()) && powderLeft.add(item.getId())).isEmpty();
    }

    // ------------------------------------------------------------------ what is left to do

    /** Something from the list that he can get here, and is able to. */
    private boolean isTodo(OreKind kind) {
        OreList list = list();
        return list != null && kind.isIn(level.dimension()) && list.missing(kind, hands) > 0 && (kind != OreKind.NETHERITE || canDigDebris())
                && !(pickless && kind.hunt() == null) && !(kind == OreKind.NETHERITE && beds.isUsedUp());
    }

    private boolean isAnythingToDig() {
        for (OreKind kind : OreKind.values()) {
            if (kind.hunt() == null && isTodo(kind)) {
                return true;
            }
        }
        return false;
    }

    private boolean canDigDebris() {
        return hands.canHarvest(Blocks.ANCIENT_DEBRIS.defaultBlockState());
    }

    /** As far as this world goes, he is through with the list. */
    private boolean isThrough() {
        return !isAnythingToDig() && nextHunt() == null;
    }

    // ------------------------------------------------------------------ where to dig

    private void seek() {
        OreKind game = nextHunt();
        if (game != null && (!isAnythingToDig() || level.dimension() == Level.OVERWORLD && !Scout.isUnderground(level, companion.blockPosition()))) {
            startHunt(game, false); // the night does not last
            return;
        }
        if (list() != null && !isAnythingToDig() && !list().isComplete(hands)) {
            roamed = true;
            goBack(false);
            return;
        }
        boolean underground = Scout.isUnderground(level, companion.blockPosition());
        if (wood == null && !woodless && Crafter.sticks(companion) < STICKS && (!underground || isRunningOutOfPickaxes())) {
            wood = ChopJob.trip(companion, LOGS);
            if (underground) {
                companion.say("wood_first", 1200);
            }
        }
        if (wood != null && underground && companion.tickCount % 20 == 0 && !isRunningOutOfPickaxes()) {
            wood = null; // the owner has given him something
            companion.stopMakingWay();
        }
        if (wood != null) {
            fetchWood();
            return;
        }
        if (isRunningOutOfPickaxes()) { // and no trees anywhere to make one
            companion.say("no_pickaxe", 0);
            if (list() != null && !pickless) { // a sword is enough for the rest of the list, and what he has got is not to be lost
                pickless = true;
                roamed = true;
                if (nextHunt() == null) {
                    goBack(false);
                }
                return;
            }
            companion.wit().giveUp();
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
        if (level.dimension() == Level.OVERWORLD && !canDigDiamonds() && (list() == null || needsIronPickaxe())) {
            companion.say("prospect_shallow", 6000);
        }
        if (failures > 0) {
            companion.setWorkDirection(Direction.Plane.HORIZONTAL.getRandomDirection(companion.getRandom()));
        }
        startMine();
        setOut();
        if (level.dimension() == Level.NETHER && BlockSense.isRuinWall(level.getBlockState(companion.blockPosition().below()))) {
            intoTheRock();
        }
    }

    private void startMine() {
        companion.setMiningDepth(layer());
        mine = MineJob.prospecting(companion, this::isWanted, skipped, this::noticePrize);
        if (level.dimension() == Level.NETHER && isTodo(OreKind.NETHERITE) && BedMining.hasBeds(companion)) {
            mine.withLegs(BedMining.LONG_LEG, BedMining.SHORT_LEG);
        }
        resuming = false;
    }

    private void fetchWood() {
        if (wood.tick()) {
            return;
        }
        woodless = Crafter.sticks(companion) < 2;
        wood = null;
        if (stage == Stage.WOOD) {
            boolean back = !woodless && failures <= 3 && !thread.isEmpty();
            stage = back ? Stage.BACK_DOWN : Stage.SEEK;
            index = 0;
            stuck = 0;
        }
    }

    /** What the owner has asked for, or null if anything will do. */
    @Nullable
    private OreList list() {
        return companion.errand();
    }

    private boolean needsIronPickaxe() {
        for (OreKind kind : OreKind.values()) {
            if (kind.needsIronPickaxe() && isTodo(kind)) {
                return true;
            }
        }
        return false;
    }

    /** Whether to bother with this ore. */
    private boolean isWanted(BlockState state) {
        OreKind kind = OreKind.of(state);
        OreList list = list();
        if (list != null && level.dimension() == Level.NETHER && kind == null) {
            return false; // gold there only makes the piglins angry
        }
        if (kind == null || kind.isTreasure() || kind == OreKind.COAL && hands.count(stack -> stack.is(Items.COAL)) < 2 * OreList.OWN_COAL
                || kind == OreKind.IRON && hands.count(stack -> stack.is(Items.RAW_IRON) || stack.is(Items.IRON_INGOT)) < 3) {
            return true; // rare, or he needs it himself for torches and pickaxes
        }
        return list != null ? list.missing(kind, hands) > 0
                : kind != OreKind.COAL && kind != OreKind.COPPER || OreList.carried(kind, hands) < PLENTY;
    }

    /** The height to dig at: the next layer on the way down that has something he still needs, or else the nearest one above. */
    private int layer() {
        if (level.dimension() == Level.NETHER && isTodo(OreKind.NETHERITE)) {
            return companion.blockPosition().getY() < OreKind.NETHERITE.low - 2 ? OreKind.NETHERITE.low : OreKind.NETHERITE.depth;
        }
        if (level.dimension() != Level.OVERWORLD) {
            return Integer.MIN_VALUE;
        }
        boolean iron = canDigDiamonds();
        OreList list = list();
        BlockPos feet = companion.blockPosition();
        int height = feet.getY();
        int roof = BlockSense.surface(level, Heightmap.Types.OCEAN_FLOOR, feet.getX(), feet.getZ()) - 8; // the ground may lie lower than the ore usually does
        if (list == null) {
            return iron ? OreKind.DIAMOND.depth : Math.min(OreKind.IRON.depth, roof);
        }
        int below = Integer.MIN_VALUE;
        int above = Integer.MAX_VALUE;
        for (OreKind kind : OreKind.values()) {
            if (kind.hunt() != null || !isTodo(kind)) {
                continue;
            }
            OreKind first = kind.needsIronPickaxe() && !iron ? OreKind.IRON : kind; // iron for a pickaxe comes first
            int low = Math.min(first.low, roof - 12);
            if (height >= low - 2) {
                below = Math.max(below, Math.min(height, Math.min(first.depth, roof)));
            } else {
                above = Math.min(above, low);
            }
        }
        return below != Integer.MIN_VALUE ? below : above != Integer.MAX_VALUE ? above : companion.targetY();
    }

    private void setOut() {
        stage = Stage.DIG;
        time = 0;
        stuck = 0;
        failures = 0;
        resuming = false;
        roamed = false;
        goodsBefore = goods();
        diamondsBefore = hands.count(stack -> stack.is(Items.DIAMOND));
        diamondsSeen = hands.count(stack -> stack.is(Items.DIAMOND) || stack.is(Items.ANCIENT_DEBRIS));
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
        boolean mine = Scout.isUnderground(level, feet);
        if (mine && BlockSense.isNatural(level.getBlockState(feet.below())) || !mine && companion.errand() != null && failures == 0 && isWild(feet)) {
            return feet;
        }
        RandomSource random = companion.getRandom();
        BlockPos best = null;
        for (int i = 0; i < (mine ? 60 : 160) && (best == null || i < 60); i++) { // in a wood or a village he has to look further
            int far = 14 + Math.max(0, i - 40) / 4;
            int x = feet.getX() + (6 + random.nextInt(far)) * (random.nextBoolean() ? 1 : -1);
            int z = feet.getZ() + (6 + random.nextInt(far)) * (random.nextBoolean() ? 1 : -1);
            BlockPos pos = new BlockPos(x, BlockSense.surface(level, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z), z);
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
        if (rests()) {
            return;
        }
        if (companion.onGround() && !companion.isInWater() && BlockSense.isOpenWater(level, companion.anchor())) {
            digHere(); // the old face is flooded, and he has only just got out of there
        }
        if (prize == null && companion.tickCount % 40 == 0 && canDigDiamonds()) {
            lookForDiamonds();
        }
        if (list() != null && level.dimension() == Level.OVERWORLD && prize == null && companion.tickCount % 20 == 5 && !mine.isDiggingOre() && !resuming) {
            lookAround();
        }
        if (strolls()) {
            return;
        }
        if (companion.tickCount % 20 == 10 && seesPowder()) {
            startHunt(OreKind.POWDER, true);
            return;
        }
        if (prize != null && !mine.isDiggingOre() && !resuming) {
            setOutForPrize();
            return;
        }
        if (!mine.isDiggingOre() && (resuming || hands.distanceTo(companion.anchor(), false) > 9.0D)) {
            goBackToTheFace();
            return;
        }
        remember();
        throwRubbleAway();
        if (hands.broken() != brokenBefore || companion.getTarget() != null) {
            brokenBefore = hands.broken();
            idleDigging = 0;
        } else if (++idleDigging > IDLE && intoTheRock()) {
            return;
        }
        if (companion.tickCount % 20 == 0) {
            takeStock();
            if (isRunningOutOfPickaxes() && !mine.hasMore()) {
                goBack(true);
                return;
            }
            int layer = layer();
            companion.setMiningDepth(layer);
            if (layer != Integer.MIN_VALUE && layer > companion.blockPosition().getY() + 2 && !mine.isDiggingOre()) {
                hands.stopDigging();
                stage = Stage.CLIMB;
                landing = null;
                return;
            }
        }
        if (hasEnough() && (companion.isStorageFull() || !mine.hasMore())) {
            goBack(false);
            return;
        }
        if (level.dimension() == Level.NETHER && !mine.isDiggingOre() && (beds.isBusy() || isTodo(OreKind.NETHERITE)) && beds.tick(mine)) {
            idleDigging = 0;
            return;
        }
        if (!mine.tick()) { // lava, water or somebody's walls on all sides: a few steps back and another direction
            if (++failures > 3) {
                if (!turnAside()) {
                    goBack(false);
                }
                return;
            }
            companion.setAnchor(thread.isEmpty() ? companion.blockPosition() : thread.get(Math.max(0, thread.size() - 1 - 4 * failures)));
            companion.setWorkDirection(Direction.Plane.HORIZONTAL.getRandomDirection(companion.getRandom()));
            startMine();
        }
    }

    /** He walks up and down an old corridor or a cave without breaking anything: off to where there is rock to dig in. */
    private boolean intoTheRock() {
        idleDigging = 0;
        BlockPos feet = companion.blockPosition();
        BlockPos best = outside(feet);
        strolls = best == null ? strolls : 0;
        for (int i = 0; i < 200 && best == null; i++) { // no way out: straight through the wall, but rather not through the roof
            BlockPos pos = feet.offset(companion.getRandom().nextInt(65) - 32, companion.getRandom().nextInt(7) - 3, companion.getRandom().nextInt(65) - 32);
            best = BlockSense.isReady(level, pos) && isRock(pos) ? pos : null;
        }
        for (int i = 0; i < 200 && best == null; i++) {
            BlockPos pos = feet.offset(companion.getRandom().nextInt(65) - 32, companion.getRandom().nextInt(17) - 8, companion.getRandom().nextInt(65) - 32);
            best = BlockSense.isReady(level, pos) && isRock(pos) ? pos : null;
        }
        if (best == null) {
            return false;
        }
        aside = true;
        landing = best;
        trek = new Trek(companion);
        stage = Stage.CLIMB;
        return true;
    }

    /** The nearest natural ground he can simply walk to. */
    @Nullable
    private BlockPos outside(BlockPos feet) {
        for (int i = 0; i < 40; i++) {
            double angle = companion.getRandom().nextDouble() * Math.PI * 2.0D;
            double far = 8.0D + i * 0.9D;
            BlockPos pos = Fortress.standable(companion.serverLevel(), feet.offset((int) (Math.cos(angle) * far), companion.getRandom().nextInt(13) - 6, (int) (Math.sin(angle) * far)));
            if (!BlockSense.isReady(level, pos) || !BlockSense.isNatural(level.getBlockState(pos.below())) || !BlockSense.isFloor(level, pos.below()) || !BlockSense.isOpen(level, pos)) {
                continue;
            }
            Path path = hands.pathTo(pos);
            if (path != null && path.canReach()) {
                return pos;
            }
        }
        return null;
    }

    private boolean isRock(BlockPos center) {
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-3, -1, -3), center.offset(3, 2, 3))) {
            BlockState state = level.getBlockState(pos);
            if (state.isAir() || !BlockSense.isNatural(state) || !state.getFluidState().isEmpty()) {
                return false;
            }
        }
        return true;
    }

    /** In the Nether the ore sits on the walls in plain view: he walks through the caves with his eyes open before he digs any tunnels. */
    private boolean strolls() {
        boolean wanted = level.dimension() == Level.NETHER && !isTodo(OreKind.NETHERITE) && (isTodo(OreKind.QUARTZ) || isTodo(OreKind.NUGGETS));
        if (!wanted || prize != null || mine.isDiggingOre() || strolls >= LONG_STROLL || companion.tickCount < nextStroll || companion.isStorageFull()) {
            stroll = null;
            return false;
        }
        remember();
        if (companion.tickCount % 10 == 0) {
            takeStock();
            lookAround();
            if (prize == null && companion.tickCount % 40 == 0) {
                lookForDiamonds();
            }
            if (mine.hasMore() || prize != null) {
                strolls = Math.max(0, strolls - 3);
                stroll = null;
                digHere();
                return false;
            }
        }
        if (stroll == null || hands.walkTo(stroll, 2.5D) != Hands.Walk.MOVING) {
            stroll = openPlace();
            companion.setAnchor(companion.blockPosition());
            if (stroll == null) { // has been everywhere around here: digs for a while and tries again from there
                seen.clear();
                nextStroll = companion.tickCount + 600;
                digHere();
                return false;
            }
            strolls++;
        }
        return true;
    }

    /** Lets his eyes wander over the walls of the cave: what he sees is what a player would see from there. */
    private void lookAround() {
        RandomSource random = companion.getRandom();
        Vec3 eyes = companion.getEyePosition();
        int patience = 2;
        for (int i = 0; i < GLANCES; i++) {
            Vec3 way = Vec3.directionFromRotation(random.nextFloat() * 85.0F - 50.0F, random.nextFloat() * 360.0F);
            BlockHitResult hit = level.clip(new ClipContext(eyes, eyes.add(way.scale(VIEW)), ClipContext.Block.COLLIDER, ClipContext.Fluid.ANY, companion));
            BlockPos pos = hit.getBlockPos();
            if (hit.getType() == HitResult.Type.BLOCK && isOnTheList(level.getBlockState(pos)) && !tried.contains(pos)
                    && (prize == null || pos.distSqr(companion.blockPosition()) < prize.distSqr(companion.blockPosition()))
                    && (isInTheOpen(level.getBlockState(pos)) || --patience >= 0 && isEasy(pos))) {
                prize = pos;
            }
        }
    }

    /** Some way off through the cave, where he can simply walk. */
    @Nullable
    private BlockPos openPlace() {
        BlockPos feet = companion.blockPosition();
        Player owner = companion.owner();
        for (int i = 0; i < 24; i++) {
            double angle = companion.getRandom().nextDouble() * Math.PI * 2.0D;
            double far = 14.0D + companion.getRandom().nextInt(16);
            BlockPos pos = Fortress.standable(companion.serverLevel(), feet.offset((int) (Math.cos(angle) * far), companion.getRandom().nextInt(9) - 4, (int) (Math.sin(angle) * far)));
            if (!BlockSense.isReady(level, pos) || !BlockSense.isFloor(level, pos.below()) || seen.stream().anyMatch(place -> place.closerThan(pos, 9.0D))
                    || owner != null && pos.distSqr(owner.blockPosition()) > 90.0D * 90.0D) {
                continue;
            }
            Path path = hands.pathTo(pos);
            if (path != null && path.canReach()) {
                seen.add(pos);
                return pos;
            }
        }
        return null;
    }

    /** There is no way on from here: up and a good distance to one side. False if that has not helped several times in a row. */
    private boolean turnAside() {
        detours = companion.tickCount - lastDetour > 2400 ? 1 : detours + 1;
        lastDetour = companion.tickCount;
        if (detours > DETOURS) {
            detours = 0;
            companion.say("mine_blocked", 200);
            return false;
        }
        BlockPos feet = companion.blockPosition();
        BlockPos best = null;
        for (int i = 0; i < 8; i++) {
            Direction way = Direction.Plane.HORIZONTAL.getRandomDirection(companion.getRandom());
            BlockPos pos = feet.relative(way, 14 + companion.getRandom().nextInt(8)).relative(way.getClockWise(), companion.getRandom().nextInt(13) - 6).above(detours * 3);
            pos = pos.atY(Math.min(pos.getY(), BlockSense.surface(level, Heightmap.Types.OCEAN_FLOOR, pos.getX(), pos.getZ()) - 2));
            if (BlockSense.isReady(level, pos) && isDry(pos)) {
                best = pos;
                companion.setWorkDirection(way);
                break;
            }
            best = best == null ? pos : best;
        }
        aside = true;
        landing = best;
        trek = new Trek(companion);
        stage = Stage.CLIMB;
        return true;
    }

    private boolean isDry(BlockPos center) {
        for (BlockPos pos : BlockPos.betweenClosed(center.offset(-3, -2, -3), center.offset(3, 3, 3))) {
            if (!level.getFluidState(pos).isEmpty()) {
                return false;
            }
        }
        return true;
    }

    // ------------------------------------------------------------------ diamonds he has only seen

    private void setOutForPrize() {
        companion.stopMakingWay();
        hands.stopDigging();
        need = isEasy(prize) ? 0 : Math.min(64, 8 + (int) (1.5D * Math.sqrt(prize.distSqr(companion.blockPosition()))));
        stage = Stage.FETCH;
        time = 0;
        trek = new Trek(companion);
    }

    private void noticePrize(BlockPos pos) {
        OreKind kind = OreKind.of(level.getBlockState(pos));
        boolean precious = kind != null && (kind.isTreasure() || list() != null && list().missing(kind, hands) > 0);
        if (precious && prize == null && pos.closerThan(companion.blockPosition(), SIGHT) && !tried.contains(pos)) {
            prize = pos.immutable();
        }
    }

    /** Across a cave, or down in a gorge. */
    private void lookForDiamonds() {
        BlockPos feet = companion.blockPosition();
        SectionPos.betweenClosedStream(SectionPos.of(feet.offset(-SIGHT, -SIGHT, -SIGHT)).x(), SectionPos.of(feet.offset(-SIGHT, -SIGHT, -SIGHT)).y(), SectionPos.of(feet.offset(-SIGHT, -SIGHT, -SIGHT)).z(),
                SectionPos.of(feet.offset(SIGHT, SIGHT, SIGHT)).x(), SectionPos.of(feet.offset(SIGHT, SIGHT, SIGHT)).y(), SectionPos.of(feet.offset(SIGHT, SIGHT, SIGHT)).z()).forEach(part -> {
            if (level.getChunkSource().getChunkNow(part.x(), part.z()) == null || part.y() < level.getMinSection() || part.y() >= level.getMaxSection()
                    || !level.getChunk(part.x(), part.z()).getSection(level.getSectionIndexFromSectionY(part.y())).maybeHas(this::isInTheOpen)) {
                return;
            }
            for (BlockPos pos : BlockPos.betweenClosed(part.origin(), part.origin().offset(15, 15, 15))) {
                if (isInTheOpen(level.getBlockState(pos)) && pos.closerThan(feet, prize == null ? SIGHT : Math.sqrt(prize.distSqr(feet))) && !tried.contains(pos)
                        && BlockSense.isExposed(level, pos) && hands.obstacleTo(pos) == null) {
                    prize = pos.immutable();
                }
            }
        });
    }

    private boolean isOnTheList(BlockState state) {
        OreKind kind = OreKind.of(state);
        return kind != null && (kind.isTreasure() ? hands.canHarvest(state) : isTodo(kind));
    }

    /** He can simply walk up to it. */
    private boolean isEasy(BlockPos pos) {
        Path way = hands.pathTo(pos);
        return way != null && way.getEndNode() != null && way.getEndNode().asBlockPos().closerThan(pos, 4.0D);
    }

    /** What he goes for from across a cave. */
    private boolean isInTheOpen(BlockState state) {
        OreKind kind = OreKind.of(state);
        return kind != null && (kind.isTreasure() || level.dimension() == Level.NETHER && isTodo(kind));
    }

    /** Cuts his way to it, however it may be hidden. */
    private void fetch() {
        remember();
        if (++time < 1200 && hands.count(ItemSense::isFiller) < need && hands.gatherRubble()) {
            return;
        }
        boolean gone = !BlockSense.isOre(level.getBlockState(prize));
        boolean inReach = hands.distanceTo(prize, false) < 3.5D && hands.obstacleTo(prize) == null;
        Hands.Walk walk = gone || inReach ? Hands.Walk.ARRIVED : trek.to(prize, 3.5D);
        if (walk == Hands.Walk.MOVING) {
            return;
        }
        companion.stopMakingWay();
        for (BlockPos pos : BlockPos.betweenClosed(prize.offset(-4, -4, -4), prize.offset(4, 4, 4))) {
            if (OreKind.of(level.getBlockState(pos)) != null) {
                tried.add(pos.immutable()); // once is enough
                if (walk == Hands.Walk.ARRIVED) {
                    skipped.remove(pos);
                }
            }
        }
        prize = null;
        stage = Stage.DIG;
        digHere();
    }

    private void goBack(boolean entrance) {
        hands.stopDigging();
        toEntrance = entrance;
        if (!entrance) {
            companion.say(roamed ? "list_return" : "prospect_return", 200);
        }
        stage = Stage.RETURN;
        trek = null;
        index = thread.size() - 1;
        stuck = 0;
        cutting = 0;
    }

    /** He does not run to the owner with every scratch, but sits down for a moment. */
    private boolean rests() {
        float health = companion.getHealth() / companion.getMaxHealth();
        resting = companion.getTarget() == null && health < (resting ? 0.6F : 0.35F) && list() != null;
        if (resting) {
            hands.stopDigging();
            companion.getNavigation().stop();
        }
        return resting;
    }

    /** After a fight, or after he has helped the owner. */
    private void goBackToTheFace() {
        if (!resuming) {
            resuming = true;
            stuck = 0;
            index = 0;
            BlockPos feet = companion.blockPosition();
            for (int i = 1; i < thread.size(); i++) {
                index = thread.get(i).distSqr(feet) <= thread.get(index).distSqr(feet) ? i : index;
            }
        }
        if (index >= thread.size() || hands.distanceTo(companion.anchor(), false) < 3.0D) {
            resuming = false;
            if (hands.distanceTo(companion.anchor(), false) > 9.0D) {
                digHere();
            }
            return;
        }
        Hands.Walk walk = walkAlong(thread.get(index));
        if (walk == Hands.Walk.ARRIVED) {
            index++;
            stuck = 0;
        } else if (walk == Hands.Walk.STUCK && ++stuck > 1) {
            digHere();
        }
    }

    private void digHere() {
        companion.setAnchor(companion.blockPosition());
        startMine();
    }

    /** Tells the owner how he is getting on, and lets them see it in the menu. */
    private void takeStock() {
        companion.syncOreList();
        int diamonds = hands.count(stack -> stack.is(Items.DIAMOND) || stack.is(Items.ANCIENT_DEBRIS));
        if (diamonds > diamondsSeen && companion.tickCount > nextShout) {
            nextShout = companion.tickCount + 600;
            companion.shout(Voice.TERESA);
        }
        diamondsSeen = diamonds;
        OreList list = list();
        if (list == null || list.isEndless()) {
            return;
        }
        for (OreKind kind : OreKind.values()) {
            if (list.wanted(kind) > 0 && list.missing(kind, hands) == 0 && found.add(kind) && !list.isComplete(hands)) {
                companion.say("list_part", 0, Component.translatable(kind.key()), list.wanted(kind));
            }
        }
    }

    /** Up to a layer he has passed or started below. */
    private void climb() {
        if (landing == null) {
            BlockPos feet = companion.blockPosition();
            int height = Math.max(1, companion.targetY() - feet.getY());
            landing = feet.relative(companion.workDirection(), height).above(height);
            trek = new Trek(companion);
        }
        remember();
        Hands.Walk walk = trek.to(landing, 3.0D);
        if (walk == Hands.Walk.MOVING && (aside || companion.blockPosition().getY() < companion.targetY())) {
            return;
        }
        companion.stopMakingWay();
        if (aside) {
            aside = false;
            landing = null;
            if (walk == Hands.Walk.STUCK && !turnAside()) {
                goBack(false);
                return;
            }
            if (!aside) {
                failures = 0;
                stage = Stage.DIG;
                digHere();
            }
            return;
        }
        if (walk == Hands.Walk.STUCK && companion.blockPosition().getY() + 4 < companion.targetY()) {
            companion.setWorkDirection(companion.workDirection().getClockWise());
            landing = null;
            if (++failures <= 6) {
                return;
            }
            goBack(true);
            return;
        }
        stage = Stage.DIG;
        digHere();
    }

    private boolean isRunningOutOfPickaxes() {
        if (!hands.canHarvest(Blocks.STONE.defaultBlockState())) {
            return true;
        }
        if (Crafter.sticks(companion) >= 2) {
            return false;
        }
        int uses = usesOf(companion.getMainHandItem());
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            uses += usesOf(companion.storage().getItem(i));
        }
        return uses < RESERVE + 4 * drops();
    }

    /** How far he has dropped into caves on his way: there he has to cut steps to get up again. */
    private int drops() {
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
        int gained = goods() - goodsBefore;
        OreList list = list();
        if (companion.isStorageFull()) {
            return true;
        }
        if (list != null) {
            return !isAnythingToDig() || list.isEndless() && time > LONG_TRIP && gained > 0;
        }
        return gained >= LOAD || hands.count(stack -> stack.is(Items.DIAMOND)) - diamondsBefore >= DIAMONDS
                || time > LONG_TRIP && gained > 0 || time > LONG_TRIP * 3 / 2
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
            boolean dug = room < 2 // better to leave some of the owner's stones behind than the ore
                    || hands.count(other -> other.is(item)) - luggage.getOrDefault(item, 0) >= stack.getCount();
            boolean needed = ItemSense.isFiller(stack) && filler - stack.getCount() < RUBBLE;
            if (dug && !needed) {
                companion.storage().setItem(i, ItemStack.EMPTY);
                return;
            }
        }
    }

    // ------------------------------------------------------------------ there and back

    private void comeBack() {
        if (companion.tickCount % 40 == 0 && companion.onGround() && !companion.isStorageFull() && canDigDiamonds()) {
            lookForDiamonds();
            if (prize != null) { // nobody walks past those, however heavy the bag is
                setOutForPrize();
                return;
            }
        }
        if (toEntrance) {
            goToTheEntrance();
            return;
        }
        Player owner = companion.owner();
        if (owner == null) {
            if (!companion.bringAcross(parcel())) {
                companion.getNavigation().stop(); // waits until they are back in the game
            }
            return;
        }
        if (!companion.isAwayFrom(owner)) {
            stage = Stage.REPORT;
            pause = 0;
            trek = null;
            return;
        }
        if (roamed) {
            trek = trek == null ? new Trek(companion) : trek;
            boolean far = level.dimension() == Level.NETHER && companion.distanceTo(owner) > (home == null ? 64.0F : 32.0F);
            home = far && home == null ? new Journey(companion) : home;
            if (!(far ? home.to(owner.blockPosition(), 24.0D) == Hands.Walk.MOVING : trek.toOwner(owner))) {
                companion.goToOwner();
            }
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
        followThread();
    }

    private void followThread() {
        index = Math.min(index, thread.size() - 1);
        if (index < 0) {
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

    /** Up the way he has come, to cut wood for new pickaxes or to try somewhere else. */
    private void goToTheEntrance() {
        if (index < 0 || stuck > 2 || cutting > LONG_CUT) {
            stopCutting();
            if (Crafter.sticks(companion) < STICKS) {
                wood = ChopJob.trip(companion, LOGS); // finds the way out by himself, too
                stage = Stage.WOOD;
            } else {
                stage = Stage.SEEK;
            }
            return;
        }
        followThread();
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
            companion.wit().present();
        } else if (pause == 20) {
            deliver((ServerPlayer) owner);
        } else if (pause == 60 && companion.isStorageFull()) { // no room for anything, there or here
            companion.say("full", 0);
            companion.setOrder(Order.FOLLOW);
        } else if (pause == 30 && list() != null && list().isComplete(hands)) {
            companion.syncOreList();
            if (!list().isEndless()) {
                companion.say("list_done", 0, list().describe());
                companion.wit().say(Voice.TALKING_ABOUT);
                companion.setOrder(Order.FOLLOW);
                return;
            }
            list().restart();
        } else if (pause == 34 && list() != null && isThrough()) {
            explainRest(owner);
        } else if (pause > 120 && (companion.getHealth() > companion.getMaxHealth() * 0.6F || pause > 2400)) {
            BlockPos entrance = thread.isEmpty() ? null : thread.get(0);
            boolean near = isAnythingToDig() && entrance != null && failures <= 3 && entrance.closerThan(companion.blockPosition(), 40.0D);
            stage = near ? Stage.BACK_DOWN : Stage.SEEK;
            index = 0;
            stuck = 0;
        }
    }

    /** He has got everything he could get here: what is missing, and how to go on. */
    private void explainRest(Player owner) {
        OreList list = list();
        boolean powder = list.lacks(kind -> kind == OreKind.POWDER);
        companion.syncOreList();
        if (list.lacks(kind -> !kind.isIn(level.dimension()))) {
            companion.say(level.dimension() == Level.NETHER ? "list_rest_overworld" : "list_rest_nether", 0, list.describeRest(kind -> !kind.isIn(level.dimension())));
        }
        if (level.dimension() == Level.NETHER && list.lacks(kind -> kind == OreKind.NETHERITE) && !canDigDebris()) {
            companion.say("need_diamond_pickaxe", 0);
        } else if (level.dimension() == Level.NETHER && list.lacks(kind -> kind == OreKind.NETHERITE) && beds.isUsedUp()) {
            companion.say("beds_gone", 0, list.wanted(OreKind.NETHERITE) - list.brought(OreKind.NETHERITE));
        }
        if (level.dimension() == Level.NETHER && list.lacks(kind -> kind == OreKind.PEARLS)) {
            companion.say("pearls_left", 0);
        }
        if (level.dimension() == Level.NETHER && list.lacks(kind -> kind == OreKind.RODS)) {
            companion.say(level.getDifficulty() == Difficulty.PEACEFUL ? "peaceful_world" : "no_blazes", 0);
        }
        companion.setOrder(Order.FOLLOW);
        if (powder && level.dimension() == Level.OVERWORLD) {
            companion.say(huntedOut.contains(OreKind.POWDER) ? "powder_tomorrow" : "powder_tonight", 0);
            companion.waitForNight();
        } else if (powder) {
            companion.say("powder_no_ghasts", 0);
        }
    }

    private static boolean isGoods(ItemStack stack) {
        return ItemSense.isMined(stack) || stack.is(Items.GUNPOWDER) || stack.is(Items.BLAZE_ROD) || stack.is(Items.ENDER_PEARL);
    }

    @Override
    public Map<Item, Integer> spoils() {
        return parcel();
    }

    private Map<Item, Integer> parcel() {
        Map<Item, Integer> things = new LinkedHashMap<>();
        int coal = OreList.carried(OreKind.COAL, hands);
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && isGoods(stack)) {
                things.merge(stack.getItem(), stack.getCount(), Integer::sum);
            }
        }
        things.computeIfPresent(Items.COAL, (item, count) -> coal > 0 ? Math.min(coal, count) : null);
        return things;
    }

    /** Everything he has dug up, except for a little coal for his own torches. */
    private void deliver(ServerPlayer owner) {
        Map<Item, Integer> given = new LinkedHashMap<>();
        boolean noRoom = false;
        int coal = OreList.carried(OreKind.COAL, hands);
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || !isGoods(stack) || stack.is(Items.COAL) && coal <= 0) {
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
                companion.countDelivery(new ItemStack(item, taken));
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
            if (given.containsKey(Items.DIAMOND) || given.containsKey(Items.ANCIENT_DEBRIS)) {
                companion.wit().say(Voice.YOURS);
            }
            if (given.containsKey(Items.ANCIENT_DEBRIS)) {
                companion.say("debris_how", 6000);
            }
            if (given.getOrDefault(Items.GOLD_NUGGET, 0) >= 8) {
                companion.say("nuggets_how", 6000);
            }
        } else {
            if (noRoom || !isThrough()) {
                companion.say(noRoom ? "prospect_no_room" : "prospect_nothing", 0);
                companion.wit().say(Voice.SORRY);
            }
        }
        if (noRoom && !given.isEmpty()) {
            companion.say("prospect_no_room", 0);
        }
    }
}
