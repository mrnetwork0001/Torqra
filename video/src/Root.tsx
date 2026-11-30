import React from "react";
import { Composition, Still } from "remotion";
import { Poster } from "./Poster";
import { G1, G2, G3, G4, G5 } from "./Gallery";
import { Film } from "./Film";
import { T } from "./timing";

export const Root: React.FC = () => (
  <>
    <Composition id="Torqra" component={Film} durationInFrames={T.totalFrames} fps={T.fps} width={1920} height={1080} />
    <Still id="Poster" component={Poster} width={1920} height={1080} />
    <Still id="G1" component={G1} width={3000} height={2000} />
    <Still id="G2" component={G2} width={3000} height={2000} />
    <Still id="G3" component={G3} width={3000} height={2000} />
    <Still id="G4" component={G4} width={3000} height={2000} />
    <Still id="G5" component={G5} width={3000} height={2000} />
  </>
);
