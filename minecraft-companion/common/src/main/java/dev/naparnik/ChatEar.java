package dev.naparnik;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.GunBridge;
import dev.naparnik.entity.ItemSense;
import dev.naparnik.entity.Stance;
import dev.naparnik.entity.Voice;
import dev.naparnik.job.OreKind;
import dev.naparnik.platform.Compat;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;

import javax.annotation.Nullable;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Understands ordinary chat phrases in Russian and English. Works on word stems, so "копай", "копать" and "покопай"
 * all mean the same. With several companions a phrase that starts with a name goes to that one only.
 */
public final class ChatEar {
    /** Checked in order: put the specific phrases before the general ones. Every stem of a key must be present. */
    private static final Map<String, Action> PHRASES = new LinkedHashMap<>();

    /** A number and one or two words after it. */
    private static final Pattern AMOUNT = Pattern.compile("(\\d{1,3}) (\\p{L}+)(?: (\\p{L}+))?");
    private static final Map<String, OreKind> ORES = new LinkedHashMap<>();

    static {
        for (String word : new String[]{"самород", "nugget"}) { // before the gold itself
            ORES.put(word, OreKind.NUGGETS);
        }
        for (String word : new String[]{"стержн", "стержен", "blaze", "rod"}) {
            ORES.put(word, OreKind.RODS);
        }
        for (String word : new String[]{"жемчу", "pearl"}) {
            ORES.put(word, OreKind.PEARLS);
        }
        ORES.put("алмаз", OreKind.DIAMOND);
        ORES.put("diamond", OreKind.DIAMOND);
        ORES.put("желез", OreKind.IRON);
        ORES.put("iron", OreKind.IRON);
        ORES.put("золот", OreKind.GOLD);
        ORES.put("gold", OreKind.GOLD);
        ORES.put("угл", OreKind.COAL);
        ORES.put("угол", OreKind.COAL);
        ORES.put("coal", OreKind.COAL);
        ORES.put("мед", OreKind.COPPER);
        ORES.put("copper", OreKind.COPPER);
        ORES.put("редстоун", OreKind.REDSTONE);
        ORES.put("redstone", OreKind.REDSTONE);
        ORES.put("лазурит", OreKind.LAPIS);
        ORES.put("lapis", OreKind.LAPIS);
        for (String word : new String[]{"кварц", "quartz"}) {
            ORES.put(word, OreKind.QUARTZ);
        }
        for (String word : new String[]{"незерит", "незирит", "назерит", "назирит", "обломк", "netherite", "debris"}) {
            ORES.put(word, OreKind.NETHERITE);
        }
        for (String word : new String[]{"порох", "gunpowder", "powder"}) {
            ORES.put(word, OreKind.POWDER);
        }
    }

    private static final String[] HERO_NAMES = {"patrick", "dexter", "sherlock"};

    static {
        put(Action.SET_HOME, "дом здесь", "дом тут", "наша база", "здесь база", "тут база", "home here", "set home");
        put(Action.DEPOSIT, "разгруз", "в сундук", "отнеси", "неси домой", "unload", "deposit");
        put(Action.LEAD_HOME, "домой", "на базу", "заблуд", "где дом", "дорогу дом", "lead home", "take home", "go home", "way home", "i'm lost", "are lost");
        put(Action.DIAMONDS, "ищи алмаз", "найди алмаз", "добыва алмаз", "find diamond");
        put(Action.PROSPECT, "ищи руд", "найди руд", "ищи ресурс", "найди ресурс", "раздел", "сам копа", "иди в шахт", "добывай",
                "split up", "prospect", "find ore", "go mining");
        put(Action.DIAMONDS, "копа алмаз", "за алмаз", "добудь алмаз", "шахт алмаз", "mine diamond");
        put(Action.GOLD, "копа золот", "добудь золот", "шахт золот", "mine gold");
        put(Action.IRON, "копа желез", "добудь желез", "шахт желез", "mine iron");
        put(Action.COAL, "копа угол", "копа угл", "добудь угол", "mine coal");
        put(Action.COLLECT, "по списк", "собери списк", "the list");
        put(Action.BUILD_TOWER, "стро башн", "tower");
        put(Action.BUILD_BRIDGE, "стро мост", "bridge");
        put(Action.BUILD_WALL, "стро стен", "build wall");
        put(Action.BUILD_PORTAL, "стро портал", "сдела портал", "build portal", "make portal");
        put(Action.BUILD_HOUSE, "стро дом", "строй", "build");
        put(Action.CHOP, "руби", "дров", "добудь дерев", "принеси дерев", "chop", "get wood");
        put(Action.FARM, "ферм", "урожа", "пшениц", "farm", "harvest");
        put(Action.RODS, "стержн", "палк огн", "огнен палк", "ифрит", "блейз", "blaze");
        put(Action.PEARLS, "жемчуг", "эндермен", "эндермэн", "pearl", "enderm");
        put(Action.POWDER, "порох", "за патрон", "для патрон", "gunpowder", "ammo");
        put(Action.BARTER, "торг", "пиглин", "обменя", "barter", "piglin", "trade");
        put(Action.FORTRESS, "веди крепост", "вед крепост", "найди крепост", "к крепост", "в крепост", "адск крепост", "крепост ад", "fortress");
        put(Action.STRONGHOLD, "порталу кра", "крепост кра", "стронгхолд", "stronghold", "портал кра", "end portal");
        put(Action.WARPED_FOREST, "искаженн лес", "искажен лес", "зелен лес", "синий лес", "warped forest");
        put(Action.HUNT, "охот", "добудь мяс", "hunt");
        put(Action.MINE, "копа", "шахт", "руду", "mine", "dig");
        put(Action.CALL, "ко мне", "иди сюда", "ты где", "come here");
        put(Action.FOLLOW, "за мной", "пошли", "пойдем", "погнали", "идем", "follow", "let's go");
        put(Action.STAY, "стой", "жди", "стоп", "охраняй", "stay", "wait", "stop");
        put(Action.STATUS, "статус", "что делаешь", "чем занят", "status");
    }

