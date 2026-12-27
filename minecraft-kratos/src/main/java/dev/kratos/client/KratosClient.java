package dev.kratos.client;

import dev.kratos.KratosMod;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.EntityRenderersEvent;
import net.minecraftforge.client.event.ModelEvent;
import net.minecraftforge.client.event.RegisterParticleProvidersEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

@Mod.EventBusSubscriber(modid = KratosMod.ID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
public final class KratosClient {
    private KratosClient() {
    }

    @SubscribeEvent
    public static void onRenderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerEntityRenderer(KratosMod.KRATOS.get(), KratosRenderer::new);
        event.registerEntityRenderer(KratosMod.STUCK_HORN.get(), HornRenderer::new);
    }

    @SubscribeEvent
    public static void onSetup(net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent event) {
        event.enqueueWork(() -> net.minecraft.client.renderer.item.ItemProperties.register(KratosMod.HORN.get(), new net.minecraft.resources.ResourceLocation("tooting"),
                (stack, level, who, seed) -> who != null && who.isUsingItem() && who.getUseItem() == stack ? 1.0F : 0.0F));
    }

    @SubscribeEvent
    public static void onModels(ModelEvent.RegisterAdditional event) {
        event.register(Smithy.LINK);
    }

    @SubscribeEvent
    public static void onParticles(RegisterParticleProvidersEvent event) {
        event.registerSpriteSet(KratosMod.SOUL.get(), SoulParticle.Provider::new);
        event.registerSpriteSet(KratosMod.BLAZE.get(), sprites -> new FireParticle.Provider(sprites, true));
        event.registerSpriteSet(KratosMod.MIST.get(), sprites -> new MistParticle.Provider(sprites));
        event.registerSpriteSet(KratosMod.SPARK.get(), SparkParticle.Provider::new);
        event.registerSpriteSet(KratosMod.BLOOD.get(), BloodParticle.Provider::new);
        event.registerSpecial(KratosMod.ICE.get(), new IceParticle.Provider());
        event.registerSpecial(KratosMod.GIBS.get(), new GibParticle.Provider());
        event.registerSpecial(KratosMod.RUBBLE.get(), new RubbleParticle.Provider());
        event.registerSpriteSet(KratosMod.LICK.get(), sprites -> new FireParticle.Provider(sprites, false));
    }
}
