package dev.kratos;

import dev.kratos.data.KratosStore;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.stats.Stats;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;

/** Puts Kratos down wherever one wants to have him, in the best of health. There is only one for every player: a second egg brings the same one.
 *  Not one of the usual spawn eggs, because those (in a dispenser, on water) would make a Kratos who belongs to nobody. */
public class KratosEggItem extends Item {
    /** Pale as ash, and red. */
    public static int colour(ItemStack stack, int layer) {
        return layer == 0 ? 0xD5CBC9 : 0x9A1712;
    }

    public KratosEggItem() {
        super(new Properties());
    }

    @Override
    public InteractionResult useOn(UseOnContext context) {
        if (!(context.getPlayer() instanceof ServerPlayer owner)) {
            return context.getLevel().isClientSide ? InteractionResult.SUCCESS : InteractionResult.PASS;
        }
        BlockPos pos = context.getClickedPos();
        if (!context.getLevel().getBlockState(pos).getCollisionShape(context.getLevel(), pos).isEmpty()) {
            pos = pos.relative(context.getClickedFace());
        }
        KratosStore.place(owner, Vec3.atBottomCenterOf(pos));
        spend(owner, context.getItemInHand());
        return InteractionResult.CONSUME;
    }

    /** Into the air: then he stands beside his owner. */
    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player instanceof ServerPlayer owner) {
            KratosStore.place(owner, null);
            spend(owner, stack);
        }
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    private void spend(ServerPlayer owner, ItemStack stack) {
        if (!owner.getAbilities().instabuild) {
            stack.shrink(1);
        }
        owner.awardStat(Stats.ITEM_USED.get(this));
        owner.getCooldowns().addCooldown(this, 20);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> lines, TooltipFlag flag) {
        lines.add(Component.translatable("item.kratos.kratos_spawn_egg.hint").withStyle(ChatFormatting.GRAY));
    }
}
