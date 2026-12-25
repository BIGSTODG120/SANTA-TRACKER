/**
 * Shared Three.js materials. One instance each keeps draw state small.
 * Built in code, no external model or texture files.
 */
import * as THREE from 'three';

const std = (color: string, roughness: number, metalness = 0.05, emissive = '#000000', emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });

export const MAT = {
  reindeer: std('#8f5f3e', 0.62, 0.04),
  reindeerDark: std('#6b452c', 0.66, 0.04),
  antler: std('#ead9b6', 0.55, 0.05, '#3a2c16', 0.25),
  hoof: std('#2c211b', 0.5, 0.1),
  nose: std('#ff3345', 0.3, 0.1, '#ff2233', 0.9),
  sleighRed: std('#c81e37', 0.38, 0.3, '#3d0710', 0.32),
  sleighRedDeep: std('#961228', 0.42, 0.25, '#2a050b', 0.3),
  gold: std('#f4c86a', 0.32, 0.6, '#7a5316', 0.28),
  green: std('#14523f', 0.7, 0.05),
  skin: std('#f3c9a6', 0.6, 0),
  white: std('#f6f1e6', 0.82, 0),
  sack: std('#c99a57', 0.76, 0.02),
  lantern: new THREE.MeshBasicMaterial({ color: '#ffd98a', toneMapped: false }),
  harness: new THREE.MeshBasicMaterial({ color: '#ffd98a', toneMapped: false }),
  giftRed: std('#d7263d', 0.35, 0.2, '#7a0f1f', 0.55),
  giftGold: new THREE.MeshBasicMaterial({ color: '#ffd98a', toneMapped: false }),
  giftGreen: std('#1f9a63', 0.35, 0.2, '#0b3d25', 0.5),
  giftBlue: std('#3d6df0', 0.35, 0.2, '#102a7a', 0.5),
  giftWrap: new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false }),
  snow: std('#eef4ff', 0.9, 0, '#56688f', 0.25),
  houseWall: std('#8a5a3c', 0.75, 0.02, '#2a170c', 0.25),
  houseWallAlt: std('#a06a44', 0.75, 0.02, '#2a170c', 0.25),
  houseRoof: std('#e9eefc', 0.7, 0.02, '#5a6a94', 0.35),
  windowLit: new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }),
  smoke: new THREE.MeshBasicMaterial({ color: '#dfe6f5', transparent: true, opacity: 0.55, depthWrite: false }),
  tree: std('#0f5a41', 0.72, 0.02, '#062419', 0.3),
  sparkle: new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }),
  beaconDelivered: new THREE.MeshBasicMaterial({ color: '#ffcf6b', toneMapped: false }),
  beaconHere: new THREE.MeshBasicMaterial({ color: '#ff5a70', toneMapped: false }),
  beaconWay: new THREE.MeshBasicMaterial({ color: '#cfe1ff', toneMapped: false }),
  pin: new THREE.MeshBasicMaterial({ color: '#ffdc91', toneMapped: false }),
  selection: new THREE.MeshBasicMaterial({
    color: '#ffdc91',
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }),
} as const;
