package dev.naparnik.platform;

import dev.naparnik.ChatEar;
import dev.naparnik.CommonEvents;
import dev.naparnik.CompanionCommand;
import dev.naparnik.Naparnik;
import dev.naparnik.data.Companions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
import dev.naparnik.entity.Voice;
import dev.naparnik.item.ContractItem;
import dev.naparnik.item.WhistleItem;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.capabilities.RegisterCapabilitiesEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.extensions.IMenuTypeExtension;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.ServerChatEvent;
import net.neoforged.neoforge.event.entity.EntityAttributeCreationEvent;
import net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.living.LivingDeathEvent;
import net.neoforged.neoforge.event.entity.living.LivingDropsEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.level.BlockEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.items.wrapper.InvWrapper;
import net.neoforged.neoforge.registries.DeferredRegister;

@Mod(Naparnik.MOD_ID)
public final class NaparnikNeoForge {
    public NaparnikNeoForge(IEventBus modBus) {
        DeferredRegister<EntityType<?>> entities = DeferredRegister.create(Registries.ENTITY_TYPE, Naparnik.MOD_ID);
        Naparnik.companionType = entities.register("companion", () -> EntityType.Builder
                .<CompanionEntity>of(CompanionEntity::new, MobCategory.MISC).sized(0.6F, 1.8F).eyeHeight(1.62F).vehicleAttachment(Player.DEFAULT_VEHICLE_ATTACHMENT).clientTrackingRange(10)
                .build("naparnik:companion"));

        DeferredRegister<MenuType<?>> menus = DeferredRegister.create(Registries.MENU, Naparnik.MOD_ID);
        Naparnik.menuType = menus.register("companion", () -> IMenuTypeExtension.create(
                (id, inventory, buffer) -> new CompanionMenu(id, inventory, buffer.readVarInt())));

        DeferredRegister<Item> items = DeferredRegister.create(Registries.ITEM, Naparnik.MOD_ID);
        Naparnik.contractItem = items.register("contract", () -> new ContractItem(new Item.Properties().stacksTo(16)));
        Naparnik.whistleItem = items.register("whistle", () -> new WhistleItem(new Item.Properties().stacksTo(1)));

        DeferredRegister<CreativeModeTab> tabs = DeferredRegister.create(Registries.CREATIVE_MODE_TAB, Naparnik.MOD_ID);
        tabs.register("main", () -> CreativeModeTab.builder().title(Component.translatable("itemGroup.naparnik"))
                .icon(() -> Naparnik.contractItem.get().getDefaultInstance())
                .displayItems((parameters, output) -> {
                    output.accept(Naparnik.contractItem.get());
                    output.accept(Naparnik.whistleItem.get());
                }).build());

        DeferredRegister<SoundEvent> sounds = DeferredRegister.create(Registries.SOUND_EVENT, Naparnik.MOD_ID);
        for (Voice voice : Voice.values()) {
            Naparnik.voices.put(voice, sounds.register(voice.key, () -> SoundEvent.createVariableRangeEvent(Compat.id(voice.key))));
        }

        entities.register(modBus);
        sounds.register(modBus);
        menus.register(modBus);
        items.register(modBus);
        tabs.register(modBus);
        modBus.addListener((EntityAttributeCreationEvent event) ->
                event.put(Naparnik.companionType.get(), CompanionEntity.createAttributes().build()));
        // Lets other mods see the bag; this is where TaCZ looks for ammunition.
        modBus.addListener((RegisterCapabilitiesEvent event) -> event.registerEntity(Capabilities.ItemHandler.ENTITY,
                Naparnik.companionType.get(), (companion, context) -> new InvWrapper(companion.storage())));
        NeoForge.EVENT_BUS.register(NaparnikNeoForge.class);
    }

    @SubscribeEvent
    public static void onCommands(RegisterCommandsEvent event) {
        CompanionCommand.register(event.getDispatcher());
    }

    @SubscribeEvent
    public static void onServerTick(ServerTickEvent.Post event) {
        Companions.tick(event.getServer());
    }

    @SubscribeEvent
    public static void onServerStopped(ServerStoppedEvent event) {
        Companions.onServerStopped();
    }

    @SubscribeEvent
    public static void onLogin(PlayerEvent.PlayerLoggedInEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            Companions.onLogin(player);
        }
    }

    @SubscribeEvent
    public static void onChat(ServerChatEvent event) {
        ServerPlayer player = event.getPlayer();
        String text = event.getRawText();
        player.server.execute(() -> ChatEar.hear(player, text));
    }

    @SubscribeEvent(priority = EventPriority.HIGHEST)
    public static void onAttack(LivingIncomingDamageEvent event) {
        if (event.getEntity().level().isClientSide) {
            return;
        }
        if (CommonEvents.isFriendlyFire(event.getEntity(), event.getSource())) {
            event.setCanceled(true);
        } else {
            CommonEvents.onDamage(event.getEntity(), event.getSource());
        }
    }

    @SubscribeEvent
    public static void onJoin(EntityJoinLevelEvent event) {
        CommonEvents.onJoin(event.getEntity());
    }

    @SubscribeEvent
    public static void onDeath(LivingDeathEvent event) {
        CommonEvents.onDeath(event.getEntity(), event.getSource());
    }

    @SubscribeEvent
    public static void onDespawn(net.neoforged.neoforge.event.entity.living.MobDespawnEvent event) {
        if (Companions.isHunted(event.getEntity())) {
            event.setResult(net.neoforged.neoforge.event.entity.living.MobDespawnEvent.Result.DENY);
        }
    }

    /** After all the mods with graves and the like. */
    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void onDrops(LivingDropsEvent event) {
        CommonEvents.onDrops(event.getEntity(), event.getDrops());
    }

    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void onBreak(BlockEvent.BreakEvent event) {
        if (event.getPlayer() instanceof ServerPlayer player) {
            CommonEvents.onBlockBroken(player, event.getState());
        }
    }

    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void onPlace(BlockEvent.EntityPlaceEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            CommonEvents.onBlockPlaced(player, event.getPlacedBlock());
        }
    }

    @SubscribeEvent
    public static void onTrample(BlockEvent.FarmlandTrampleEvent event) {
        if (event.getEntity() instanceof CompanionEntity) {
            event.setCanceled(true);
        }
    }
}
