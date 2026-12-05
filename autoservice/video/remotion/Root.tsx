import { Composition } from "remotion";
import { Workshop } from "./Workshop";

export const FPS = 30;
export const Root = () => (
  <Composition id="Workshop" component={Workshop} durationInFrames={FPS * 9} fps={FPS} width={1920} height={1080} />
);
