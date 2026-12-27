package dev.kratos;

import dev.kratos.data.KratosStore;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.Steel;
import dev.kratos.rite.Rite;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.UseAnim;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.List;

/** The Horn of Sparta. Whoever blows it hears the sky call his name, and he comes, from wherever he is. */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public class HornItem extends Item {
    /** From the horn to the call, and from there until he is here. */
    private static final int CALL = 16, COMES = 46;
    private static final List<Blown> BLOWN = new ArrayList<>();

    private static final class Blown {
        private final ServerPlayer by;
        private int time;

        private Blown(ServerPlayer by) {
            this.by = by;
        }
    }

    public HornItem() {
        super(new Properties().stacksTo(1).fireResistant().rarity(Rarity.EPIC));
    }

    public static boolean has(Player player) {
        return player.getInventory().contains(new ItemStack(KratosMod.HORN.get()));
    }

    @Override
    public int getUseDuration(ItemStack stack) {
        return 60;
    }

    @Override
    public UseAnim getUseAnimation(ItemStack stack) {
        return UseAnim.TOOT_HORN;
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player instanceof ServerPlayer owner) {
            if (!KratosStore.knows(owner)) {
                owner.displayClientMessage(Component.translatable("item.kratos.horn.silent"), true);
                return InteractionResultHolder.fail(stack);
            }
            if (Rite.isCalling(owner)) {
                return InteractionResultHolder.fail(stack);
            }
            BLOWN.removeIf(blown -> blown.by.getUUID().equals(owner.getUUID()));
            BLOWN.add(new Blown(owner));
            level.playSound(null, player, SoundEvents.GOAT_HORN_SOUND_VARIANTS.get(2).value(), SoundSource.PLAYERS, 2.0F, 0.72F);
        }
        player.startUsingItem(hand);
        player.getCooldowns().addCooldown(this, 100);
        return InteractionResultHolder.consume(stack);
    }

    @SubscribeEvent
    public static void onTick(TickEvent.ServerTickEvent event) {
        if (event.phase == TickEvent.Phase.END && !BLOWN.isEmpty()) {
            BLOWN.removeIf(blown -> blown.by.hasDisconnected() || !blown.by.isAlive() || comes(blown));
        }
    }

    private static boolean comes(Blown blown) {
        ServerPlayer owner = blown.by;
        ServerLevel level = owner.serverLevel();
        if (++blown.time == CALL) {
            level.playSound(null, owner.getX(), owner.getY() + 12.0D, owner.getZ(), KratosMod.STEEL.get(Steel.CALL).get(), SoundSource.PLAYERS, Steel.CALL.volume, 1.0F);
        }
        if (blown.time < COMES) {
            return false;
        }
        KratosEntity kratos = KratosStore.live(owner);
        if (kratos != null && kratos.level() == level && kratos.distanceTo(owner) < 28.0F) {
            kratos.order(false);
            return true;
        }
        Vec3 spot = KratosStore.spotNear(owner);
        if (!level.dimensionType().hasCeiling() && level.getHeight(Heightmap.Types.MOTION_BLOCKING, net.minecraft.util.Mth.floor(spot.x), net.minecraft.util.Mth.floor(spot.z)) <= spot.y + 0.6D) {
            Vec3 way = owner.position().subtract(spot);
            KratosStore.fall(owner, level, spot, 34.0D, 20, (float) Math.toDegrees(net.minecraft.util.Mth.atan2(-way.x, way.z)), false); // out of the sky
        } else {
            KratosStore.step(owner); // under a roof he steps out of the fire
        }
        return true;
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> lines, TooltipFlag flag) {
        lines.add(Component.translatable("item.kratos.horn.hint").withStyle(ChatFormatting.GRAY));
    }
}
