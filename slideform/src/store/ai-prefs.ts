import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ProviderPreference } from "@/core/ai/contract";

/** Model choice shared by the creation screen and the editor (kept in localStorage). */
type AiPrefs = {
  provider: ProviderPreference;
  fallback: boolean;
  setProvider: (p: ProviderPreference) => void;
  setFallback: (on: boolean) => void;
};

export const useAiPrefs = create<AiPrefs>()(
  persist(
    (set) => ({
      provider: "auto",
      fallback: true,
      setProvider: (provider) => set({ provider }),
      setFallback: (fallback) => set({ fallback }),
    }),
    {
      name: "slideform.ai",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ provider: s.provider, fallback: s.fallback }),
    },
  ),
);
