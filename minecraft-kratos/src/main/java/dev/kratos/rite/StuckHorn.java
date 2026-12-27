package dev.kratos.rite;

import dev.kratos.KratosMod;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundAddEntityPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/** The Horn of Sparta, with its point in the ground where the Blade of Olympus was. One blow, and it comes loose. */
public class StuckHorn extends Entity {
    public StuckHorn(EntityType<?> type, Level level) {
        super(type, level);
    }

    @Override
    protected void defineSynchedData() {
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    public Packet<ClientGamePacketListener> getAddEntityPacket() {
        return new ClientboundAddEntityPacket(this);
    }

    @Override
    public boolean isPickable() {
        return !isRemoved();
    }

    @Override
    public boolean isInvulnerableTo(DamageSource source) {
        return true;
    }

    @Override
    public void tick() {
        super.tick();
        if (!level().isClientSide) {
            setDeltaMovement(0.0D, onGround() ? -0.04D : getDeltaMovement().y - 0.04D, 0.0D); // somebody can dig away what it is in
            move(MoverType.SELF, getDeltaMovement());
        } else if (random.nextInt(14) == 0) {
            level().addParticle(ParticleTypes.SOUL_FIRE_FLAME, getRandomX(0.6D), getY() + 0.1D + 0.8D * random.nextDouble(), getRandomZ(0.6D), 0.0D, 0.015D, 0.0D);
        }
    }

    @Override
    public boolean skipAttackInteraction(Entity attacker) {
        if (attacker instanceof Player player) {
            loosen(player);
        }
        return true;
    }

    @Override
    public InteractionResult interact(Player player, InteractionHand hand) {
        loosen(player);
        return InteractionResult.sidedSuccess(level().isClientSide);
    }

    private void loosen(Player by) {
        if (isRemoved() || !(level() instanceof ServerLevel level)) {
            return;
        }
        BlockPos under = BlockPos.containing(getX(), getY() - 0.2D, getZ());
        level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, level.getBlockState(under)), getX(), getY() + 0.1D, getZ(), 24, 0.15D, 0.1D, 0.15D, 0.12D);
        level.sendParticles(ParticleTypes.SOUL_FIRE_FLAME, getX(), getY() + 0.5D, getZ(), 12, 0.15D, 0.25D, 0.15D, 0.04D);
        level.playSound(null, getX(), getY(), getZ(), SoundEvents.ROOTED_DIRT_BREAK, SoundSource.PLAYERS, 1.2F, 0.7F);
        level.playSound(null, getX(), getY(), getZ(), SoundEvents.TRIDENT_RETURN, SoundSource.PLAYERS, 1.0F, 0.8F);
        ItemEntity item = new ItemEntity(level, getX(), getY() + 0.4D, getZ(), new ItemStack(KratosMod.HORN.get()));
        Vec3 way = by.position().subtract(position()).multiply(1.0D, 0.0D, 1.0D);
        way = way.lengthSqr() < 0.01D ? Vec3.ZERO : way.normalize().scale(0.07D);
        item.setDeltaMovement(way.x, 0.34D, way.z);
        item.setUnlimitedLifetime();
        item.setInvulnerable(true); // there is fire all round
        item.setPickUpDelay(14);
        level.addFreshEntity(item);
        discard();
    }
}
