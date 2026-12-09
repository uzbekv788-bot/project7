"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { SegmentedControl } from "@/components/ui";
import { useTheme, type ThemePreference } from "@/lib/theme";

export function ThemeToggle({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();
  return (
    <SegmentedControl<ThemePreference>
      label="Тема оформления"
      size="sm"
      className={className}
      value={preference}
      onValueChange={setPreference}
      options={[
        { value: "light", label: <Sun />, ariaLabel: "Светлая" },
        { value: "system", label: <Monitor />, ariaLabel: "Как в системе" },
        { value: "dark", label: <Moon />, ariaLabel: "Тёмная" },
      ]}
    />
  );
}
