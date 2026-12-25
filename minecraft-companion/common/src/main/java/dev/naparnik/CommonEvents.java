package dev.naparnik;

import dev.naparnik.data.Companions;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.BlockSense;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.PreyOnCompanionGoal;
import dev.naparnik.job.HelpKind;
import net.minecraft.server.TickTask;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.state.BlockState;

import java.util.Collection;
import java.util.List;

/** Reactions to game events. The loader-specific listeners only unpack their event objects and call these. */
public final class CommonEvents {
    private CommonEvents() {
    }

    /** Monsters hunt him the way they hunt players. */
    public static void onJoin(Entity entity) {
        if (entity instanceof Mob mob && !entity.level().isClientSide) {
            PreyOnCompanionGoal.teach(mob);
        }
    }

    public static void onDeath(LivingEntity victim, DamageSource source) {
        if (victim instanceof ServerPlayer player) {
            for (CompanionEntity companion : Companions.loaded(player)) {
                if (companion.level() == player.level()) {
                    companion.saveLoot(player.blockPosition());
                }
            }
        }
        if (source.getEntity() instanceof CompanionEntity companion) {
            companion.wit().onKill(victim, true);
            ServerPlayer owner = companion.ownerAnywhere();
            if (owner != null) {
                victim.setLastHurtByPlayer(owner); // blazes only leave rods for players
            }
        } else if (source.getEntity() instanceof ServerPlayer player) {
            for (CompanionEntity companion : Companions.loaded(player)) {
                if (companion.level() == victim.level() && companion.distanceToSqr(victim) < 1024.0D) {
                    companion.wit().onKill(victim, false);
                }
            }
        }
    }

    /** The owner has died, and this is what they had on them. What would burn or fall into the void he keeps for them. */
    public static void onDrops(LivingEntity victim, Collection<ItemEntity> drops) {
        if (!(victim instanceof ServerPlayer player)) {
            return;
        }
        if (drops.removeIf(drop -> drop.getItem().is(Naparnik.whistleItem.get()))) {
            Companions.oweWhistle(player);
        }
        if (drops.isEmpty() || !wouldBeLost(player)) {
            return;
        }
        for (CompanionEntity companion : Companions.loaded(player)) {
            if (companion.level() == player.level() && !companion.isDowned() && companion.distanceTo(player) < 64.0F) {
                companion.snatch(List.copyOf(drops));
                drops.clear();
                return;
            }
        }
    }

    private static boolean wouldBeLost(ServerPlayer player) {
        if (player.isInLava() || player.isOnFire() || player.getY() < player.level().getMinBuildHeight()) {
            return true;
        }
        BlockPos feet = player.blockPosition();
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-4, -4, -4), feet.offset(4, 1, 4))) {
            if (BlockSense.isLava(player.level(), pos)) {
                return true;
            }
        }
        return false;
    }

    /** The owner breaks something: companions who follow join in. */
    public static void onBlockBroken(ServerPlayer player, BlockState state) {
        HelpKind kind = BlockSense.isWantedOre(state) ? HelpKind.ORE
                : state.is(BlockTags.LOGS) ? HelpKind.WOOD
                : state.getBlock() instanceof CropBlock crop && crop.isMaxAge(state) ? HelpKind.CROP : null;
        if (kind != null) {
            for (CompanionEntity companion : Companions.loaded(player)) {
                companion.offerHelp(kind);
            }
        }
    }

    /** The owner places the last block of a stack: hand them another one. */
    public static void onBlockPlaced(ServerPlayer player, BlockState state) {
        Item item = state.getBlock().asItem();
        if (player.getAbilities().instabuild || item == Items.AIR || player.getOffhandItem().is(item)) {
            return;
        }
        List<CompanionEntity> companions = Companions.loaded(player);
        if (companions.isEmpty()) {
            return;
        }
        // The stack only shrinks after this event, so look at the hand on the next tick.
        player.server.tell(new TickTask(player.server.getTickCount() + 1, () -> {
            for (CompanionEntity companion : companions) {
                if (companion.isAlive() && !companion.isDowned() && companion.level() == player.level()) {
                    Actions.restock(companion, player, item);
                }
            }
        }));
    }

    /** True if the hit must not happen: a companion never harms his owner, the owner's pets or other companions. */
    public static boolean isFriendlyFire(LivingEntity victim, DamageSource source) {
        return source.getEntity() instanceof CompanionEntity companion && victim != companion && companion.isFriend(victim);
    }

    /** The owner hit something with any weapon, guns included. */
    public static void onDamage(LivingEntity victim, DamageSource source) {
        if (source.getEntity() instanceof ServerPlayer player && player != victim) {
            player.setLastHurtMob(victim);
            for (CompanionEntity companion : Companions.loaded(player)) {
                if (companion.level() == victim.level()) {
                    companion.assist(victim);
                }
            }
        }
    }
}
