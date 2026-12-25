import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { clamp, slerpVec, type Vec3 } from '../lib/globeMath';
import { MAT } from './materials';

export interface SleighLive {
  pos: THREE.Vector3;
  forward: THREE.Vector3;
  up: THREE.Vector3;
}

const SLEIGH_SCALE = 0.46;
const X_AXIS = new THREE.Vector3(1, 0, 0);
const REINDEER_ROWS: Array<{ x: number; z: number; phase: number }> = [
  { x: 0.82, z: 0.2, phase: 0 },
  { x: 0.82, z: -0.2, phase: 1.7 },
  { x: 1.22, z: 0.2, phase: 3.1 },
  { x: 1.22, z: -0.2, phase: 4.6 },
];
const MAX_PARTICLES = 150;
const MAX_TRAIL = 220;
const TRAIL_LIFE = 3.2;

function makeRunner(z: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 0.07, z),
    new THREE.Vector3(-0.22, 0.0, z),
    new THREE.Vector3(0.2, 0.0, z),
    new THREE.Vector3(0.42, 0.04, z),
    new THREE.Vector3(0.52, 0.16, z),
    new THREE.Vector3(0.44, 0.28, z),
  ]);
  return new THREE.TubeGeometry(curve, 36, 0.024, 8, false);
}

function Reindeer({ row, lead }: { row: { x: number; z: number; phase: number }; lead?: boolean }) {
  const body = useRef<THREE.Group>(null);
  const legFL = useRef<THREE.Group>(null);
  const legFR = useRef<THREE.Group>(null);
  const legBL = useRef<THREE.Group>(null);
  const legBR = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 8.2 + row.phase;
    const a = Math.sin(t) * 0.8;
    const b = Math.sin(t + Math.PI * 0.92) * 0.8;
    if (legFL.current) legFL.current.rotation.z = a;
    if (legBR.current) legBR.current.rotation.z = a;
    if (legFR.current) legFR.current.rotation.z = b;
    if (legBL.current) legBL.current.rotation.z = b;
    if (body.current) body.current.position.y = Math.sin(t * 2) * 0.014;
  });

  const leg = (x: number, z: number, ref: RefObject<THREE.Group | null>) => (
    <group ref={ref} position={[x, -0.03, z]}>
      <mesh position={[0, -0.12, 0]} material={MAT.reindeer}>
        <cylinderGeometry args={[0.024, 0.018, 0.24, 8]} />
      </mesh>
      <mesh position={[0.008, -0.245, 0]} material={MAT.hoof}>
        <boxGeometry args={[0.055, 0.032, 0.05]} />
      </mesh>
    </group>
  );

  return (
    <group position={[row.x, 0.2, row.z]}>
      <group ref={body}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={MAT.reindeer}>
          <capsuleGeometry args={[0.075, 0.24, 6, 12]} />
        </mesh>
        <mesh position={[0.17, 0.01, 0]} material={MAT.reindeer}>
          <sphereGeometry args={[0.08, 14, 12]} />
        </mesh>
        <mesh position={[-0.17, 0, 0]} material={MAT.reindeer}>
          <sphereGeometry args={[0.08, 14, 12]} />
        </mesh>
        <mesh position={[0.24, 0.1, 0]} rotation={[0, 0, -0.7]} material={MAT.reindeer}>
          <cylinderGeometry args={[0.045, 0.055, 0.22, 10]} />
        </mesh>
        <mesh position={[0.35, 0.2, 0]} rotation={[0, 0, Math.PI / 2 - 0.35]} material={MAT.reindeer}>
          <capsuleGeometry args={[0.046, 0.08, 6, 10]} />
        </mesh>
        <mesh position={[0.44, 0.165, 0]} material={MAT.reindeerDark}>
          <boxGeometry args={[0.075, 0.055, 0.06]} />
        </mesh>
        <mesh position={[0.485, 0.17, 0]} material={lead ? MAT.nose : MAT.hoof}>
          <sphereGeometry args={[0.023, 10, 10]} />
        </mesh>
        <mesh position={[0.27, 0.3, 0.055]} rotation={[0.5, 0, 0]} material={MAT.reindeerDark}>
          <coneGeometry args={[0.022, 0.07, 8]} />
        </mesh>
        <mesh position={[0.27, 0.3, -0.055]} rotation={[-0.5, 0, 0]} material={MAT.reindeerDark}>
          <coneGeometry args={[0.022, 0.07, 8]} />
        </mesh>
        {[1, -1].map((side) => (
          <group key={side} position={[0.3, 0.33, side * 0.04]}>
            <mesh position={[-0.02, 0.09, 0]} rotation={[side * 0.25, 0, 0.4]} material={MAT.antler}>
              <cylinderGeometry args={[0.009, 0.013, 0.2, 6]} />
            </mesh>
            <mesh position={[0.05, 0.12, side * 0.02]} rotation={[side * 0.3, 0, 1.0]} material={MAT.antler}>
              <cylinderGeometry args={[0.007, 0.011, 0.12, 6]} />
            </mesh>
            <mesh position={[-0.06, 0.16, side * 0.06]} rotation={[side * 0.5, 0, 0.15]} material={MAT.antler}>
              <cylinderGeometry args={[0.006, 0.01, 0.11, 6]} />
            </mesh>
            <mesh position={[0.02, 0.2, side * 0.04]} rotation={[side * 0.2, 0, -0.5]} material={MAT.antler}>
              <cylinderGeometry args={[0.005, 0.009, 0.1, 6]} />
            </mesh>
          </group>
        ))}
        <mesh position={[-0.25, 0.04, 0]} material={MAT.white}>
          <sphereGeometry args={[0.032, 10, 10]} />
        </mesh>
        <mesh position={[0.1, 0.0, 0]} rotation={[0, Math.PI / 2, 0]} material={MAT.harness}>
          <torusGeometry args={[0.078, 0.011, 8, 20]} />
        </mesh>
      </group>
      {leg(0.15, 0.06, legFL)}
      {leg(0.15, -0.06, legFR)}
      {leg(-0.15, 0.06, legBL)}
      {leg(-0.15, -0.06, legBR)}
    </group>
  );
}

