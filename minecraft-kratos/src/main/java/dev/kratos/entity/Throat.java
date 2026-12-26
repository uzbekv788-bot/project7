package dev.kratos.entity;

import dev.kratos.KratosMod;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.minecraft.network.protocol.game.ClientboundStopSoundPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;

/**
 * What comes out of his throat, on the server. He shouts with his blows, but not with every one; he never shouts over his own words;
 * and what he has said he does not say again for a long time.
 */
public final class Throat {
    /** At least so long between two remarks nobody has asked him for. */
    private static final int GAP = 500;
    /** At least so long before he says the same words again. */
    private static final int AGAIN = 3600;

    private final KratosEntity kratos;
    private final RandomSource random = RandomSource.create();
    private final Map<Voice, Integer> said = new EnumMap<>(Voice.class);
    private int wordsUntil;
    private int shoutUntil;
    private int nextRemark = 100;
    private int nextPain;
    private Voice saying;
    private Voice shouting = Voice.LIGHT;

    Throat(KratosEntity kratos) {
        this.kratos = kratos;
    }

    private int now() {
        return kratos.tickCount;
    }

    public boolean isSpeaking() {
        return now() < wordsUntil;
    }

    /** Something that is no word: with a blow, in pain, in rage. The louder ones cut the others short. */
    boolean shout(Voice voice, float chance) {
        boolean busy = now() < shoutUntil;
        if (isSpeaking() || busy && voice != Voice.ROAR && (!voice.isLouder() || shouting.isLouder()) || random.nextFloat() >= chance) {
            return false;
        }
        if (busy) {
            stop(shouting); // he has only one mouth
        }
        shouting = voice;
        shoutUntil = now() + voice.ticks;
        play(voice);
        return true;
    }

    void pain(float amount) {
        if (now() >= nextPain && shout(Voice.PAIN, amount > 6.0F ? 1.0F : 0.55F)) {
            nextPain = now() + 30;
        }
    }

    /** What he does not say with his mouth: flesh and bones. */
    void sound(Voice voice) {
        play(voice);
    }

    /** One of these, whichever he has not said for the longest time. An answer comes at once, whatever he was just saying. */
    boolean answer(List<Voice> some) {
        if (isSpeaking()) {
            hush();
        }
        return say(some, 0);
    }

    /** The same, but only if he has been silent for a while and has not said it lately. */
    boolean remark(List<Voice> some, float chance) {
        if (isSpeaking() || now() < nextRemark || random.nextFloat() >= chance || !say(some, AGAIN)) {
            return false;
        }
        nextRemark = now() + GAP + random.nextInt(GAP);
        return true;
    }

    private boolean say(List<Voice> some, int rest) {
        Voice best = null;
        double least = Double.MAX_VALUE;
        for (Voice voice : some) {
            Integer last = said.get(voice);
            if (last != null && now() - last < rest) {
                continue;
            }
            double when = (last == null ? -100000 : last) + random.nextInt(last == null ? 100 : 40);
            if (when < least) {
                least = when;
                best = voice;
            }
        }
        if (best == null) {
            return false;
        }
        if (now() < shoutUntil) {
            stop(shouting);
            shoutUntil = 0;
        }
        said.put(best, now());
        saying = best;
        wordsUntil = now() + best.ticks + 4;
        play(best);
        return true;
    }

    /** Exactly this, now. */
    public void recite(Voice voice) {
        hush();
        if (voice.isWords()) {
            say(List.of(voice), 0);
        } else {
            play(voice);
        }
    }

    void hush() {
        if (isSpeaking()) {
            stop(saying);
        }
        wordsUntil = 0;
    }

    private void stop(Voice voice) {
        if (Voice.RECORDED && voice != null && kratos.level() instanceof ServerLevel level) {
            ClientboundStopSoundPacket stop = new ClientboundStopSoundPacket(KratosMod.VOICES.get(voice).getId(), SoundSource.NEUTRAL);
            level.players().forEach(player -> player.connection.send(stop));
        }
    }

    private void play(Voice voice) {
        if (Voice.RECORDED && !kratos.level().isClientSide) {
            // Bound to him, so that it goes where he goes.
            kratos.level().playSound(null, kratos, KratosMod.VOICES.get(voice).get(), SoundSource.NEUTRAL, voice.volume, voice.isWords() ? 1.0F : 0.96F + random.nextFloat() * 0.08F);
        }
    }
}
