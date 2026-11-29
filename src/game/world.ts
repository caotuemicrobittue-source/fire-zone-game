import * as THREE from 'three';
import {
  createContainerTexture,
  createCrateTexture,
  createDesertTexture,
  createPlasterWallTexture,
  createRoadTexture,
  createSnowTexture,
  createTerrainTexture,
} from './textures';
import { MapId } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface GlooCollider {
  id: number;
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  halfD: number;
  maxY: number;
  mesh: THREE.Group;
  hp: number;
}

export interface WorldData {
  mapId: MapId;
  worldGroup: THREE.Group;
  colliders: BoxCollider[];
  raycastMeshes: THREE.Object3D[];
  glooColliders: GlooCollider[];
  waterMesh: THREE.Mesh;
}

export const ISLAND_RADIUS = 138;

export function groundHeightAt(x: number, z: number, mapId: MapId = 'bermuda'): number {
  const dist = Math.hypot(x, z);

  if (mapId === 'kalahari') {
    const centerFlat = Math.max(0, 1 - Math.max(0, 20 - dist) / 20);
    const dunes =
      Math.sin(x * 0.045 + z * 0.02) * 2.8 +
      Math.cos(z * 0.052 - x * 0.015) * 2.1 +
      Math.sin(x * 0.09) * 0.65;
    const mesaDist = Math.hypot(x - 24, z + 50);
    const mesaBump = Math.max(0, 1 - mesaDist / 34) * 5.8;
    let height = dunes * (0.25 + 0.75 * centerFlat) + mesaBump + 1.6;
    if (dist > ISLAND_RADIUS - 18) {
      const t = Math.min(1, (dist - (ISLAND_RADIUS - 18)) / 24);
      height = THREE.MathUtils.lerp(height, -2.6, t * t);
    }
    return height;
  }

  if (mapId === 'alpine') {
    const centerFlat = Math.max(0, 1 - Math.max(0, 22 - dist) / 22);
    const ridges =
      Math.sin(x * 0.036) * Math.cos(z * 0.036) * 4.2 +
      Math.sin(x * 0.08 - 0.8) * Math.cos(z * 0.075) * 1.45;
    const northPeak = Math.max(0, 1 - Math.hypot(x + 28, z - 56) / 42) * 7.2;
    const eastPeak = Math.max(0, 1 - Math.hypot(x - 52, z + 42) / 36) * 5.6;
    let height = ridges * (0.2 + 0.8 * centerFlat) + northPeak + eastPeak + 1.8;
    if (dist > ISLAND_RADIUS - 18) {
      const t = Math.min(1, (dist - (ISLAND_RADIUS - 18)) / 24);
      height = THREE.MathUtils.lerp(height, -2.5, t * t);
    }
    return height;
  }

  // Bermuda (Đảo Quân Sự)
  const centerFlat = Math.max(0, 1 - Math.max(0, 22 - dist) / 22);
  const hills =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 3.1 +
    Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.065) * 1.15;

  const peakDist = Math.hypot(x + 18, z - 62);
  const peakBump = Math.max(0, 1 - peakDist / 38) * 5.2;

  let height = hills * (0.25 + 0.75 * centerFlat) + peakBump + 1.4;
  if (dist > ISLAND_RADIUS - 18) {
    const t = Math.min(1, (dist - (ISLAND_RADIUS - 18)) / 24);
    height = THREE.MathUtils.lerp(height, -2.6, t * t);
  }
  return height;
}

