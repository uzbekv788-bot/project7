package dev.naparnik.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** The owner points at something with a key: at an ore he should get, or at somebody he should attack. */
public final class Pointer {
    private static final double RANGE = 96.0D;

    private Pointer() {
    }

    public static void point(Minecraft minecraft) {
        LocalPlayer player = minecraft.player;
        if (player == null || minecraft.level == null) {
            return;
        }
        HitResult hit = player.pick(RANGE, 1.0F, false);
        Vec3 from = player.getEyePosition();
        double reach = hit.getType() == HitResult.Type.MISS ? RANGE : hit.getLocation().distanceTo(from);
        Vec3 ray = player.getViewVector(1.0F).scale(reach);
        AABB along = player.getBoundingBox().expandTowards(ray).inflate(1.0D);
        EntityHitResult target = ProjectileUtil.getEntityHitResult(player, from, from.add(ray), along, Pointer::isTarget, reach * reach);
        if (target != null) {
            player.connection.sendCommand("naparnik attack " + target.getEntity().getId());
        } else if (hit instanceof BlockHitResult block && hit.getType() == HitResult.Type.BLOCK) {
            player.connection.sendCommand("naparnik mark " + block.getBlockPos().getX() + " " + block.getBlockPos().getY() + " " + block.getBlockPos().getZ());
        } else {
            player.displayClientMessage(Component.translatable("naparnik.point.nothing"), true);
        }
    }

    private static boolean isTarget(Entity entity) {
        return entity instanceof LivingEntity && entity.isAlive() && !entity.isSpectator() && !(entity instanceof dev.naparnik.entity.CompanionEntity);
    }
}
