package dev.naparnik.item;

import dev.naparnik.CompanionCommand;
import dev.naparnik.data.Companions;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.Order;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

/** Right click calls all companions, sneak + right click switches them between following and staying. */
public class WhistleItem extends Item {
    public WhistleItem(Properties properties) {
        super(properties);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player instanceof ServerPlayer serverPlayer) {
            level.playSound(null, player.blockPosition(), SoundEvents.PARROT_AMBIENT, SoundSource.PLAYERS, 1.0F, 1.8F);
            if (player.isSecondaryUseActive()) {
                for (CompanionEntity companion : Companions.loaded(serverPlayer)) {
                    Actions.perform(companion, serverPlayer, companion.order() == Order.FOLLOW ? Action.STAY : Action.FOLLOW);
                }
            } else {
                CompanionCommand.called(serverPlayer);
            }
            player.getCooldowns().addCooldown(this, 20);
        }
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }
}
