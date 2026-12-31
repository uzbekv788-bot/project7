package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.platform.Compat;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.Zombie;
import net.minecraft.world.entity.npc.AbstractVillager;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

import javax.annotation.Nullable;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Drops one of his lines when the moment is right. They are the lines of one particular man, so only that look has them.
 * Answers to the owner come every time. Remarks are rare: a minute between any two, and much longer before he repeats himself.
 */
public final class Wit {
    private static final int GAP = 1200;
    /** The one whose voice it is. */
    private static final int SKIN = 0;
    private static final int CROWD = 4;
    /** Fighting the same one for so long is no fun any more. */
    private static final int LONG_FIGHT = 160;
    /** The owner has been in the same place for so long that he would like to go on. */
    private static final int BORED = 1800;
    /** Between two merry remarks in a fight. */
    private static final int CHEER_GAP = 400;
    /** After so long he says hello again when the owner opens his bag. */
    private static final int GREETING_GAP = 2400;
    /** So long he remembers that the owner has died. */
    private static final int MOURNING = 6000;
    /** Somebody with so many hearts is worth a word of his own. */
    private static final float BIG = 60.0F;

    private final CompanionEntity companion;
    private final Map<Voice, Integer> resting = new EnumMap<>(Voice.class);
    private int nextLine;
    private int nextGreeting = 200;
    @Nullable
    private LivingEntity warnedAbout;
    private int warnedUntil;
    private boolean won;
    private int wonAt;
    /** The owner has killed somebody who was after him. */
    private boolean saved;
    /** The last one he has beaten was a nuisance, or has got to know his sword. */
    private boolean annoyed;
    private boolean struck;
    /** One of the last he has beaten was a zombie. */
    private boolean zombie;
    @Nullable
    private LivingEntity opponent;
    private int opponentSince;
    private int lastFight;
    private int nextCheer;
    private int cheers;
    private int recited;
    /** How often he has already chosen between several lines, by the first one of them. */
    private final Map<Voice, Integer> turns = new EnumMap<>(Voice.class);
    /** The owner has died, and he has not seen them since. */
    private int mournsUntil;
    /** Whom he or the owner has beaten: a cheat, or somebody big. */
    private boolean fraud;
    private boolean bigOne;
    private boolean ownersBigOne;
    /** The most who have been after them at once in this fight, and whether it was a crowd that is gone now. */
    private int most;
    private boolean relieved;
    private int ownerLevel = -1;
    private String world = "";
    /** An answer to be given as soon as he has finished shouting. */
    @Nullable
    private Voice next;
    @Nullable
    private Voice last;
    private int said;

