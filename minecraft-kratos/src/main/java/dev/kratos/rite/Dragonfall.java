package dev.kratos.rite;

import dev.kratos.KratosMod;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Move;
import dev.kratos.entity.Steel;
import dev.kratos.entity.Voice;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.ExperienceOrb;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.boss.enderdragon.phases.EnderDragonPhase;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.feature.EndPodiumFeature;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.network.PacketDistributor;

import java.util.ArrayList;
import java.util.List;

/**
 * The end of the dragon. The blow that would kill it does not: he draws himself on to its back, it rushes with him between the towers and
 * fights against the chains, he goes along its neck and drives the Blade of Olympus into its head, and it falls down beside the portal. There it dies as it always does, only that he stands on its head.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Dragonfall {
    private static final List<Dragonfall> RUNNING = new ArrayList<>();

    private final ServerLevel level;
    private final EnderDragon dragon;
    private final KratosEntity kratos;
    private ServerPlayer owner;
    private Flight flight;
    private int time = -1;
    /** The blow that really kills it is the only one that counts now. */
    private boolean striking;

    private Dragonfall(ServerLevel level, EnderDragon dragon, KratosEntity kratos) {
        this.level = level;
        this.dragon = dragon;
        this.kratos = kratos;
    }

    /** Somebody is about to strike the last blow. Whether something else becomes of it. */
    public static boolean begins(EnderDragon dragon, KratosEntity by) {
        if (!(dragon.level() instanceof ServerLevel level) || level.dimension() != Level.END || dragon.isDeadOrDying() || of(dragon) != null
                || dragon.getPhaseManager().getCurrentPhase().getPhase() == EnderDragonPhase.DYING || dragon.position().horizontalDistance() > 150.0D) {
            return false;
        }
        KratosEntity kratos = by;
        if (kratos == null) { // whoever it was: if he is in this fight, the end belongs to him
            for (KratosEntity each : level.getEntitiesOfClass(KratosEntity.class, dragon.getBoundingBox().inflate(120.0D))) {
                if (each.mayFinish() && (kratos == null || each.distanceToSqr(dragon) < kratos.distanceToSqr(dragon))) {
                    kratos = each;
                }
            }
        }
        if (kratos == null || !kratos.mayFinish()) {
            return false;
        }
        RUNNING.add(new Dragonfall(level, dragon, kratos)); // it starts when this tick is over
        return true;
    }

    private static Dragonfall of(LivingEntity one) {
        for (Dragonfall each : RUNNING) {
            if (each.dragon == one || each.kratos == one || each.owner == one) {
                return each;
            }
        }
        return null;
    }

    /** Whether this one sees it, and cannot do anything meanwhile. */
    public static boolean isWatching(LivingEntity player) {
        return RUNNING.stream().anyMatch(each -> each.owner == player);
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ServerTickEvent event) {
        if (event.phase != TickEvent.Phase.END) {
            return;
        }
        if (!RUNNING.isEmpty()) {
            RUNNING.removeIf(Dragonfall::tick);
        }
        if (!ON_ITS_WAY.isEmpty()) {
            ON_ITS_WAY.removeIf(Dragonfall::arrives);
        }
    }

    @SubscribeEvent(priority = EventPriority.HIGHEST)
    public static void onAttack(LivingAttackEvent event) {
        if (RUNNING.isEmpty() || event.getEntity().level().isClientSide) {
            return;
        }
        Dragonfall fall = of(event.getEntity());
        if (fall != null && !(fall.striking && event.getEntity() == fall.dragon)) {
            event.setCanceled(true);
        }
    }

    @SubscribeEvent
    public static void onStop(ServerStoppingEvent event) {
        RUNNING.forEach(Dragonfall::leave);
        RUNNING.clear();
        ON_ITS_WAY.clear();
    }

    /** The world is closed, or one of them is gone: it dies in the way it would have died without him. */
    private void leave() {
        if (dragon.isAlive() && !dragon.isDeadOrDying()) {
            dragon.setHealth(1.0F);
            dragon.getPhaseManager().setPhase(EnderDragonPhase.DYING);
        }
        if (flight != null && !dragon.isRemoved() && dragon.getY() < flight.ground + 1.0D) {
            dragon.setPos(dragon.getX(), flight.ground + 1.0D, dragon.getZ()); // what is in it is not to end up in the ground
        }
        if (!kratos.isRemoved()) {
            if (flight != null) {
                Vec3 down = flight.down();
                kratos.setPos(down.x, down.y, down.z);
            }
            kratos.ride(null);
        }
    }

    // ------------------------------------------------------------------ before it

    private boolean start() {
        BlockPos top = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, EndPodiumFeature.getLocation(dragon.getFightOrigin()));
        while (level.getBlockState(top.below()).is(Blocks.BEDROCK) || level.getBlockState(top.below()).isAir() && top.getY() > level.getMinBuildHeight() + 2) { // the pillar in the middle is not what one lies on
            top = top.below();
        }
        Vec3 middle = Vec3.atBottomCenterOf(top);
        Vec3 from = dragon.position();
        float yaw = Mth.wrapDegrees(dragon.getYRot() + 180.0F);
        float end = 0.0F;
        int side = 1;
        double ground = middle.y, best = Double.MAX_VALUE;
        for (int i = 0; i < 10; i++) { // it comes in between two towers, where it is flat, and where it does not have to turn on the spot
            float angle = 18.0F + 36.0F * i;
            double a = Math.toRadians(angle), high = 0.0D, uneven = 0.0D;
            int count = 0;
            double[] seen = new double[7];
            for (int far = 5; far <= 17; far += 2) {
                BlockPos foot = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(middle.x + Math.cos(a) * far, 0.0D, middle.z + Math.sin(a) * far));
                seen[count++] = foot.getY();
                high += foot.getY();
            }
            high /= count;
            for (double each : seen) {
                uneven += Math.abs(each - high);
            }
            for (int way = -1; way <= 1; way += 2) {
                double first = Math.toRadians(angle - way * 108.0D);
                Vec3 start = middle.add(Math.cos(first) * 42.0D, 0.0D, Math.sin(first) * 42.0D), to = start.subtract(kratos.position()).multiply(1.0D, 0.0D, 1.0D), comes = kratos.position().subtract(from).multiply(1.0D, 0.0D, 1.0D);
                comes = comes.length() < 4.0D ? Flight.way(yaw) : comes.normalize();
                double worth = 3.0D * uneven + 6.0D * Math.abs(high - middle.y) + Math.abs(to.length() - 34.0D) + 14.0D * (1.0D - to.normalize().dot(comes));
                if (worth < best) {
                    best = worth;
                    end = angle;
                    side = way;
                    ground = Math.round(high);
                }
            }
        }
        flight = new Flight(middle, from, yaw, kratos.position(), end, side, ground);
        owner = kratos.getOwner() instanceof ServerPlayer player && player.level() == level && player.isAlive() && !player.isSpectator() && player.distanceTo(kratos) < 150.0F ? player : null;
        for (ServerPlayer player : level.players()) {
            Net.CHANNEL.send(PacketDistributor.PLAYER.with(() -> player), new Net.Fall(dragon.getId(), kratos.getId(), player == owner, flight));
        }
        if (owner != null) {
            aside();
        }
        kratos.ride(dragon);
        kratos.steer(kratos.position(), flight.looks(0.0D));
        dragon.getPhaseManager().setPhase(EnderDragonPhase.CHARGING_PLAYER);
        dragon.getPhaseManager().getPhase(EnderDragonPhase.CHARGING_PLAYER).setTarget(from.add(Flight.way(yaw).scale(60.0D)));
        dragon.ejectPassengers();
        dragon.level().playSound(null, dragon.getX(), dragon.getY(), dragon.getZ(), SoundEvents.ENDER_DRAGON_GROWL, SoundSource.HOSTILE, 8.0F, 0.8F);
        return true;
    }

    /** Whoever looks on does not hang in the air, nor stand where it comes down. */
    private void aside() {
        double far = Math.hypot(owner.getX() - flight.middle.x, owner.getZ() - flight.middle.z);
        Vec3 lies = flight.dragon(Flight.DIES);
        owner.stopRiding();
        if (owner.onGround() && far > 9.0D && Math.hypot(owner.getX() - lies.x, owner.getZ() - lies.z) > 13.0D) {
            return;
        }
        double from = Math.toDegrees(Mth.atan2(owner.getZ() - flight.middle.z, owner.getX() - flight.middle.x));
        for (int i = 0; i < 90; i++) {
            double angle = Math.toRadians(from + (i % 2 == 0 ? 1 : -1) * (i % 30 + 1) / 2 * 12.0D), out = 17.0D + i / 30 * 5.0D;
            double x = flight.middle.x + Math.cos(angle) * out, z = flight.middle.z + Math.sin(angle) * out;
            BlockPos foot = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(x, 0.0D, z));
            if (Math.hypot(x - lies.x, z - lies.z) < 13.0D || Math.abs(foot.getY() - flight.middle.y) > 5.0D || !level.getBlockState(foot.below()).isFaceSturdy(level, foot.below(), net.minecraft.core.Direction.UP)
                    || !level.getFluidState(foot).isEmpty()) {
                continue;
            }
            Vec3 way = flight.middle.subtract(x, 0.0D, z);
            owner.teleportTo(level, foot.getX() + 0.5D, foot.getY(), foot.getZ() + 0.5D, (float) Math.toDegrees(Mth.atan2(-way.x, way.z)), -5.0F);
            return;
        }
    }

    // ------------------------------------------------------------------ the clock

    private boolean tick() {
        if (time < 0) {
            if (dragon.isRemoved() || kratos.isRemoved() || !kratos.isAlive()) {
                return true;
            }
            time = 0;
            return !start();
        }
        time++;
        if (kratos.isRemoved() || kratos.level() != level || dragon.isRemoved() && time < Flight.DIES + 90) {
            leave();
            return true;
        }
        if (owner != null && (owner.hasDisconnected() || owner.level() != level)) {
            owner = null;
        }
        Vec3 at = flight.dragon(time);
        if (!dragon.isRemoved()) {
            Vec3 way = Flight.way(flight.yaw(time));
            dragon.setPos(at.x, at.y, at.z);
            dragon.setYRot(Mth.wrapDegrees(flight.yaw(time) + 180.0F));
            dragon.setDeltaMovement(Vec3.ZERO);
            dragon.hurtTime = 10; // nobody is thrown back by its wings now
            if (time < Flight.DIES) {
                dragon.setHealth(1.0F);
                if (dragon.getPhaseManager().getCurrentPhase().getPhase() != EnderDragonPhase.CHARGING_PLAYER) {
                    dragon.getPhaseManager().setPhase(EnderDragonPhase.CHARGING_PLAYER);
                }
                dragon.getPhaseManager().getPhase(EnderDragonPhase.CHARGING_PLAYER).setTarget(at.add(way.scale(60.0D)));
            } else if (dragon.dragonDeathTime > 0 && dragon.dragonDeathTime < 150) {
                dragon.dragonDeathTime++; // not quite so long as usual
            }
        }
        Vec3 seat = flight.seat(time);
        kratos.steer(seat, flight.looks(time));
        happens(at, seat);
        if (time > Flight.DIES) {
            raise();
        }
        if (time > Flight.END) {
            hand();
            return true;
        }
        return false;
    }

    private void sound(Vec3 at, SoundEvent sound, float volume, float pitch) {
        level.playSound(null, at.x, at.y, at.z, sound, SoundSource.HOSTILE, volume, pitch);
    }

    private void show(ParticleOptions what, Vec3 at, int count, double x, double y, double z, double speed) {
        for (ServerPlayer player : level.players()) {
            level.sendParticles(player, what, true, at.x, at.y, at.z, count, x, y, z, speed);
        }
    }

    private void happens(Vec3 at, Vec3 seat) {
        Vec3 way = Flight.way(flight.yaw(time - 7.0D)), skull = flight.skull(time);
        switch (time) {
            case Flight.THROWS -> {
                kratos.begin(Move.MOUNT, flight.looks(time));
                kratos.shouts(Voice.RAGE);
                sound(seat, SoundEvents.CHAIN_FALL, 3.0F, 0.7F);
            }
            case Flight.HOLDS -> {
                sound(seat, SoundEvents.CHAIN_PLACE, 3.0F, 0.6F);
                sound(at, SoundEvents.ENDER_DRAGON_HURT, 5.0F, 0.9F);
                show(KratosMod.SPARK.get(), skull, 30, 0.3D, 0.2D, 0.3D, 0.5D);
            }
            case Flight.MOUNTED -> {
                kratos.begin(Move.RIDE, flight.looks(time));
                sound(seat, SoundEvents.ANVIL_LAND, 1.0F, 0.7F);
                sound(at, SoundEvents.ENDER_DRAGON_GROWL, 6.0F, 1.1F);
            }
            case 30, 52, 68, 84, 108, 142, 160 -> { // it does not want him there
                sound(at, time % 4 == 0 ? SoundEvents.ENDER_DRAGON_GROWL : SoundEvents.ENDER_DRAGON_HURT, 6.0F, 0.80F + 0.10F * level.random.nextFloat());
                sound(skull, SoundEvents.CHAIN_HIT, 3.0F, 0.6F);
                show(KratosMod.SPARK.get(), skull, 14, 0.3D, 0.2D, 0.3D, 0.4D);
            }
            case Flight.OUT -> kratos.begin(Move.TREAD, flight.looks(time));
            case Flight.DRAWS -> {
                kratos.takeSword(true);
                kratos.begin(Move.SLAY, flight.looks(time));
                sound(seat, SoundEvents.TRIDENT_THUNDER, 3.0F, 1.2F);
            }
            case Flight.STABS -> {
                kratos.shouts(Voice.CRY);
                sound(seat, SoundEvents.TRIDENT_HIT, 4.0F, 0.5F);
                sound(seat, KratosMod.STEEL.get(Steel.GLORY).get(), 4.0F, 1.0F);
                sound(at, SoundEvents.ENDER_DRAGON_HURT, 8.0F, 0.6F);
                sound(at, SoundEvents.ENDER_DRAGON_GROWL, 8.0F, 0.6F);
                show(new dev.kratos.entity.IceOptions(dev.kratos.entity.IceOptions.RING, 9.0F, 0.0F, 0.0F, 0), skull, 1, 0.0D, 0.0D, 0.0D, 0.0D);
                show(KratosMod.SPARK.get(), skull, 70, 0.2D, 0.2D, 0.2D, 0.8D);
                show(ParticleTypes.DRAGON_BREATH, skull, 90, 0.3D, 0.3D, 0.3D, 0.25D);
            }
            case Flight.FALLS -> sound(at, SoundEvents.ENDER_DRAGON_GROWL, 8.0F, 0.5F);
            case Flight.CRASH -> crash();
            case Flight.DIES -> dies();
            case Flight.SPEAKS -> kratos.speaks(Voice.TIME_END);
            case Flight.LEAVES -> kratos.takeSword(false);
            case Flight.DOWN -> kratos.ride(null);
            default -> {
            }
        }
        if (time > Flight.MOUNTED && time < Flight.FALLS && time % 3 == 0) { // the wind of it
            show(ParticleTypes.PORTAL, at.add(way.scale(-3.0D)).add(0.0D, 2.0D, 0.0D), 6, 2.5D, 0.8D, 2.5D, 0.4D);
        }
        if (time > Flight.STABS && time < Flight.CRASH) { // what is in it runs out
            show(ParticleTypes.DRAGON_BREATH, skull, 5, 0.25D, 0.25D, 0.25D, 0.06D);
            show(KratosMod.SPARK.get(), skull, 3, 0.1D, 0.1D, 0.1D, 0.4D);
        }
        if (time > Flight.FALLS && time < Flight.CRASH) {
            show(ParticleTypes.LARGE_SMOKE, at.add(0.0D, 2.0D, 0.0D), 6, 2.0D, 1.0D, 2.0D, 0.02D);
            show(KratosMod.BLAZE.get(), at.add(0.0D, 3.0D, 0.0D), 3, 1.5D, 0.6D, 1.5D, 0.05D);
        }
        if (time == Flight.DIES + 12) {
            show(KratosMod.SPARK.get(), skull, 50, 0.15D, 0.15D, 0.15D, 0.7D);
            sound(seat, SoundEvents.TRIDENT_RIPTIDE_3, 1.4F, 0.7F);
        }
        if (time > Flight.DIES + 24 && time < Flight.LEAVES && time % 2 == 0) { // it goes up in light round him
            show(ParticleTypes.END_ROD, at.add(0.0D, 1.6D, 0.0D), 4, 3.0D, 0.6D, 3.0D, 0.05D);
        }
    }

    // ------------------------------------------------------------------ what it was worth

    /** The experience that has come out of it. */
    private final java.util.Set<ExperienceOrb> light = new java.util.LinkedHashSet<>();

    /**
     * It lies on its belly, and so the middle of it, where the game lets the experience out, is in the ground, and there it would stay for
     * good. So it rises over the dragon as soon as it is there, and comes down round it.
     */
    private void raise() {
        Vec3 lies = flight.dragon(Flight.DIES);
        for (ExperienceOrb orb : level.getEntitiesOfClass(ExperienceOrb.class, AABB.ofSize(lies, 6.0D, 5.0D, 6.0D), each -> each.getY() < flight.ground + 0.5D && !light.contains(each))) {
            double turn = level.random.nextDouble() * Math.PI * 2.0D, out = 0.04D + 0.10D * level.random.nextDouble();
            orb.setPos(lies.x, above(lies.x, lies.z) + 2.6D, lies.z);
            throwIt(orb, new Vec3(Math.cos(turn) * out, 0.30D + 0.18D * level.random.nextDouble(), Math.sin(turn) * out));
            light.add(orb);
        }
    }

    /** When everything is over all of it flies to the owner, who has seen it lie there and does not have to pick it up one by one. */
    private void hand() {
        light.removeIf(orb -> orb.isRemoved());
        if (owner == null || !owner.isAlive()) {
            return;
        }
        for (ExperienceOrb orb : light) {
            Vec3 to = owner.position().add(level.random.nextDouble() * 3.0D - 1.5D, 0.6D, level.random.nextDouble() * 3.0D - 1.5D);
            Vec3 way = to.subtract(orb.position());
            if (way.horizontalDistance() > 40.0D || Math.abs(way.y) > 12.0D) {
                orb.setPos(to.x, to.y + 1.5D, to.z);
                throwIt(orb, Vec3.ZERO);
                continue;
            }
            double ticks = 22.0D + 6.0D * level.random.nextDouble(), carries = (1.0D - Math.pow(0.98D, ticks)) / 0.02D; // it loses a fiftieth in every tick, and falls
            throwIt(orb, new Vec3(way.x / carries, (way.y + 1.47D * (ticks - carries)) / carries, way.z / carries));
        }
        ON_ITS_WAY.add(this);
        level.playSound(null, owner.getX(), owner.getY(), owner.getZ(), SoundEvents.PLAYER_LEVELUP, SoundSource.PLAYERS, 1.0F, 0.7F);
    }

    /** What still has to get to somebody after the end. */
    private static final java.util.List<Dragonfall> ON_ITS_WAY = new java.util.ArrayList<>();
    private int flies;

    /** Whatever has been held up by a tower or fallen into a hole is beside him after two seconds all the same. */
    private boolean arrives() {
        if (owner == null || owner.hasDisconnected() || owner.level() != level || !owner.isAlive()) {
            return true;
        }
        if (++flies < 40) {
            return false;
        }
        for (ExperienceOrb orb : light) {
            if (!orb.isRemoved() && orb.level() == level && orb.distanceTo(owner) > 5.0F) {
                orb.setPos(owner.getX() + level.random.nextDouble() * 2.0D - 1.0D, owner.getY() + 1.8D, owner.getZ() + level.random.nextDouble() * 2.0D - 1.0D);
                throwIt(orb, Vec3.ZERO);
            }
        }
        return true;
    }

    private static void throwIt(ExperienceOrb orb, Vec3 speed) {
        orb.setDeltaMovement(speed);
        orb.setOnGround(false);
        orb.hasImpulse = true;
        orb.hurtMarked = true;
    }

    /** The first free height there. */
    private double above(double x, double z) {
        return Math.max(flight.ground, level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING, BlockPos.containing(x, 0.0D, z)).getY());
    }

    /** It comes down like a mountain. The ground stays as it is: there is the way home in it. */
    private void crash() {
        Vec3 at = flight.dragon(Flight.DIES).add(0.0D, 1.8D, 0.0D);
        BlockState stone = Blocks.END_STONE.defaultBlockState();
        for (int i = 0; i < 70; i++) {
            double turn = level.random.nextDouble() * Math.PI * 2.0D, far = 2.0D + 4.0D * level.random.nextDouble(), out = 0.15D + 0.35D * level.random.nextDouble();
            show(new BlockParticleOption(KratosMod.RUBBLE.get(), stone), at.add(Math.cos(turn) * far, 0.3D, Math.sin(turn) * far), 0, Math.cos(turn) * out, 0.35D + 0.5D * level.random.nextDouble(), Math.sin(turn) * out, 1.0D);
        }
        for (int i = 0; i < 48; i++) {
            double turn = Math.PI * 2.0D * i / 48.0D;
            show(ParticleTypes.CAMPFIRE_COSY_SMOKE, at.add(Math.cos(turn) * 3.0D, 0.2D, Math.sin(turn) * 3.0D), 0, Math.cos(turn), 0.10D, Math.sin(turn), 0.55D);
            show(ParticleTypes.DRAGON_BREATH, at.add(Math.cos(turn) * 3.0D, 0.2D, Math.sin(turn) * 3.0D), 0, Math.cos(turn), 0.05D, Math.sin(turn), 0.60D);
        }
        show(ParticleTypes.EXPLOSION_EMITTER, at, 4, 3.0D, 0.5D, 3.0D, 0.0D);
        show(ParticleTypes.FLASH, at.add(0.0D, 1.0D, 0.0D), 1, 0.0D, 0.0D, 0.0D, 0.0D);
        show(new dev.kratos.entity.IceOptions(dev.kratos.entity.IceOptions.RING, 13.0F, 0.0F, 0.0F, 0), at.add(0.0D, 0.2D, 0.0D), 1, 0.0D, 0.0D, 0.0D, 0.0D);
        sound(at, SoundEvents.GENERIC_EXPLODE, 8.0F, 0.45F);
        sound(at, SoundEvents.DRAGON_FIREBALL_EXPLODE, 6.0F, 0.6F);
        sound(at, SoundEvents.ANVIL_LAND, 2.0F, 0.4F);
        for (LivingEntity near : level.getEntitiesOfClass(LivingEntity.class, new AABB(at, at).inflate(11.0D, 5.0D, 11.0D), each -> each != kratos && each != dragon && each != owner)) {
            Vec3 away = near.position().subtract(at).multiply(1.0D, 0.0D, 1.0D);
            away = away.length() < 0.2D ? new Vec3(0.0D, 0.0D, 1.0D) : away.normalize();
            near.setDeltaMovement(away.x * 0.9D, 0.4D, away.z * 0.9D);
            near.hurtMarked = true;
        }
    }

    /** The blow that has been kept back until now. Everything that goes with the death of a dragon goes with it. */
    private void dies() {
        if (kratos.getOwner() instanceof net.minecraft.world.entity.player.Player player) {
            dragon.setLastHurtByPlayer(player);
        }
        striking = true;
        dragon.invulnerableTime = 0;
        kratos.finish(dragon);
        striking = false;
        dragon.getPhaseManager().setPhase(EnderDragonPhase.DYING);
        dragon.setHealth(0.0F);
        kratos.begin(Move.REIGN, flight.looks(time));
    }
}
