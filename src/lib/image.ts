import { GoogleGenAI } from "@google/genai";
import { MissingKeyError } from "./gemini";
import { buildImagePrompt, IMAGE_ASPECT } from "./prompt";
import type { ImageInput } from "./types";

export const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-lite-image";

export class ImageQuotaError extends Error {}

/** Deterministic placeholder used in mock mode (tests, local runs without a key). */
export function mockImage(input: ImageInput): string {
  const [w, h] = IMAGE_ASPECT[input.platform].split(":").map(Number);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 100}" height="${h * 100}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="50%" cy="50%" r="18%" fill="#fff" opacity=".35"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export async function generateImage(input: ImageInput): Promise<string> {
  if (process.env.GEMINI_MOCK === "1") return mockImage(input);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new MissingKeyError("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
      contents: buildImagePrompt(input.platform, input.title, input.text),
      config: {
        responseModalities: ["IMAGE"],
        imageConfig: { aspectRatio: IMAGE_ASPECT[input.platform] },
      },
    });
    const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part?.inlineData?.data) throw new Error("No image in response");
    return `data:${part.inlineData.mimeType ?? "image/png"};base64,${part.inlineData.data}`;
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(String((err as Error)?.message))) {
      throw new ImageQuotaError("Image generation quota exceeded");
    }
    throw err;
  }
}
