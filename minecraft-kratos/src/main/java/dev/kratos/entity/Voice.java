package dev.kratos.entity;

import java.util.List;
import java.util.Locale;

/**
 * His voice. The recordings are not part of the public sources: they go into voice/assets/kratos (sounds.json and sounds/*.ogg),
 * and without them he is silent. A shout has many takes under one name; the words have one each.
 */
public enum Voice {
    /** A short one with a light blow, a deeper one with a heavy blow, a roar with the greatest. */
    LIGHT(8, 1.0F),
    HEAVY(14, 1.2F),
    RAGE(27, 1.6F),
    ROAR(36, 2.2F),
    /** For seconds on end: when his rage breaks out, and now and then with the greatest of his blows. */
    CRY(57, 2.8F),
    /** A leap, a throw, a chain on its way. */
    EFFORT(8, 0.9F),
    /** Somebody comes apart in his hands: what he shouts, and what one hears of the other. */
    TEAR(37, 1.6F),
    FLESH(16, 1.3F),
    /** A blade goes into somebody he holds; and the ground bursts where the blades come down. */
    STAB(17, 1.3F),
    BLAST(28, 2.0F),
    PAIN(12, 1.1F),

    RETURNED("Zeus! Your son has returned! I bring the destruction of Olympus!", 141, 3.0F),
    OATH("The hands of death could not defeat me, the Sisters of Fate could not hold me, and you will not see the end of this day! I will have my revenge!", 245, 2.2F),
    FATE("The Sisters of Fate could not hold me, and you will not see the end of this day! I will have my revenge!", 185, 2.2F),
    LIVED("I have lived as a warrior. I have died as a god.", 117, 1.4F),
    SACRIFICE("Having suffered the ultimate sacrifice, I have been denied release.", 104, 1.4F),
    DEFEAT("I will defeat Olympus! I will have my revenge!", 151, 2.4F),
    GATES("The gates of Hades have never held me.", 61, 1.4F),
    HANDS("The hands of death could not defeat me.", 46, 1.4F),
    REVENGE("I will have my revenge!", 48, 1.9F),
    DENY("Do not deny me my revenge!", 42, 1.7F),
    FINISHED("We are not finished.", 44, 1.4F),
    SHOW("Show yourself!", 16, 1.7F),
    TRICKS("Another one of your tricks?", 31, 1.4F),
    COWARD("Face me, coward!", 26, 1.7F),
    WARRIOR("A true warrior does not hide.", 40, 1.7F),
    PREPARE("Then prepare for your death.", 39, 1.7F),
    FALL("They will fall as well.", 40, 1.4F),
    SUFFER("Let them suffer.", 23, 1.4F),
    MY_WAR("No! This is my war. Not yours!", 68, 1.7F),
    HAD_TO_BE("I did what had to be done.", 37, 1.4F),
    OVERESTIMATE("Olympians overestimate themselves.", 56, 1.4F),
    HELPFUL("You have been truly helpful.", 36, 1.4F),
    CALM("Calm yourself.", 18, 1.4F),
    MEANING("What is the meaning of this?", 28, 1.4F),
    CONCERN("Your child is not my concern.", 56, 1.4F),
    LOST("All I remember is what I have lost.", 68, 1.4F),
    FEAR("Fear is a heavy burden.", 47, 1.4F),
    MATTER("It does not matter what you are.", 42, 1.4F),
    ELSEWHERE("My concerns lay elsewhere.", 45, 1.4F),
    DEAD("The God of the Underworld is dead.", 63, 1.4F),
    FLY("To catch a fly from the ass of Zeus is not worth my time.", 95, 1.4F),
    GAMES("I have no time for games.", 34, 1.4F),
    NOTHING("I will stop at nothing.", 28, 1.4F),
    WEAPONS("I have weapons.", 27, 1.4F),
    QUICK("Make it quick.", 16, 1.4F),
    BE_QUICK("Be quick with your words.", 29, 1.4F),
    JOURNEY("Our journey is far from over.", 34, 1.4F),
    WEAK("Hope is for the weak.", 23, 1.4F),
    SEE_ONLY("I see only what I have come to destroy!", 77, 1.7F),
    END_THIS("It's time to end this.", 35, 1.7F),
    RUIN("The world stands in ruin.", 33, 1.4F),
    VENGEANCE("She died because of my need for vengeance.", 80, 1.4F),
    ENDS_NOW("My vengeance ends now.", 68, 1.6F),
    NO_WRONG("I did you no wrong.", 25, 1.4F),
    FEARS("His fears will not matter.", 37, 1.4F),
    TASKED("I was tasked by the gods to kill Ares.", 53, 1.4F),
    LEARN("You should learn that now.", 31, 1.4F),
    SENT_ME("You sent me to my death?", 33, 1.4F);