    Wit(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Remarks on something that has happened, unless he has remarked on something else lately. */
    public boolean quip(Voice line) {
        if (companion.tickCount < nextLine || companion.isShouting() || !say(line)) {
            return false;
        }
        nextLine = companion.tickCount + GAP;
        return true;
    }

    /** One of several lines that all fit: they take turns, so that he does not always say the same. */
    public Voice turn(Voice... lines) {
        int round = turns.merge(lines[0], 1, Integer::sum) - 1;
        for (int i = 0; i < lines.length; i++) {
            Voice line = lines[Math.floorMod(round + i, lines.length)];
            if (isRested(line)) {
                return line;
            }
        }
        return lines[Math.floorMod(round, lines.length)];
    }

    /** Has to say no to the owner. */
    public void refuse() {
        answer(turn(Voice.MAYBE_NOT, Voice.NOT_LIKE_THAT, Voice.DIFFERENT));
    }

    /** It has turned out that it does not work. */
    public void giveUp() {
        say(turn(Voice.MAYBE_NOT, Voice.NOT_LIKE_THAT, Voice.DIFFERENT));
    }

    /** Is back with what he has got. */
    public void present() {
        say(turn(Voice.HI, Voice.HAVE_IT, Voice.HOW_I_DO, Voice.ROCKET_SURGERY));
    }

    /** Answers an order: every time, at once, whatever he was just saying. */
    public void answer(Voice line) {
        if (isSpeaker()) {
            next = null;
            companion.hush();
            say(line);
        }
    }

    /** The owner turns to him after a while. */
    void greet() {
        if (companion.tickCount > nextGreeting && companion.getTarget() == null && !companion.isShouting()) {
            say(turn(Voice.HI, Voice.GOOD_TO_SEE));
        }
    }

    private boolean isSpeaker() {
        return !companion.level().isClientSide && companion.skin() == SKIN && companion.shouts() && !companion.isDowned() && !companion.isNapping();
    }

    /** Answers the owner: every time, and if he is in the middle of a sentence, right after it. */
    public boolean say(Voice line) {
        if (!isSpeaker() || !line.isLine() || companion.tickCount < resting.getOrDefault(line, 0)) {
            return false;
        }
        if (companion.isShouting()) {
            next = line;
            return true;
        }
        resting.put(line, companion.tickCount + line.rest);
        nextGreeting = line == Voice.HI || line == Voice.GOOD_TO_SEE ? companion.tickCount + GREETING_GAP : nextGreeting;
        last = line;
        said++;
        companion.shoutNow(line);
        return true;
    }

    /** How many lines he has dropped since he was loaded. */
    public int said() {
        return said;
    }

    @Nullable
    public Voice last() {
        return last;
    }

    /** Tells his name even if he has told it lately. */
    void introduce() {
        resting.remove(Voice.MY_NAME);
        say(Voice.MY_NAME);
    }

    /** The owner asks for his lines: one after another, every time the next one. */
    public void recite() {
        List<Voice> lines = Arrays.stream(Voice.values()).filter(Voice::isLine).toList();
        if (!companion.isShouting()) {
            companion.shoutNow(lines.get(recited++ % lines.size()));
        }
    }

    /** What one says thank you for. */
    static boolean isWelcome(ItemStack gift, CompanionEntity companion) {
        return GunBridge.isGun(gift) || GunBridge.isAmmo(gift) || ItemSense.isMeleeWeapon(gift) || ItemSense.isBow(gift) || ItemSense.isPickaxe(gift)
                || ItemSense.armorSlot(gift) != null || Compat.foodValue(gift, companion) > 0;
    }

    void warned(LivingEntity danger) {
        warnedAbout = danger;
        warnedUntil = companion.tickCount + 600;
    }

    /** He or the owner has killed a monster. */
    public void onKill(LivingEntity victim, boolean his) {
        if (victim instanceof Enemy) {
            won = true;
            wonAt = companion.tickCount;
        }
        zombie |= victim instanceof Zombie;
        fraud |= victim instanceof net.minecraft.world.entity.monster.Witch || victim instanceof net.minecraft.world.entity.monster.SpellcasterIllager;
        bigOne |= his && victim instanceof Enemy && victim.getMaxHealth() >= BIG;
        ownersBigOne |= !his && victim instanceof Enemy && victim.getMaxHealth() >= BIG;
        annoyed |= victim instanceof Enemy && victim == opponent && companion.tickCount - opponentSince > LONG_FIGHT;
        struck |= his && victim instanceof Enemy && !GunBridge.isGun(companion.getMainHandItem()) && companion.distanceToSqr(victim) < 25.0D;
        saved |= !his && victim instanceof Mob mob && mob.getTarget() == companion;
    }

    /** Fighting side by side puts him in a good mood. */
    private void cheer() {
        if (companion.tickCount < nextCheer || companion.isShouting()) {
            return;
        }
        Voice line = relieved && isRested(Voice.NERVOUS) ? Voice.NERVOUS
                : ownersBigOne && isRested(Voice.VERY_WELL) ? Voice.VERY_WELL
                : bigOne && last != Voice.HOW_I_DO ? Voice.HOW_I_DO
                : fraud && isRested(Voice.FRAUD) ? Voice.FRAUD
                : zombie && isRested(Voice.LOONY) ? Voice.LOONY
                : saved && last != Voice.THANKS ? Voice.THANKS
                : annoyed && isRested(Voice.ANNOYING) ? Voice.ANNOYING
                : struck && cheers % 3 == 2 && isRested(Voice.TWEAKED) ? Voice.TWEAKED
                : cheers % 3 == 1 ? turn(Voice.THANKS_FOR_TIME, Voice.HOW_I_DO) : turn(Voice.BOYS, Voice.TALKING_ABOUT);
        if (say(line)) {
            nextCheer = companion.tickCount + CHEER_GAP;
            cheers++;
        }
    }

    private boolean isRested(Voice line) {
        return companion.tickCount >= resting.getOrDefault(line, 0);
    }

    void onHurt(DamageSource source) {
        if (source.is(DamageTypeTags.IS_EXPLOSION)) {
            quip(Voice.OUT_OF_ORDER);
        }
    }

    /** Twice a second. */
    public void tick() {
        LivingEntity target = companion.getTarget();
        if (target != null) {
            if (target != opponent && target instanceof Zombie && !companion.isShouting() && companion.getRandom().nextInt(3) > 0) {
                say(Voice.LOONY); // what a sight
            }
            opponentSince = target == opponent ? opponentSince : companion.tickCount;
            opponent = target;
            lastFight = companion.tickCount;
        } else if (companion.tickCount - lastFight > 200) { // until then he may just have stepped back for a moment
            opponent = null;
        }
        Player owner = companion.owner();
        if (owner != null && owner.isDeadOrDying()) {
            mournsUntil = companion.tickCount + MOURNING;
        }
        if (owner == null || !owner.isAlive() || companion.isShouting()) {
            return;
        }
        boolean near = companion.distanceToSqr(owner) < 144.0D;
        if (next != null) {
            Voice answer = next;
            next = null;
            say(answer);
            return;
        }
        if (near && owner.tickCount > 80 && Companions.isBack(owner)) {
            say(turn(Voice.HI, Voice.GOOD_TO_SEE));
        }
        if (near && companion.tickCount < mournsUntil && owner.tickCount > 40) {
            mournsUntil = 0;
            say(Voice.SPELL);
        }
        lookRound(owner, near);
        if (warnedAbout != null) {
            if (warnedAbout.isDeadOrDying()) {
                say(Voice.THOUGHT_SO); // whatever he has said a moment ago
                warnedAbout = null;
            } else if (warnedAbout.isRemoved() || companion.tickCount > warnedUntil) {
                warnedAbout = null;
            }
        }
        DamageSource pain = owner.getLastDamageSource();
        if (near && pain != null && pain.is(DamageTypeTags.IS_EXPLOSION)) {
            quip(Voice.OUT_OF_ORDER);
        }
        List<Mob> attackers = companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(14.0D, 6.0D, 14.0D),
                mob -> mob.isAlive() && mob instanceof Enemy && (mob.getTarget() == companion || mob.getTarget() == owner));
        if (attackers.size() >= CROWD) {
            quip(Voice.OUT_OF_ORDER);
        }
        comment(owner, near, attackers);
        boolean together = companion.getTarget() != null && owner.getLastHurtMob() instanceof Enemy
                && owner.tickCount - owner.getLastHurtMobTimestamp() < 60;
        boolean audible = companion.distanceToSqr(owner) < 400.0D;
        if ((won || together) && audible) {
            cheer();
        }
        if (audible || companion.tickCount - wonAt > 300) { // else he tells the owner when he is back
            won = false;
            saved = false;
            annoyed = false;
            struck = false;
            zombie = false;
            fraud = false;
            bigOne = false;
            ownersBigOne = false;
            relieved = false;
        }
        if (near && companion.order() == Order.FOLLOW && target == null && companion.tickCount - lastFight > 600 && companion.ownerIdleTime() > BORED) {
            quip(Voice.CAN_WE_GO);
        }
        if (companion.tickCount % 40 < 10 && companion.getTarget() == null) {
            meetVillagers(companion.distanceToSqr(owner) > 24.0D * 24.0D);
        }
    }

