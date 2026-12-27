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
    public static final RegistryObject<Item> BLADES = ITEMS.register("blades_of_chaos", BladesItem::new);
    public static final RegistryObject<Item> EGG = ITEMS.register("kratos_spawn_egg", KratosEggItem::new);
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
    public static final RegistryObject<ParticleType<GibOptions>> GIBS = PARTICLES.register("gibs", GibOptions.Type::new);

    public KratosMod() {
        IEventBus bus = FMLJavaModLoadingContext.get().getModEventBus();
        ENTITIES.register(bus);
        ITEMS.register(bus);
        PARTICLES.register(bus);
        SOUNDS.register(bus);
        bus.addListener((EntityAttributeCreationEvent event) -> event.put(KRATOS.get(), KratosEntity.attributes().build()));
        bus.addListener((BuildCreativeModeTabContentsEvent event) -> {
            if (event.getTabKey() == CreativeModeTabs.COMBAT) {
                event.accept(BLADES);
            } else if (event.getTabKey() == CreativeModeTabs.SPAWN_EGGS) {
                event.accept(EGG);
            }
        });
        MinecraftForge.EVENT_BUS.addListener((RegisterCommandsEvent event) -> KratosCommand.register(event.getDispatcher()));
        MinecraftForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> KratosStore.forgetAll());
        MinecraftForge.EVENT_BUS.addListener((EntityJoinLevelEvent event) -> {
            // Somebody has called him while this chunk was unloaded: he is somewhere else by now.
            if (!event.getLevel().isClientSide() && event.getEntity() instanceof KratosEntity kratos && KratosStore.isOutdated(kratos)) {
                event.setCanceled(true);
            }
        });
    }
}
