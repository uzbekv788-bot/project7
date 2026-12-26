package dev.kratos.entity;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.serialization.Codec;
import dev.kratos.KratosMod;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.network.FriendlyByteBuf;

/** Somebody falls to pieces: his head, his arms, his legs. The speed of the particle is the way he is pulled apart. */
public record GibOptions(int victim, int cut) implements ParticleOptions {
    /** Torn limb from limb, or cut: through the waist, from the head down, or the head off. */
    public static final int LIMBS = 0, WAIST = 1, DOWN = 2, NECK = 3;
    /** On his knees, cut open from the heart upwards. */
    public static final int OPEN = 4;
    private static final Deserializer<GibOptions> READER = new Deserializer<>() {
        @Override
        public GibOptions fromCommand(ParticleType<GibOptions> type, StringReader reader) throws CommandSyntaxException {
            reader.expect(' ');
            return new GibOptions(reader.readInt(), LIMBS);
        }

        @Override
        public GibOptions fromNetwork(ParticleType<GibOptions> type, FriendlyByteBuf buffer) {
            return new GibOptions(buffer.readVarInt(), buffer.readByte());
        }
    };

    @Override
    public ParticleType<?> getType() {
        return KratosMod.GIBS.get();
    }

    @Override
    public void writeToNetwork(FriendlyByteBuf buffer) {
        buffer.writeVarInt(victim);
        buffer.writeByte(cut);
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
            return Codec.INT.xmap(victim -> new GibOptions(victim, LIMBS), GibOptions::victim);
        }
    }
}
