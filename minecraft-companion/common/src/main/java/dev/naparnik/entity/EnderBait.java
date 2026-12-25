package dev.naparnik.entity;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.monster.EnderMan;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.pathfinder.Path;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.List;

/** Endermen teleport to a player they are angry with. Here they do the same for him. */
public final class EnderBait {
    private final CompanionEntity companion;

    public EnderBait(CompanionEntity companion) {
        this.companion = companion;
    }

    private Level level() {
        return companion.level();
    }

    public boolean hasRoom() {
        return !landings().isEmpty();
    }

    /** Where somebody three blocks tall can stand right in front of him. */
    private List<BlockPos> landings() {
        BlockPos feet = companion.blockPosition();
        List<BlockPos> spots = new ArrayList<>();
        for (BlockPos pos : BlockPos.betweenClosed(feet.offset(-4, -1, -4), feet.offset(4, 1, 4))) {
            if (pos.distSqr(feet) >= 3.0D && BlockSense.isFloor(level(), pos.below()) && BlockSense.isOpen(level(), pos) && BlockSense.isOpen(level(), pos.above()) && BlockSense.isOpen(level(), pos.above(2))
                    && companion.hands().obstacleTo(pos.above()) == null) {
                spots.add(pos.immutable());
            }
        }
        return spots;
    }

    /** In his own tunnel he makes some room above a spot two steps away. */
    public boolean makeRoom() {
        BlockPos feet = companion.blockPosition();
        for (Direction side : Direction.Plane.HORIZONTAL) {
            BlockPos pos = feet.relative(side, 2);
            if (BlockSense.isFloor(level(), pos.below()) && BlockSense.isOpen(level(), pos) && BlockSense.isOpen(level(), pos.above()) && companion.hands().mayDig(pos.above(2)) && companion.hands().obstacleTo(pos.above()) == null) {
                return companion.hands().dig(pos.above(2)) == Hands.Dig.WORKING;
            }
        }
        return false;
    }

    /** What endermen do when a player looks at them. */
    public boolean bring(EnderMan enderman) {
        List<BlockPos> spots = landings();
        for (int i = 0; i < 10 && !spots.isEmpty(); i++) {
            BlockPos pos = spots.remove(companion.getRandom().nextInt(spots.size()));
            Path path = companion.hands().pathTo(pos);
            if (path == null || !path.canReach() || path.getNodeCount() > 8) {
                continue; // they would only stare at each other across a ditch
            }
            Vec3 before = enderman.position();
            if (enderman.randomTeleport(pos.getX() + 0.5D, pos.getY(), pos.getZ() + 0.5D, true)) {
                level().playSound(null, before.x, before.y, before.z, SoundEvents.ENDERMAN_TELEPORT, enderman.getSoundSource(), 1.0F, 1.0F);
                enderman.playSound(SoundEvents.ENDERMAN_TELEPORT, 1.0F, 1.0F);
                return true;
            }
        }
        return false;
    }
}
