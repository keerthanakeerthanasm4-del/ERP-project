import React from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import {
  Float,
  RoundedBox,
  ContactShadows,
  Sparkles
} from "@react-three/drei";
function Pencil3D() {
  return (
    <group rotation={[0, 0, -0.55]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 0.95, 20]} />
        <meshStandardMaterial color="#F4C84B" metalness={0.35} roughness={0.3} />
      </mesh>
      <mesh position={[0.52, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.075, 0.2, 20]} />
        <meshStandardMaterial color="#E8B98B" />
      </mesh>
      <mesh position={[-0.5, 0, 0]}>
        <cylinderGeometry args={[0.078, 0.078, 0.12, 20]} />
        <meshStandardMaterial color="#F08B9E" />
      </mesh>
    </group>
  );
}

function Target3D() {
  return (
    <group>
      <mesh>
        <torusGeometry args={[0.38, 0.075, 18, 64]} />
        <meshStandardMaterial color="#B79AFF" metalness={0.3} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <torusGeometry args={[0.22, 0.055, 18, 64]} />
        <meshStandardMaterial color="#E5D9FF" metalness={0.25} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <cylinderGeometry args={[0.09, 0.09, 0.08, 32]} />
        <meshStandardMaterial color="#8D73E8" />
      </mesh>
    </group>
  );
}

