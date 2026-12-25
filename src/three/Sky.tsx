import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { City } from '../data/cities';
import rawStars from '../data/stars.json';
import { moonPhaseAt } from '../lib/astro';
import { SKY_RADIUS, buildSkyModel, parseStars, type SkyModel } from '../lib/starsky';

const CATALOGUE = parseStars(rawStars as unknown);

/** Local east, up and south unit vectors for a city on the globe. */
function localBasis(lat: number, lon: number) {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const sinL = Math.sin(lambda);
  const cosL = Math.cos(lambda);
  const east = { x: -sinL, y: 0, z: -cosL };
  const up = { x: cosP * cosL, y: sinP, z: -cosP * sinL };
  const south = { x: sinP * cosL, y: -cosP, z: -sinP * sinL };
  return { east, up, south };
}

type Vec3 = { x: number; y: number; z: number };

function toWorld(basis: ReturnType<typeof localBasis>, x: number, y: number, z: number): Vec3 {
  return {
    x: basis.east.x * x + basis.up.x * y + basis.south.x * z,
    y: basis.east.y * x + basis.up.y * y + basis.south.y * z,
    z: basis.east.z * x + basis.up.z * y + basis.south.z * z,
  };
}

/**
 * Real sky: bright stars from the Yale Bright Star Catalogue placed for the
 * selected city on December 24 by local sidereal time. Constellations are
 * labelled only where the catalogue has three or more bright stars in them.
 */
function RealSky({ city, ms }: { city: City; ms: number }) {
  const minuteMs = Math.floor(ms / 60_000) * 60_000;
  const model: SkyModel = useMemo(
    () => buildSkyModel(CATALOGUE, city.lat, city.lon, minuteMs, SKY_RADIUS),
    [city.lat, city.lon, minuteMs],
  );
  const basis = useMemo(() => localBasis(city.lat, city.lon), [city.lat, city.lon]);

  const positions = useMemo(() => {
    const array = new Float32Array(model.stars.length * 3);
    model.stars.forEach((star, index) => {
      const local = { x: star.x, y: star.y, z: star.z };
      const w = toWorld(basis, local.x, local.y, local.z);
      array[index * 3] = w.x;
      array[index * 3 + 1] = w.y;
      array[index * 3 + 2] = w.z;
    });
    return array;
  }, [model, basis]);

  const labelTextures = useMemo(() => {
    const map = new Map<string, THREE.Texture>();
    for (const label of model.labels) {
      if (map.has(label.text)) continue;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 512, 96);
        ctx.font = '600 36px system-ui, "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(176, 202, 255, 0.92)';
        ctx.fillText(label.text, 256, 50);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      map.set(label.text, texture);
    }
    return map;
  }, [model]);

  useEffect(() => {
    return () => {
      for (const texture of labelTextures.values()) texture.dispose();
    };
  }, [labelTextures]);

  return (
    <group>
      <points frustumCulled={false} data-testid="real-sky-points">
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#e6eeff" size={0.34} sizeAttenuation transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </points>
      {model.labels.map((label) => {
        const w = toWorld(basis, label.x, label.y, label.z);
        const texture = labelTextures.get(label.text);
        if (!texture) return null;
        return (
          <sprite key={label.text} position={[w.x, w.y, w.z]} scale={[5.2, 1, 1]}>
            <spriteMaterial map={texture} transparent opacity={0.82} depthWrite={false} depthTest={false} />
          </sprite>
        );
      })}
    </group>
  );
}

/** Flowing aurora curtain. Decorative shader art, not real aurora data. */
function AuroraRibbon({
  position,
  rotation,
  scale,
  speed,
  hueShift,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  speed: number;
  hueShift: number;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: speed },
          uHue: { value: hueShift },
        },
        vertexShader: `
          uniform float uTime;
          uniform float uSpeed;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float t = uTime * uSpeed;
            p.z += sin(p.x * 0.55 + t * 1.1) * 0.75 + sin(p.x * 1.5 - t * 0.7) * 0.28;
            p.y += sin(p.x * 0.42 + t * 0.6) * 0.16;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uSpeed;
          uniform float uHue;
          varying vec2 vUv;
          void main() {
            float t = uTime * uSpeed;
            float curtain = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
            float rays = 0.55 + 0.45 * sin(vUv.x * 52.0 + sin(vUv.x * 8.0 + t * 1.4) * 2.8 + t * 2.0);
            float sway = sin(vUv.x * 5.0 + t * 1.2) * 0.08;
            float band = smoothstep(0.46, 0.0, abs(vUv.x - 0.5 + sway));
            float alpha = curtain * rays * band;
            vec3 low = vec3(0.20, 0.95, 0.62);
            vec3 high = vec3(0.38, 0.52, 1.0);
            vec3 violet = vec3(0.62, 0.38, 0.95);
            vec3 col = mix(low, high, vUv.y);
            col = mix(col, violet, uHue + vUv.y * 0.25);
            gl_FragColor = vec4(col, clamp(alpha * 0.85, 0.0, 1.0));
          }
        `,
      }),
    [speed, hueShift],
  );
  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
  });
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh position={position} rotation={rotation} scale={scale} material={material} frustumCulled={false}>
      <planeGeometry args={[13, 3.4, 96, 12]} />
    </mesh>
  );
}

function makeGlowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255, 246, 224, 0.95)');
    g.addColorStop(0.22, 'rgba(214, 226, 255, 0.4)');
    g.addColorStop(0.55, 'rgba(150, 184, 255, 0.12)');
    g.addColorStop(1, 'rgba(120, 160, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Moon with the real phase for the selected date. Waxing lights the right side, waning the left. */
function Moon({ position, phase, waxing }: { position: [number, number, number]; phase: number; waxing: boolean }) {
  const glow = useMemo(() => makeGlowTexture(), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCosElong: { value: 0 },
          uSide: { value: 1 },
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
          uniform float uCosElong;
          uniform float uSide;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec3 n = normalize(vNormal);
            float x = n.x;
            float y = n.y;
            float edge = uCosElong * sqrt(max(0.0, 1.0 - y * y));
            float lit = smoothstep(edge - 0.05, edge + 0.05, x * uSide);
            float limb = pow(1.0 - abs(dot(n, normalize(vView))), 1.8);
            vec3 dark = vec3(0.10, 0.12, 0.19);
            vec3 bright = mix(vec3(0.70, 0.72, 0.78), vec3(1.0, 0.97, 0.88), 0.55 + 0.45 * lit);
            vec3 base = mix(dark, bright, lit);
            vec3 halo = vec3(0.55, 0.68, 0.95) * limb * (0.35 + 0.5 * lit);
            gl_FragColor = vec4(base + halo, 1.0);
          }
        `,
      }),
    [],
  );
  useEffect(() => {
    material.uniforms.uCosElong.value = Math.cos(phase * Math.PI * 2);
    material.uniforms.uSide.value = waxing ? 1 : -1;
  }, [material, phase, waxing]);
  useEffect(
    () => () => {
      glow.dispose();
      material.dispose();
    },
    [glow, material],
  );
  return (
    <group position={position} data-testid="moon-phase">
      <mesh material={material}>
        <sphereGeometry args={[0.82, 48, 36]} />
      </mesh>
      <sprite scale={[3.4, 3.4, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

const SNOW_COUNT = 240;

/** Instanced snow that falls through a box around the camera. One draw call. */
function Snow3D({ boost }: { boost: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const boostRef = useRef(boost);
  useEffect(() => {
    boostRef.current = boost;
  }, [boost]);
  const data = useMemo(() => {
    const seeds: Array<{ x: number; y: number; z: number; speed: number; phase: number; size: number }> = [];
    for (let i = 0; i < SNOW_COUNT; i += 1) {
      seeds.push({
        x: (Math.random() - 0.5) * 16,
        y: -4 + Math.random() * 9,
        z: -5 + Math.random() * 10,
        speed: 0.18 + Math.random() * 0.32,
        phase: Math.random() * 6.283,
        size: 0.55 + Math.random() * 0.9,
      });
    }
    return seeds;
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f2f6ff',
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(0.05, delta);
    const t = clock.elapsedTime;
    const hard = boostRef.current;
    const speed = hard ? 3.4 : 1;
    const size = hard ? 1.85 : 1;
    for (let i = 0; i < SNOW_COUNT; i += 1) {
      const s = data[i];
      s.y -= s.speed * speed * dt;
      s.x += Math.sin(t * 0.6 + s.phase) * dt * 0.12 * speed;
      if (s.y < -4.2) {
        s.y = 5;
        s.x = (Math.random() - 0.5) * 16;
      }
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(s.size * size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={meshRef} args={[undefined, material, SNOW_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[0.018, 6, 6]} />
    </instancedMesh>
  );
}

export default function Sky({ city, ms, snowBoost }: { city: City | null; ms: number; snowBoost: boolean }) {
  const minuteMs = Math.floor(ms / 60_000) * 60_000;
  const moon = useMemo(() => moonPhaseAt(minuteMs), [minuteMs]);
  // Anchor a real sky for the selected city, or for New York when nothing is picked yet.
  const fallback = useMemo<City>(
    () => ({ id: 'new-york', name: 'New York', region: 'NY', country: 'United States', lat: 40.7128, lon: -74.006, timeZone: 'America/New_York', aliases: [] }),
    [],
  );
  const skyCity = city ?? fallback;
  return (
    <>
      <RealSky city={skyCity} ms={ms} />
      <AuroraRibbon position={[0.5, 2.6, -13]} rotation={[0.04, 0.08, 0.06]} scale={[1.5, 1.1, 1]} speed={0.3} hueShift={0} />
      <AuroraRibbon position={[-4.5, 4.6, -17]} rotation={[0.1, -0.3, -0.2]} scale={[2.1, 1.4, 1]} speed={0.2} hueShift={0.45} />
      <Moon position={[-6.4, 4.2, -12.5]} phase={moon.phase} waxing={moon.waxing} />
      <Snow3D boost={snowBoost} />
    </>
  );
}

