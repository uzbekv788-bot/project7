package dev.kratos.entity;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import dev.kratos.KratosMod;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleType;
import net.minecraft.network.FriendlyByteBuf;

/**
 * Something made of ice: what it is, how big, how far it leans or how it is tilted, which way it looks (both in degrees), and
 * after how many ticks it is there.
 */
public record IceOptions(int kind, float size, float tilt, float yaw, int delay) implements ParticleOptions {
    /** Rime that grows out of the ground; a crystal that does the same; a blade of cold that flies; a ring that spreads; a splinter; a flash; a column of light. */
    public static final int RIME = 0, CRYSTAL = 1, BLADE = 2, RING = 3, SPLINTER = 4, FLASH = 5, COLUMN = 6;

    private static final Deserializer<IceOptions> READER = new Deserializer<>() {
        @Override
        public IceOptions fromCommand(ParticleType<IceOptions> type, StringReader reader) throws CommandSyntaxException {
            reader.expect(' ');
            int kind = reader.readInt();
            reader.expect(' ');
            return new IceOptions(kind, reader.readFloat(), 0.0F, 0.0F, 0);
        }

        @Override
        public IceOptions fromNetwork(ParticleType<IceOptions> type, FriendlyByteBuf buffer) {
            return new IceOptions(buffer.readByte(), buffer.readFloat(), buffer.readFloat(), buffer.readFloat(), buffer.readByte());
        }
    };

    @Override
    public ParticleType<?> getType() {
        return KratosMod.ICE.get();
    }

    @Override
    public void writeToNetwork(FriendlyByteBuf buffer) {
        buffer.writeByte(kind);
        buffer.writeFloat(size);
        buffer.writeFloat(tilt);
        buffer.writeFloat(yaw);
        buffer.writeByte(delay);
    }

    @Override
    public String writeToString() {
        return KratosMod.ID + ":ice " + kind + " " + size;
    }

    public static final class Type extends ParticleType<IceOptions> {
        private static final Codec<IceOptions> CODEC = RecordCodecBuilder.create(it -> it.group(
                Codec.INT.fieldOf("kind").forGetter(IceOptions::kind), Codec.FLOAT.fieldOf("size").forGetter(IceOptions::size), Codec.FLOAT.fieldOf("tilt").forGetter(IceOptions::tilt),
                Codec.FLOAT.fieldOf("yaw").forGetter(IceOptions::yaw), Codec.INT.fieldOf("delay").forGetter(IceOptions::delay)).apply(it, IceOptions::new));

        public Type() {
            super(true, READER);
        }

        @Override
        public Codec<IceOptions> codec() {
            return CODEC;
        }
    }
}
