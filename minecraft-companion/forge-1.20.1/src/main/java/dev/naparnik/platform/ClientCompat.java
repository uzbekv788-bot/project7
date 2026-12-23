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
        screen.renderBackground(graphics);
    }

    public static void renderEntity(GuiGraphics graphics, int left, int top, int right, int bottom, int scale,
                                    float mouseX, float mouseY, LivingEntity entity) {
        int x = (left + right) / 2;
        int feet = bottom - 6;
        InventoryScreen.renderEntityInInventoryFollowsMouse(graphics, x, feet, scale, x - mouseX, feet - 50 - mouseY, entity);
    }
}