    /** How the fight goes for the two of them. */
    private void comment(Player owner, boolean near, List<Mob> attackers) {
        relieved |= attackers.isEmpty() && most >= CROWD;
        most = attackers.isEmpty() ? 0 : Math.max(most, attackers.size());
        if (attackers.isEmpty() || !near) {
            return;
        }
        if (owner.getHealth() < owner.getMaxHealth() * 0.35F) {
            quip(Voice.DOING_FINE);
        } else if (attackers.size() == 1 && most >= 3) {
            most = 1;
            if (isRested(Voice.ONE_MORE)) {
                say(Voice.ONE_MORE);
            }
        } else if (attackers.size() >= 2 && attackers.stream().noneMatch(mob -> mob.getTarget() == companion)) {
            quip(Voice.LEAVE_ME_ALONE);
        }
    }

    /** Where they are, and how the owner is. */
    private void lookRound(Player owner, boolean near) {
        String here = companion.level().dimension().location().toString();
        if (!here.equals(world) && near) {
            boolean other = !world.isEmpty();
            world = here;
            if (other && isRested(Voice.INTERESTING_PLACE)) {
                say(Voice.INTERESTING_PLACE);
            }
        }
        if (owner.experienceLevel != ownerLevel) {
            if (near && ownerLevel >= 0 && owner.experienceLevel / 10 > ownerLevel / 10 && isRested(Voice.CONGRATULATIONS)) {
                say(Voice.CONGRATULATIONS);
            }
            ownerLevel = owner.experienceLevel;
        }
        if (near && (owner.hasEffect(MobEffects.CONFUSION) || owner.hasEffect(MobEffects.BLINDNESS) || owner.hasEffect(MobEffects.DARKNESS))) {
            quip(Voice.VISIONS);
        }
        if (near && companion.tickCount % 200 < 10 && companion.getTarget() == null && companion.getHealth() < companion.getMaxHealth() * 0.6F
                && companion.hands().count(stack -> Compat.foodValue(stack, companion) > 0) == 0) {
            quip(Voice.GUM);
        }
        if (near && companion.tickCount % 200 < 10 && companion.order() == Order.FOLLOW && companion.getTarget() == null && companion.tickCount - lastFight > 1200
                && isRested(Voice.NO_SPIRITS) && !companion.level().canSeeSky(companion.blockPosition().above()) && companion.level().getMaxLocalRawBrightness(companion.blockPosition()) < 6
                && companion.level().getEntitiesOfClass(Mob.class, companion.getBoundingBox().inflate(24.0D, 10.0D, 24.0D), mob -> mob instanceof Enemy && mob.isAlive()).isEmpty()) {
            quip(Voice.NO_SPIRITS);
        }
    }

