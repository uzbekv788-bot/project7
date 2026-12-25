package dev.naparnik.client;

import dev.naparnik.entity.Action;
import dev.naparnik.entity.Actions;
import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
import dev.naparnik.entity.Stance;
import dev.naparnik.entity.Order;
import dev.naparnik.job.OreKind;
import dev.naparnik.job.OreList;
import dev.naparnik.platform.ClientCompat;
import net.minecraft.ChatFormatting;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

import java.util.ArrayList;
import java.util.List;

/** Bag, equipment and order buttons. Drawn with plain rectangles in the vanilla colours, so it needs no texture. */
public class CompanionScreen extends AbstractContainerScreen<CompanionMenu> {
    private static final Action[] MAIN = {Action.FOLLOW, Action.STAY, Action.PROSPECT, Action.MINE, Action.DIAMONDS, Action.CHOP,
            Action.FARM, Action.HUNT, Action.SET_HOME, Action.LEAD_HOME, Action.DEPOSIT, Action.GIVE_ALL, null, Action.CALL, Action.NEXT_STEP, Action.PHRASE};
    private static final Action[] BUILDINGS = {Action.BUILD_HOUSE, Action.BUILD_TOWER, Action.BUILD_BRIDGE, Action.BUILD_WALL, Action.BUILD_PORTAL};
    private static final Action[] ADVENTURES = {Action.RODS, Action.PEARLS, Action.BARTER, Action.FORTRESS, Action.WARPED_FOREST, Action.STRONGHOLD, Action.POWDER, Action.STATUS};
    private static final Action[] SETTINGS = {Action.STANCE, Action.PICKUP, Action.TORCHES, Action.SHOUT, Action.SKIN};
    private static final int LABEL = 0x404040;

    /** The name is already in the title, so the renderer leaves it out of the small portrait. */
    static boolean drawingPreview;

    private final List<Button> settings = new ArrayList<>();
    private boolean choosingBuilding;
    private boolean writingList;
    private boolean onAdventure;
    private static final OreKind[] OVERWORLD = {OreKind.DIAMOND, OreKind.IRON, OreKind.GOLD, OreKind.COAL, OreKind.COPPER, OreKind.REDSTONE, OreKind.LAPIS, OreKind.POWDER};
    private static final OreKind[] NETHER = {OreKind.QUARTZ, OreKind.NETHERITE, OreKind.NUGGETS, OreKind.RODS, OreKind.PEARLS, OreKind.POWDER};
    private static final int ROW = 12;
    /** Which page of the list is open. */
    private boolean netherPage;

    public CompanionScreen(CompanionMenu menu, Inventory inventory, Component title) {
        super(menu, inventory, title);
        imageWidth = 306;
        imageHeight = 226;
        inventoryLabelX = 8;
        inventoryLabelY = 127;
        titleLabelX = 8;
        titleLabelY = 6;
    }

