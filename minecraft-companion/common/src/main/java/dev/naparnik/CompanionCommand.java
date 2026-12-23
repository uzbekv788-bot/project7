package dev.naparnik;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import dev.naparnik.data.Companions;
import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.platform.Compat;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

import java.util.List;
import java.util.Locale;

/** /naparnik ... and the same as /companion ... */
public final class CompanionCommand {
    private CompanionCommand() {
    }

    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(tree("naparnik"));
        dispatcher.register(tree("companion"));
    }

    private static LiteralArgumentBuilder<CommandSourceStack> tree(String name) {
        LiteralArgumentBuilder<CommandSourceStack> root = Commands.literal(name).executes(CompanionCommand::help);
        for (Action action : Action.values()) {
            root.then(Commands.literal(action.name().toLowerCase(Locale.ROOT)).executes(context -> act(context, action)));
        }
        root.then(Commands.literal("help").executes(CompanionCommand::help));
        root.then(Commands.literal("menu").executes(CompanionCommand::menu));
        root.then(Commands.literal("name").then(Commands.argument("name", StringArgumentType.greedyString()).executes(CompanionCommand::rename)));
        root.then(Commands.literal("spawn").requires(source -> source.hasPermission(2)).executes(context -> {
            return Companions.hire(context.getSource().getPlayerOrException(), null) == null ? 0 : 1;
        }));
        return root;
    }

    private static int act(CommandContext<CommandSourceStack> context, Action action) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        if (action == Action.CALL) {
            return called(player);
        }
        List<CompanionEntity> companions = Companions.loaded(player);
        if (companions.isEmpty()) {
            return nobody(player);
        }
        for (CompanionEntity companion : companions) {
            Actions.perform(companion, player, action);
        }
        return companions.size();
    }

    public static int called(ServerPlayer player) {
        int came = Companions.callAll(player);
        return came == 0 ? nobody(player) : came;
    }

    private static int nobody(ServerPlayer player) {
        player.sendSystemMessage(Component.translatable(Companions.count(player) == 0 ? "naparnik.nobody" : "naparnik.far_away"));
        return 0;
    }

    private static int menu(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        for (CompanionEntity companion : Companions.loaded(player)) {
            if (companion.level() == player.level() && companion.distanceTo(player) < 24.0F && !companion.isDowned()) {
                Compat.openMenu(player, companion);
                return 1;
            }
        }
        return nobody(player);
    }

    private static int rename(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        ServerPlayer player = context.getSource().getPlayerOrException();
        List<CompanionEntity> companions = Companions.loaded(player);
        String name = StringArgumentType.getString(context, "name").trim();
        if (companions.isEmpty()) {
            return nobody(player);
        }
        if (name.isEmpty() || name.length() > 24) {
            return 0;
        }
        companions.get(0).setCustomName(Component.literal(name));
        companions.get(0).say("hello", 0);
        return 1;
    }

    private static int help(CommandContext<CommandSourceStack> context) {
        context.getSource().sendSuccess(() -> Component.translatable("naparnik.help"), false);
        return 1;
    }
}