    private ChatEar() {
    }

    private static void put(Action action, String... phrases) {
        for (String phrase : phrases) {
            PHRASES.put(phrase, action);
        }
    }

    /** Called on the server thread for every chat message. */
    public static void hear(ServerPlayer player, String message) {
        List<CompanionEntity> companions = Companions.loaded(player);
        if (companions.isEmpty() || message.length() > 100) {
            return;
        }
        String text = normalize(message);
        CompanionEntity named = null;
        for (CompanionEntity companion : companions) {
            if (text.contains(normalize(companion.getName().getString()))) {
                named = companion;
                break;
            }
        }
        // Several players online: react only when addressed by name, so that small talk is not taken for an order.
        if (named == null && player.server.getPlayerCount() > 1) {
            return;
        }
        List<CompanionEntity> addressed = named != null ? List.of(named) : companions;
        Predicate<ItemStack> wanted = requestedItems(text, addressed.get(0));
        if (wanted != null) {
            Actions.hand(addressed.get(0), player, wanted, 64);
            return;
        }
        if (writeList(addressed.get(0), player, text)) {
            return;
        }
        if (text.contains("свисток") || text.contains("whistle")) {
            CompanionCommand.whistle(player);
            return;
        }
        if (Knowledge.asksForNextStep(text)) {
            Actions.perform(addressed.get(0), player, Action.NEXT_STEP);
            return;
        }
        String topic = Knowledge.topicOf(text);
        if (topic != null) {
            addressed.get(0).tell("know_" + topic);
            return;
        }
        String ownName = normalize(addressed.get(0).getName().getString());
        if (setHabits(addressed.get(0), text.startsWith(ownName) ? text.substring(ownName.length()) : text)) {
            return;
        }
        Action action = understand(text);
        if (action == Action.CALL) {
            Companions.callAll(player);
        } else if (action != null) {
            for (CompanionEntity companion : addressed) {
                Actions.perform(companion, player, action);
            }
        } else {
            smallTalk(addressed.get(0), text);
        }
    }

    /** "принеси 20 железа и 5 алмазов", "bring 20 iron and 5 diamonds". */
    private static boolean writeList(CompanionEntity companion, ServerPlayer player, String text) {
        if (Stream.of("принес", "добуд", "добыва", "собер", "накопа", "копа", "найди", "нужн", "bring", "collect", "get", "mine", "fetch", "need", "find").noneMatch(text::contains)) {
            return false;
        }
        Matcher amounts = AMOUNT.matcher(text);
        boolean any = false;
        while (amounts.find()) {
            OreKind kind = ORES.entrySet().stream().filter(ore -> amounts.group(2).startsWith(ore.getKey()) || amounts.group(3) != null && amounts.group(3).startsWith(ore.getKey()))
                    .map(Map.Entry::getValue).findFirst().orElse(null);
            if (kind != null) {
                if (!any) {
                    companion.wishes().clear();
                }
                any = true;
                companion.wishes().want(kind, Integer.parseInt(amounts.group(1)));
            }
        }
        if (any && !companion.isDowned()) {
            Actions.collect(companion, player);
        }
        return any;
    }

