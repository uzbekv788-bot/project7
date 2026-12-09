"use client";

import type { Editor } from "@tiptap/react";
import { create } from "zustand";

/** The Tiptap instance of the text box being edited (toolbar commands target it). */
export const useActiveText = create<{ editor: Editor | null; overflow: boolean; tick: number }>(() => ({
  editor: null,
  overflow: false,
  tick: 0,
}));