    @Override
    protected void init() {
        super.init();
        settings.clear();
        for (int i = 0; i < SETTINGS.length; i++) {
            Button button = button(SETTINGS[i], 246, 17 + i * 15, 54);
            settings.add(addRenderableWidget(button));
        }
        int x = 176;
        int y = 111;
        if (writingList) {
            OreKind[] page = page();
            for (int i = 0; i < page.length; i++) {
                addRenderableWidget(listButton(page[i], "-", 1, x + 16, y + i * ROW));
                addRenderableWidget(listButton(page[i], "+", 0, x + 111, y + i * ROW));
            }
            int bottom = y + OVERWORLD.length * ROW + 2;
            addRenderableWidget(button(Action.COLLECT, x, bottom, 34));
            addRenderableWidget(button(Action.CLEAR_LIST, x + 35, bottom, 34));
            addRenderableWidget(Button.builder(Component.translatable(netherPage ? "naparnik.button.overworld" : "naparnik.button.nether"), pressed -> {
                netherPage = !netherPage;
                rebuildWidgets();
            }).bounds(leftPos + x + 70, topPos + bottom, 40, 13).tooltip(Tooltip.create(Component.translatable("naparnik.button.page.tip"))).build());
            addRenderableWidget(Button.builder(Component.literal("◀"), pressed -> showList(false)).bounds(leftPos + x + 111, topPos + bottom, 13, 13)
                    .tooltip(Tooltip.create(Component.translatable("naparnik.button.back"))).build());
            return;
        }
        addRenderableWidget(Button.builder(Component.translatable("naparnik.button.list"), pressed -> showList(true)).bounds(leftPos + 80, topPos + 123, 92, 13)
                .tooltip(Tooltip.create(Component.translatable("naparnik.button.list.tip"))).build());
        if (onAdventure) {
            for (int i = 0; i < ADVENTURES.length; i++) {
                addRenderableWidget(button(ADVENTURES[i], x + (i % 2) * 63, y + (i / 2) * 18, 61));
            }
            addRenderableWidget(Button.builder(Component.translatable("naparnik.button.back"), pressed -> showAdventures(false)).bounds(leftPos + x, topPos + y + 4 * 18, 124, 16).build());
            return;
        }
        addRenderableWidget(Button.builder(Component.translatable("naparnik.button.adventure"), pressed -> showAdventures(true)).bounds(leftPos + 8, topPos + 111, 68, 13)
                .tooltip(Tooltip.create(Component.translatable("naparnik.button.adventure.tip"))).build());
        if (choosingBuilding) {
            for (int i = 0; i < BUILDINGS.length; i++) {
                addRenderableWidget(button(BUILDINGS[i], x, y + i * 18, 124));
            }
            addRenderableWidget(toggle("naparnik.button.back", x, y + BUILDINGS.length * 18, 124));
            return;
        }
        for (int i = 0; i < MAIN.length; i++) {
            int left = x + (i % 2) * 63;
            int top = y + (i / 2) * 14;
            addRenderableWidget(MAIN[i] == null ? toggle("naparnik.button.build", left, top, 61) : button(MAIN[i], left, top, 61));
        }
    }

    private void showAdventures(boolean show) {
        onAdventure = show;
        choosingBuilding = false;
        rebuildWidgets();
    }

    private void showList(boolean show) {
        writingList = show;
        netherPage = minecraft != null && minecraft.level != null && minecraft.level.dimension() == Level.NETHER;
        choosingBuilding = false;
        onAdventure = false;
        rebuildWidgets();
    }

    private OreKind[] page() {
        return netherPage ? NETHER : OVERWORLD;
    }

    private Button listButton(OreKind kind, String sign, int less, int x, int y) {
        return Button.builder(Component.literal(sign), pressed -> {
            if (minecraft != null && minecraft.gameMode != null) {
                minecraft.gameMode.handleInventoryButtonClick(menu.containerId, Actions.LIST_BUTTONS + kind.ordinal() * 4 + less + (hasShiftDown() ? 2 : 0));
            }
        }).bounds(leftPos + x, topPos + y, 13, ROW).build();
    }

    private void drawList(GuiGraphics graphics, int mouseX, int mouseY) {
        CompanionEntity companion = menu.companion();
        OreList list = OreList.read(companion == null ? "" : companion.oreListText());
        if (netherPage) {
            int line = topPos + 111 + NETHER.length * ROW + 5;
            for (FormattedCharSequence text : font.split(Component.translatable("naparnik.list.nether"), 124)) {
                graphics.drawString(font, text, leftPos + 176, line, LABEL, false);
                line += 10;
            }
        }
        for (int i = 0; i < page().length; i++) {
            OreKind kind = page()[i];
            int x = leftPos + 176;
            int y = topPos + 111 + i * ROW;
            graphics.pose().pushPose();
            graphics.pose().translate(x, y, 0.0F);
            graphics.pose().scale(0.72F, 0.72F, 1.0F);
            graphics.renderItem(new ItemStack(kind.item), 0, 0);
            graphics.pose().popPose();
            int wanted = list.wanted(kind);
            int got = Math.min(list.brought(kind), wanted);
            Component text = Component.literal(got + " / " + wanted);
            int color = wanted == 0 ? 0x808080 : got >= wanted ? 0x2E6B2E : LABEL;
            graphics.drawString(font, text, x + 70 - font.width(text) / 2, y + 2, color, false);
            if (mouseX >= x && mouseX < x + 124 && mouseY >= y && mouseY < y + ROW) {
                graphics.renderTooltip(font, font.split(Component.translatable("naparnik.list.tip", Component.translatable(kind.key()), got, wanted), 200), mouseX, mouseY);
            }
        }
    }

