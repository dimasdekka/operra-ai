"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import Ballpit from "@/component/Ballpit";
import FluidGlass from "@/components/FluidGlass";

const BALL_LABELS = ["CARE", "RECRUIT", "COLLECT", "CORE", "PROCURE", "SALES"];

export function HeroOrbScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sceneRef, { amount: 0.1 });
  const reducedMotion = useReducedMotion() ?? false;
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 700px)");
    const updateViewport = () => setMobile(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  const ballpitConfig = useMemo(
    () => ({
      count: BALL_LABELS.length,
      labels: BALL_LABELS,
      accentLabel: "CORE",
      detectorEnabled: false,
      detectorColor: 0xe4271e,
      colors: [0x6d615b, 0x82736a, 0x625853],
      ambientColor: 0xffffff,
      ambientIntensity: 0.98,
      lightColor: 0xff241a,
      redAreaLightIntensity: 0,
      redBandColor: 0xff3024,
      redBandWidth: mobile ? 1.72 : 2.28,
      redBandIntensity: 0.7,
      keyLightColor: 0xffffff,
      keyLightIntensity: 10.5,
      minSize: mobile ? 1.22 : 1.84,
      maxSize: mobile ? 1.22 : 1.84,
      size0: mobile ? 1.22 : 1.84,
      gravity: 0,
      friction: 1,
      wallBounce: 0.995,
      maxVelocity: reducedMotion ? 0 : mobile ? 2.5 : 3.28,
      depthMotion: false,
      spinSpeed: reducedMotion ? 0 : 0.56,
      lightMotion: 0,
      maxX: mobile ? 2.5 : 5.2,
      maxY: mobile ? 5.25 : 4.55,
      maxZ: 0,
      boundsX: mobile ? 2.5 : 5.2,
      boundsY: mobile ? 5.25 : 4.55,
      detectorInterval: reducedMotion ? 999 : 0.36,
      materialParams: {
        metalness: 0.08,
        roughness: 0.42,
        clearcoat: 0.58,
        clearcoatRoughness: 0.24,
      },
    }),
    [mobile, reducedMotion],
  );

  return (
    <div
      className="lab-webgl-scene"
      ref={sceneRef}
      aria-label="Six labeled React Bits golf balls moving and colliding inside the Operra hero"
      data-engine="react-bits-ballpit"
      data-physics={isInView && !reducedMotion ? "active" : "paused"}
    >
      <Ballpit className="lab-webgl-canvas" followCursor={false} {...ballpitConfig} />

      <div className="lab-fluid-glass-layer" aria-hidden="true" data-react-bits="FluidGlass">
        <div className="lab-fluid-glass-shell">
          <FluidGlass
            mode="lens"
            lensProps={{
              scale: mobile ? 0.19 : 0.25,
              ior: 1.15,
              thickness: 2,
              transmission: 1,
              roughness: 0.025,
              chromaticAberration: 0.055,
              anisotropy: 0.01,
              color: "#f3efeb",
              attenuationColor: "#d83428",
              attenuationDistance: 0.68,
              drift: reducedMotion ? 0 : 0.075,
              rotationSpeed: reducedMotion ? 0 : 0.035,
            }}
          />
        </div>
      </div>

      <span className="lab-webgl-status" aria-hidden="true">
        <i />
        Live physics
      </span>
    </div>
  );
}
