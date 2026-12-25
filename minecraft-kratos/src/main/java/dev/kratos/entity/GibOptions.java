package dev.kratos.entity;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.serialization.Codec;
import dev.kratos.KratosMod;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.network.FriendlyByteBuf;

/** Somebody falls to pieces: his head, his arms, his legs. The speed of the particle is the way he is pulled apart. */
public record GibOptions(int victim) implements ParticleOptions {
    private static final Deserializer<GibOptions> READER = new Deserializer<>() {
        @Override
        public GibOptions fromCommand(ParticleType<GibOptions> type, StringReader reader) throws CommandSyntaxException {
            reader.expect(' ');
            return new GibOptions(reader.readInt());
        }

        @Override
        public GibOptions fromNetwork(ParticleType<GibOptions> type, FriendlyByteBuf buffer) {
            return new GibOptions(buffer.readVarInt());
        }
    };

    @Override
    public ParticleType<?> getType() {
        return KratosMod.GIBS.get();
    }

    @Override
    public void writeToNetwork(FriendlyByteBuf buffer) {
        buffer.writeVarInt(victim);
    }

    @Override
    public String writeToString() {
        return KratosMod.ID + ":gibs " + victim;
    }

    public static final class Type extends ParticleType<GibOptions> {
        public Type() {
            super(true, READER);
        }

        @Override
        public Codec<GibOptions> codec() {
            return Codec.INT.xmap(GibOptions::new, GibOptions::victim);
        }
    }
}
