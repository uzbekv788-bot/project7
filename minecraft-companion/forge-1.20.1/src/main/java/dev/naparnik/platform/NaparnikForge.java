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
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.common.extensions.IForgeMenuType;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.event.ServerChatEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.EntityAttributeCreationEvent;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.entity.EntityJoinLevelEvent;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.event.entity.living.LivingDropsEvent;
import net.minecraftforge.event.entity.player.PlayerEvent;
import net.minecraftforge.event.level.BlockEvent;
import net.minecraftforge.event.server.ServerStoppedEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;

@Mod(Naparnik.MOD_ID)
public final class NaparnikForge {
    public NaparnikForge() {
        IEventBus modBus = FMLJavaModLoadingContext.get().getModEventBus();

        DeferredRegister<EntityType<?>> entities = DeferredRegister.create(Registries.ENTITY_TYPE, Naparnik.MOD_ID);
        Naparnik.companionType = entities.register("companion", () -> EntityType.Builder
                .<CompanionEntity>of(CompanionEntity::new, MobCategory.MISC).sized(0.6F, 1.8F).clientTrackingRange(10)
                .build("naparnik:companion"));

        DeferredRegister<MenuType<?>> menus = DeferredRegister.create(Registries.MENU, Naparnik.MOD_ID);
        Naparnik.menuType = menus.register("companion", () -> IForgeMenuType.create(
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
        MinecraftForge.EVENT_BUS.register(NaparnikForge.class);
    }

    @SubscribeEvent
    public static void onCommands(RegisterCommandsEvent event) {
        CompanionCommand.register(event.getDispatcher());
    }

    @SubscribeEvent
    public static void onServerTick(TickEvent.ServerTickEvent event) {
        if (event.phase == TickEvent.Phase.END) {
            Companions.tick(event.getServer());
        }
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
    public static void onAttack(LivingAttackEvent event) {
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
    public static void onDespawn(net.minecraftforge.event.entity.living.MobSpawnEvent.AllowDespawn event) {
        if (Companions.isHunted(event.getEntity())) {
            event.setResult(net.minecraftforge.eventbus.api.Event.Result.DENY);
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