function Clipboard3D() {
  return (
    <group>
      <RoundedBox args={[0.68, 0.95, 0.13]} radius={0.08} smoothness={4}>
        <meshStandardMaterial color="#F1D989" metalness={0.12} roughness={0.35} />
      </RoundedBox>

      <RoundedBox args={[0.22, 0.12, 0.08]} radius={0.035} position={[0, 0.48, 0.02]}>
        <meshStandardMaterial color="#D4A83E" metalness={0.4} />
      </RoundedBox>

      {[0.2, -0.02, -0.24].map((y, i) => (
        <group key={i} position={[0, y, 0.085]}>
          <mesh position={[-0.17, 0, 0]}>
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshStandardMaterial color="#8C70D9" />
          </mesh>
          <RoundedBox args={[0.27, 0.035, 0.025]} radius={0.015} position={[0.07, 0, 0]}>
            <meshStandardMaterial color="#FFF9E8" />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

function Laptop3D() {
  return (
    <group>
      <RoundedBox args={[0.95, 0.62, 0.075]} radius={0.055} position={[0, 0.34, 0]}>
        <meshStandardMaterial color="#8298D8" metalness={0.65} roughness={0.25} />
      </RoundedBox>

      <RoundedBox args={[0.82, 0.49, 0.025]} radius={0.025} position={[0, 0.35, 0.045]}>
        <meshStandardMaterial color="#172647" metalness={0.25} roughness={0.3} />
      </RoundedBox>

      {[-0.12, 0, 0.12].map((y, i) => (
        <RoundedBox key={i} args={[0.35, 0.025, 0.012]} radius={0.01} position={[-0.13, 0.43 + y, 0.065]}>
          <meshStandardMaterial color={i === 1 ? "#65D9E8" : "#A995F5"} emissive={i === 1 ? "#164D63" : "#35235B"} />
        </RoundedBox>
      ))}

      <RoundedBox args={[1.12, 0.09, 0.65]} radius={0.045} position={[0, -0.02, 0.12]}>
        <meshStandardMaterial color="#B6C4E5" metalness={0.65} roughness={0.28} />
      </RoundedBox>

      <RoundedBox args={[0.22, 0.018, 0.12]} radius={0.015} position={[0, 0.035, 0.25]}>
        <meshStandardMaterial color="#7588B7" />
      </RoundedBox>
    </group>
  );
}

function Calendar3D() {
  return (
    <group>
      <RoundedBox args={[0.72, 0.78, 0.12]} radius={0.08}>
        <meshStandardMaterial color="#F4F0FF" roughness={0.35} />
      </RoundedBox>

      <RoundedBox args={[0.72, 0.2, 0.04]} radius={0.045} position={[0, 0.28, 0.075]}>
        <meshStandardMaterial color="#9B83E8" />
      </RoundedBox>

      {[-0.2, 0, 0.2].map((x, i) =>
        [-0.08, -0.27].map((y, j) => (
          <RoundedBox key={`${i}-${j}`} args={[0.1, 0.1, 0.025]} radius={0.02} position={[x, y, 0.08]}>
            <meshStandardMaterial color={i === 1 && j === 0 ? "#E9BC4F" : "#B8C5E9"} />
          </RoundedBox>
        ))
      )}
    </group>
  );
}

function Folder3D() {
  return (
    <group>
      <RoundedBox args={[0.85, 0.52, 0.13]} radius={0.07} position={[0, -0.04, 0]}>
        <meshStandardMaterial color="#78C8E6" metalness={0.15} roughness={0.3} />
      </RoundedBox>
      <RoundedBox args={[0.38, 0.16, 0.12]} radius={0.045} position={[-0.2, 0.28, 0]}>
        <meshStandardMaterial color="#8BD8ED" />
      </RoundedBox>
    </group>
  );
}

function Database3D() {
  return (
    <group>
      {[0, -0.2, -0.4].map((y, i) => (
        <mesh key={i} position={[0, y, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.16, 32]} />
          <meshStandardMaterial color={i === 1 ? "#9D8AE7" : "#B7A7F1"} metalness={0.25} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function Clock3D() {
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.35, 0.35, 0.12, 48]} />
        <meshStandardMaterial color="#EBCB75" metalness={0.35} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.07]}>
        <cylinderGeometry args={[0.27, 0.27, 0.025, 48]} />
        <meshStandardMaterial color="#FFF7DE" />
      </mesh>
      <mesh position={[0, 0.08, 0.1]}>
        <boxGeometry args={[0.035, 0.17, 0.025]} />
        <meshStandardMaterial color="#8064B9" />
      </mesh>
      <mesh position={[0.07, 0, 0.11]} rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.035, 0.16, 0.025]} />
        <meshStandardMaterial color="#8064B9" />
      </mesh>
    </group>
  );
}
function TaskGlowTrail() {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-5, -0.35, -0.7),
        new THREE.Vector3(-3, -0.05, -0.7),
        new THREE.Vector3(-1, -0.35, -0.7),
        new THREE.Vector3(1, -0.05, -0.7),
        new THREE.Vector3(3, 0.35, -0.7),
        new THREE.Vector3(5, 0.1, -0.7)
      ]),
    []
  );

  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 100, 0.075, 12, false]} />
        <meshBasicMaterial
          color="#826BFF"
          transparent
          opacity={0.22}
        />
      </mesh>

      <mesh>
        <tubeGeometry args={[curve, 100, 0.018, 12, false]} />
        <meshBasicMaterial
          color="#A9DFFF"
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  );
}
export default function TaskHero3D() {
  return (
    <div className="tm-task-3d">
      <Canvas
        camera={{ position: [0, 0, 8], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
      >
        {/* Lighting */}
        <ambientLight intensity={1.1} />
        <directionalLight position={[-4, 5, 6]} intensity={3} />
        <pointLight position={[-4, 1, 3]} intensity={3} color="#70DFFF" />
        <pointLight position={[3, 2, 3]} intensity={3} color="#A58AFF" />
        <pointLight position={[0, -2, 2]} intensity={2} color="#FF91D5" />

        {/* Glowing curved trail */}
        <TaskGlowTrail />

<Sparkles
  count={12}
  scale={[14, 2.5, 2]}
  size={1.5}
  speed={0.15}
  opacity={0.25}
  color="#B9C9FF"
/>
{/* TOP ROW */}

<Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.22}>
  <group position={[-5.4, 0.85, 0]} rotation={[0.15, -0.2, -0.3]} scale={1.4}>
    <Pencil3D />
  </group>
</Float>

<Float speed={1.1} rotationIntensity={0.12} floatIntensity={0.2}>
  <group position={[-1.8, 0.85, 0]} rotation={[0.1, -0.15, 0.1]} scale={1.35}>
    <Clipboard3D />
  </group>
</Float>

<Float speed={1.3} rotationIntensity={0.12} floatIntensity={0.22}>
  <group position={[1.8, 0.85, 0]} rotation={[0.08, -0.15, -0.08]} scale={1.35}>
    <Laptop3D />
  </group>
</Float>

<Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.2}>
  <group position={[5.4, 0.85, 0]} rotation={[0.1, 0.15, -0.1]} scale={1.4}>
    <Calendar3D />
  </group>
</Float>

{/* BOTTOM ROW */}

<Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.22}>
  <group position={[-5.4, -0.9, 0]} rotation={[0.1, 0.15, 0.1]} scale={1.4}>
    <Folder3D />
  </group>
</Float>

<Float speed={1.1} rotationIntensity={0.12} floatIntensity={0.2}>
  <group position={[-1.8, -0.9, 0]} rotation={[0.1, 0.15, 0.1]} scale={1.35}>
    <Target3D />
  </group>
</Float>

<Float speed={1.3} rotationIntensity={0.12} floatIntensity={0.22}>
  <group position={[1.8, -0.9, 0]} rotation={[0.1, -0.15, 0.1]} scale={1.4}>
    <Database3D />
  </group>
</Float>

<Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.2}>
  <group position={[5.4, -0.9, 0]} rotation={[0.1, 0.15, -0.1]} scale={1.35}>
    <Clock3D />
  </group>
</Float>

<ContactShadows
  position={[0, -1.6, -0.5]}
  opacity={0.18}
  scale={13}
  blur={3}
  far={3}
/>

        
      </Canvas>
    </div>
  );
}