package dev.kratos.rite;

import dev.kratos.KratosMod;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraftforge.event.level.BlockEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The Gates of Hades: crying obsidian in the middle and a block of diamond upon it, magma on its four sides, gold at its four corners
 * and a soul torch on each of them. Whoever puts the last piece in its place opens them, whichever piece that is.
 */
@Mod.EventBusSubscriber(modid = KratosMod.ID)
public final class Altar {
    /** Where what belongs, seen from the crying obsidian. */
    public static final Map<BlockPos, Block> PIECES = new LinkedHashMap<>();
    /** The four torches, in the order in which they go out. */
    static final List<BlockPos> TORCHES = List.of(new BlockPos(1, 1, 1), new BlockPos(1, 1, -1), new BlockPos(-1, 1, -1), new BlockPos(-1, 1, 1));

    static {
        PIECES.put(BlockPos.ZERO, Blocks.CRYING_OBSIDIAN);
        for (int[] side : new int[][]{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) {
            PIECES.put(new BlockPos(side[0], 0, side[1]), Blocks.MAGMA_BLOCK);
        }
        for (BlockPos torch : TORCHES) {
            PIECES.put(torch.below(), Blocks.GOLD_BLOCK);
            PIECES.put(torch, Blocks.SOUL_TORCH);
        }
        PIECES.put(new BlockPos(0, 1, 0), Blocks.DIAMOND_BLOCK);
    }

    private record Laid(ServerPlayer by, ServerLevel level, BlockPos pos) {
    }

    private static final List<Laid> LAID = new ArrayList<>();

    private Altar() {
    }

    @SubscribeEvent(priority = EventPriority.LOWEST)
    public static void onPlace(BlockEvent.EntityPlaceEvent event) {
        if (event.getEntity() instanceof ServerPlayer player && player.level() instanceof ServerLevel level && PIECES.containsValue(event.getPlacedBlock().getBlock())) {
            LAID.add(new Laid(player, level, event.getPos().immutable())); // looked at when the tick is over: then it is certain that it stays
        }
    }

    static void look() {
        if (LAID.isEmpty()) {
            return;
        }
        List<Laid> all = List.copyOf(LAID);
        LAID.clear();
        for (Laid laid : all) {
            BlockPos middle = middle(laid.level, laid.pos);
            if (middle != null) {
                open(laid.by, laid.level, middle);
            }
        }
    }

    static void forget() {
        LAID.clear();
    }

    /** The middle of a finished altar to which this block belongs, or null. */
    @Nullable
    public static BlockPos middle(Level level, BlockPos pos) {
        for (int y = -1; y <= 0; y++) {
            for (int x = -1; x <= 1; x++) {
                for (int z = -1; z <= 1; z++) {
                    BlockPos middle = pos.offset(x, y, z);
                    if (stands(level, middle)) {
                        return middle;
                    }
                }
            }
        }
        return null;
    }

    public static boolean stands(Level level, BlockPos middle) {
        return PIECES.entrySet().stream().allMatch(piece -> level.getBlockState(middle.offset(piece.getKey())).is(piece.getValue()));
    }

    private static void open(ServerPlayer owner, ServerLevel level, BlockPos middle) {
        if (level.dimensionType().hasCeiling() || level.getHeight(Heightmap.Types.MOTION_BLOCKING, middle.getX(), middle.getZ()) > middle.getY() + 2) {
            owner.displayClientMessage(Component.translatable("kratos.altar.sky"), true); // he comes from up there
        } else if (!Rite.begin(owner, level, middle)) {
            owner.displayClientMessage(Component.translatable("kratos.altar.busy"), true);
        }
    }
}
