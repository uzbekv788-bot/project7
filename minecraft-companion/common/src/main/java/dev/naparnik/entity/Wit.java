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
 * Drops one of his lines when the moment is right. They are the lines of one particular man, so only that look has them,
 * and he keeps them rare: a minute between any two, and much longer before he repeats himself.
 */
public final class Wit {
    private static final int GAP = 1200;
    /** The one whose voice it is. */
    private static final int SKIN = 0;
    private static final int CROWD = 4;

    private final CompanionEntity companion;
    private final Map<Voice, Integer> resting = new EnumMap<>(Voice.class);
    private int nextLine;
    @Nullable
    private LivingEntity warnedAbout;
    private int warnedUntil;
    private int kills;
    private int lastKill;
    private boolean lastKillHis;
    private int recited;
    /** To be said as soon as he has finished shouting. */
    @Nullable
    private Voice next;
    @Nullable
    private Voice last;
    private int said;

    Wit(CompanionEntity companion) {
        this.companion = companion;
    }

    /** Says the line unless he has talked enough lately. */
    public boolean quip(Voice line) {
        return companion.tickCount >= nextLine && say(line);
    }

    /** The same for lines that belong to the moment so much that the last one does not matter. */
    public boolean say(Voice line) {
        if (companion.level().isClientSide || !line.isLine() || companion.skin() != SKIN || !companion.shouts() || companion.isShouting()
                || companion.isDowned() || companion.isNapping() || companion.tickCount < resting.getOrDefault(line, 0)) {
            return false;
        }
        resting.put(line, companion.tickCount + line.rest);
        nextLine = companion.tickCount + GAP;
        last = line;
        said++;
        companion.shoutNow(line);
        return true;
    }

    /** How many lines he has dropped since he was loaded. */
    public int said() {
        return said;
    }

    void sayWhenQuiet(Voice line) {
        next = line;
    }

    @Nullable
    public Voice last() {
        return last;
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
            kills++;
            lastKill = companion.tickCount;
            lastKillHis = his;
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
            if (near) {
                say(next);
            }
            next = null;
        }
        if (near && owner.tickCount > 80 && Companions.isBack(owner)) {
            resting.remove(Voice.HI);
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
        if (kills > 0 && attackers.isEmpty() && companion.getTarget() == null && companion.tickCount - lastKill > 25) {
            if (companion.tickCount - lastKill < 200 && near) {
                if (kills >= CROWD) {
                    quip(Voice.BOYS);
                } else if (lastKillHis) {
                    quip(Voice.THANKS_FOR_TIME);
                }
            }
            kills = 0;
        }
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
