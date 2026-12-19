import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Points, PointMaterial, TorusKnot, MeshDistortMaterial } from "@react-three/drei";
import * as THREE from "three";

function Particles() {
  const ref = useRef(null);
  const [positions] = useState(() => {
    const arr = new Float32Array(2200 * 3);
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = (Math.random() - 0.5) * 14;
      arr[i + 1] = (Math.random() - 0.5) * 14;
      arr[i + 2] = (Math.random() - 0.5) * 14;
    }
    return arr;
  });

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.x = state.clock.elapsedTime * 0.04;
    ref.current.rotation.y = state.clock.elapsedTime * 0.06;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
      <PointMaterial
        transparent
        color="#60a5fa"
        size={0.035}
        sizeAttenuation
        depthWrite={false}
      />
    </Points>
  );
}

function FloatingShape() {
  const ref = useRef(null);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.x = state.clock.elapsedTime * 0.35;
    ref.current.rotation.y = state.clock.elapsedTime * 0.22;
  });

  return (
    <Float speed={2.2} rotationIntensity={1.4} floatIntensity={2.4}>
      <TorusKnot ref={ref} args={[1.05, 0.32, 160, 32]}>
        <MeshDistortMaterial
          color="#3b82f6"
          distort={0.35}
          speed={2.2}
          roughness={0.15}
          metalness={0.85}
          emissive="#1d4ed8"
          emissiveIntensity={0.35}
        />
      </TorusKnot>
    </Float>
  );
}

function CameraRig() {
  useFrame((state) => {
    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      state.pointer.x * 1.6,
      0.05
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      state.pointer.y * 1.2,
      0.05
    );
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function LandingScene() {
  return (
    <Canvas
      camera={{ position: [0, 0, 6], fov: 60 }}
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[6, 6, 6]} intensity={1.1} />
      <pointLight position={[-6, -4, -6]} color="#818cf8" intensity={1.2} />
      <pointLight position={[0, 4, 4]} color="#22d3ee" intensity={0.6} />
      <Particles />
      <FloatingShape />
      <CameraRig />
    </Canvas>
  );
}