function Harness() {
  const lines = useMemo(() => {
    const paths: Array<[number, number, number][]> = [
      [[0.36, 0.34, 0.11], [0.66, 0.22, 0.2]],
      [[0.36, 0.34, -0.11], [0.66, 0.22, -0.2]],
      [[0.82, 0.22, 0.2], [1.06, 0.22, 0.2]],
      [[0.82, 0.22, -0.2], [1.06, 0.22, -0.2]],
      [[0.2, 0.7, 0.06], [0.8, 0.3, 0.12]],
      [[0.2, 0.7, -0.06], [0.8, 0.3, -0.12]],
    ];
    return paths.map((path) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(path.flat(), 3));
      const mat = new THREE.LineBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.8, toneMapped: false });
      return new THREE.Line(geo, mat);
    });
  }, []);
  useEffect(
    () => () => {
      lines.forEach((line) => {
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      });
    },
    [lines],
  );
  return (
    <>
      {lines.map((line, i) => (
        <primitive key={i} object={line} />
      ))}
    </>
  );
}

function SleighModel() {
  const runners = useMemo(() => [makeRunner(0.17), makeRunner(-0.17)], []);
  useEffect(() => () => runners.forEach((geo) => geo.dispose()), [runners]);
  return (
    <group>
      {runners.map((geo, i) => (
        <mesh key={i} geometry={geo} material={MAT.gold} />
      ))}
      {/* Body */}
      <RoundedBox args={[0.58, 0.28, 0.34]} radius={0.09} smoothness={4} position={[-0.04, 0.3, 0]} material={MAT.sleighRed} />
      <RoundedBox args={[0.09, 0.52, 0.36]} radius={0.045} smoothness={4} position={[-0.31, 0.47, 0]} material={MAT.sleighRed} />
      <RoundedBox args={[0.13, 0.05, 0.38]} radius={0.022} smoothness={4} position={[-0.31, 0.72, 0]} material={MAT.gold} />
      <RoundedBox args={[0.08, 0.36, 0.38]} radius={0.035} smoothness={4} position={[0.25, 0.38, 0]} material={MAT.gold} />
      <mesh position={[0.31, 0.55, 0]} rotation={[0, 0, -0.6]} material={MAT.gold}>
        <torusGeometry args={[0.09, 0.022, 10, 24, Math.PI * 1.45]} />
      </mesh>
      <RoundedBox args={[0.36, 0.08, 0.3]} radius={0.03} smoothness={3} position={[-0.06, 0.445, 0]} material={MAT.green} />
      {[0.176, -0.176].map((z) => (
        <mesh key={z} position={[-0.04, 0.45, z]} material={MAT.gold}>
          <boxGeometry args={[0.56, 0.028, 0.018]} />
        </mesh>
      ))}
      {[
        [-0.26, 0.17],
        [-0.26, -0.17],
        [0.2, 0.17],
        [0.2, -0.17],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.16, z]} material={MAT.gold}>
          <cylinderGeometry args={[0.016, 0.016, 0.18, 8]} />
        </mesh>
      ))}
      <RoundedBox args={[0.3, 0.03, 0.36]} radius={0.012} smoothness={3} position={[-0.04, 0.12, 0]} material={MAT.sleighRedDeep} />

      {/* Santa */}
      <group position={[-0.09, 0.49, 0]}>
        <mesh position={[0, 0.15, 0]} rotation={[0, 0, 0.16]} material={MAT.sleighRed}>
          <capsuleGeometry args={[0.115, 0.2, 6, 14]} />
        </mesh>
        <mesh position={[0.01, 0.1, 0]} rotation={[0, 0, 0.16]} material={MAT.hoof}>
          <torusGeometry args={[0.112, 0.022, 8, 20]} />
        </mesh>
        <mesh position={[0.03, 0.38, 0]} material={MAT.skin}>
          <sphereGeometry args={[0.085, 18, 16]} />
        </mesh>
        <mesh position={[0.055, 0.33, 0]} scale={[1, 0.95, 0.92]} material={MAT.white}>
          <sphereGeometry args={[0.075, 16, 14]} />
        </mesh>
        <mesh position={[0.045, 0.38, 0.02]} material={MAT.hoof}>
          <sphereGeometry args={[0.014, 8, 8]} />
        </mesh>
        <mesh position={[0.045, 0.38, -0.02]} material={MAT.hoof}>
          <sphereGeometry args={[0.014, 8, 8]} />
        </mesh>
        <mesh position={[0.015, 0.51, 0]} rotation={[0, 0, -0.32]} material={MAT.sleighRed}>
          <coneGeometry args={[0.095, 0.23, 16]} />
        </mesh>
        <mesh position={[0.02, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.white}>
          <torusGeometry args={[0.085, 0.028, 10, 20]} />
        </mesh>
        <mesh position={[0.12, 0.62, 0]} material={MAT.white}>
          <sphereGeometry args={[0.034, 12, 12]} />
        </mesh>
        <mesh position={[0.01, 0.31, 0]} rotation={[Math.PI / 2, 0, 0.1]} material={MAT.sleighRedDeep}>
          <torusGeometry args={[0.082, 0.03, 10, 20]} />
        </mesh>
        <mesh position={[0.08, 0.24, 0.06]} rotation={[0, 0, 1.15]} material={MAT.sleighRed}>
          <cylinderGeometry args={[0.036, 0.032, 0.26, 10]} />
        </mesh>
        <mesh position={[0.2, 0.19, 0.06]} material={MAT.white}>
          <sphereGeometry args={[0.04, 10, 10]} />
        </mesh>
        <mesh position={[0.04, -0.05, 0.07]} rotation={[0, 0, Math.PI / 2]} material={MAT.hoof}>
          <capsuleGeometry args={[0.045, 0.12, 4, 10]} />
        </mesh>
        <mesh position={[0.04, -0.05, -0.07]} rotation={[0, 0, Math.PI / 2]} material={MAT.hoof}>
          <capsuleGeometry args={[0.045, 0.12, 4, 10]} />
        </mesh>
      </group>

      {/* Gift sack */}
      <group position={[-0.44, 0.44, 0.02]}>
        <mesh scale={[1, 1.12, 1]} material={MAT.sack}>
          <sphereGeometry args={[0.15, 20, 16]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} material={MAT.gold}>
          <torusGeometry args={[0.05, 0.018, 8, 16]} />
        </mesh>
        <mesh position={[0.07, 0.2, 0.03]} rotation={[0.3, 0.4, 0.2]} material={MAT.giftRed}>
          <boxGeometry args={[0.085, 0.085, 0.085]} />
        </mesh>
        <mesh position={[0.07, 0.2, 0.03]} rotation={[0.3, 0.4, 0.2]} material={MAT.giftGold}>
          <boxGeometry args={[0.09, 0.022, 0.09]} />
        </mesh>
      </group>

      {/* Lantern on a gold pole */}
      <mesh position={[0.36, 0.66, 0.15]} material={MAT.gold}>
        <cylinderGeometry args={[0.014, 0.018, 0.44, 8]} />
      </mesh>
      <mesh position={[0.42, 0.88, 0.15]} rotation={[0, 0, Math.PI / 2]} material={MAT.gold}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 8]} />
      </mesh>
      <mesh position={[0.48, 0.8, 0.15]} material={MAT.gold}>
        <cylinderGeometry args={[0.045, 0.05, 0.1, 10]} />
      </mesh>
      <mesh position={[0.48, 0.8, 0.15]} material={MAT.lantern}>
        <sphereGeometry args={[0.036, 12, 12]} />
      </mesh>
      <pointLight position={[0.5, 0.95, 0.15]} color="#ffcf7a" intensity={0.4} distance={2.4} decay={2} />

      <Reindeer row={REINDEER_ROWS[0]} lead />
      <Reindeer row={REINDEER_ROWS[1]} />
      <Reindeer row={REINDEER_ROWS[2]} />
      <Reindeer row={REINDEER_ROWS[3]} />
      <Harness />
    </group>
  );
}

