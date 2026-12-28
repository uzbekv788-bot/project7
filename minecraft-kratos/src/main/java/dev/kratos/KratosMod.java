package dev.kratos;

import dev.kratos.data.KratosStore;
import dev.kratos.entity.GibOptions;
import dev.kratos.entity.KratosEntity;
import dev.kratos.entity.SoulOptions;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.core.particles.SimpleParticleType;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.BuildCreativeModeTabContentsEvent;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.event.entity.EntityAttributeCreationEvent;
import net.minecraftforge.event.entity.EntityJoinLevelEvent;
import net.minecraftforge.event.server.ServerStoppedEvent;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

@Mod(KratosMod.ID)
public final class KratosMod {
    public static final String ID = "kratos";
    public static final Logger LOG = LogManager.getLogger("Kratos");

    private static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, ID);
    private static final DeferredRegister<net.minecraft.world.level.block.Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, ID);
    /** The light he gives in the dark. Nobody can see it, take it or run into it. */
    public static final RegistryObject<net.minecraft.world.level.block.Block> SHINE = BLOCKS.register("shine", ShineBlock::new);
    private static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, ID);
    private static final DeferredRegister<ParticleType<?>> PARTICLES = DeferredRegister.create(ForgeRegistries.PARTICLE_TYPES, ID);

    private static final DeferredRegister<net.minecraft.sounds.SoundEvent> SOUNDS = DeferredRegister.create(ForgeRegistries.SOUND_EVENTS, ID);
    /** Everything he says and shouts. */
    public static final java.util.Map<dev.kratos.entity.Voice, RegistryObject<net.minecraft.sounds.SoundEvent>> VOICES = new java.util.EnumMap<>(dev.kratos.entity.Voice.class);

    /** And what his axe sounds like. */
    public static final java.util.Map<dev.kratos.entity.Steel, RegistryObject<net.minecraft.sounds.SoundEvent>> STEEL = new java.util.EnumMap<>(dev.kratos.entity.Steel.class);

    static {
        for (dev.kratos.entity.Steel steel : dev.kratos.entity.Steel.values()) {
            STEEL.put(steel, SOUNDS.register(steel.key(), () -> net.minecraft.sounds.SoundEvent.createVariableRangeEvent(new net.minecraft.resources.ResourceLocation(ID, steel.key()))));
        }
        for (dev.kratos.entity.Voice voice : dev.kratos.entity.Voice.values()) {
            VOICES.put(voice, SOUNDS.register(voice.key(), () -> net.minecraft.sounds.SoundEvent.createVariableRangeEvent(new net.minecraft.resources.ResourceLocation(ID, voice.key()))));
        }
    }

    public static final RegistryObject<EntityType<KratosEntity>> KRATOS = ENTITIES.register("kratos",
            () -> EntityType.Builder.of(KratosEntity::new, MobCategory.MISC).sized(0.75F, 1.95F).fireImmune().clientTrackingRange(10).updateInterval(2).build("kratos"));
    /** The horn as it is left behind in the ground. */
    public static final RegistryObject<EntityType<dev.kratos.rite.StuckHorn>> STUCK_HORN = ENTITIES.register("horn_of_sparta",
            () -> EntityType.Builder.<dev.kratos.rite.StuckHorn>of(dev.kratos.rite.StuckHorn::new, MobCategory.MISC).sized(0.75F, 1.0F).fireImmune().clientTrackingRange(8).updateInterval(20).build("horn_of_sparta"));
    public static final RegistryObject<Item> HORN = ITEMS.register("horn_of_sparta", HornItem::new);
    public static final RegistryObject<ParticleType<SoulOptions>> SOUL = PARTICLES.register("soul", SoulOptions.Type::new);
    /** A ball of fire, and a small flame. */
    public static final RegistryObject<SimpleParticleType> BLAZE = PARTICLES.register("blaze", () -> new SimpleParticleType(true));
    public static final RegistryObject<SimpleParticleType> LICK = PARTICLES.register("lick", () -> new SimpleParticleType(true));

    /** A cloud of frozen mist. */
    /** What flies off him in his rage, and off the Blade of Olympus. */
    public static final RegistryObject<SimpleParticleType> SPARK = PARTICLES.register("spark", () -> new SimpleParticleType(true));
    public static final RegistryObject<SimpleParticleType> MIST = PARTICLES.register("mist", () -> new SimpleParticleType(true));
    public static final RegistryObject<SimpleParticleType> BLOOD = PARTICLES.register("blood", () -> new SimpleParticleType(true));
    public static final RegistryObject<ParticleType<dev.kratos.entity.IceOptions>> ICE = PARTICLES.register("ice", dev.kratos.entity.IceOptions.Type::new);
    /** A block that flies through the air and falls down again. */
    public static final RegistryObject<ParticleType<net.minecraft.core.particles.BlockParticleOption>> RUBBLE = PARTICLES.register("rubble", () -> new ParticleType<net.minecraft.core.particles.BlockParticleOption>(true, net.minecraft.core.particles.BlockParticleOption.DESERIALIZER) {
        @Override
        public com.mojang.serialization.Codec<net.minecraft.core.particles.BlockParticleOption> codec() {
            return net.minecraft.core.particles.BlockParticleOption.codec(this);
        }
    });
    public static final RegistryObject<ParticleType<GibOptions>> GIBS = PARTICLES.register("gibs", GibOptions.Type::new);

    public KratosMod() {
        IEventBus bus = FMLJavaModLoadingContext.get().getModEventBus();
        ENTITIES.register(bus);
        BLOCKS.register(bus);
        ITEMS.register(bus);
        PARTICLES.register(bus);
        SOUNDS.register(bus);
        dev.kratos.rite.Net.register();
        bus.addListener((EntityAttributeCreationEvent event) -> event.put(KRATOS.get(), KratosEntity.attributes().build()));
        bus.addListener((BuildCreativeModeTabContentsEvent event) -> {
            if (event.getTabKey() == CreativeModeTabs.TOOLS_AND_UTILITIES) {
                event.accept(HORN);
            }
        });
        MinecraftForge.EVENT_BUS.addListener((RegisterCommandsEvent event) -> KratosCommand.register(event.getDispatcher()));
        MinecraftForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> {
            KratosStore.forgetAll();
            dev.kratos.entity.Torch.forgetAll();
        });
        MinecraftForge.EVENT_BUS.addListener((net.minecraftforge.event.TickEvent.PlayerTickEvent event) -> {
            if (event.phase == net.minecraftforge.event.TickEvent.Phase.END && event.player.tickCount % 20 == 10 && event.player instanceof net.minecraft.server.level.ServerPlayer owner) {
                KratosStore.follow(owner);
            }
        });
        // The first versions had an egg and a picture of the blades. Whoever still has one of them in a chest finds the horn there.
        MinecraftForge.EVENT_BUS.addListener((net.minecraftforge.registries.MissingMappingsEvent event) -> event.getMappings(ForgeRegistries.Keys.ITEMS, ID).forEach(old -> old.remap(HORN.get())));
        MinecraftForge.EVENT_BUS.addListener((EntityJoinLevelEvent event) -> {
            // Somebody has called him while this chunk was unloaded: he is somewhere else by now.
            if (!event.getLevel().isClientSide() && event.getEntity() instanceof KratosEntity kratos && KratosStore.isOutdated(kratos)) {
                event.setCanceled(true);
            }
        });
    }
}
