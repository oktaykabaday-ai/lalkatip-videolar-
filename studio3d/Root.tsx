import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { KumarbazEp, epProps } from "./videos/kumarbaz/Kumarbaz";
import { ElifEpComp, elifProps } from "./videos/elif/Elif";
import { MerakEpComp, merakProps } from "./videos/merak/Merak";

// One <Composition> per short. Copy src/videos/bridge to src/videos/<name> and register it here.
export const Root: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="KumarbazEp" component={KumarbazEp} durationInFrames={1774} fps={30} width={1080} height={1920}
      calculateMetadata={({ props }) => ({ durationInFrames: ((props as { ep?: { total: number } }).ep ?? epProps()).total })} />
    <Composition id="ElifEp" component={ElifEpComp} durationInFrames={900} fps={30} width={1080} height={1920}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.round(30 * (((props as { ep?: { dur: number; series?: string } }).ep?.series === "elif" ? (props as { ep: { dur: number } }).ep : elifProps()).dur)) })} />
    <Composition id="MerakEp" component={MerakEpComp} durationInFrames={600} fps={30} width={1080} height={1920}
      calculateMetadata={({ props }) => ({ durationInFrames: ((props as { ep?: { total: number; series?: string } }).ep?.series === "merak" ? (props as { ep: { total: number } }).ep : merakProps()).total })} />
  </>
);
