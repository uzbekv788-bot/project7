package dev.naparnik.entity;

import dev.naparnik.Naparnik;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.Container;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;

import javax.annotation.Nullable;

/** The companion's bag and equipment. Order buttons use the vanilla container-button packet, see {@link Action}. */
public class CompanionMenu extends AbstractContainerMenu {
    /** Top to bottom on screen; the last two are the hands. */
    public static final EquipmentSlot[] EQUIPMENT = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS,
            EquipmentSlot.FEET, EquipmentSlot.MAINHAND, EquipmentSlot.OFFHAND};
    private static final int BAG_START = EQUIPMENT.length;
    private static final int PLAYER_START = BAG_START + CompanionEntity.STORAGE_SIZE;

    @Nullable
    private final CompanionEntity companion;
    /** How many useful things he had when the menu was opened. */
    private final int belongings;

    /** Client side: the contents arrive through the usual slot updates. */
    public CompanionMenu(int id, Inventory inventory, int entityId) {
        this(id, inventory, find(inventory, entityId), new SimpleContainer(EQUIPMENT.length), new SimpleContainer(CompanionEntity.STORAGE_SIZE));
    }

    /** Server side. */
    public CompanionMenu(int id, Inventory inventory, CompanionEntity companion) {
        this(id, inventory, companion, new EquipmentContainer(companion), companion.storage());
        companion.syncOreList();
        companion.wit().greet();
    }

    private CompanionMenu(int id, Inventory inventory, @Nullable CompanionEntity companion, Container equipment, Container bag) {
        super(Naparnik.menuType.get(), id);
        this.companion = companion;
        this.belongings = belongings();
        for (int i = 0; i < EQUIPMENT.length; i++) {
            boolean armor = i < 4;
            addSlot(new EquipmentSlotView(equipment, i, armor ? 8 : 34 + (i - 4) * 20, armor ? 18 + i * 18 : 91, EQUIPMENT[i]));
        }
        for (int row = 0; row < CompanionEntity.STORAGE_SIZE / 9; row++) {
            for (int column = 0; column < 9; column++) {
                addSlot(new Slot(bag, column + row * 9, 80 + column * 18, 18 + row * 18));
            }
        }
        for (int row = 0; row < 3; row++) {
            for (int column = 0; column < 9; column++) {
                addSlot(new Slot(inventory, column + row * 9 + 9, 8 + column * 18, 138 + row * 18));
            }
        }
        for (int column = 0; column < 9; column++) {
            addSlot(new Slot(inventory, column, 8 + column * 18, 196));
        }
    }

    @Nullable
    private static CompanionEntity find(Inventory inventory, int entityId) {
        Entity entity = inventory.player.level().getEntity(entityId);
        return entity instanceof CompanionEntity companion ? companion : null;
    }

    @Nullable
    public CompanionEntity companion() {
        return companion;
    }

    @Override
    public boolean clickMenuButton(Player player, int id) {
        if (companion == null || !(player instanceof ServerPlayer serverPlayer)) {
            return false;
        }
        if (id >= Actions.LIST_BUTTONS) {
            Actions.changeList(companion, serverPlayer, id - Actions.LIST_BUTTONS);
            return true;
        }
        Action action = Action.byId(id);
        if (action == null) {
            return false;
        }
        Actions.perform(companion, serverPlayer, action);
        return true;
    }

    @Override
    public ItemStack quickMoveStack(Player player, int index) {
        Slot slot = slots.get(index);
        if (!slot.hasItem()) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = slot.getItem();
        ItemStack original = stack.copy();
        if (index < PLAYER_START) {
            if (!moveItemStackTo(stack, PLAYER_START, slots.size(), true)) {
                return ItemStack.EMPTY;
            }
        } else if (!moveToArmor(stack) && !moveItemStackTo(stack, BAG_START, PLAYER_START, false)) {
            return ItemStack.EMPTY;
        }
        if (stack.isEmpty()) {
            slot.setByPlayer(ItemStack.EMPTY);
        } else {
            slot.setChanged();
        }
        if (stack.getCount() == original.getCount()) {
            return ItemStack.EMPTY;
        }
        slot.onTake(player, stack);
        return original;
    }

    private boolean moveToArmor(ItemStack stack) {
        EquipmentSlot wanted = ItemSense.armorSlot(stack);
        for (int i = 0; i < 4; i++) {
            if (EQUIPMENT[i] == wanted && !slots.get(i).hasItem()) {
                return moveItemStackTo(stack, i, i + 1, false);
            }
        }
        return false;
    }

    @Override
    public void removed(Player player) {
        super.removed(player);
        if (companion != null && !player.level().isClientSide && belongings() > belongings) {
            companion.wit().say(Voice.THANKS);
        }
    }

    private int belongings() {
        int count = 0;
        if (companion != null && !companion.level().isClientSide) {
            for (int i = 0; i < CompanionEntity.STORAGE_SIZE; i++) {
                ItemStack stack = companion.storage().getItem(i);
                count += Wit.isWelcome(stack, companion) ? stack.getCount() : 0;
            }
            for (EquipmentSlot slot : EQUIPMENT) {
                count += Wit.isWelcome(companion.getItemBySlot(slot), companion) ? 1 : 0;
            }
        }
        return count;
    }

    @Override
    public boolean stillValid(Player player) {
        return companion == null || companion.isAlive() && companion.level() == player.level() && companion.distanceTo(player) < 32.0F;
    }

    private static final class EquipmentSlotView extends Slot {
        private final EquipmentSlot type;

        EquipmentSlotView(Container container, int index, int x, int y, EquipmentSlot type) {
            super(container, index, x, y);
            this.type = type;
        }

        @Override
        public boolean mayPlace(ItemStack stack) {
            return !type.isArmor() || ItemSense.armorSlot(stack) == type;
        }

        @Override
        public int getMaxStackSize() {
            return type.isArmor() ? 1 : super.getMaxStackSize();
        }
    }

    /** Shows the entity's equipment as an ordinary container. */
    private record EquipmentContainer(CompanionEntity companion) implements Container {
        @Override
        public int getContainerSize() {
            return EQUIPMENT.length;
        }

        @Override
        public boolean isEmpty() {
            for (EquipmentSlot slot : EQUIPMENT) {
                if (!companion.getItemBySlot(slot).isEmpty()) {
                    return false;
                }
            }
            return true;
        }

        @Override
        public ItemStack getItem(int index) {
            return companion.getItemBySlot(EQUIPMENT[index]);
        }

        @Override
        public ItemStack removeItem(int index, int count) {
            ItemStack stack = getItem(index);
            return stack.isEmpty() || count <= 0 ? ItemStack.EMPTY : stack.split(count);
        }

        @Override
        public ItemStack removeItemNoUpdate(int index) {
            ItemStack stack = getItem(index);
            companion.setItemSlot(EQUIPMENT[index], ItemStack.EMPTY);
            return stack;
        }

        @Override
        public void setItem(int index, ItemStack stack) {
            companion.setItemSlot(EQUIPMENT[index], stack);
        }

        @Override
        public void setChanged() {
        }

        @Override
        public boolean stillValid(Player player) {
            return companion.isAlive();
        }

        @Override
        public void clearContent() {
            for (EquipmentSlot slot : EQUIPMENT) {
                companion.setItemSlot(slot, ItemStack.EMPTY);
            }
        }
    }
}