export function buildWorld(scene: THREE.Scene, maxAnisotropy: number, mapId: MapId = 'bermuda'): WorldData {
  const worldGroup = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const raycastMeshes: THREE.Object3D[] = [];

  // 1. Procedural Terrain Mesh with biome vertex colors
  const terrainGeo = new THREE.PlaneGeometry(360, 360, 110, 110);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const grassColor = new THREE.Color(
    mapId === 'kalahari' ? 0xd99b5e : mapId === 'alpine' ? 0xe2e8f0 : 0x698c4a
  );
  const ridgeColor = new THREE.Color(
    mapId === 'kalahari' ? 0xb4532a : mapId === 'alpine' ? 0x94a3b8 : 0x7c8a56
  );
  const sandColor = new THREE.Color(
    mapId === 'kalahari' ? 0xc2854c : mapId === 'alpine' ? 0x64748b : 0xdcc392
  );
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz, mapId);
    posAttr.setY(i, vy);

    const dist = Math.hypot(vx, vz);
    if (dist > ISLAND_RADIUS - 14 || vy < 0.75) {
      tmpColor.copy(sandColor);
    } else if (vy > (mapId === 'alpine' ? 5.2 : 4.2)) {
      tmpColor.copy(grassColor).lerp(ridgeColor, Math.min(1, (vy - 4.2) / 4.2));
    } else {
      tmpColor.copy(grassColor);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainTex =
    mapId === 'kalahari'
      ? createDesertTexture(maxAnisotropy)
      : mapId === 'alpine'
      ? createSnowTexture(maxAnisotropy)
      : createTerrainTexture(maxAnisotropy);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    vertexColors: true,
    roughness: mapId === 'alpine' ? 0.78 : 0.92,
    metalness: mapId === 'alpine' ? 0.06 : 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);
  raycastMeshes.push(terrainMesh);

  // 2. Surrounding Perimeter Water / Ice Sheet / Canyon Oasis
  const waterGeo = new THREE.PlaneGeometry(1100, 1100, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: mapId === 'kalahari' ? 0x92400e : mapId === 'alpine' ? 0x38bdf8 : 0x0e7490,
    roughness: mapId === 'kalahari' ? 0.65 : mapId === 'alpine' ? 0.15 : 0.18,
    metalness: mapId === 'kalahari' ? 0.12 : 0.65,
    transparent: true,
    opacity: mapId === 'alpine' ? 0.85 : 0.9,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  // 3. Cross-Roads
  const roadTex = createRoadTexture(maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: mapId === 'kalahari' ? 0xb89574 : mapId === 'alpine' ? 0xcbd5e1 : 0xffffff,
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const addRoadStrip = (x: number, z: number, len: number, rotY: number) => {
    const segs = Math.floor(len / 6);
    for (let i = 0; i < segs; i++) {
      const offset = -len / 2 + (i + 0.5) * 6;
      const sx = x + Math.sin(rotY) * offset;
      const sz = z + Math.cos(rotY) * offset;
      const sy = groundHeightAt(sx, sz, mapId) + 0.04;
      if (sy < 0.3) continue;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6.2), roadMat);
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = -rotY;
      strip.position.set(sx, sy, sz);
      strip.receiveShadow = true;
      worldGroup.add(strip);
    }
  };
  addRoadStrip(0, 0, 210, 0);
  addRoadStrip(0, 0, 210, Math.PI / 2);

  const addCollider = (cx: number, cz: number, halfW: number, halfD: number, maxY: number) => {
    colliders.push({
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      maxY,
    });
  };

  // Materials tuned per biome
  const wallTexWarm = createPlasterWallTexture(
    maxAnisotropy,
    mapId === 'kalahari' ? '#d9a46c' : mapId === 'alpine' ? '#8b5a3c' : '#dcd3c4'
  );
  const wallTexCool = createPlasterWallTexture(
    maxAnisotropy,
    mapId === 'kalahari' ? '#a66d46' : mapId === 'alpine' ? '#cbd5e1' : '#b8c0c8'
  );
  const containerRed = createContainerTexture(maxAnisotropy, mapId === 'kalahari' ? '#991b1b' : '#b83b28');
  const containerBlue = createContainerTexture(maxAnisotropy, mapId === 'alpine' ? '#0284c7' : '#255c8a');
  const containerOlive = createContainerTexture(maxAnisotropy, mapId === 'kalahari' ? '#b45309' : '#4d6b3c');
  const crateTex = createCrateTexture(maxAnisotropy);

  const roofMat = new THREE.MeshStandardMaterial({
    color: mapId === 'kalahari' ? 0x7c2d12 : mapId === 'alpine' ? 0xe2e8f0 : 0x475569,
    roughness: 0.75,
    metalness: 0.25,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: mapId === 'kalahari' ? 0x451a03 : 0x1e293b,
    roughness: 0.55,
    metalness: 0.55,
  });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.82, metalness: 0.08 });

  // 4. Central Landmark (Map-specific!)
  if (mapId === 'kalahari') {
    // Kalahari Oil Refinery Derrick + Tanks at (0,0)
    const baseY = groundHeightAt(0, 0, mapId);
    const refinery = new THREE.Group();
    refinery.position.set(0, baseY, 0);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5, metalness: 0.7 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.55 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.1, 9.2), darkTrimMat);
    deck.position.y = 0.55;
    const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 13.5, 4), steelMat);
    towerShaft.position.y = 7.4;
    towerShaft.rotation.y = Math.PI / 4;
    const tank1 = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 4.4, 14), tankMat);
    tank1.position.set(-2.6, 2.8, 2.2);
    const tank2 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.8, 14), tankMat);
    tank2.position.set(2.8, 2.5, -2.0);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 1.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 0.5 })
    );
    beacon.position.y = 14.4;

    refinery.add(deck, towerShaft, tank1, tank2, beacon);
    refinery.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(refinery);
    addCollider(0, 0, 4.5, 4.5, baseY + 16);
  } else if (mapId === 'alpine') {
    // Alpine Snow Watchtower Lodge at (0,0)
    const baseY = groundHeightAt(0, 0, mapId);
    const lodge = new THREE.Group();
    lodge.position.set(0, baseY, 0);
    const timberMat = new THREE.MeshStandardMaterial({ map: wallTexWarm, roughness: 0.85 });
    const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.3, 8.8), darkTrimMat);
    plinth.position.y = 0.65;
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.6, 9.6, 6.6), timberMat);
    body.position.y = 6.0;
    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.2, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.35 })
    );
    lantern.position.y = 11.6;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(5.2, 4.8, 4), snowRoofMat);
    spire.position.y = 15.0;
    spire.rotation.y = Math.PI / 4;

    lodge.add(plinth, body, lantern, spire);
    lodge.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(lodge);
    addCollider(0, 0, 4.4, 4.4, baseY + 18);
  } else {
    // Bermuda Clock Tower
    const baseY = groundHeightAt(0, 0, mapId);
    const tower = new THREE.Group();
    tower.position.set(0, baseY, 0);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTexWarm, roughness: 0.85 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.2, 8.4), darkTrimMat);
    plinth.position.y = 0.6;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.2, 11.5, 6.2), wallMat);
    shaft.position.y = 6.9;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.8, 7.2), darkTrimMat);
    cornice.position.y = 12.8;
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(4.8, 4.6, 4),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 })
    );
    spire.position.y = 15.5;
    spire.rotation.y = Math.PI / 4;

    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.2,
      roughness: 0.3,
    });
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
      const face = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.25, 16), clockFaceMat);
      face.rotation.x = Math.PI / 2;
      face.position.set(Math.sin(rot) * 3.15, 10.6, Math.cos(rot) * 3.15);
      face.rotation.y = rot;
      tower.add(face);
    });

    tower.add(plinth, shaft, cornice, spire);
    tower.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(tower);
    addCollider(0, 0, 4.2, 4.2, baseY + 18);
  }

  // 5. Enterable Tactical Buildings
  const createBuilding = (x: number, z: number, w: number, d: number, rotY: number, cool = false) => {
    const baseY = groundHeightAt(x, z, mapId);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;

    const wallMat = new THREE.MeshStandardMaterial({ map: cool ? wallTexCool : wallTexWarm, roughness: 0.85 });
    const h = 4.0;
    const thick = 0.45;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), darkTrimMat);
    slab.position.y = 0.175;
    group.add(slab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8), roofMat);
    roof.position.y = h + 0.35;
    group.add(roof);

    const addLocalWall = (lx: number, lz: number, lw: number, ld: number, lh = h) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, ld), wallMat);
      wall.position.set(lx, lh / 2 + 0.2, lz);
      group.add(wall);
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const wx = x + lx * cos + lz * sin;
      const wz = z - lx * sin + lz * cos;
      const hw = Math.abs(lw * cos) / 2 + Math.abs(ld * sin) / 2;
      const hd = Math.abs(lw * sin) / 2 + Math.abs(ld * cos) / 2;
      addCollider(wx, wz, hw, hd, baseY + lh + 0.5);
    };

    addLocalWall(0, -d / 2 + thick / 2, w, thick);
    addLocalWall(-w / 2 + thick / 2, 0, thick, d);
    addLocalWall(w / 2 - thick / 2, 0, thick, d);
    const wingW = (w - 2.6) / 2;
    if (wingW > 0.5) {
      addLocalWall(-w / 2 + wingW / 2, d / 2 - thick / 2, wingW, thick);
      addLocalWall(w / 2 - wingW / 2, d / 2 - thick / 2, wingW, thick);
    }

    group.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(group);
  };

  createBuilding(-18, -14, 9, 8, 0, false);
  createBuilding(18, 16, 10, 8, Math.PI, true);
  createBuilding(58, -32, 10, 9, -Math.PI / 2, false);
  createBuilding(54, -14, 8, 8, Math.PI / 2, true);
  createBuilding(-52, -40, 14, 10, 0, true);
  createBuilding(-18, 62, 10, 9, Math.PI, false);
  createBuilding(52, 54, 9, 9, -Math.PI / 4, true);

  // 6. Shipping Containers
  const addContainer = (x: number, z: number, rotY: number, tex: THREE.Texture) => {
    const baseY = groundHeightAt(x, z, mapId);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52, metalness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.8, 2.7), mat);
    body.position.y = 1.4;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(6.52, 0.2, 2.82), darkTrimMat);
    frame.position.y = 2.75;
    group.add(body, frame);
    group.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(group);
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addCollider(x, z, 3.25 * cos + 1.4 * sin, 3.25 * sin + 1.4 * cos, baseY + 2.9);
  };

  addContainer(-36, -28, 0.2, containerRed);
  addContainer(-46, -24, -0.1, containerBlue);
  addContainer(-22, 18, Math.PI / 2, containerOlive);
  addContainer(24, -22, 0, containerRed);
  addContainer(34, 34, 0.5, containerBlue);
  addContainer(-60, 12, Math.PI / 3, containerOlive);

  // 7. Wooden Supply Cover Crates
  const cratePositions = [
    [-9, 9], [9, -9], [-12, 22], [28, 4], [-32, -8], [42, -26], [10, 48], [-38, 42], [46, 22], [-66, -32],
  ];
  cratePositions.forEach(([cx, cz]) => {
    const baseY = groundHeightAt(cx, cz, mapId);
    const g = new THREE.Group();
    g.position.set(cx, baseY, cz);
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7), crateMat);
    c1.position.y = 0.75;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.2), crateMat);
    c2.position.set(1.5, 0.55, 0.3);
    c2.rotation.y = 0.4;
    g.add(c1, c2);
    g.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        raycastMeshes.push(m);
      }
    });
    worldGroup.add(g);
    addCollider(cx, cz, 1.5, 1.2, baseY + 1.6);
  });

  // 8. Biome Flora (Cacti in Kalahari, Snow Pines in Alpine, Tropical Pines in Bermuda)
  const treeCoords: { x: number; z: number; scale: number }[] = [];
  for (let i = 0; i < 90; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 24 + ((i * 19.7) % (ISLAND_RADIUS - 36));
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    if (Math.abs(tx) < 7 || Math.abs(tz) < 7) continue;
    if (colliders.some((c) => tx > c.minX - 3 && tx < c.maxX + 3 && tz > c.minZ - 3 && tz < c.maxZ + 3)) continue;
    treeCoords.push({ x: tx, z: tz, scale: 0.85 + (i % 7) * 0.05 });
  }

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  if (mapId === 'kalahari') {
    const cactusGeo = new THREE.CylinderGeometry(0.32, 0.4, 3.6, 8);
    cactusGeo.translate(0, 1.8, 0);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
    const cactusInst = new THREE.InstancedMesh(cactusGeo, cactusMat, treeCoords.length);
    cactusInst.castShadow = true;
    cactusInst.receiveShadow = true;
    treeCoords.forEach((tc, idx) => {
      const ty = groundHeightAt(tc.x, tc.z, mapId);
      dummy.position.set(tc.x, ty, tc.z);
      dummy.rotation.y = idx * 1.1;
      dummy.scale.setScalar(tc.scale);
      dummy.updateMatrix();
      cactusInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.24 + (idx % 4) * 0.02, 0.55, 0.32 + (idx % 3) * 0.04);
      cactusInst.setColorAt(idx, tint);
      addCollider(tc.x, tc.z, 0.45 * tc.scale, 0.45 * tc.scale, ty + 3.8);
    });
    cactusInst.computeBoundingSphere();
    worldGroup.add(cactusInst);
    raycastMeshes.push(cactusInst);
  } else {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.8, 7);
    trunkGeo.translate(0, 1.9, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
    const canopyGeo = new THREE.ConeGeometry(2.3, 4.4, 8);
    canopyGeo.translate(0, 4.8, 0);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: mapId === 'alpine' ? 0xcbe4f9 : 0x3b6e38,
      roughness: 0.82,
    });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;

    treeCoords.forEach((tc, idx) => {
      const ty = groundHeightAt(tc.x, tc.z, mapId);
      dummy.position.set(tc.x, ty, tc.z);
      dummy.rotation.y = idx * 1.1;
      dummy.scale.setScalar(tc.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      canopyInst.setMatrixAt(idx, dummy.matrix);
      if (mapId === 'alpine') {
        tint.setHSL(0.54, 0.28, 0.72 + (idx % 4) * 0.05);
      } else {
        tint.setHSL(0.29 + (idx % 5) * 0.014, 0.38, 0.34 + (idx % 4) * 0.035);
      }
      canopyInst.setColorAt(idx, tint);
      addCollider(tc.x, tc.z, 0.45 * tc.scale, 0.45 * tc.scale, ty + 4.5);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    worldGroup.add(trunkInst, canopyInst);
    raycastMeshes.push(trunkInst);
  }

  // 9. Instanced Biome Boulders
  const rockCoords: { x: number; z: number; scale: number }[] = [];
  for (let i = 0; i < 36; i++) {
    const ang = i * 1.73 + 0.5;
    const rad = 20 + ((i * 23) % (ISLAND_RADIUS - 32));
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    if (Math.abs(rx) < 6 || Math.abs(rz) < 6) continue;
    rockCoords.push({ x: rx, z: rz, scale: 0.9 + (i % 4) * 0.32 });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1.35, 1);
  rockGeo.translate(0, 0.8, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: mapId === 'kalahari' ? 0xb4532a : mapId === 'alpine' ? 0x94a3b8 : 0x6b7280,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockCoords.forEach((rc, idx) => {
    const ry = groundHeightAt(rc.x, rc.z, mapId);
    dummy.position.set(rc.x, ry, rc.z);
    dummy.rotation.set(0.1 * idx, idx * 0.9, 0);
    dummy.scale.set(rc.scale * 1.2, rc.scale * 0.85, rc.scale);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    addCollider(rc.x, rc.z, 1.2 * rc.scale, 1.1 * rc.scale, ry + 1.8 * rc.scale);
  });
  rockInst.computeBoundingSphere();
  worldGroup.add(rockInst);
  raycastMeshes.push(rockInst);

  scene.add(worldGroup);

  return {
    mapId,
    worldGroup,
    colliders,
    raycastMeshes,
    glooColliders: [],
    waterMesh,
  };
}

export function buildIslandWorld(scene: THREE.Scene, maxAnisotropy: number): WorldData {
  return buildWorld(scene, maxAnisotropy, 'bermuda');
}
