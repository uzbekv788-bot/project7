package dev.naparnik.entity;

import dev.naparnik.data.Companions;
import dev.naparnik.platform.Compat;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.Enemy;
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
    /** Between two merry remarks in a fight. */
    private static final int CHEER_GAP = 400;
    /** After so long he says hello again when the owner opens his bag. */
    private static final int GREETING_GAP = 2400;

    private final CompanionEntity companion;
    private final Map<Voice, Integer> resting = new EnumMap<>(Voice.class);
    private int nextLine;
    private int nextGreeting = 200;
    @Nullable
    private LivingEntity warnedAbout;
    private int warnedUntil;
    private boolean won;
    /** The owner has killed somebody who was after him. */
    private boolean saved;
    private int nextCheer;
    private int cheers;
    private int recited;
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
            say(Voice.HI);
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
        nextGreeting = line == Voice.HI ? companion.tickCount + GREETING_GAP : nextGreeting;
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
        won |= victim instanceof Enemy;
        saved |= !his && victim instanceof Mob mob && mob.getTarget() == companion;
    }

    /** Fighting side by side puts him in a good mood. */
    private void cheer() {
        Voice line = saved && last != Voice.THANKS ? Voice.THANKS : cheers % 3 == 1 ? Voice.THANKS_FOR_TIME : Voice.BOYS;
        if (companion.tickCount >= nextCheer && !companion.isShouting() && say(line)) {
            nextCheer = companion.tickCount + CHEER_GAP;
            cheers++;
        }
    }

    void onHurt(DamageSource source) {
        if (source.is(DamageTypeTags.IS_EXPLOSION)) {
            quip(Voice.OUT_OF_ORDER);
        }
    }

    /** Twice a second. */
    void tick() {
        Player owner = companion.owner();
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
            say(Voice.HI);
        }
        if (warnedAbout != null) {
            if (warnedAbout.isDeadOrDying()) {
                quip(Voice.THOUGHT_SO);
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
        boolean together = companion.getTarget() != null && owner.getLastHurtMob() instanceof Enemy
                && owner.tickCount - owner.getLastHurtMobTimestamp() < 60;
        if (near && (won || together)) {
            cheer();
        }
        won = false;
        saved = false;
        if (companion.tickCount % 40 < 10 && companion.getTarget() == null) {
            meetVillagers();
        }
    }

    private void meetVillagers() {
        for (AbstractVillager villager : companion.level().getEntitiesOfClass(AbstractVillager.class, companion.getBoundingBox().inflate(4.0D, 2.0D, 4.0D))) {
            if (villager.isAlive() && !villager.isSleeping() && companion.hasLineOfSight(villager) && quip(Voice.MY_NAME)) {
                companion.getLookControl().setLookAt(villager, 60.0F, 60.0F);
                return;
            }
        }
    }

    CompoundTag save() {
        CompoundTag tag = new CompoundTag();
        tag.putInt("next", Math.max(0, nextLine - companion.tickCount));
        resting.forEach((line, until) -> {
            if (until > companion.tickCount) {
                tag.putInt(line.key, until - companion.tickCount);
            }
        });
        return tag;
    }

    void load(CompoundTag tag) {
        nextLine = companion.tickCount + tag.getInt("next");
        for (Voice line : Voice.values()) {
            if (tag.contains(line.key)) {
                resting.put(line, companion.tickCount + tag.getInt(line.key));
            }
        }
    }
}
