package dev.kratos.entity;

import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.monster.RangedAttackMob;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;

/**
 * How he fights. He looks for the one who matters most and is easiest to turn to, gets close, and goes through one of his
 * combinations; if somebody stands behind him he strikes out of a turn, if they are all around him he whirls, he leaps at those
 * who are some way off, and drags to him whoever stays far away. If one falls in the middle of it, the next one gets the rest.
 */
final class BladeGoal extends Goal {
    // The combinations of the game, by the buttons one presses for them.
    private static final Move[][] LIGHT = {
            {Move.STAB, Move.WHIRL, Move.WHEEL, Move.RING, Move.WHEELS, Move.RINGS},
            {Move.STAB, Move.WHIRL, Move.PLUME},
            {Move.STAB, Move.WHIRL, Move.WHEEL, Move.ERUPTION},
            {Move.FLURRY},
    };
    private static final Move[][] HEAVY = {
            {Move.HAMMER, Move.HAMMER_LEFT, Move.RINGS},
            {Move.HAMMER, Move.HAMMER_LEFT, Move.SKYFALL},
            {Move.HAMMER, Move.HAMMER_LEFT, Move.ERUPTION},
            {Move.RISE, Move.WHEEL, Move.PLUME},
    };

    /** With the axe, as his owner plays it: against one or two of them ... */
    private static final Move[][] AXE = {
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.WHIRLWIND, Move.FLOURISH},
            {Move.MAELSTROM, Move.CROSSCUT, Move.UPSWEEP, Move.FLOURISH},
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.ICEFALL, Move.FLOURISH},
            {Move.SUNDER, Move.RIME, Move.WINTERWHEEL},
            {Move.REAP, Move.FLOURISH, Move.THROW},
    };
    /** ... and against a crowd. */
    private static final Move[][] AXES = {
            {Move.REAP, Move.BACKHAND, Move.CLEAVE, Move.ICEFALL, Move.HAMMERFALL, Move.DOOMFALL, Move.FLOURISH},
            {Move.REAP, Move.FLOURISH, Move.DANCE, Move.WHIRLWIND},
            {Move.REAP, Move.FLOURISH, Move.AWAKEN, Move.FROSTWHEEL, Move.AWAKEN, Move.FROSTFALL},
            {Move.SUNDER, Move.RIME, Move.WINTERWHEEL},
            {Move.MAELSTROM, Move.WHIRLWIND, Move.ICEFALL},
    };

    /** With the Blade of Olympus, while he rages. */
    private static final Move[][] SWORD = {
            {Move.SEVER, Move.REND, Move.GYRE, Move.VERDICT},
            {Move.REND, Move.SEVER, Move.SOAR, Move.VERDICT},
            {Move.SEVER, Move.REND, Move.SOAR, Move.GYRE},
            {Move.GYRE, Move.VERDICT},
    };

    private final KratosEntity kratos;
    /** So long without an enemy, and the next one is another fight. */
    private static final int PEACE = 140;
    /** One weapon for the whole of a fight. */
    private boolean axe;
    private int inARow;
    private int foughtAt = -10000;
    /** When he has gone too far, he goes back until then, or until he is so near the owner again. */
    private int homeward;
    private int nextFall;
    private int nextRay;
    private static final double NEAR = 22.0D;
    private LivingEntity target;
    private Move[] combo = {};
    private int step;
    private int idle;
    private int path;
    private int unseen;
    private int vain;
    private double nearest;

    BladeGoal(KratosEntity kratos) {
        this.kratos = kratos;
        setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK, Flag.JUMP));
    }

    @Override
    public boolean canUse() {
        target = kratos.getTarget();
        if (kratos.flees() || kratos.tickCount < homeward && astray() > NEAR) {
            return false;
        }
        return target != null && target.isAlive() && !kratos.isKneeling() && !kratos.isFriend(target);
    }

    @Override
    public boolean canContinueToUse() {
        if (!canUse()) {
            // The nearest of the others, at once, so that the blades do not have to stop.
            LivingEntity other = kratos.isKneeling() || kratos.flees() ? null : best(kratos.reach() + 2.5D);
            if (other == null) {
                return false;
            }
            kratos.setTarget(other);
            target = other;
        }
        boolean tooFar = kratos.isStaying() ? target.position().distanceTo(kratos.post()) > KratosEntity.WATCH + 4.0F : astray() > KratosEntity.SIGHT + 1.0D && kratos.mayStrike();
        if (target instanceof EnderDragon) {
            return true; // wherever it goes
        }
        if (tooFar && !kratos.isStaying()) {
            homeward = kratos.tickCount + 100; // whoever wants to fight him has to come along
        }
        if (tooFar || unseen > 200) {
            kratos.setTarget(null);
            return false;
        }
        return true;
    }

    /** How far he is from the owner, if he is with him at all. */
    private double astray() {
        LivingEntity owner = kratos.isStaying() ? null : kratos.getOwner();
        return owner == null || owner.level() != kratos.level() ? 0.0D : kratos.distanceTo(owner);
    }

    /** How little he likes to go for this one: far away and behind him is bad, whoever is at the owner's throat or draws a bow comes first. */
    private double trouble(LivingEntity enemy) {
        double trouble = kratos.distanceTo(enemy) + kratos.aside(enemy) / 32.0D;
        if (enemy == target) {
            trouble -= 1.6D;
        }
        if (enemy instanceof Mob mob && mob.getTarget() != null && mob.getTarget() == kratos.getOwner()) {
            trouble -= 2.5D;
        } else if (enemy instanceof Mob mob && mob.getTarget() != null && mob.getTarget() != kratos && kratos.isFriend(mob.getTarget())) {
            trouble -= 1.5D; // his companions need him too
        }
        if (enemy instanceof Creeper || enemy instanceof RangedAttackMob) {
            trouble -= 1.2D;
        }
        if (kratos.canSeize(enemy)) {
            trouble -= 1.0D;
        }
        LivingEntity owner = kratos.isStaying() ? null : kratos.getOwner();
        if (owner != null && owner.level() == enemy.level()) { // his blows drive them away, and he must not go after them for ever
            trouble += Math.max(0.0D, owner.distanceTo(enemy) - 14.0D) * 0.35D;
        }
        return trouble + (Math.abs(enemy.getY() - kratos.getY()) > 2.5D ? 3.0D : 0.0D) + (kratos.hasLineOfSight(enemy) ? 0.0D : 6.0D);
    }

    private LivingEntity best(double range) {
        return kratos.enemiesWithin(range).stream().min(Comparator.comparingDouble(this::trouble)).orElse(null);
    }

    @Override
    public boolean requiresUpdateEveryTick() {
        return true;
    }

    @Override
    public void start() {
        combo = new Move[0];
        step = 0;
        path = 0;
        unseen = 0;
        idle = 0;
        vain = 0;
        nearest = Double.MAX_VALUE;
        if (kratos.tickCount - foughtAt > PEACE) {
            arm();
        }
    }

    /** At home in the fire. The great ones do not burn either, but the blades cut them all the same. */
    private static boolean mocksFire(LivingEntity enemy) {
        return enemy.fireImmune() && !Doom.great(enemy);
    }

    /** With what he fights this time: now the blades, now the axe, but ice for those who are at home in the fire. */
    private void arm() {
        List<LivingEntity> all = kratos.enemiesWithin(16.0D);
        long fiery = all.stream().filter(BladeGoal::mocksFire).count();
        boolean before = axe;
        axe = target != null && mocksFire(target) || fiery * 2 > all.size() || (inARow >= 2 ? !before : kratos.getRandom().nextBoolean());
        if (kratos.isDrawn() && kratos.move() != Move.NONE) {
            axe = kratos.hasAxe(); // he is defending himself already, with what he has in his hands
        }
        inARow = axe == before ? inARow + 1 : 1;
        kratos.wield(axe);
    }

    /** He is in the middle of a combination: that comes first. */
    private boolean busy() {
        return step > 0 && step < combo.length && (kratos.isRaging() ? combo[0].sword() : combo[0].axe() == axe && !combo[0].sword());
    }

    @Override
    public void stop() {
        kratos.getNavigation().stop();
        target = null;
    }

    @Override
    public void tick() {
        if (kratos.doomed() != null) {
            finale(kratos.doomed());
            return;
        }
        kratos.getLookControl().setLookAt(target, 25.0F, 30.0F);
        if (kratos.breaksOut()) {
            foughtAt = kratos.tickCount;
            return;
        }
        if (kratos.mayStrike()) {
            choose();
        }
        foughtAt = kratos.tickCount;
        boolean seen = kratos.hasLineOfSight(target);
        unseen = seen ? 0 : unseen + 1;
        double gap = kratos.gapTo(target);
        double reach = kratos.reach();
        double high = kratos.highTo(target);
        if (target instanceof EnderDragon && (gap > KratosEntity.THROW_RANGE + 8.0D || target.isDeadOrDying())) {
            kratos.setTarget(null); // it comes back by itself
            return;
        }
        Move move = kratos.move();
        if (move != Move.NONE && !kratos.mayStrike()) {
            // In the middle of it: he steps into the light swings, as long as he is not too close already.
            if (move.heat() < 1.0F && move != Move.THAMUR && move != Move.WRATH && (move.strikes.length > 0 || move == Move.DANCE) && gap > (move.sword() ? 2.0D : move.axe() ? 1.5D : 2.6D) && (kratos.aside(target) < 50.0F || move.round())) {
                kratos.getMoveControl().setWantedPosition(target.getX(), target.getY(), target.getZ(), move.sword() ? 1.1D : move.axe() ? 0.8D : 0.45D);
            }
            return;
        }
        if (++idle > (busy() ? 70 : 25)) {
            combo = new Move[0];
            step = 0;
        }
        if (kratos.isRaging()) {
            if (!kratos.isSpent()) {
                sword(gap, high, seen);
            }
            return;
        }
        if (target instanceof Creeper creeper && creeper.getSwellDir() > 0 && gap < 3.5D && kratos.roll(kratos.yawTo(target) + 180.0F)) {
            return; // let it burst alone
        }
        if (!busy() && seen && gap < 3.4D && kratos.aside(target) < 60.0F && Math.abs(high) < 1.2D && kratos.canSeize(target) && kratos.onGround() && (kratos.enemiesWithin(4.0D).size() < 4 || inLine(10.0D) >= 2)) {
            seize();
            return;
        }
        if (!busy()) {
            if (!axe && mocksFire(target) && kratos.enemiesWithin(10.0D).stream().allMatch(BladeGoal::mocksFire)) {
                axe = true; // nobody is left who minds the fire
            }
        }
        if (axe) { // the blades stay on his belt, whatever happens
            if (seen) {
                axe(gap, high);
            } else {
                come(gap);
            }
            return;
        }
        if (seen && gap < reach - 1.0D && Math.abs(high) < 3.4D) {
            strike(gap);
            return;
        }
        if (seen && Math.abs(high) < 2.0D && kratos.canGoWild() && gap > reach && gap < reach + 4.5D) {
            kratos.getNavigation().stop();
            begin(gap > reach + 2.0D ? Move.HYPERION : Move.TARTARUS);
            return;
        }
        if (seen && kratos.canHook() && gap > reach + 0.4D && gap < KratosEntity.HOOK_RANGE) {
            // The big ones do not move, so he goes to them; with the others he does the one or the other.
            boolean goes = Math.abs(high) < 2.5D && (!kratos.canDrag(target) || !kratos.isStaying() && kratos.getRandom().nextInt(5) < 2);
            kratos.getNavigation().stop();
            kratos.chain(goes ? Move.ZIP : Move.HOOK, target);
            idle = 0;
            return;
        }
        come(gap);
    }

    /** In his rage: whoever is near is cut down, and to the others he leaps. */
    private void sword(double gap, double high, boolean seen) {
        if (seen && KratosEntity.flies(target) && high > 2.6D && gap < 26.0D && kratos.tickCount >= nextRay) {
            nextRay = kratos.tickCount + 24;
            kratos.getNavigation().stop();
            step = combo.length;
            begin(Move.SOAR);
            return;
        }
        if (seen && gap < 3.4D && Math.abs(high) < 2.6D) {
            kratos.getNavigation().stop();
            if (!busy()) {
                combo = kratos.enemiesWithin(4.5D).size() >= 4 ? SWORD[SWORD.length - 1] : SWORD[kratos.getRandom().nextInt(SWORD.length)];
                step = 0;
            }
            Move next = combo[step++];
            begin(next);
        } else if (seen && gap > 3.8D && gap < 9.0D && Math.abs(high) < 2.0D && kratos.onGround() && kratos.tickCount >= nextFall) {
            kratos.getNavigation().stop();
            nextFall = kratos.tickCount + 100; // in between he runs at them
            step = combo.length;
            begin(Move.DOWNFALL);
        } else {
            come(gap);
            kratos.getNavigation().setSpeedModifier(1.7D);
        }
    }

    /** This one has lost already. All that is left to do is to go there and make an end of him. */
    private void finale(LivingEntity victim) {
        if (target != victim) {
            kratos.setTarget(victim);
            target = victim;
        }
        kratos.getLookControl().setLookAt(victim, 25.0F, 30.0F);
        foughtAt = kratos.tickCount;
        if (step > 0 && step < combo.length && !combo[0].sword()) {
            kratos.tally[0]--; // that combination has done its work: there is nobody left to fight
        }
        combo = new Move[0];
        step = 0;
        vain = 0;
        idle = 0;
        unseen = 0;
        if (kratos.move() != Move.NONE && !kratos.mayStrike()) {
            return;
        }
        double gap = kratos.distanceTo(victim) - victim.getBbWidth() / 2.0F;
        boolean knees = kratos.fate() == Doom.KNEES;
        if (knees && !kratos.hasSword()) {
            kratos.getNavigation().stop();
            kratos.takeSword();
        } else if (gap < (knees ? 3.4D : 2.6D) && kratos.onGround() && kratos.hasLineOfSight(victim)) {
            kratos.getNavigation().stop();
            if (knees) {
                kratos.begin(Move.IMPALE, kratos.yawTo(victim));
            } else {
                kratos.seize(Move.TEAR, victim);
            }
        } else {
            if (kratos.move() != Move.NONE && kratos.move().sword()) {
                return;
            }
            come(gap);
        }
    }

    private void come(double gap) {
        // He gets no nearer: there is an abyss or a wall between them.
        if (gap < nearest - 0.4D) {
            nearest = gap;
            vain = 0;
        } else if (++vain > 110 && !(target instanceof EnderDragon)) {
            kratos.leaveAlone(target);
            return;
        }
        if (--path <= 0) {
            path = 6;
            kratos.getNavigation().moveTo(target, 1.25D);
        }
    }

    /** Between two blows he looks round: the one who has just struck at his blades gets the answer, else whoever matters most. */
    private void choose() {
        LivingEntity next = kratos.rash();
        if (next == null) {
            next = axe ? best(3.6D) : null; // with the axe whoever is near comes first
            if (next == null) {
                next = best(kratos.reach() + 1.0D);
            }
        } else if (!axe && !busy()) {
            combo = LIGHT[kratos.getRandom().nextInt(LIGHT.length - 1)];
            step = 0;
        }
        if (next != null && next != target) {
            kratos.setTarget(next);
            target = next;
            vain = 0;
            nearest = Double.MAX_VALUE;
            kratos.getLookControl().setLookAt(target, 25.0F, 30.0F);
        }
    }

    private void begin(Move move) {
        idle = 0;
        vain = 0;
        nearest = Double.MAX_VALUE;
        kratos.begin(move, kratos.yawTo(target));
    }

    /** One of the runic attacks, the one that is good for what he sees: how many there are, how near, and whether they stand in a row. */
    private Move rune(double gap, double high) {
        if (!kratos.canRune() || Math.abs(high) > 1.6D) {
            return null;
        }
        int close = kratos.enemiesWithin(3.6D).size();
        int around = kratos.enemiesWithin(6.5D).size();
        long line = inLine(12.0D) + 1;
        boolean tough = target.getHealth() > 12.0F;
        List<Move> some = new ArrayList<>();
        if (close >= 3) {
            some.addAll(List.of(Move.TEMPEST, Move.TEMPEST, Move.ANVIL, Move.ROAR));
        }
        if (around >= 4) {
            some.addAll(List.of(Move.THAMUR, Move.HELHEIM));
        }
        if (line >= 2 && gap > 2.2D && gap < 10.0D) {
            some.addAll(List.of(Move.WRATH, Move.FOG, Move.SKADI));
        }
        if (gap < 3.2D && tough) {
            some.addAll(List.of(Move.HEL, Move.BITE, Move.ASCENT, Move.RAKE));
        }
        if (gap > 3.0D && gap < 5.5D) {
            some.addAll(List.of(Move.ANVIL, Move.FOG));
        }
        if (gap > 5.0D && gap < 18.0D && tough) {
            some.addAll(List.of(Move.LANCE, Move.LANCE, Move.SKADI));
        }
        if (gap > 4.0D && gap < 11.0D) {
            some.addAll(List.of(Move.STORM, Move.STORM));
        }
        return some.isEmpty() ? null : some.get(kratos.getRandom().nextInt(some.size()));
    }

    private void axe(double gap, double high) {
        Move rune = busy() ? null : rune(gap, high);
        if (rune != null) {
            idle = 0;
            vain = 0;
            nearest = Double.MAX_VALUE;
            step = combo.length;
            kratos.getNavigation().stop();
            if (rune.release() > 0 && !rune.orbits() || rune == Move.STORM) {
                kratos.hurl(rune, target);
            } else {
                begin(rune);
            }
            return;
        }
        if (kratos.canThrow() && (busy() ? gap > 9.0D : gap > 4.2D) && gap < KratosEntity.THROW_RANGE || Math.abs(high) > 1.8D && kratos.canThrow() && gap < KratosEntity.THROW_RANGE + 8.0D) {
            idle = 0;
            vain = 0;
            nearest = Double.MAX_VALUE;
            step = combo.length;
            kratos.getNavigation().stop();
            kratos.hurl(Move.THROW, target);
            return;
        }
        boolean goesOn = busy();
        if (gap < (goesOn ? 3.6D : 2.4D) && Math.abs(high) < 2.0D) {
            kratos.getNavigation().stop();
            if (!goesOn) {
                Move[][] all = kratos.enemiesWithin(4.5D).size() >= 3 ? AXES : AXE;
                combo = all[kratos.getRandom().nextInt(all.length)];
                step = 0;
                kratos.tally[0]++;
            }
            Move next = combo[step++];
            kratos.tally[1] += step == combo.length ? 1 : 0;
            if (next == Move.THROW) {
                kratos.hurl(next, target);
                idle = 0;
            } else {
                begin(next);
            }
            return;
        }
        come(gap);
    }

    /** Those behind him get to feel it too, if there are any; if not, he makes an end of this one. */
    private void seize() {
        idle = 0;
        combo = new Move[0];
        step = 0;
        kratos.getNavigation().stop();
        kratos.seize(inLine(10.0D) >= 2 ? Move.RAM : kratos.getRandom().nextBoolean() ? Move.TEAR : Move.STOMP, target);
    }

    /** How many others stand behind this one. */
    private long inLine(double range) {
        Vec3 look = Move.direction(Vec3.ZERO, kratos.yawTo(target));
        return kratos.enemiesWithin(range).stream().filter(enemy -> enemy != target && enemy.position().subtract(kratos.position()).normalize().dot(look) > 0.88D).count();
    }

    private void strike(double gap) {
        if (gap < 3.0D) {
            kratos.getNavigation().stop();
        }
        int around = 0;
        int behind = 0;
        int close = 0;
        Vec3 look = Move.direction(Vec3.ZERO, kratos.yawTo(target));
        for (LivingEntity enemy : kratos.enemiesWithin(kratos.reach() - 0.5D)) {
            around++;
            close += kratos.distanceTo(enemy) < 3.2F ? 1 : 0;
            behind += enemy.position().subtract(kratos.position()).normalize().dot(look) < 0.1D ? 1 : 0;
        }
        if (!busy() && kratos.canGoWild() && (around >= 5 || behind >= 3)) {
            combo = new Move[0];
            step = 0;
            begin(Move.CYCLONE);
            return;
        }
        boolean aside = kratos.aside(target) > 70.0F;
        if (!busy() && behind >= 2 && close >= 3 || target instanceof Creeper && gap < 2.8D && kratos.canSweep()) {
            step = combo.length; // some room first
            begin(Move.RINGS);
            return;
        }
        if (aside && !(step < combo.length && combo[step].round())) {
            begin(Move.RING); // out of the turn, and with the next blow he is face to face with him
            return;
        }
        if (step >= combo.length || combo[0].fist()) {
            Move[][] some = target.getHealth() > 45.0F || kratos.getRandom().nextInt(5) >= 3 ? HEAVY : LIGHT;
            combo = some[kratos.getRandom().nextInt(some.length)];
            step = 0;
            kratos.tally[0]++;
        }
        Move move = combo[step++];
        kratos.tally[1] += step == combo.length ? 1 : 0;
        if (move.heat() == 1.0F && step == combo.length && inLine(9.0D) >= 2) {
            move = Move.ERUPTION; // they stand in a row
        }
        begin(move);
    }
}
