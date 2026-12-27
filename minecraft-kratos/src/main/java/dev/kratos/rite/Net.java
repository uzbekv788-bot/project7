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
    private static final String VERSION = "2";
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

    /** The last flight of the dragon, and whether the one who gets this sees it as he does. */
    public record Fall(int dragon, int kratos, boolean watches, Flight flight) {
        private void write(FriendlyByteBuf out) {
            out.writeVarInt(dragon);
            out.writeVarInt(kratos);
            out.writeBoolean(watches);
            flight.write(out);
        }

        private static Fall read(FriendlyByteBuf in) {
            return new Fall(in.readVarInt(), in.readVarInt(), in.readBoolean(), Flight.read(in));
        }

        private static void take(Fall fall, Supplier<NetworkEvent.Context> context) {
            context.get().enqueueWork(() -> DistExecutor.unsafeRunWhenOn(Dist.CLIENT, () -> () -> dev.kratos.client.Dragonride.begin(fall)));
            context.get().setPacketHandled(true);
        }
    }

    private Net() {
    }

    public static void register() {
        CHANNEL.registerMessage(0, Begin.class, Begin::write, Begin::read, Begin::take, Optional.of(NetworkDirection.PLAY_TO_CLIENT));
        CHANNEL.registerMessage(1, Fall.class, Fall::write, Fall::read, Fall::take, Optional.of(NetworkDirection.PLAY_TO_CLIENT));
    }
}
