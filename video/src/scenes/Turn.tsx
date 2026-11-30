import React from "react";
import { interpolate } from "remotion";
import { C, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { BrandMark, StripeSweep } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, useCue } from "./common";

/** Full-bleed zinc chromate: the mark is drawn, its torque stripe painted on the name, then the line. */
export const Turn: React.FC = () => {
  const { f, rel } = useCue("turn");
  const tName = rel("Torqra."), tThe = rel("The"), tChecks = rel("checks.");
  const draw = interpolate(f, [0, tName + 4], [0, 1], { ...clamp, easing: expo });
  const stripe = interpolate(f, [tName, tName + 8], [0, 1], clamp);
  const word = interpolate(f, [tName + 2, tName + 20], [0, 1], { ...clamp, easing: expo });
  const tile = interpolate(f, [0, 14], [0, 1], { ...clamp, easing: expo });
  return (
    <Fill bg={C.chromate} color={C.onChromate}>
      <StripeSweep a={-4} b={16} color={C.page} width={220} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 230, display: "flex", justifyContent: "center", alignItems: "center", gap: 46 }}>
        <div style={{ width: 210, height: 210, background: C.page, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${0.6 + 0.4 * tile}) rotate(${(1 - tile) * -12}deg)`, opacity: tile, boxShadow: "0 30px 60px rgba(20,23,10,0.35)" }}>
          <BrandMark size={150} draw={draw} stripe={stripe} color={C.fg} />
        </div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 150, letterSpacing: "0.2em", opacity: word, clipPath: `inset(0 ${(1 - word) * 100}% 0 0)` }}>TORQRA</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontFamily: sans, fontWeight: 300, fontSize: 92, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
        <Words text="The checklist says it's done." at={tThe - 2} every={4} />
        <br />
        <Words text="Torqra checks." at={tChecks - 12} every={8} stamp={{ "checks.": C.onChromate }} />
      </div>
    </Fill>
  );
};
