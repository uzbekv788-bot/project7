package dev.kratos.entity;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.serialization.Codec;
import dev.kratos.KratosMod;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.network.FriendlyByteBuf;

/** A red orb on its way to whoever has done the killing. */
public record SoulOptions(int target) implements ParticleOptions {
    private static final Deserializer<SoulOptions> READER = new Deserializer<>() {
        @Override
        public SoulOptions fromCommand(ParticleType<SoulOptions> type, StringReader reader) throws CommandSyntaxException {
            reader.expect(' ');
            return new SoulOptions(reader.readInt());
        }

        @Override
        public SoulOptions fromNetwork(ParticleType<SoulOptions> type, FriendlyByteBuf buffer) {
            return new SoulOptions(buffer.readVarInt());
        }
    };

    @Override
    public ParticleType<?> getType() {
        return KratosMod.SOUL.get();
    }

    @Override
    public void writeToNetwork(FriendlyByteBuf buffer) {
        buffer.writeVarInt(target);
    }

    @Override
    public String writeToString() {
        return KratosMod.ID + ":soul " + target;
    }

    public static final class Type extends ParticleType<SoulOptions> {
        public Type() {
            super(true, READER);
        }

        @Override
        public Codec<SoulOptions> codec() {
            return Codec.INT.xmap(SoulOptions::new, SoulOptions::target);
        }
    }
}
