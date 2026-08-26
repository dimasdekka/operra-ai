"use client";

import { memo, useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { MeshTransmissionMaterial, Preload, useGLTF } from "@react-three/drei";
import { easing } from "maath";

type FluidGlassMode = "lens" | "bar" | "cube";

export interface FluidGlassModeProps {
  scale?: number;
  ior?: number;
  thickness?: number;
  transmission?: number;
  roughness?: number;
  chromaticAberration?: number;
  anisotropy?: number;
  color?: string;
  attenuationColor?: string;
  attenuationDistance?: number;
  drift?: number;
  rotationSpeed?: number;
}

interface FluidGlassProps {
  mode?: FluidGlassMode;
  lensProps?: FluidGlassModeProps;
  barProps?: FluidGlassModeProps;
  cubeProps?: FluidGlassModeProps;
  className?: string;
}

const MODE_ASSETS: Record<FluidGlassMode, { glb: string; geometryKey: string; rotationX: number }> = {
  lens: { glb: "/assets/3d/lens.glb", geometryKey: "Cylinder", rotationX: Math.PI / 2 },
  bar: { glb: "/assets/3d/bar.glb", geometryKey: "Cube", rotationX: 0 },
  cube: { glb: "/assets/3d/cube.glb", geometryKey: "Cube", rotationX: 0 },
};

const GlassObject = memo(function GlassObject({
  mode,
  properties,
}: {
  mode: FluidGlassMode;
  properties: FluidGlassModeProps;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const reducedMotionRef = useRef(false);
  const asset = MODE_ASSETS[mode];
  const { nodes } = useGLTF(asset.glb);
  const geometry = (nodes[asset.geometryKey] as THREE.Mesh | undefined)?.geometry;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedMotionRef.current = mediaQuery.matches;
    };
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const drift = reducedMotionRef.current ? 0 : (properties.drift ?? 0.08);
    const elapsed = state.clock.elapsedTime;
    const destination: [number, number, number] = [
      Math.sin(elapsed * 0.44) * drift,
      Math.cos(elapsed * 0.36) * drift * 0.62,
      0,
    ];

    easing.damp3(meshRef.current.position, destination, 0.22, delta);
    if (!reducedMotionRef.current) {
      meshRef.current.rotation.z += delta * (properties.rotationSpeed ?? 0.035);
    }
  });

  if (!geometry) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      rotation-x={asset.rotationX}
      scale={properties.scale ?? 0.25}
    >
      <MeshTransmissionMaterial
        transmission={properties.transmission ?? 1}
        roughness={properties.roughness ?? 0.035}
        thickness={properties.thickness ?? 2}
        ior={properties.ior ?? 1.15}
        chromaticAberration={properties.chromaticAberration ?? 0.05}
        anisotropy={properties.anisotropy ?? 0.01}
        color={properties.color ?? "#f2eeea"}
        attenuationColor={properties.attenuationColor ?? "#d83428"}
        attenuationDistance={properties.attenuationDistance ?? 0.72}
        samples={6}
        resolution={512}
        backside
        backsideThickness={0.35}
      />
    </mesh>
  );
});

export default function FluidGlass({
  mode = "lens",
  lensProps = {},
  barProps = {},
  cubeProps = {},
  className,
}: FluidGlassProps) {
  const properties = mode === "bar" ? barProps : mode === "cube" ? cubeProps : lensProps;

  return (
    <Canvas
      className={className}
      camera={{ position: [0, 0, 20], fov: 15 }}
      dpr={[1, 1.75]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <ambientLight intensity={0.85} color="#fff8f2" />
      <directionalLight position={[4, 6, 8]} intensity={2.4} color="#ffffff" />
      <pointLight position={[-3, -1, 5]} intensity={1.1} color="#eb2f24" />
      <GlassObject mode={mode} properties={properties} />
      <Preload all />
    </Canvas>
  );
}

useGLTF.preload("/assets/3d/lens.glb");
