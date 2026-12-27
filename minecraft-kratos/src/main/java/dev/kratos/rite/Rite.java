package dev.kratos.rite;

import dev.kratos.HornItem;
import dev.kratos.KratosMod;
import dev.kratos.data.KratosStore;
import dev.kratos.entity.KratosEntity;
import net.minecraft.advancements.Advancement;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.network.PacketDistributor;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * How he comes back from the dead. The torches go out one after the other, the sky grows dark, and he falls out of it into the altar.
 * This is the part that really happens; whoever has called him sees it through the eyes of dev.kratos.client.Curtain, which follows the same clock.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Rite {
    /**
     * The clock, in ticks: the first bolt, when one sees him, when the sword goes into the altar, when the earth bursts, when he gets up,
     * when one sees what is left in the hole, and when it is over.
     */
    public static final int STORM = 54, SEEN = 96, IMPACT = 154, BLOW = 176, RISES = 222, HORN = 272, END = 322;
    /** He who has called him can move again, and only then the horn comes out of the ground where the sword was. */
    private static final int LEFT = END + 8;
    /** From above the clouds, wherever they are. */
    public static double high(double ground) {
        return Mth.clamp(204.0D - ground, 76.0D, 150.0D);
    }

    private static final double WIDE = 4.7D, DEEP = 2.5D;
    private static final List<Rite> RUNNING = new ArrayList<>();

    private final ServerPlayer owner;
    private final ServerLevel level;
    private final BlockPos middle;
    private final float yaw;
    private final RandomSource random = RandomSource.create();
    private int time;
    private KratosEntity kratos;
    /** The cracks that run out from the sword. */
    private final double[] cracks = new double[6];
    private boolean stuck;

    private Rite(ServerPlayer owner, ServerLevel level, BlockPos middle) {
        this.owner = owner;
        this.level = level;
        this.middle = middle;
        Vec3 way = owner.position().subtract(Vec3.atCenterOf(middle));
        yaw = way.horizontalDistance() < 0.3D ? owner.getYRot() + 180.0F : 90.0F * Math.round((float) Math.toDegrees(Mth.atan2(-way.x, way.z)) / 90.0F); // he looks at whoever has called him, straight over the altar
        double first = random.nextDouble();
        for (int i = 0; i < cracks.length; i++) {
            cracks[i] = (i + first + (random.nextDouble() - 0.5D) * 0.5D) * Math.PI * 2.0D / cracks.length;
        }
    }

    static boolean begin(ServerPlayer owner, ServerLevel level, BlockPos middle) {
        if (RUNNING.stream().anyMatch(rite -> rite.owner.getUUID().equals(owner.getUUID()) || rite.middle.closerThan(middle, 24.0D))) {
            return false;
        }
        Rite rite = new Rite(owner, level, middle);
        RUNNING.add(rite);
        Net.CHANNEL.send(PacketDistributor.PLAYER.with(() -> owner), new Net.Begin(middle, rite.yaw));
        return true;
    }

    /** Whether he is being called by this one at the moment. */
    public static boolean isCalling(LivingEntity player) {
        return RUNNING.stream().anyMatch(rite -> rite.time < END && rite.owner.getUUID().equals(player.getUUID()));
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ServerTickEvent event) {
        if (event.phase != TickEvent.Phase.END) {
            return;
        }
        Altar.look();
        for (Iterator<Rite> all = RUNNING.iterator(); all.hasNext(); ) {
            Rite rite = all.next();
            if (rite.owner.hasDisconnected()) {
                rite.hurry();
                all.remove();
            } else if (rite.tick()) {
                all.remove();
            }
        }
    }

    /** Nobody touches him who stands there and cannot move. */
    @SubscribeEvent
    public static void onAttack(LivingAttackEvent event) {
        if (!RUNNING.isEmpty() && !event.getEntity().level().isClientSide && isCalling(event.getEntity())) {
            event.setCanceled(true);
        }
    }

    @SubscribeEvent
    public static void onStop(ServerStoppingEvent event) {
        RUNNING.forEach(Rite::hurry);
        RUNNING.clear();
        Altar.forget();
    }

    /** The world is closed in the middle of it: what has been given for him is not to be lost. */
    private void hurry() {
        if (time < BLOW) {
            consume();
        }
        if (kratos == null) {
            KratosStore.place(owner, ground());
        } else if (kratos.isFalling()) {
            Vec3 at = ground();
            kratos.setPos(at.x, at.y, at.z);
            kratos.setNoGravity(false);
        }
        if (time < LEFT) {
            horn();
        }
    }

    private Vec3 ground() {
        BlockPos pos = middle.above();
        while (pos.getY() > middle.getY() - 6 && level.getBlockState(pos.below()).getCollisionShape(level, pos.below()).isEmpty()) {
            pos = pos.below();
        }
        return Vec3.atBottomCenterOf(pos);
    }

    private void sound(SoundEvent sound, float volume, float pitch) {
        level.playSound(null, middle.getX() + 0.5D, middle.getY() + 1.0D, middle.getZ() + 0.5D, sound, SoundSource.PLAYERS, volume, pitch);
    }

    /** Also for somebody who stands far away. */
    private void show(ParticleOptions what, Vec3 at, int count, double x, double y, double z, double speed) {
        for (ServerPlayer player : level.players()) {
            level.sendParticles(player, what, true, at.x, at.y, at.z, count, x, y, z, speed);
        }
    }

    private void bolt(double far) {
        // Not where the one stands who looks on, but behind the altar.
        double turn = Math.toRadians(yaw) - Math.PI / 2.0D + (random.nextDouble() - 0.5D) * (far < 12.0D ? 2.4D : 5.2D);
        double x = middle.getX() + 0.5D + Math.cos(turn) * far, z = middle.getZ() + 0.5D + Math.sin(turn) * far;
        LightningBolt bolt = EntityType.LIGHTNING_BOLT.create(level);
        bolt.moveTo(x, level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, Mth.floor(x), Mth.floor(z)), z);
        bolt.setVisualOnly(true);
        level.addFreshEntity(bolt);
    }

    private boolean tick() {
        time++;
        Vec3 heart = Vec3.atCenterOf(middle).add(0.0D, 1.0D, 0.0D);
        if (time == 1) {
            sound(SoundEvents.RESPAWN_ANCHOR_CHARGE, 1.6F, 0.5F);
            sound(SoundEvents.BEACON_ACTIVATE, 1.6F, 0.5F);
        }
        if (time < IMPACT - 8 && time % Math.max(9, 24 - time / 8) == 2) { // a heart begins to beat again, faster and faster
            sound(SoundEvents.WARDEN_HEARTBEAT, 2.0F, 0.75F + 0.002F * time);
            show(ParticleTypes.LAVA, heart, 4, 0.3D, 0.3D, 0.3D, 0.0D);
        }
        for (int i = 0; i < 4; i++) {
            Vec3 torch = Vec3.atCenterOf(middle.offset(Altar.TORCHES.get(i)));
            if (time == 14 + 10 * i) {
                level.setBlock(middle.offset(Altar.TORCHES.get(i)), Blocks.AIR.defaultBlockState(), 3);
                sound(SoundEvents.SOUL_ESCAPE, 2.5F, 0.6F + 0.08F * i);
                sound(SoundEvents.FIRE_EXTINGUISH, 0.6F, 0.6F);
                show(ParticleTypes.SCULK_SOUL, torch, 5, 0.1D, 0.2D, 0.1D, 0.03D);
                show(ParticleTypes.LARGE_SMOKE, torch, 8, 0.08D, 0.1D, 0.08D, 0.01D);
            }
            if (time > 14 + 10 * i && time < 14 + 10 * i + 26) { // what has burnt in it goes to the middle
                Vec3 at = torch.lerp(heart, (time - 14 - 10 * i) / 26.0D).add(0.0D, 0.5D * Math.sin((time - 14 - 10 * i) / 26.0D * Math.PI), 0.0D);
                show(ParticleTypes.SOUL_FIRE_FLAME, at, 3, 0.05D, 0.05D, 0.05D, 0.005D);
            }
        }
        if (time > 50 && time < IMPACT && time % 2 == 0) {
            double turn = time * 0.35D;
            for (int side = 0; side < 2; side++) {
                double a = turn + side * Math.PI, far = 1.9D - 0.9D * ((time * 0.02D) % 1.0D);
                show(ParticleTypes.FLAME, heart.add(Math.cos(a) * far, (time * 0.05D) % 2.4D - 0.8D, Math.sin(a) * far), 1, 0.0D, 0.0D, 0.0D, 0.0D);
            }
        }
        if (time == STORM || time == 62 || time == 67 || time == 73 || time == 78 || time == 82 || time == 87 || time == 92 || time == 108 || time == 124 || time == 139 || time == 148) {
            bolt(time % 2 == 0 ? 6.0D + random.nextDouble() * 5.0D : 14.0D + random.nextDouble() * 16.0D); // near by, and all round in the country
        }
        if (time == 40) {
            sound(SoundEvents.LIGHTNING_BOLT_THUNDER, 5.0F, 0.45F); // far away, and coming nearer
        }
        if (time > SEEN + 6 && time < IMPACT && time % 6 == 0) { // the air screams
            sound(SoundEvents.TRIDENT_RIPTIDE_3, 0.4F + 1.2F * (time - SEEN) / (IMPACT - SEEN), 0.5F + 0.4F * (time - SEEN) / (IMPACT - SEEN));
        }
        if (time == SEEN) {
            stepBack();
            bolt(0.0D);
            Vec3 at = ground().subtract(dev.kratos.entity.Move.direction(Vec3.ZERO, yaw).scale(dev.kratos.entity.Move.REACH)); // the sword is to hit the middle, not he
            kratos = KratosStore.fall(owner, level, at, high(at.y), IMPACT - SEEN, yaw, true);
            Vec3 clouds = at.add(0.0D, high(at.y) - 8.0D, 0.0D);
            show(new dev.kratos.entity.IceOptions(dev.kratos.entity.IceOptions.RING, 34.0F, 90.0F, 0.0F, 0), clouds, 1, 0.0D, 0.0D, 0.0D, 0.0D); // he bursts through them
            show(ParticleTypes.EXPLOSION_EMITTER, clouds, 3, 3.0D, 1.0D, 3.0D, 0.0D);
            sound(SoundEvents.LIGHTNING_BOLT_THUNDER, 8.0F, 0.5F);
        }
        if (time == IMPACT) {
            plunge();
        }
        if (time > IMPACT && time < BLOW) {
            crack();
        }
        if (time == BLOW) {
            impact();
        }
        if (time > BLOW && time < RISES + 10 && time % 3 == 0) {
            show(ParticleTypes.LARGE_SMOKE, ground().add(random.nextGaussian() * 1.8D, 0.2D, random.nextGaussian() * 1.8D), 1, 0.1D, 0.0D, 0.1D, 0.01D);
            show(ParticleTypes.LAVA, ground().add(random.nextGaussian() * 1.8D, 0.2D, random.nextGaussian() * 1.8D), 1, 0.0D, 0.0D, 0.0D, 0.0D);
        }
        if (time == RISES + 6) {
            bolt(11.0D);
        }
        if (time == LEFT) {
            horn();
        }
        if (time == LEFT + 4 && stuck) {
            owner.displayClientMessage(net.minecraft.network.chat.Component.translatable("kratos.horn.stuck"), true);
        }
        if (time == HORN) {
            Advancement done = level.getServer().getAdvancements().getAdvancement(new ResourceLocation(KratosMod.ID, "returned"));
            if (done != null) {
                owner.getAdvancements().award(done, "done");
            }
        }
        return time >= LEFT + 4;
    }

    private void consume() {
        for (var piece : Altar.PIECES.entrySet()) {
            BlockPos pos = middle.offset(piece.getKey());
            if (level.getBlockState(pos).is(piece.getValue())) {
                level.setBlock(pos, Blocks.AIR.defaultBlockState(), 3);
            }
        }
    }

    /** Whether the ground gives way there. What somebody has built stays, and nothing opens into a cave or lets water in. */
    private boolean gives(BlockPos pos) {
        BlockState state = level.getBlockState(pos);
        if (!KratosEntity.breaks(state) && !state.canBeReplaced() && !state.is(Blocks.MAGMA_BLOCK) || level.getBlockEntity(pos) != null || !state.getFluidState().isEmpty()) {
            return false;
        }
        for (net.minecraft.core.Direction side : net.minecraft.core.Direction.values()) {
            if (!level.getFluidState(pos.relative(side)).isEmpty()) {
                return false;
            }
        }
        return !level.getBlockState(pos.below()).getCollisionShape(level, pos.below()).isEmpty();
    }

    /** Into the diamond, and he leans on it. For a moment nothing else happens. */
    private void plunge() {
        BlockPos top = middle.above();
        Vec3 at = Vec3.atBottomCenterOf(top);
        BlockState diamond = level.getBlockState(top);
        if (Altar.PIECES.containsValue(diamond.getBlock())) {
            show(new net.minecraft.core.particles.ItemParticleOption(ParticleTypes.ITEM, new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.DIAMOND)), at.add(0.0D, 1.05D, 0.0D), 24, 0.15D, 0.05D, 0.15D, 0.20D); // splinters
            show(new BlockParticleOption(ParticleTypes.BLOCK, diamond), at.add(0.0D, 1.05D, 0.0D), 40, 0.2D, 0.05D, 0.2D, 0.2D);
        }
        sound(SoundEvents.GLASS_BREAK, 3.0F, 0.55F);
        sound(SoundEvents.GENERIC_EXPLODE, 1.2F, 1.4F);
        sound(SoundEvents.WARDEN_SONIC_CHARGE, 3.0F, 1.5F); // something gathers down there
    }

    private boolean breaks() {
        return level.getGameRules().getBoolean(GameRules.RULE_MOBGRIEFING);
    }

    /** From the sword the ground tears open, and one sees the fire below it. */
    private void crack() {
        BlockPos diamond = middle.above();
        level.destroyBlockProgress(-7000 - owner.getId(), diamond, time >= BLOW - 1 ? -1 : 2 + 7 * (time - IMPACT) / (BLOW - IMPACT)); // the diamond first
        if (time == IMPACT + 12) { // he leans on it, and it goes in up to the guard
            sound(SoundEvents.GLASS_BREAK, 2.5F, 0.7F);
            sound(SoundEvents.TRIDENT_HIT_GROUND, 2.5F, 0.5F);
            show(new BlockParticleOption(ParticleTypes.BLOCK, Blocks.DIAMOND_BLOCK.defaultBlockState()), Vec3.atBottomCenterOf(diamond).add(0.0D, 1.0D, 0.0D), 40, 0.25D, 0.1D, 0.25D, 0.2D);
        }
        double far = 1.7D + 3.1D * (time - IMPACT) / (BLOW - IMPACT - 2.0D);
        if (far > WIDE - 0.2D) {
            return;
        }
        for (double turn : cracks) {
            double bent = turn + 0.16D * Math.sin(far * 2.3D + turn * 5.0D);
            Vec3 at = Vec3.atCenterOf(middle).add(Math.cos(bent) * far, 0.0D, Math.sin(bent) * far);
            for (int up = 1; up >= -2; up--) {
                BlockPos pos = BlockPos.containing(at.x, middle.getY() + up, at.z);
                BlockState state = level.getBlockState(pos);
                if (!state.canOcclude() || level.getBlockState(pos.above()).canOcclude()) {
                    continue;
                }
                if (breaks() && KratosEntity.breaks(state) && gives(pos)) {
                    level.setBlock(pos, Blocks.MAGMA_BLOCK.defaultBlockState(), 2);
                }
                Vec3 top = new Vec3(at.x, pos.getY() + 1.05D, at.z);
                show(KratosMod.LICK.get(), top, 2, 0.2D, 0.05D, 0.2D, 0.03D);
                show(ParticleTypes.FLAME, top, 2, 0.2D, 0.05D, 0.2D, 0.04D);
                show(new BlockParticleOption(ParticleTypes.BLOCK, state), top, 6, 0.25D, 0.1D, 0.25D, 0.15D);
                break;
            }
        }
        if (time % 3 == 0) {
            sound(SoundEvents.DEEPSLATE_BREAK, 2.5F, 0.5F);
        }
    }

    /** Whether one of the cracks goes through there. */
    private boolean cracked(int x, int z) {
        double far = Math.hypot(x, z);
        for (double turn : cracks) {
            if (far > 0.9D && x * Math.cos(turn) + z * Math.sin(turn) > 0.0D && Math.abs(x * Math.sin(turn) - z * Math.cos(turn)) < 0.52D) {
                return true;
            }
        }
        return false;
    }

    /** Whoever has called him is not to stand where the earth bursts, and not in the picture either. */
    private void stepBack() {
        Vec3 heart = Vec3.atBottomCenterOf(middle.above());
        for (int i = 0; i < 48; i++) {
            double far = 8.5D - i / 16 * 0.8D, turn = Math.toRadians(yaw) + (i % 2 == 0 ? 1 : -1) * (i % 16 + 1) / 2 * 0.35D;
            double x = heart.x - Math.sin(turn) * far, z = heart.z + Math.cos(turn) * far;
            for (int up = 0; up <= 8; up++) {
                BlockPos foot = BlockPos.containing(x, middle.getY() + 1 + (up % 2 == 0 ? up / 2 : -(up + 1) / 2), z);
                BlockState under = level.getBlockState(foot.below());
                if (!under.isFaceSturdy(level, foot.below(), net.minecraft.core.Direction.UP) || under.is(Blocks.MAGMA_BLOCK) || !level.getFluidState(foot).isEmpty()
                        || !level.noCollision(owner, owner.getDimensions(net.minecraft.world.entity.Pose.STANDING).makeBoundingBox(foot.getX() + 0.5D, foot.getY(), foot.getZ() + 0.5D))) {
                    continue;
                }
                Vec3 way = heart.subtract(foot.getX() + 0.5D, 0.0D, foot.getZ() + 0.5D);
                owner.stopRiding();
                owner.teleportTo(level, foot.getX() + 0.5D, foot.getY(), foot.getZ() + 0.5D, (float) Math.toDegrees(Mth.atan2(-way.x, way.z)), 12.0F);
                return;
            }
        }
    }

    private void impact() {
        List<BlockState> flying = new ArrayList<>();
        for (var piece : Altar.PIECES.entrySet()) {
            BlockState state = level.getBlockState(middle.offset(piece.getKey()));
            if (state.is(piece.getValue())) {
                flying.add(state);
                flying.add(state);
            }
        }
        consume();
        if (breaks()) {
            List<BlockPos> floor = new ArrayList<>();
            for (int x = -6; x <= 6; x++) {
                for (int z = -6; z <= 6; z++) {
                    double far = Math.hypot(x, z) + random.nextDouble() * 0.7D - 0.35D;
                    if (far > WIDE) {
                        continue;
                    }
                    int down = (int) Math.round(DEEP * (1.0D - far * far / (WIDE * WIDE)));
                    BlockPos lowest = null;
                    for (int y = 3; y >= -down; y--) { // from above: first what grows there, then the ground
                        BlockPos pos = middle.offset(x, y, z);
                        BlockState state = level.getBlockState(pos);
                        if (state.isAir()) {
                            continue;
                        }
                        if (!gives(pos)) {
                            break;
                        }
                        if (state.canOcclude()) {
                            flying.add(state);
                        }
                        level.setBlock(pos, Blocks.AIR.defaultBlockState(), 2 | 16);
                        lowest = pos;
                    }
                    if (lowest != null && KratosEntity.breaks(level.getBlockState(lowest.below()))) {
                        floor.add(lowest.below());
                    }
                }
            }
            int fires = 0;
            java.util.Collections.shuffle(floor);
            for (BlockPos pos : floor) { // burnt, and through the cracks one still sees the fire
                int x = pos.getX() - middle.getX(), z = pos.getZ() - middle.getZ();
                double far = Math.hypot(x, z);
                boolean glows = far < 4.2D && cracked(x, z);
                float dice = random.nextFloat();
                BlockState burnt = far < 0.5D ? Blocks.BLACKSTONE.defaultBlockState() : glows ? Blocks.MAGMA_BLOCK.defaultBlockState()
                        : dice < 0.34F ? Blocks.BLACKSTONE.defaultBlockState() : dice < 0.68F ? Blocks.COARSE_DIRT.defaultBlockState() : null;
                if (burnt != null) {
                    level.setBlock(pos, burnt, 2);
                }
                // It burns for as long as the magma is there: only deep in the middle, where nothing that could catch fire is left within its reach.
                double off = Mth.wrapDegrees(Math.toDegrees(Mth.atan2(-x, z)) - yaw); // and the way to the horn stays free
                if (glows && far > 1.6D && far < 3.1D && pos.getY() + 1 < middle.getY() && (off > 105.0D || off < -65.0D) && fires < 8 && level.isEmptyBlock(pos.above()) && (kratos == null || !kratos.blockPosition().closerThan(pos.above(), 1.5D))) {
                    level.setBlock(pos.above(), Blocks.FIRE.defaultBlockState(), 3);
                    fires++;
                }
            }
            level.updateNeighborsAt(middle, Blocks.AIR);
        }
        Vec3 at = ground();
        if (kratos != null) {
            kratos.land(at.y);
        }
        int most = Math.min(90, flying.size());
        for (int i = 0; i < most; i++) { // the blocks fly apart
            BlockState state = flying.get(i * flying.size() / most);
            double turn = random.nextDouble() * Math.PI * 2.0D, out = 0.12D + 0.38D * random.nextDouble(), up = 0.45D + 0.55D * random.nextDouble();
            show(new BlockParticleOption(KratosMod.RUBBLE.get(), state), at.add(Math.cos(turn) * 1.6D * random.nextDouble(), 0.8D + random.nextDouble(), Math.sin(turn) * 1.6D * random.nextDouble()), 0,
                    Math.cos(turn) * out, up, Math.sin(turn) * out, 1.0D);
        }
        show(ParticleTypes.EXPLOSION_EMITTER, at.add(0.0D, 1.0D, 0.0D), 1, 0.0D, 0.0D, 0.0D, 0.0D);
        show(ParticleTypes.FLASH, at.add(0.0D, 1.0D, 0.0D), 1, 0.0D, 0.0D, 0.0D, 0.0D);
        show(KratosMod.BLAZE.get(), at.add(0.0D, 0.6D, 0.0D), 60, 1.2D, 0.3D, 1.2D, 0.22D);
        show(ParticleTypes.LAVA, at.add(0.0D, 0.6D, 0.0D), 40, 1.4D, 0.4D, 1.4D, 0.0D);
        for (int i = 0; i < 48; i++) { // a wall of dust and fire runs away over the ground
            double turn = Math.PI * 2.0D * i / 48.0D;
            Vec3 way = new Vec3(Math.cos(turn), 0.0D, Math.sin(turn));
            Vec3 edge = new Vec3(at.x, middle.getY() + 0.3D, at.z).add(way.scale(2.4D));
            if (i % 2 == 0) {
                show(ParticleTypes.CAMPFIRE_COSY_SMOKE, edge, 0, way.x, 0.10D, way.z, 0.55D);
            }
            show(ParticleTypes.FLAME, edge, 0, way.x, 0.10D, way.z, 0.62D);
        }
        sound(SoundEvents.GENERIC_EXPLODE, 5.0F, 0.5F);
        sound(SoundEvents.LIGHTNING_BOLT_THUNDER, 6.0F, 0.7F);
        sound(SoundEvents.ANVIL_LAND, 2.0F, 0.4F);
        sound(SoundEvents.TRIDENT_THUNDER, 4.0F, 0.6F);
        for (LivingEntity near : level.getEntitiesOfClass(LivingEntity.class, new AABB(middle).inflate(9.0D, 5.0D, 9.0D), each -> !(each instanceof KratosEntity) && each != owner)) {
            Vec3 way = near.position().subtract(at).multiply(1.0D, 0.0D, 1.0D);
            double strong = Mth.clamp(1.25D - way.length() * 0.11D, 0.2D, 1.0D);
            way = way.length() < 0.2D ? new Vec3(0.0D, 0.0D, 1.0D) : way.normalize();
            near.setDeltaMovement(way.x * strong, 0.32D * strong, way.z * strong);
            near.hurtMarked = true;
        }
    }

    /** What stays behind of him: with that he can be called from anywhere. It is in the ground where the sword was. */
    private void horn() {
        if (HornItem.has(owner)) {
            return;
        }
        StuckHorn horn = new StuckHorn(KratosMod.STUCK_HORN.get(), level);
        horn.moveTo(middle.getX() + 0.5D, ground().y, middle.getZ() + 0.5D, yaw + 160.0F, 0.0F);
        level.addFreshEntity(horn);
        stuck = true;
        sound(SoundEvents.TOTEM_USE, 0.6F, 0.7F);
        sound(SoundEvents.ROOTED_DIRT_BREAK, 2.0F, 0.5F);
        show(ParticleTypes.SOUL_FIRE_FLAME, horn.position().add(0.0D, 0.2D, 0.0D), 20, 0.2D, 0.1D, 0.2D, 0.06D);
        show(new BlockParticleOption(ParticleTypes.BLOCK, level.getBlockState(horn.blockPosition().below())), horn.position().add(0.0D, 0.1D, 0.0D), 40, 0.2D, 0.05D, 0.2D, 0.15D);
    }
}