    private Button button(Action action, int x, int y, int width) {
        return Button.builder(Component.translatable(action.key()), pressed -> {
            if (minecraft != null && minecraft.gameMode != null) {
                minecraft.gameMode.handleInventoryButtonClick(menu.containerId, action.ordinal());
            }
        }).bounds(leftPos + x, topPos + y, width, choosingBuilding && x != 246 ? 16 : x == 246 ? 14 : 13)
                .tooltip(Tooltip.create(Component.translatable(action.key() + ".tip"))).build();
    }

    private Button toggle(String key, int x, int y, int width) {
        return Button.builder(Component.translatable(key), pressed -> {
            choosingBuilding = !choosingBuilding;
            rebuildWidgets();
        }).bounds(leftPos + x, topPos + y, width, choosingBuilding ? 16 : 13).build();
    }

    @Override
    protected void containerTick() {
        super.containerTick();
        CompanionEntity companion = menu.companion();
        if (companion == null || settings.size() < SETTINGS.length) {
            return;
        }
        boolean peaceful = companion.stance() == Stance.PASSIVE;
        settings.get(0).setMessage(Component.translatable(companion.stance().key()).withStyle(peaceful ? ChatFormatting.RED : ChatFormatting.WHITE));
        settings.get(1).setMessage(onOff(Action.PICKUP, companion.picksUpItems()));
        settings.get(2).setMessage(onOff(Action.TORCHES, companion.placesTorches()));
        settings.get(3).setMessage(onOff(Action.SHOUT, companion.shouts()));
    }

    private static Component onOff(Action action, boolean on) {
        return Component.translatable(action.key()).append(on ? " ✔" : " ✘");
    }

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        ClientCompat.renderBackground(this, graphics);
        super.render(graphics, mouseX, mouseY, partialTick);
        if (writingList) {
            drawList(graphics, mouseX, mouseY);
        }
        renderTooltip(graphics, mouseX, mouseY);
    }

    @Override
    protected void renderBg(GuiGraphics graphics, float partialTick, int mouseX, int mouseY) {
        int right = leftPos + imageWidth;
        int bottom = topPos + imageHeight;
        graphics.fill(leftPos - 1, topPos - 1, right + 1, bottom + 1, 0xFF000000);
        graphics.fill(leftPos, topPos, right, bottom, 0xFFC6C6C6);
        graphics.fill(leftPos, topPos, right, topPos + 2, 0xFFFFFFFF);
        graphics.fill(leftPos, topPos, leftPos + 2, bottom, 0xFFFFFFFF);
        graphics.fill(leftPos, bottom - 2, right, bottom, 0xFF555555);
        graphics.fill(right - 2, topPos, right, bottom, 0xFF555555);
        for (Slot slot : menu.slots) {
            sunken(graphics, leftPos + slot.x - 1, topPos + slot.y - 1, 18, 18, 0xFF8B8B8B);
        }
        sunken(graphics, leftPos + 28, topPos + 17, 48, 72, 0xFF101418);
        CompanionEntity companion = menu.companion();
        if (companion != null) {
            drawingPreview = true;
            ClientCompat.renderEntity(graphics, leftPos + 29, topPos + 18, leftPos + 75, topPos + 88, 30, mouseX, mouseY, companion);
            drawingPreview = false;
        }
    }

    private static void sunken(GuiGraphics graphics, int x, int y, int width, int height, int color) {
        graphics.fill(x, y, x + width, y + height, 0xFF373737);
        graphics.fill(x + 1, y + 1, x + width, y + height, 0xFFFFFFFF);
        graphics.fill(x + 1, y + 1, x + width - 1, y + height - 1, color);
    }

    @Override
    protected void renderLabels(GuiGraphics graphics, int mouseX, int mouseY) {
        super.renderLabels(graphics, mouseX, mouseY);
        CompanionEntity companion = menu.companion();
        if (companion == null) {
            return;
        }
        Order order = companion.order();
        Component info = Component.translatable("naparnik.gui.info", companion.companionLevel(),
                (int) Math.ceil(companion.getHealth()), (int) companion.getMaxHealth());
        graphics.drawString(font, info, 300 - font.width(info), titleLabelY, LABEL, false);
        graphics.drawString(font, Component.translatable(order.key()), 80, 113, 0x2E6B2E, false);
    }
}
