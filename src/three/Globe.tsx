import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import nightTextureUrl from '../assets/textures/earth-night.jpg';
import type { City } from '../data/cities';
import type { CityState, CityStatus, Overview } from '../lib/tracker';
import type { ShowPhase } from '../lib/show';
import { GLOBE_RADIUS, latLonToVector3 } from '../lib/globeMath';
import { MAT } from './materials';

const UP = new THREE.Vector3(0, 1, 0);

function directionOf(city: City): THREE.Vector3 {
  const v = latLonToVector3(city.lat, city.lon, 1);
  return new THREE.Vector3(v.x, v.y, v.z).normalize();
}

function radialQuat(dir: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(UP, dir);
}

/** Soft blue and teal rim light around the globe. */
function Atmosphere() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color('#3f8cff') },
          uColor2: { value: new THREE.Color('#5ff0c9') },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform vec3 uColor2;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.2);
            vec3 col = mix(uColor, uColor2, clamp(vNormal.y * 0.5 + 0.5, 0.0, 1.0));
            gl_FragColor = vec4(col, clamp(rim, 0.0, 1.0) * 0.85);
          }
        `,
      }),
    [],
  );
  return (
    <mesh scale={1.11} material={material}>
      <sphereGeometry args={[GLOBE_RADIUS, 64, 48]} />
    </mesh>
  );
}

function DeliveredGift({ dir }: { dir: THREE.Vector3 }) {
  const ref = useRef<THREE.Group>(null);
  const base = useMemo(() => dir.clone().multiplyScalar(GLOBE_RADIUS + 0.115), [dir]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.copy(base);
    ref.current.position.y += Math.sin(clock.elapsedTime * 1.7 + dir.x * 9) * 0.012;
    ref.current.rotation.y = clock.elapsedTime * 0.8 + dir.x * 4;
  });
  return (
    <group ref={ref} position={base}>
      <mesh material={MAT.giftRed}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
      </mesh>
      <mesh material={MAT.giftGold}>
        <boxGeometry args={[0.054, 0.013, 0.054]} />
      </mesh>
      <mesh material={MAT.giftGold}>
        <boxGeometry args={[0.013, 0.056, 0.054]} />
      </mesh>
    </group>
  );
}

function Beacon({ state, selected, current }: { state: CityState; selected: boolean; current: boolean }) {
  const dir = useMemo(() => directionOf(state.city), [state.city]);
  const quat = useMemo(() => radialQuat(dir), [dir]);
  const surface = useMemo(() => dir.clone().multiplyScalar(GLOBE_RADIUS + 0.014), [dir]);
  const beamPos = useMemo(() => dir.clone().multiplyScalar(GLOBE_RADIUS + 0.14), [dir]);
  const pinPos = useMemo(() => dir.clone().multiplyScalar(GLOBE_RADIUS + 0.2), [dir]);
  const ringRef = useRef<THREE.Mesh>(null);
  const selectRef = useRef<THREE.Mesh>(null);
  const pinRef = useRef<THREE.Mesh>(null);
  const status: CityStatus = current ? 'here-now' : state.status;
  const colorMat = status === 'delivered' ? MAT.beaconDelivered : status === 'here-now' ? MAT.beaconHere : MAT.beaconWay;

  useFrame(({ clock }, delta) => {
    if (status === 'here-now' && ringRef.current) {
      const cycle = (clock.elapsedTime * 0.85) % 1;
      ringRef.current.scale.setScalar(0.5 + cycle * 2.4);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.85;
    }
    if (selectRef.current) selectRef.current.rotation.z += delta * 0.9;
    if (pinRef.current) pinRef.current.rotation.y += delta * 1.4;
  });

  return (
    <group>
      <mesh position={surface} material={colorMat}>
        <sphereGeometry args={[status === 'here-now' ? 0.034 : selected ? 0.03 : 0.022, 16, 16]} />
      </mesh>
      {status === 'here-now' && (
        <>
          <mesh position={beamPos} quaternion={quat}>
            <cylinderGeometry args={[0.004, 0.016, 0.17, 10, 1, true]} />
            <meshBasicMaterial
              color="#ff5a70"
              transparent
              opacity={0.4}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={ringRef} position={surface} quaternion={quat}>
            <ringGeometry args={[0.03, 0.042, 32]} />
            <meshBasicMaterial
              color="#ff5a70"
              transparent
              opacity={0.8}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
        </>
      )}
      {selected && (
        <mesh ref={selectRef} position={surface} quaternion={quat} material={MAT.selection}>
          <ringGeometry args={[0.052, 0.066, 6]} />
        </mesh>
      )}
      {current && (
        <mesh ref={pinRef} position={pinPos} material={MAT.pin}>
          <octahedronGeometry args={[0.03, 0]} />
        </mesh>
      )}
      {state.status === 'delivered' && !current && <DeliveredGift dir={dir} />}
    </group>
  );
}

const CHIMNEY_SMOKE = 5;
const SMOKE_POS: [number, number, number] = [0.024, 0.042, -0.004];

/** Chimney smoke puffs that rise, spread and fade in a loop. */
function ChimneySmoke() {
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < CHIMNEY_SMOKE; i += 1) {
      const mesh = refs.current[i];
      if (!mesh) continue;
      const phase = (t * 0.45 + i / CHIMNEY_SMOKE) % 1;
      mesh.position.set(SMOKE_POS[0] + Math.sin(t * 1.3 + i) * 0.012 * phase, SMOKE_POS[1] + phase * 0.1, SMOKE_POS[2] + Math.cos(t + i) * 0.01 * phase);
      const s = 0.008 + phase * 0.02;
      mesh.scale.setScalar(s);
    }
  });
  return (
    <>
      {Array.from({ length: CHIMNEY_SMOKE }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={SMOKE_POS}
          material={MAT.smoke}
        >
          <sphereGeometry args={[1, 8, 8]} />
        </mesh>
      ))}
    </>
  );
}

/** Tiny snow village at the city Santa is visiting: houses, chimney smoke, trees, lights and a crowd. */
function Village({ cheer, onDropHere }: { cheer: boolean; onDropHere: () => void }) {
  const sparkRefs = useRef<Array<THREE.Mesh | null>>([]);
  const crowdRefs = useRef<Array<THREE.Group | null>>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < 10; i += 1) {
      const mesh = sparkRefs.current[i];
      if (!mesh) continue;
      if (!cheer) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const a = (i / 10) * Math.PI * 2;
      const cycle = (t * 2.2 + i * 0.13) % 1;
      const r = 0.02 + cycle * 0.09;
      mesh.position.set(Math.cos(a) * r, 0.055 + Math.sin(cycle * Math.PI) * 0.07, Math.sin(a) * r);
      mesh.scale.setScalar(0.006 + (1 - cycle) * 0.008);
      mesh.rotation.y = t * 3 + i;
    }
    for (let i = 0; i < 4; i += 1) {
      const person = crowdRefs.current[i];
      if (!person) continue;
      person.position.y = 0.011 + Math.abs(Math.sin(t * (cheer ? 7 : 2.2) + i * 1.7)) * (cheer ? 0.016 : 0.004);
    }
  });
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onDropHere();
  };
  return (
    <group>
      {/* Snow mound */}
      <mesh position={[0, 0.002, 0]} material={MAT.snow}>
        <cylinderGeometry args={[0.092, 0.1, 0.008, 24]} />
      </mesh>
      {/* Houses */}
      {[
        { p: [-0.036, 0.012, 0.014] as [number, number, number], mat: MAT.houseWall, r: 0.2 },
        { p: [0.004, 0.014, -0.03] as [number, number, number], mat: MAT.houseWallAlt, r: -0.3 },
        { p: [0.038, 0.012, 0.018] as [number, number, number], mat: MAT.houseWall, r: -0.15 },
      ].map((house, i) => (
        <group key={i} position={house.p} rotation={[0, house.r, 0]}>
          <mesh material={house.mat} position={[0, 0.008, 0]}>
            <boxGeometry args={[0.036, 0.026, 0.028]} />
          </mesh>
          <mesh material={MAT.houseRoof} position={[0, 0.028, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.03, 0.022, 4]} />
          </mesh>
          {/* Lit windows */}
          <mesh material={MAT.windowLit} position={[-0.008, 0.01, 0.0145]}>
            <planeGeometry args={[0.007, 0.009]} />
          </mesh>
          <mesh material={MAT.windowLit} position={[0.009, 0.01, 0.0145]}>
            <planeGeometry args={[0.007, 0.009]} />
          </mesh>
          {/* Chimney on the middle house */}
          {i === 1 && (
            <mesh material={MAT.houseWall} position={[0.022, 0.042, -0.004]}>
              <boxGeometry args={[0.008, 0.018, 0.008]} />
            </mesh>
          )}
        </group>
      ))}
      <ChimneySmoke />
      {/* Snowy trees */}
      {[
        [-0.07, 0.018, -0.02],
        [-0.058, 0.016, 0.048],
        [0.068, 0.018, -0.026],
        [0.074, 0.016, 0.04],
      ].map((p, i) => (
        <group key={i} position={p as [number, number, number]}>
          <mesh material={MAT.tree} position={[0, 0.012, 0]}>
            <coneGeometry args={[0.014, 0.026, 8]} />
          </mesh>
          <mesh material={MAT.tree} position={[0, 0.024, 0]}>
            <coneGeometry args={[0.011, 0.022, 8]} />
          </mesh>
          <mesh material={MAT.snow} position={[0, 0.036, 0]}>
            <coneGeometry args={[0.007, 0.012, 8]} />
          </mesh>
        </group>
      ))}
      {/* Tiny crowd of people in warm coats */}
      {[
        [-0.018, 0.004, 0.052, MAT.sleighRed],
        [0.004, 0.006, 0.056, MAT.giftGreen],
        [0.024, 0.004, 0.05, MAT.giftBlue],
        [-0.002, 0.002, 0.062, MAT.gold],
      ].map((p, i) => (
        <group
          key={i}
          position={[p[0] as number, 0, p[2] as number]}
          ref={(el) => {
            crowdRefs.current[i] = el;
          }}
        >
          <mesh material={p[3] as THREE.Material} position={[0, 0.008, 0]}>
            <capsuleGeometry args={[0.0045, 0.012, 4, 8]} />
          </mesh>
          <mesh material={MAT.skin} position={[0, 0.019, 0]}>
            <sphereGeometry args={[0.0045, 8, 8]} />
          </mesh>
          <mesh material={MAT.white} position={[0, 0.024, 0]}>
            <coneGeometry args={[0.005, 0.008, 8]} />
          </mesh>
        </group>
      ))}
      {/* Gold sparkles when the town cheers */}
      {Array.from({ length: 10 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            sparkRefs.current[i] = el;
          }}
          material={MAT.sparkle}
          visible={false}
        >
          <octahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
      {/* Big invisible tap target: tap the town and Santa drops a present here */}
      <mesh position={[0, 0.03, 0.01]} onClick={click}>
        <sphereGeometry args={[0.085, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

const PILE_MAX = 14;
const PILE_COLORS = ['#d7263d', '#1f9a63', '#3d6df0', '#d7263d'].map((color) => new THREE.Color(color));
const PILE_GEO = new THREE.BoxGeometry(1, 1, 1);
const PILE_BOX_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.4,
  metalness: 0.1,
  emissive: '#3a1c08',
  emissiveIntensity: 0.35,
});

/** Pile of dropped presents in the town, capped so it stays readable. Three draw calls per town. */
function GiftPile({ count }: { count: number }) {
  const shown = Math.min(count, PILE_MAX);
  const boxes = useRef<THREE.InstancedMesh>(null);
  const wrapsFlat = useRef<THREE.InstancedMesh>(null);
  const wrapsTall = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const sizes: Array<[number, number, number]> = [
      [0.022, 0.02, 0.022],
      [0.023, 0.005, 0.023],
      [0.005, 0.021, 0.023],
    ];
    for (let i = 0; i < PILE_MAX; i += 1) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      dummy.position.set((col - 1.5) * 0.027 + (row % 2 ? 0.012 : 0), 0.012 + row * 0.024, 0.045 + row * 0.022);
      dummy.rotation.set(0, (i * 37 * Math.PI) / 180, 0);
      [boxes.current, wrapsFlat.current, wrapsTall.current].forEach((mesh, layer) => {
        if (!mesh) return;
        dummy.scale.set(...sizes[layer]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (layer === 0) mesh.setColorAt(i, PILE_COLORS[i % PILE_COLORS.length]);
      });
    }
    [boxes.current, wrapsFlat.current, wrapsTall.current].forEach((mesh) => {
      if (!mesh) return;
      mesh.count = shown;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [shown]);

  return (
    <group>
      <instancedMesh ref={boxes} args={[PILE_GEO, PILE_BOX_MAT, PILE_MAX]} frustumCulled={false} />
      <instancedMesh ref={wrapsFlat} args={[PILE_GEO, MAT.giftWrap, PILE_MAX]} frustumCulled={false} />
      <instancedMesh ref={wrapsTall} args={[PILE_GEO, MAT.giftWrap, PILE_MAX]} frustumCulled={false} />
    </group>
  );
}

const LAND_AT = 0.62;

/** One present falling from the sleigh to the town: spin, bounce and a gold sparkle on landing. */
function FallingGift({ seed }: { seed: number }) {
  const ref = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Group>(null);
  const age = useRef(0);
  const points = useMemo(() => {
    const x = ((seed * 13) % 5) * 0.006 - 0.012;
    const z = ((seed * 7) % 3) * 0.004;
    return { fromX: x, fromY: 0.3, fromZ: z, toX: x * 0.3 + 0.018, toY: 0.036, toZ: 0.045 };
  }, [seed]);
  const sparkMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }),
    [],
  );
  const sparkDirs = useMemo(
    () => Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return { x: Math.cos(a), y: 0.4 + (i % 3) * 0.25, z: Math.sin(a) };
    }),
    [],
  );
  useEffect(() => () => sparkMat.dispose(), [sparkMat]);

  useFrame((_, delta) => {
    const node = ref.current;
    if (!node) return;
    age.current += Math.min(0.05, delta);
    const t = age.current;
    const p = points;
    if (t < LAND_AT) {
      const k = t / LAND_AT;
      const e = k * k * (3 - 2 * k);
      node.position.set(p.fromX + (p.toX - p.fromX) * e, p.fromY + (p.toY - p.fromY) * (k * k), p.fromZ + (p.toZ - p.fromZ) * e);
      node.rotation.x += 0.08;
      node.rotation.y += 0.11;
      node.scale.setScalar(1);
    } else {
      const b = t - LAND_AT;
      const bounce = Math.abs(Math.sin(b * 9)) * Math.max(0, 0.055 - b * 0.11);
      node.position.set(p.toX, p.toY + bounce, p.toZ);
      node.scale.setScalar(Math.max(0.001, 1 - Math.max(0, b - 0.35) * 2.4));
      node.rotation.z = Math.sin(b * 8) * 0.3;
    }
    const sparks = sparkRef.current;
    if (sparks) {
      const b = t - LAND_AT;
      if (b < 0 || b > 0.6) {
        sparks.visible = false;
      } else {
        sparks.visible = true;
        const k = b / 0.6;
        sparks.position.set(p.toX, p.toY, p.toZ);
        sparks.scale.setScalar(0.5 + k * 1.4);
        sparkMat.opacity = 0.95 * (1 - k);
        sparks.children.forEach((child, i) => {
          const d = sparkDirs[i % sparkDirs.length];
          child.position.set(d.x * 0.035 * k, d.y * 0.04 * k, d.z * 0.035 * k);
        });
      }
    }
  });

  return (
    <group ref={ref} position={[points.fromX, points.fromY, points.fromZ]}>
      <group scale={1.35}>
        <mesh material={MAT.giftRed}>
          <boxGeometry args={[0.022, 0.02, 0.022]} />
        </mesh>
        <mesh material={MAT.giftGold}>
          <boxGeometry args={[0.023, 0.005, 0.023]} />
        </mesh>
        <mesh material={MAT.giftGold}>
          <boxGeometry args={[0.005, 0.021, 0.023]} />
        </mesh>
      </group>
      <group ref={sparkRef} visible={false}>
        {sparkDirs.map((_, i) => (
          <mesh key={i} material={sparkMat}>
            <octahedronGeometry args={[0.007, 0]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A city town frame: local +Y points away from the Earth center. */
function TownFrame({
  city,
  children,
}: {
  city: City;
  children: ReactNode;
}) {
  const dir = useMemo(() => directionOf(city), [city]);
  const quat = useMemo(() => radialQuat(dir), [dir]);
  const pos = useMemo(() => dir.clone().multiplyScalar(GLOBE_RADIUS + 0.001), [dir]);
  return (
    <group position={pos} quaternion={quat}>
      {children}
    </group>
  );
}

export interface GlobeDrop {
  key: number;
  cityId: string;
}

export interface GlobeProps {
  overview: Overview;
  selectedId: string | null;
  currentCityId: string | null;
  phase: ShowPhase;
  gifts: Record<string, number>;
  drops: GlobeDrop[];
  onDropHere: () => void;
}

export default function Globe({ overview, selectedId, currentCityId, phase, gifts, drops, onDropHere }: GlobeProps) {
  const texture = useTexture(nightTextureUrl);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }, [texture]);

  const cityById = useMemo(() => new Map(overview.states.map((state) => [state.city.id, state.city])), [overview]);
  const pileCities = useMemo(
    () => overview.states.map((state) => state.city).filter((city) => (gifts[city.id] ?? 0) > 0 && city.id !== currentCityId),
    [overview, gifts, currentCityId],
  );

  return (
    <group>
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 96, 64]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#fff1d6"
          emissiveIntensity={1.15}
          color="#16223f"
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>
      <Atmosphere />
      {overview.states.map((state) => (
        <Beacon
          key={state.city.id}
          state={state}
          selected={selectedId === state.city.id}
          current={currentCityId === state.city.id}
        />
      ))}
      {pileCities.map((city) => (
        <TownFrame key={`pile-${city.id}`} city={city}>
          <GiftPile count={gifts[city.id] ?? 0} />
        </TownFrame>
      ))}
      {currentCityId && cityById.get(currentCityId) && (
        <TownFrame key={`town-${currentCityId}`} city={cityById.get(currentCityId)!}>
          <Village cheer={phase === 'cheer'} onDropHere={onDropHere} />
          <GiftPile count={gifts[currentCityId] ?? 0} />
        </TownFrame>
      )}
      {drops.map((drop) => {
        const city = cityById.get(drop.cityId);
        if (!city) return null;
        return (
          <TownFrame key={`drop-${drop.key}`} city={city}>
            <FallingGift seed={drop.key} />
          </TownFrame>
        );
      })}
    </group>
  );
}
