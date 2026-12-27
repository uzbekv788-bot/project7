package dev.kratos.rite;

import dev.kratos.KratosMod;
import net.minecraft.core.BlockPos;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.resources.ResourceLocation;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.fml.DistExecutor;
import net.minecraftforge.network.NetworkDirection;
import net.minecraftforge.network.NetworkEvent;
import net.minecraftforge.network.NetworkRegistry;
import net.minecraftforge.network.simple.SimpleChannel;

import java.util.Optional;
import java.util.function.Supplier;

/** The only thing the other side has to be told: that it begins. */
public final class Net {
    private static final String VERSION = "1";
    static final SimpleChannel CHANNEL = NetworkRegistry.newSimpleChannel(new ResourceLocation(KratosMod.ID, "main"), () -> VERSION, VERSION::equals, VERSION::equals);

    /** The middle of the altar, and which way he will look. */
    public record Begin(BlockPos middle, float yaw) {
        private void write(FriendlyByteBuf out) {
            out.writeBlockPos(middle);
            out.writeFloat(yaw);
        }

        private static Begin read(FriendlyByteBuf in) {
            return new Begin(in.readBlockPos(), in.readFloat());
        }

        private static void take(Begin begin, Supplier<NetworkEvent.Context> context) {
            context.get().enqueueWork(() -> DistExecutor.unsafeRunWhenOn(Dist.CLIENT, () -> () -> dev.kratos.client.Curtain.rise(begin)));
            context.get().setPacketHandled(true);
        }
    }

    private Net() {
    }

    public static void register() {
        CHANNEL.registerMessage(0, Begin.class, Begin::write, Begin::read, Begin::take, Optional.of(NetworkDirection.PLAY_TO_CLIENT));
    }
}
