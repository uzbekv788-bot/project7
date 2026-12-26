package dev.naparnik.job;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Hands;
import dev.naparnik.entity.Voice;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Predicate;

/** Goes somewhere, gets something, and brings the owner what is new in his bag. */
abstract class TripJob implements Job {
    protected final CompanionEntity companion;
    protected final Hands hands;
    protected final Level level;
    protected final Trek trek;
    private final Map<Item, Integer> before = new HashMap<>();
    private boolean bringing;

    TripJob(CompanionEntity companion) {
        this.companion = companion;
        this.hands = companion.hands();
        this.level = companion.level();
        this.trek = new Trek(companion);
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty()) {
                before.merge(stack.getItem(), stack.getCount(), Integer::sum);
            }
        }
    }

    @Override
    public final boolean tick() {
        return bringing ? bring() : work();
    }

    @Override
    public String state() {
        return bringing ? "bringing " + trek : doing();
    }

    protected abstract String doing();

    /** One tick away from the owner. False if there is nothing to do and nothing to bring. */
    protected abstract boolean work();

    /** What the owner should get, as far as it is new. */
    protected abstract boolean isPrize(ItemStack stack);

    /** What he says when he hands it over. */
    protected abstract String phrase();

    protected final int gained(Predicate<ItemStack> filter) {
        int now = hands.count(filter);
        int then = before.entrySet().stream().filter(entry -> filter.test(new ItemStack(entry.getKey()))).mapToInt(Map.Entry::getValue).sum();
        return Math.max(0, now - then);
    }

    /** What of it he had before counts as well. */
    protected final void bringAll() {
        before.keySet().removeIf(item -> isPrize(new ItemStack(item)));
    }

    /** Just before he sets out for home. */
    protected void prepare() {
    }

    /** Home with it, if there is anything. */
    protected final boolean goBack() {
        prepare();
        bringing = gained(this::isPrize) > 0;
        return bringing;
    }

    /** Nothing to be had here: tells the owner why. */
    protected final boolean giveUp(String phrase) {
        if (goBack()) {
            return true;
        }
        companion.say(phrase, 0);
        companion.wit().say(Voice.MAYBE_NOT);
        return false;
    }

    protected void finished() {
    }

    @Nullable
    private Journey home;

    /** One tick on the way back to the owner. False once he can simply run up to them. */
    private boolean goHome(Player owner) {
        if (level.dimension() != Level.NETHER || companion.distanceTo(owner) < 64.0F && home == null) {
            return trek.toOwner(owner);
        }
        home = home == null ? new Journey(companion) : home;
        return companion.distanceTo(owner) > 32.0F && home.to(owner.blockPosition(), 24.0D) == Hands.Walk.MOVING;
    }

    @Override
    public final Map<Item, Integer> spoils() {
        return parcel();
    }

    private Map<Item, Integer> parcel() {
        Map<Item, Integer> things = new HashMap<>();
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (!stack.isEmpty() && isPrize(stack)) {
                things.merge(stack.getItem(), stack.getCount(), Integer::sum);
            }
        }
        things.replaceAll((item, count) -> count - before.getOrDefault(item, 0));
        things.values().removeIf(count -> count <= 0);
        return things;
    }

    private boolean bring() {
        Player owner = companion.owner();
        if (owner == null) {
            if (!companion.bringAcross(parcel())) {
                companion.getNavigation().stop(); // waits until they are back in the game
            }
            return true;
        }
        if (companion.isAwayFrom(owner)) {
            if (!goHome(owner)) {
                companion.goToOwner();
            }
            return true;
        }
        int given = 0;
        for (int i = 0; i < companion.storage().getContainerSize(); i++) {
            ItemStack stack = companion.storage().getItem(i);
            if (stack.isEmpty() || !isPrize(stack)) {
                continue;
            }
            Item item = stack.getItem();
            int fresh = hands.count(other -> other.is(item)) - before.getOrDefault(item, 0);
            if (fresh > 0) {
                given += Companions.handOver(companion, (ServerPlayer) owner, other -> other.is(item), fresh);
            }
        }
        companion.say(given > 0 ? phrase() : "prospect_no_room", 0, given);
        companion.wit().say(Voice.HI);
        finished();
        return false;
    }
}
