package dev.kratos;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import dev.kratos.data.KratosStore;
import dev.kratos.entity.KratosEntity;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;

import java.util.function.BiConsumer;

/** /kratos calls him, once he has come out of the altar; horn gives the horn back to whoever has lost it; follow and stay are orders, info tells how he is doing. */
public final class KratosCommand {
    private KratosCommand() {
    }

    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("kratos")
                .executes(context -> known(context, KratosStore::call))
                .then(Commands.literal("horn").executes(context -> known(context, player -> {
                    if (!HornItem.has(player)) {
                        player.getInventory().placeItemBackInInventory(new ItemStack(KratosMod.HORN.get()));
                    }
                })))
                .then(Commands.literal("follow").executes(context -> with(context, (kratos, player) -> kratos.order(false))))
                .then(Commands.literal("stay").executes(context -> with(context, (kratos, player) -> kratos.order(true))))
                .then(Commands.literal("info").executes(context -> with(context, KratosEntity::report))));
    }

    /** Only for somebody to whom he has come already; or for whoever may do everything. */
    private static int known(CommandContext<CommandSourceStack> context, java.util.function.Consumer<ServerPlayer> action) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        if (!KratosStore.knows(player) && !context.getSource().hasPermission(2)) {
            player.sendSystemMessage(Component.translatable("item.kratos.horn.silent"));
            return 0;
        }
        action.accept(player);
        return 1;
    }

    private static int with(CommandContext<CommandSourceStack> context, BiConsumer<KratosEntity, ServerPlayer> action) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        KratosEntity kratos = KratosStore.live(player);
        if (kratos == null) {
            player.sendSystemMessage(Component.translatable("kratos.not_here"));
            return 0;
        }
        action.accept(kratos, player);
        return 1;
    }
}