    static final List<Voice> ARRIVAL = List.of(RETURNED);
    static final List<Voice> CALLED = List.of(MEANING, BE_QUICK, QUICK);
    /** Called right after he has been down on his knee. */
    static final List<Voice> CALLED_BACK = List.of(SENT_ME);
    static final List<Voice> STAY = List.of(CALM, QUICK, BE_QUICK, ELSEWHERE);
    static final List<Voice> FOLLOW = List.of(JOURNEY, NOTHING, FINISHED, MY_WAR);
    static final List<Voice> THANKS = List.of(HELPFUL);
    /** The owner has struck him. */
    static final List<Voice> STRUCK = List.of(NO_WRONG);
    static final List<Voice> ENEMY = List.of(SHOW, COWARD, WARRIOR, PREPARE, SEE_ONLY, MATTER, END_THIS, WEAPONS);
    /** Those who appear and disappear, or let others do the work for them. */
    static final List<Voice> TRICKSTER = List.of(TRICKS, SHOW, COWARD);
    static final List<Voice> SMALL_ENEMY = List.of(FLY, GAMES);
    static final List<Voice> GREAT_ENEMY = List.of(OATH, FATE, DEFEAT, SEE_ONLY, REVENGE, PREPARE, END_THIS, DENY);
    /** Many of them at once. */
    static final List<Voice> CROWD = List.of(FATE, DEFEAT, REVENGE, SEE_ONLY);
    static final List<Voice> VICTORY = List.of(FALL, SUFFER, HAD_TO_BE, CONCERN, FEARS, LEARN);
    static final List<Voice> GREAT_VICTORY = List.of(OVERESTIMATE, HAD_TO_BE);
    static final List<Voice> WITHER_DEAD = List.of(DEAD);
    static final List<Voice> DRAGON_DEAD = List.of(ENDS_NOW);
    static final List<Voice> RISEN = List.of(FATE, GATES, HANDS, FINISHED);
    static final List<Voice> THOUGHT = List.of(LIVED, SACRIFICE, LOST, FEAR, WEAK, RUIN, VENGEANCE, TASKED);

    /** Whether the recordings are there. */
    public static final boolean RECORDED = Voice.class.getResource("/assets/kratos/sounds.json") != null;

    /** The words, or null if it is only a shout. */
    public final String text;
    public final int ticks;
    public final float volume;

    Voice(int ticks, float volume) {
        this(null, ticks, volume);
    }

    Voice(String text, int ticks, float volume) {
        this.text = text;
        this.ticks = ticks;
        this.volume = volume;
    }

    /** What there is to say about this enemy. */
    static List<Voice> about(net.minecraft.world.entity.LivingEntity enemy, int many) {
        if (enemy.getMaxHealth() >= 80.0F) {
            return GREAT_ENEMY;
        }
        if (many >= 5) {
            return CROWD;
        }
        if (enemy instanceof net.minecraft.world.entity.monster.EnderMan || enemy instanceof net.minecraft.world.entity.monster.SpellcasterIllager || enemy instanceof net.minecraft.world.entity.monster.Witch) {
            return TRICKSTER;
        }
        return enemy.getMaxHealth() <= 8.0F ? SMALL_ENEMY : ENEMY;
    }

    public String key() {
        return "voice." + name().toLowerCase(Locale.ROOT);
    }

    public boolean isWords() {
        return text != null;
    }

    boolean isLouder() {
        return this == RAGE || this == ROAR || this == CRY || this == TEAR || this == PAIN;
    }
}
