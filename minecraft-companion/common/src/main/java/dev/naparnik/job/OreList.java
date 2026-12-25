package dev.naparnik.job;

import dev.naparnik.entity.Hands;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;

import javax.annotation.Nullable;
import java.util.EnumMap;
import java.util.Map;
import java.util.function.Predicate;
import java.util.function.ToIntFunction;

/** So much of every ore the owner wants, and so much they have got already. */
public final class OreList {
    public static final int MOST = 640;
    /** Coal for his own torches and for smelting; it does not count. */
    static final int OWN_COAL = 8;

    private final Map<OreKind, Integer> wanted = new EnumMap<>(OreKind.class);
    private final Map<OreKind, Integer> brought = new EnumMap<>(OreKind.class);
    /** Sets out again for the same when he has brought it, until he gets another order. */
    private boolean endless;

    public static OreList endless(OreKind kind, int amount) {
        OreList list = new OreList();
        list.want(kind, amount);
        list.endless = true;
        return list;
    }

    public void want(OreKind kind, int amount) {
        wanted.put(kind, Math.max(0, Math.min(MOST, amount)));
    }

    public int wanted(OreKind kind) {
        return wanted.getOrDefault(kind, 0);
    }

    public int brought(OreKind kind) {
        return brought.getOrDefault(kind, 0);
    }

    public boolean isEndless() {
        return endless;
    }

    public boolean isEmpty() {
        return wanted.values().stream().allMatch(amount -> amount == 0);
    }

    public void clear() {
        wanted.clear();
        brought.clear();
    }

    /** The same list from the beginning. */
    public void restart() {
        brought.clear();
    }

    public void bring(OreKind kind, int amount) {
        brought.merge(kind, amount, Integer::sum);
    }

    /** What he could hand over right now. */
    static int carried(OreKind kind, Hands hands) {
        int count = hands.count(stack -> stack.is(kind.item));
        return kind == OreKind.COAL ? Math.max(0, count - OWN_COAL) : count;
    }

    public int missing(OreKind kind, Hands hands) {
        return Math.max(0, wanted(kind) - brought(kind) - carried(kind, hands));
    }

    public boolean isComplete(Hands hands) {
        for (OreKind kind : wanted.keySet()) {
            if (missing(kind, hands) > 0) {
                return false;
            }
        }
        return true;
    }

    /** Everything has been handed over. */
    public boolean isDone() {
        for (OreKind kind : wanted.keySet()) {
            if (brought(kind) < wanted(kind)) {
                return false;
            }
        }
        return true;
    }

    /** 32 × raw iron, 5 × diamond */
    public Component describe() {
        return describe(this::wanted, kind -> true);
    }

    /** What is still to be brought of those. */
    public Component describeRest(Predicate<OreKind> which) {
        return describe(kind -> Math.max(0, wanted(kind) - brought(kind)), which);
    }

    private static Component describe(ToIntFunction<OreKind> amount, Predicate<OreKind> which) {
        MutableComponent text = Component.empty();
        for (OreKind kind : OreKind.values()) {
            if (which.test(kind) && amount.applyAsInt(kind) > 0) {
                text.append(text.getSiblings().isEmpty() ? "" : ", ").append(amount.applyAsInt(kind) + " × ").append(Component.translatable(kind.key()));
            }
        }
        return text;
    }

    /** Whether anything of those is still to be brought. */
    public boolean lacks(Predicate<OreKind> which) {
        for (OreKind kind : wanted.keySet()) {
            if (which.test(kind) && brought(kind) < wanted(kind)) {
                return true;
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ on disk and on the owner's screen

    /** "wanted/got" for every kind in turn. */
    public String write(@Nullable Hands hands) {
        StringBuilder text = new StringBuilder();
        for (OreKind kind : OreKind.values()) {
            text.append(text.isEmpty() ? "" : ",").append(wanted(kind)).append('/').append(brought(kind) + (hands == null ? 0 : carried(kind, hands)));
        }
        return text.toString();
    }

    public static OreList read(String text) {
        OreList list = new OreList();
        String[] parts = text.split(",");
        for (int i = 0; i < parts.length && OreKind.byId(i) != null; i++) {
            String[] numbers = parts[i].split("/");
            if (numbers.length == 2) {
                try {
                    list.want(OreKind.byId(i), Integer.parseInt(numbers[0]));
                    list.brought.put(OreKind.byId(i), Integer.parseInt(numbers[1]));
                } catch (NumberFormatException e) {
                    return new OreList();
                }
            }
        }
        return list;
    }

    /** One that starts all over again, see {@link #endless(OreKind, int)}. */
    public static OreList readEndless(String text) {
        OreList list = read(text);
        list.endless = true;
        return list;
    }
}
