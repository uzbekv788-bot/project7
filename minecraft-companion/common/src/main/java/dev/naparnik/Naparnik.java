package dev.naparnik;

import dev.naparnik.entity.CompanionEntity;
import dev.naparnik.entity.CompanionMenu;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.Item;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.function.Supplier;

/** Constants and registry handles shared by every loader. The loader's main class fills the suppliers in. */
public final class Naparnik {
    public static final String MOD_ID = "naparnik";
    public static final Logger LOG = LoggerFactory.getLogger("Naparnik");
    /** How many companions one player may have. */
    public static final int MAX_COMPANIONS = 3;

    public static Supplier<EntityType<CompanionEntity>> companionType;
    public static Supplier<MenuType<CompanionMenu>> menuType;
    public static Supplier<Item> contractItem;
    public static Supplier<Item> whistleItem;

    private Naparnik() {
    }
}
