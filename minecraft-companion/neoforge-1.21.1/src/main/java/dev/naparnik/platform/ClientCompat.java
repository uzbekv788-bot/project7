package dev.naparnik.platform;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.world.entity.LivingEntity;

/** Client-only counterpart of {@link Compat}. */
public final class ClientCompat {
    private ClientCompat() {
    }

    public static void renderBackground(Screen screen, GuiGraphics graphics) {
        // Since 1.20.2 the screen draws its own background.
    }

    public static void renderEntity(GuiGraphics graphics, int left, int top, int right, int bottom, int scale,
                                    float mouseX, float mouseY, LivingEntity entity) {
        InventoryScreen.renderEntityInInventoryFollowsMouse(graphics, left, top, right, bottom, scale, 0.0625F, mouseX, mouseY, entity);
    }
}
