package dev.naparnik;

import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.platform.Compat;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.LinkedHashMap;
import java.util.Map;

/** What he knows about the game: answers questions, and tells the owner what comes next on the way to the dragon. */
public final class Knowledge {
    /** Words of a question to a topic. More exact ones first; all stems of a key have to be there. */
    private static final Map<String, String> TOPICS = new LinkedHashMap<>();

    static {
        topic("ammo", "патрон", "порох", "пул", "ammo", "gunpowder", "bullet");
        topic("golden_carrot", "золот морков", "морков", "самород", "golden carrot", "carrot", "nugget");
        topic("golden_apple", "золот яблок", "яблок", "golden apple", "apple");
        topic("fire_resistance", "огнестойк", "огнеупор", "от лав", "fire resist", "against lava");
        topic("eye", "око", "глаз эндер", "глаз края", "eye ender", "ender eye");
        topic("pearl", "жемчуг", "перл", "эндермен", "эндермэн", "pearl", "enderman", "endermen");
        topic("blaze", "стержн", "палк огн", "огнен палк", "ифрит", "блейз", "blaze");
        topic("stronghold", "крепост края", "стронгхолд", "портал края", "портал в край", "stronghold", "end portal");
        topic("fortress", "адск крепост", "крепост", "fortress");
        topic("dragon", "дракон", "пройти игр", "пройти майнкрафт", "dragon", "beat game", "finish game", "win game");
        topic("portal", "портал", "попасть ад", "попасть незер", "portal", "get nether");
        topic("obsidian", "обсидиан", "obsidian");
        topic("piglin", "пиглин", "свин", "торгов ад", "piglin", "barter");
        topic("hoglin", "хоглин", "hoglin");
        topic("ghast", "гаст", "ghast");
        topic("netherite", "незерит", "древн облом", "netherite", "ancient debris");
        topic("bastion", "бастион", "bastion");
        topic("wither", "визер", "иссушит", "wither");
        topic("nether", "незер", "нижн мир", " аду", " ад", "nether");
        topic("end", "энд", "край", "end city", "the end");
        topic("elytra", "элитр", "крыль", "elytra");
        topic("enchanting", "зачар", "чары", "enchant");
        topic("potion", "зель", "варк", "potion", "brew");
        topic("anvil", "наковал", "починить", "anvil", "repair");
        topic("villager", "жител", "торгов", "деревн", "villager", "village", "trade");
        topic("diamond", "алмаз", "diamond");
        topic("iron", "желез", "iron");
        topic("gold", "золот", "gold");
        topic("creeper", "крипер", "creeper");
        topic("food", "еда", "еду", "голод", "food", "hungry");
        topic("shield", "щит", "shield");
        topic("sleep", "ночь", "спать", "фантом", "night", "sleep", "phantom");
        topic("totem", "тотем", "бессмерт", "totem", "undying");
        topic("bucket", "ведр", "упасть", "падени", "bucket", "falling");
        topic("fight", "драться", "сражаться", "бой", "крит", "fight", "combat", "critical");
        topic("armor", "брон", "нагрудник", "armor", "armour", "chestplate");
        topic("lava", "лав", "lava");
        topic("skeleton", "скелет", "skeleton");
        topic("spider", "паук", "паутин", "spider");
        topic("warden", "вардан", "варден", "хранител", "warden", "deep dark");
        topic("beacon", "маяк", "beacon");
        topic("mending", "починк", "мендинг", "mending");
        topic("list", "список", "списк", "list");
        topic("ore_key", "достать руд", "высоко", "отмет", "клавиш", "mark", "key");
        topic("death", "умр", "умер", "потеря вещ", "die", "death", "lose item");
    }

    private Knowledge() {
    }

    private static void topic(String name, String... keys) {
        for (String key : keys) {
            TOPICS.put(key, name);
        }
    }

    /** The topic of a question like "как найти крепость?" or "what do I need blaze rods for", or null if it is no question he knows. */
    @Nullable
    public static String topicOf(String text) {
        String padded = " " + text + " ";
        boolean question = false;
        for (String word : new String[]{" как ", " где ", " что ", " зачем ", " чем ", " откуда ", " сколько ", " почему ", " расскажи ", " объясни ", " how ", " where ", " what ", " why ", " explain ", " tell me about "}) {
            question |= padded.contains(word);
        }
        if (!question) {
            return null;
        }
        for (Map.Entry<String, String> topic : TOPICS.entrySet()) {
            boolean all = true;
            for (String stem : topic.getKey().trim().split(" ")) {
                all &= stem.length() > 3 ? padded.contains(stem) : padded.contains(" " + stem);
            }
            if (all) {
                return topic.getValue();
            }
        }
        return null;
    }

    public static Iterable<String> topics() {
        return new java.util.TreeSet<>(TOPICS.values());
    }

    /** "What next?" as nobody else asks. */
    public static boolean asksForNextStep(String text) {
        return text.contains("что дальше") || text.contains("что делать") || text.contains("что теперь") || text.contains("what next") || text.contains("what now")
                || text.contains("what should i do") || text.contains("what to do");
    }

    // ------------------------------------------------------------------ the way to the dragon

    /** The next thing to do, from what the owner has achieved so far and carries right now. */
    public static String nextStep(ServerPlayer owner, CompanionEntity companion) {
        boolean nether = owner.level().dimension() == Level.NETHER;
        if (owner.level().dimension() == Level.END) {
            return Compat.hasDone(owner, "end/kill_dragon") ? "dragon_dead" : "fight_dragon";
        }
        if (Compat.hasDone(owner, "end/kill_dragon")) {
            return "dragon_dead";
        }
        int rods = has(owner, companion, Items.BLAZE_ROD) + has(owner, companion, Items.BLAZE_POWDER) / 2;
        int pearls = has(owner, companion, Items.ENDER_PEARL);
        int eyes = has(owner, companion, Items.ENDER_EYE);
        if (eyes >= 12) {
            return nether ? "go_back" : "find_stronghold";
        }
        if (rods + eyes / 2 >= 6 && pearls + eyes >= 12) {
            return "craft_eyes";
        }
        if (!Compat.hasDone(owner, "story/enter_the_nether") && !nether) {
            if (has(owner, companion, Items.IRON_PICKAXE) == 0 && has(owner, companion, Items.DIAMOND_PICKAXE) == 0 && !Compat.hasDone(owner, "story/iron_tools")) {
                return "get_iron";
            }
            if (has(owner, companion, Items.DIAMOND_PICKAXE) == 0 && !Compat.hasDone(owner, "story/form_obsidian")) {
                return "get_diamonds";
            }
            return has(owner, companion, Items.OBSIDIAN) >= 10 ? "build_portal" : "get_obsidian";
        }
        if (!nether) {
            return rods + eyes / 2 < 6 ? "return_to_nether" : "get_pearls";
        }
        if (rods + eyes / 2 < 6) {
            return Compat.hasDone(owner, "nether/find_fortress") ? "get_rods" : "find_fortress";
        }
        return "get_pearls";
    }

    private static int has(ServerPlayer owner, CompanionEntity companion, Item item) {
        return owner.getInventory().countItem(item) + companion.hands().count((ItemStack stack) -> stack.is(item));
    }
}