function ParticleTrail({ live }: { live: RefObject<SleighLive> }) {
  const data = useMemo(() => {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const alphas = new Float32Array(MAX_PARTICLES);
    const sizes = new Float32Array(MAX_PARTICLES);
    const life = new Float32Array(MAX_PARTICLES);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (2.4 / max(0.4, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float a = smoothstep(0.5, 0.04, d) * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(1.0, 0.79, 0.4, a);
        }
      `,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return { positions, alphas, sizes, life, geometry, points, cursor: 0, acc: 0 };
  }, []);
  useEffect(
    () => () => {
      data.geometry.dispose();
      (data.points.material as THREE.Material).dispose();
    },
    [data],
  );

  useFrame((_, delta) => {
    const d = data;
    const dt = Math.min(0.05, delta);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      if (d.life[i] > 0) {
        d.life[i] = Math.max(0, d.life[i] - dt);
        d.alphas[i] = Math.min(1, d.life[i] / 1.5);
      }
    }
    const src = live.current;
    if (src) {
      const rate = motion.moving || motion.flying ? 120 : 16;
      d.acc += delta * rate;
      let guard = 0;
      while (d.acc >= 1 && guard < 12) {
        d.acc -= 1;
        guard += 1;
        const i = d.cursor;
        d.cursor = (d.cursor + 1) % MAX_PARTICLES;
        const spread = motion.moving || motion.flying ? 0.07 : 0.025;
        d.positions[i * 3] = src.pos.x + (Math.random() - 0.5) * spread;
        d.positions[i * 3 + 1] = src.pos.y + (Math.random() - 0.5) * spread;
        d.positions[i * 3 + 2] = src.pos.z + (Math.random() - 0.5) * spread;
        d.life[i] = 1.4 + Math.random() * 0.8;
        d.alphas[i] = 1;
        d.sizes[i] = (motion.moving || motion.flying ? 34 : 18) + Math.random() * 22;
      }
    }
    d.geometry.attributes.position.needsUpdate = true;
    d.geometry.attributes.aAlpha.needsUpdate = true;
    d.geometry.attributes.aSize.needsUpdate = true;
  });

  return <primitive object={data.points} />;
}

const motion = { moving: false, flying: false };

/** Short gold ribbon that follows the sleigh and fades out behind it. */
function TrailRibbon({ live }: { live: RefObject<SleighLive> }) {
  const data = useMemo(() => {
    const positions = new Float32Array(MAX_TRAIL * 3);
    const colors = new Float32Array(MAX_TRAIL * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setDrawRange(0, 0);
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const line = new THREE.Line(geometry, material);
    line.frustumCulled = false;
    const points: Array<{ x: number; y: number; z: number; age: number }> = [];
    return { positions, colors, geometry, line, points };
  }, []);
  useEffect(
    () => () => {
      data.geometry.dispose();
      (data.line.material as THREE.Material).dispose();
    },
    [data],
  );

  useFrame((_, delta) => {
    const d = data;
    const src = live.current;
    if (!src) return;
    const dt = Math.min(0.05, delta);
    for (let i = d.points.length - 1; i >= 0; i -= 1) {
      const point = d.points[i];
      point.age += dt;
      if (point.age > TRAIL_LIFE) d.points.splice(i, 1);
    }
    const head = d.points[d.points.length - 1];
    const gap = head ? Math.hypot(src.pos.x - head.x, src.pos.y - head.y, src.pos.z - head.z) : 1;
    if (gap > 0.018) {
      d.points.push({ x: src.pos.x, y: src.pos.y, z: src.pos.z, age: 0 });
      if (d.points.length > MAX_TRAIL) d.points.shift();
    }
    for (let i = 0; i < d.points.length; i += 1) {
      const point = d.points[i];
      const fade = Math.max(0, 1 - point.age / TRAIL_LIFE);
      d.positions[i * 3] = point.x;
      d.positions[i * 3 + 1] = point.y;
      d.positions[i * 3 + 2] = point.z;
      d.colors[i * 3] = 1 * fade;
      d.colors[i * 3 + 1] = 0.74 * fade;
      d.colors[i * 3 + 2] = 0.32 * fade;
    }
    d.geometry.setDrawRange(0, d.points.length);
    d.geometry.attributes.position.needsUpdate = true;
    d.geometry.attributes.color.needsUpdate = true;
  });

  return <primitive object={data.line} />;
}

interface Flight {
  fromDir: Vec3;
  toDir: Vec3;
  fromRadius: number;
  toRadius: number;
  t: number;
  duration: number;
  arc: number;
}

export interface SantaSleighProps {
  /** World point the sleigh should hover over or fly to. */
  target: Vec3;
  live: RefObject<SleighLive>;
  moving: boolean;
}

/**
 * Santa, the sleigh and four reindeer. The sleigh flies great-circle arcs
 * between cities whenever the target changes, banks into the turn, hovers
 * over the target city and leaves a fading gold ribbon and sparkles behind.
 */
export default function SantaSleigh({ target, live, moving }: SantaSleighProps) {
  const group = useRef<THREE.Group>(null);
  const roll = useRef(0);
  const dir = useRef(new THREE.Vector3(0, 1, 0));
  const radius = useRef(0);
  const forward = useRef(new THREE.Vector3(0, 0, 1));
  const flight = useRef<Flight | null>(null);
  const inited = useRef(false);

  const tmp = useMemo(
    () => ({
      targetDir: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      up: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      prevFwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      trueUp: new THREE.Vector3(),
      basis: new THREE.Matrix4(),
      quat: new THREE.Quaternion(),
      rollQuat: new THREE.Quaternion(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    motion.moving = moving;
    tmp.prevFwd.copy(forward.current);
    tmp.targetDir.set(target.x, target.y, target.z);
    const targetRadius = tmp.targetDir.length();
    if (targetRadius < 1e-6) return;
    tmp.targetDir.multiplyScalar(1 / targetRadius);

    if (!inited.current) {
      inited.current = true;
      dir.current.copy(tmp.targetDir);
      radius.current = targetRadius;
      // Start with a gentle eastward heading along the surface.
      tmp.right.crossVectors(new THREE.Vector3(0, 1, 0), dir.current);
      if (tmp.right.lengthSq() < 1e-4) tmp.right.set(1, 0, 0);
      forward.current.crossVectors(dir.current, tmp.right).normalize();
      if (forward.current.lengthSq() < 0.5) forward.current.set(0, 0, 1);
    }

    const curDir = dir.current;
    const curFwd = forward.current;
    let rollTarget = 0;
    let movingNow = false;

    const startFlight = () => {
      const from = { x: curDir.x, y: curDir.y, z: curDir.z };
      const to = { x: tmp.targetDir.x, y: tmp.targetDir.y, z: tmp.targetDir.z };
      const angle = Math.acos(clamp(from.x * to.x + from.y * to.y + from.z * to.z, -1, 1));
      flight.current = {
        fromDir: from,
        toDir: to,
        fromRadius: radius.current,
        toRadius: targetRadius,
        t: 0,
        duration: clamp(0.7 + angle * 0.85, 0.8, 2.3),
        arc: 0.3 * Math.min(1, angle / 1.1),
      };
    };

    const current = flight.current;
    if (current) {
      current.t += dt / current.duration;
      if (current.t >= 1) {
        flight.current = null;
        curDir.copy(tmp.targetDir);
        radius.current = targetRadius;
      } else {
        const e = current.t * current.t * (3 - 2 * current.t);
        const d = slerpVec(current.fromDir, current.toDir, e);
        const next = slerpVec(current.fromDir, current.toDir, Math.min(1, e + 0.02));
        curDir.set(d.x, d.y, d.z).normalize();
        radius.current = current.fromRadius + (current.toRadius - current.fromRadius) * e + Math.sin(Math.PI * e) * current.arc;
        tmp.b.set(next.x, next.y, next.z).normalize();
        tmp.fwd.copy(tmp.b).sub(curDir);
        if (tmp.fwd.lengthSq() > 1e-8) curFwd.copy(tmp.fwd).normalize();
        movingNow = true;
      }
    } else {
      const dot = curDir.dot(tmp.targetDir);
      const radiusGap = Math.abs(radius.current - targetRadius);
      if (dot < 0.9998 || radiusGap > 0.004) {
        startFlight();
      }
    }

    tmp.pos.copy(curDir).multiplyScalar(radius.current);
    const bob = flight.current ? 0 : Math.sin(clock.elapsedTime * 1.8) * 0.018;
    tmp.pos.addScaledVector(curDir, bob);

    // Keep the heading tangent to the surface so the sleigh never points into the ground.
    tmp.fwd.copy(curFwd).addScaledVector(curDir, -curFwd.dot(curDir));
    if (tmp.fwd.lengthSq() < 1e-6) {
      tmp.fwd.set(-curDir.z, 0, curDir.x);
      if (tmp.fwd.lengthSq() < 1e-6) tmp.fwd.set(1, 0, 0);
    }
    tmp.fwd.normalize();
    curFwd.copy(tmp.fwd);

    // Right side of the sleigh: forward cross up, so (forward, up, right) is a right-handed basis.
    tmp.right.crossVectors(curFwd, curDir).normalize();
    if (movingNow) {
      // Lean into the direction of travel as the heading changes.
      tmp.a.subVectors(curFwd, tmp.prevFwd);
      const turnRate = tmp.a.dot(tmp.right) / Math.max(dt, 1e-3);
      rollTarget = clamp(turnRate * 0.3, -0.42, 0.42);
    }
    roll.current += (rollTarget - roll.current) * Math.min(1, dt * 3.4);
    tmp.fwd.copy(curFwd);
    tmp.trueUp.copy(curDir).normalize();
    tmp.basis.makeBasis(tmp.fwd, tmp.trueUp, tmp.right);
    tmp.quat.setFromRotationMatrix(tmp.basis);
    tmp.rollQuat.setFromAxisAngle(X_AXIS, roll.current + Math.sin(clock.elapsedTime * 1.4) * 0.04);
    tmp.quat.multiply(tmp.rollQuat);
    if (group.current) {
      group.current.position.copy(tmp.pos);
      group.current.quaternion.copy(tmp.quat);
    }
    motion.flying = Boolean(flight.current);
    if (live.current) {
      live.current.pos.copy(tmp.pos);
      live.current.forward.copy(curFwd);
      live.current.up.copy(curDir);
    }
  });

  return (
    <>
      <TrailRibbon live={live} />
      <group ref={group} scale={SLEIGH_SCALE}>
        <SleighModel />
      </group>
      <ParticleTrail live={live} />
    </>
  );
}