    /** Fighting style, shouting and looks: "в атаку", "не дерись", "не ори", "стань Декстером". */
    private static boolean setHabits(CompanionEntity companion, String text) {
        boolean not = containsWordPart(text, "не") || containsWordPart(text, "хватит") || text.contains("don't");
        if (text.contains("тише") || not && (containsWordPart(text, "ори") || containsWordPart(text, "орать") || text.contains("крич") || text.contains("shout"))) {
            companion.wit().say(Voice.POINT_TAKEN); // his last word
            companion.setShouts(false);
            companion.say("shout_off", 0);
        } else if (text.contains("крикн") || text.contains("лисбон") || text.contains("lisbon")
                || text.contains("тереза") || text.contains("teresa")) {
            companion.shoutOnDemand();
        } else if (containsWordPart(text, "фраз") || text.contains("phrase") || text.contains("say something")) {
            companion.wit().recite();
        } else if (containsWordPart(text, "ори") || text.contains("кричи") || text.contains("shout")) {
            companion.setShouts(true);
            companion.say("shout_on", 0);
            companion.shoutOnDemand();
        } else if (not && (text.contains("дерись") || text.contains("атак") || text.contains("fight"))) {
            setStance(companion, Stance.PASSIVE);
        } else if (text.contains("атак") || text.contains("в бой") || text.contains("attack")) {
            setStance(companion, Stance.AGGRESSIVE);
        } else if (text.contains("защищай") || text.contains("defend")) {
            setStance(companion, Stance.DEFENSIVE);
        } else if (text.contains("стань") || containsWordPart(text, "будь") || text.contains("become")) {
            for (int skin = 0; skin < CompanionEntity.SKINS; skin++) {
                if (text.contains(normalize(CompanionEntity.skinName(skin))) || skin < HERO_NAMES.length && text.contains(HERO_NAMES[skin])) {
                    companion.changeSkin(skin);
                    companion.say("new_look", 0);
                    return true;
                }
            }
            return false;
        } else {
            return false;
        }
        return true;
    }

    private static void setStance(CompanionEntity companion, Stance stance) {
        companion.setStance(stance);
        companion.say("stance_" + stance.name().toLowerCase(Locale.ROOT), 0);
        companion.wit().say(Voice.POINT_TAKEN);
    }

    @Nullable
    public static Action understand(String text) {
        String normalized = normalize(text);
        for (Map.Entry<String, Action> phrase : PHRASES.entrySet()) {
            boolean all = true;
            for (String stem : phrase.getKey().split(" ")) {
                all &= containsWordPart(normalized, stem);
            }
            if (all) {
                return phrase.getValue();
            }
        }
        return null;
    }

    /** Short stems must start a word, otherwise "ко" would be found almost everywhere. */
    private static boolean containsWordPart(String text, String stem) {
        return stem.length() > 3 ? text.contains(stem) : (" " + text).contains(" " + stem);
    }

    private static String normalize(String text) {
        return text.toLowerCase(Locale.ROOT).replace('ё', 'е').replaceAll("[^\\p{L}\\p{Nd}' ]", " ").replaceAll("\\s+", " ").trim();
    }

    /** "дай еду", "дай патроны", "give wood"... */
    @Nullable
    private static Predicate<ItemStack> requestedItems(String text, CompanionEntity companion) {
        if (!containsWordPart(text, "дай") && !containsWordPart(text, "отдай") && !containsWordPart(text, "give")) {
            return null;
        }
        if (text.contains("все") || text.contains("all") || text.contains("лут")) {
            return stack -> !ItemSense.isPersonal(stack, companion);
        }
        if (containsWordPart(text, "ед") || text.contains("поесть") || text.contains("food")) {
            return stack -> Compat.foodValue(stack, companion) > 0;
        }
        if (text.contains("патрон") || text.contains("ammo")) {
            return GunBridge::isAmmo;
        }
        if (text.contains("факел") || text.contains("torch")) {
            return stack -> ItemSense.path(stack).equals("torch");
        }
        if (text.contains("алмаз") || text.contains("diamond")) {
            return stack -> ItemSense.path(stack).equals("diamond");
        }
        if (text.contains("желез") || text.contains("iron")) {
            return stack -> ItemSense.path(stack).equals("raw_iron") || ItemSense.path(stack).equals("iron_ingot");
        }
        if (text.contains("золот") || text.contains("gold")) {
            return stack -> ItemSense.path(stack).equals("raw_gold") || ItemSense.path(stack).equals("gold_ingot");
        }
        if (containsWordPart(text, "угол") || containsWordPart(text, "угля") || text.contains("coal")) {
            return stack -> ItemSense.path(stack).equals("coal");
        }
        if (text.contains("дерев") || text.contains("доск") || text.contains("бревн") || text.contains("wood")) {
            return stack -> ItemSense.isLog(stack) || ItemSense.isPlanks(stack);
        }
        if (text.contains("камен") || text.contains("булыж") || text.contains("блок") || text.contains("stone") || text.contains("block")) {
            return ItemSense::isBuildingBlock;
        }
        return null;
    }

    private static void smallTalk(CompanionEntity companion, String text) {
        if (text.contains("привет") || text.contains("здоров") || text.contains("салам") || containsWordPart(text, "hello") || containsWordPart(text, "hi ")) {
            companion.say("hello", 40);
        } else if (text.contains("как дела") || text.contains("как ты") || text.contains("how are you")) {
            companion.say("fine", 40);
        } else if (text.contains("спасибо") || text.contains("молодец") || text.contains("красав") || text.contains("thank")) {
            companion.say("thanks", 40);
        }
    }
}