    /** Introduces himself, or asks them where the owner has got to. */
    private void meetVillagers(boolean lost) {
        for (AbstractVillager villager : companion.level().getEntitiesOfClass(AbstractVillager.class, companion.getBoundingBox().inflate(4.0D, 2.0D, 4.0D))) {
            if (villager.isAlive() && !villager.isSleeping() && companion.hasLineOfSight(villager) && quip(lost ? Voice.SEEN_LISBON : Voice.MY_NAME)) {
                companion.getLookControl().setLookAt(villager, 60.0F, 60.0F);
                return;
            }
        }
    }

    CompoundTag save() {
        CompoundTag tag = new CompoundTag();
        tag.putInt("next", Math.max(0, nextLine - companion.tickCount));
        tag.putString("world", world);
        turns.forEach((line, round) -> tag.putInt("turn_" + line.key, round));
        resting.forEach((line, until) -> {
            if (until > companion.tickCount) {
                tag.putInt(line.key, until - companion.tickCount);
            }
        });
        return tag;
    }

    void load(CompoundTag tag) {
        nextLine = companion.tickCount + tag.getInt("next");
        world = tag.getString("world");
        for (Voice line : Voice.values()) {
            if (tag.contains("turn_" + line.key)) {
                turns.put(line, tag.getInt("turn_" + line.key));
            }
            if (tag.contains(line.key)) {
                resting.put(line, companion.tickCount + tag.getInt(line.key));
            }
        }
    }
}
