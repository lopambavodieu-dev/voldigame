import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { AABBCollider, LoreShard, ZoneId } from './types';

export interface NPCDescriptor {
  id: string;
  name: string;
  role: string;
  position: THREE.Vector3;
  group: THREE.Group;
}

export interface WorldObjects {
  colliders: AABBCollider[];
  loreShards: LoreShard[];
  npcs: NPCDescriptor[];
  animatedObjects: ((time: number, dt: number) => void)[];
  missionAnchors: {
    apartmentTerminal: THREE.Vector3;
    commRelay: THREE.Vector3;
    safeZone: THREE.Vector3;
    mamaKenza: THREE.Vector3;
    mbuyi: THREE.Vector3;
    energyDevice: THREE.Vector3;
    securityTerminals: THREE.Vector3[];
    nexusCore: THREE.Vector3;
    bossSpawn: THREE.Vector3;
  };
  energyDeviceMesh: THREE.Group;
  securityTerminalMeshes: THREE.Group[];
  nexusCoreCrystal: THREE.Mesh;
  beaconGroup: THREE.Group;
  setBeaconTarget: (pos: THREE.Vector3 | null, colorHex?: number) => void;
  getZoneAt: (x: number, z: number) => { id: ZoneId; label: string };
}

export const WORLD_BOUNDS = {
  minX: -162,
  maxX: 162,
  minZ: -158,
  maxZ: 158,
};

export function buildKinshasaWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  collectedShardIds: string[]
): WorldObjects {
  const colliders: AABBCollider[] = [];
  const animatedObjects: ((time: number, dt: number) => void)[] = [];
  const loreShards: LoreShard[] = [];
  const npcs: NPCDescriptor[] = [];

  const registerBoxCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    maxY: number,
    zone?: ZoneId,
    blocksVehicles = true
  ) => {
    colliders.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
      zone,
      blocksVehicles,
    });
  };

  // --- 1. EXTENDED TERRAIN & CONGO RIVER HORIZON ---
  const baseTerrainGeo = new THREE.PlaneGeometry(760, 760);
  const baseTerrainMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    color: 0x8ea0ba,
    roughness: 0.88,
    metalness: 0.08,
  });
  const baseTerrain = new THREE.Mesh(baseTerrainGeo, baseTerrainMat);
  baseTerrain.rotation.x = -Math.PI / 2;
  baseTerrain.receiveShadow = true;
  scene.add(baseTerrain);

  // Congo River shimmering water band along the North-West & far horizon
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x0a2540,
    roughness: 0.18,
    metalness: 0.82,
  });
  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(760, 140), riverMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(0, 0.03, -245);
  scene.add(riverMesh);

  // Road helper (offset Y >= 0.02 above terrain to prevent Z-fighting)
  const makeRoad = (x: number, z: number, w: number, l: number, rotate90 = false) => {
    const roadTex = textures.asphalt.clone();
    roadTex.needsUpdate = true;
    const len = rotate90 ? w : l;
    roadTex.repeat.set(1, Math.max(1, Math.round(len / 18)));
    const mat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.72,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
    mesh.rotation.x = -Math.PI / 2;
    if (rotate90) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  // Main Boulevards
  makeRoad(0, 5, 18, 300, false); // Boulevard Lumumba (N-S)
  makeRoad(0, 20, 16, 300, true); // Avenue du Fleuve (E-W)
  makeRoad(-70, 50, 13, 180, false); // Zone 1 West Ave
  makeRoad(0, 75, 13, 270, true); // South Cross Ave
  makeRoad(80, 45, 11, 170, false); // Zone 2 Market Street
  makeRoad(0, -88, 12, 200, true); // Zone 3 Perimeter Road

  // --- 2. ZONE 1: CENTRE TECHNOLOGIQUE ---
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.42, metalness: 0.75 });
  const techTowerMat = new THREE.MeshStandardMaterial({
    map: textures.techFacade,
    emissiveMap: textures.techFacadeEmissive,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.85,
    roughness: 0.35,
    metalness: 0.6,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const amberNeonMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const violetNeonMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x8b5cf6,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  // Composite Skyscraper Builder (Base podium + Main shaft + Crown + Spire + Neon Ribs = 5+ parts)
  const createFuturisticTower = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    accentMat: THREE.Material
  ) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Podium base
    const podiumH = Math.min(7, h * 0.22);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, podiumH, d + 2.4), darkMetalMat);
    podium.position.y = podiumH / 2;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    // Main glass-tech shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), techTowerMat);
    shaft.position.y = h / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    // Stepped upper crown
    const crownH = 3.6;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, crownH, d * 0.68), darkMetalMat);
    crown.position.y = h + crownH / 2;
    group.add(crown);

    // Glowing roof collar & comms spire
    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.5, d * 0.72), accentMat);
    collar.position.y = h + crownH + 0.25;
    group.add(collar);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.55, 8, 8), darkMetalMat);
    spire.position.y = h + crownH + 4;
    group.add(spire);

    // Vertical corner neon ribs
    const ribGeo = new THREE.BoxGeometry(0.32, h * 0.92, 0.32);
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
    ].forEach(([rx, rz]) => {
      const rib = new THREE.Mesh(ribGeo, accentMat);
      rib.position.set(rx, h * 0.46, rz);
      group.add(rib);
    });

    scene.add(group);
    registerBoxCollider(id, x, z, w + 2.4, d + 2.4, h, 'centre_tech');
    return group;
  };

  // Lopamba's Apartment Residence (Zone 1 South-West, open courtyard at x=-78, z=72)
  const buildApartmentBlock = () => {
    const g = new THREE.Group();
    g.position.set(-96, 0, 72);
    const body = new THREE.Mesh(new THREE.BoxGeometry(16, 20, 22), techTowerMat);
    body.position.y = 10;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Cantilevered cyber-balcony overhang facing courtyard (+X)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.6, 14), darkMetalMat);
    canopy.position.set(10, 4.4, 0);
    g.add(canopy);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 14.1), cyanNeonMat);
    trim.position.set(10, 4.1, 0);
    g.add(trim);

    // Roof solar array
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 18), darkMetalMat);
    roof.position.y = 20.7;
    g.add(roof);

    scene.add(g);
    registerBoxCollider('lopamba_apt', -96, 72, 16, 22, 21, 'centre_tech');
  };
  buildApartmentBlock();

  // Zone 1 Skyscrapers
  createFuturisticTower('tech_t1', -38, 102, 16, 16, 44, cyanNeonMat);
  createFuturisticTower('tech_t2', -36, 48, 14, 14, 38, amberNeonMat);
  createFuturisticTower('tech_t3', -105, 38, 18, 18, 52, cyanNeonMat);
  createFuturisticTower('tech_t4', -105, -10, 18, 16, 48, violetNeonMat);
  createFuturisticTower('tech_t5', -42, -16, 15, 14, 42, cyanNeonMat);
  createFuturisticTower('tech_t6', -112, 112, 20, 18, 56, amberNeonMat);
  createFuturisticTower('tech_t7', -38, -2, 12, 12, 30, cyanNeonMat);
  createFuturisticTower('tech_t8', 24, 106, 14, 14, 34, cyanNeonMat);
  createFuturisticTower('tech_t9', -132, 68, 16, 22, 46, violetNeonMat);

  // Monument de l'Avenir (Zone 1 Public Plaza at x=-24, z=44)
  const buildMonument = () => {
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 12.5, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0x222c3f, roughness: 0.55, metalness: 0.35 })
    );
    plaza.position.set(-22, 0.11, 44);
    plaza.receiveShadow = true;
    scene.add(plaza);

    const group = new THREE.Group();
    group.position.set(-22, 0.22, 44);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 1.2, 6), darkMetalMat);
    plinth.position.y = 0.6;
    group.add(plinth);

    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9, 0.7), amberNeonMat);
      pillar.position.set(Math.cos(angle) * 2.1, 4.6, Math.sin(angle) * 2.1);
      pillar.rotation.z = Math.cos(angle) * 0.22;
      pillar.rotation.x = -Math.sin(angle) * 0.22;
      group.add(pillar);
    }

    const holoOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.5, 1),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.5,
        wireframe: true,
      })
    );
    holoOrb.position.y = 7.4;
    group.add(holoOrb);

    animatedObjects.push((time) => {
      holoOrb.rotation.y = time * 0.8;
      holoOrb.position.y = 7.4 + Math.sin(time * 2.1) * 0.35;
    });

    scene.add(group);
    registerBoxCollider('monument_avenir', -22, 44, 6.2, 6.2, 10, 'centre_tech');
  };
  buildMonument();

  // Physical 3D Terminal in Lopamba's courtyard (Mission 1 step 0)
  const aptTermGroup = new THREE.Group();
  aptTermGroup.position.set(-82, 0, 72);
  const aptTermStand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 0.7), darkMetalMat);
  aptTermStand.position.y = 0.625;
  aptTermGroup.add(aptTermStand);
  const aptTermScreen = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.08), cyanNeonMat);
  aptTermScreen.position.set(0, 1.4, 0.12);
  aptTermScreen.rotation.x = -0.35;
  aptTermGroup.add(aptTermScreen);
  scene.add(aptTermGroup);

  // Comm Relay Station (Zone 1 Mission 1 Target at x=-28, z=-14)
  const buildCommRelay = () => {
    const g = new THREE.Group();
    g.position.set(-28, 0, -14);
    const bunker = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 8), darkMetalMat);
    bunker.position.y = 2.1;
    bunker.castShadow = true;
    g.add(bunker);

    const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3, 8), darkMetalMat);
    dishBase.position.set(0, 5.5, 0);
    g.add(dishBase);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.4, 12, 1, true), cyanNeonMat);
    dish.position.set(0, 7.2, 0);
    dish.rotation.x = Math.PI * 0.72;
    g.add(dish);

    // Relay interaction terminal outside bunker
    const relayTerm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.8), darkMetalMat);
    relayTerm.position.set(0, 0.65, 6.5);
    g.add(relayTerm);
    const relayScreen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.08), amberNeonMat);
    relayScreen.position.set(0, 1.45, 6.62);
    relayScreen.rotation.x = -0.35;
    g.add(relayScreen);

    animatedObjects.push((time) => {
      dish.rotation.z = time * 0.6;
    });

    scene.add(g);
    registerBoxCollider('comm_relay_bunker', -28, -14, 10, 8, 6, 'centre_tech');
  };
  buildCommRelay();

  // Holographic Billboards
  const buildHoloBillboard = (x: number, y: number, z: number, rotY: number, texIdx: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(10.6, 5.4, 0.35), darkMetalMat);
    g.add(frame);

    const screenMat = new THREE.MeshBasicMaterial({
      map: textures.holoBanners[texIdx % textures.holoBanners.length],
      side: THREE.DoubleSide,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.9), screenMat);
    screen.position.z = 0.22;
    g.add(screen);

    const screenBack = screen.clone();
    screenBack.position.z = -0.22;
    screenBack.rotation.y = Math.PI;
    g.add(screenBack);

    animatedObjects.push((time) => {
      g.position.y = y + Math.sin(time * 1.4 + x) * 0.22;
    });

    scene.add(g);
  };

  buildHoloBillboard(-12, 12, 56, Math.PI / 2, 0);
  buildHoloBillboard(12, 13, -18, -Math.PI / 2, 1);
  buildHoloBillboard(52, 11, 24, 0, 2);
  buildHoloBillboard(-46, 12, 28, Math.PI / 4, 3);

  // --- 3. ZONE 2: QUARTIER POPULAIRE ---
  const popularMat = new THREE.MeshStandardMaterial({
    map: textures.popularFacade,
    roughness: 0.78,
    metalness: 0.08,
  });
  const awningPalette = [0xd97706, 0x0891b2, 0xdc2626, 0x059669];

  const createPopularHouse = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    awningColor: number
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), popularMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Corrugated overhang roof
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 0.45, d + 1.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.45 })
    );
    roof.position.y = h + 0.22;
    g.add(roof);

    // Colorful shop awning on front face
    const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.7 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.2, 2.2), awningMat);
    awning.position.set(0, 3.2, d / 2 + 0.9);
    awning.rotation.x = 0.22;
    g.add(awning);

    // Warm street shop lamp
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.22, 0.22), amberNeonMat);
    lamp.position.set(0, 3.0, d / 2 + 0.15);
    g.add(lamp);

    scene.add(g);
    registerBoxCollider(id, x, z, w + 0.6, d + 0.6, h, 'quartier_populaire');
  };

  const popularBuildings: [number, number, number, number, number, number][] = [
    [34, 44, 12, 10, 9, 0],
    [54, 44, 11, 10, 11, 1],
    [34, 96, 13, 11, 10, 2],
    [60, 96, 12, 12, 12, 3],
    [98, 42, 10, 10, 8, 0],
    [120, 44, 12, 11, 11, 1],
    [102, 98, 14, 12, 10, 2],
    [136, 98, 12, 14, 9, 3],
    [136, 66, 12, 14, 11, 0],
    [102, -4, 12, 10, 10, 1],
    [132, -4, 14, 12, 12, 2],
    [48, -4, 13, 10, 9, 3],
    [74, -4, 11, 10, 10, 0],
    [138, 22, 12, 12, 10, 1],
  ];

  popularBuildings.forEach(([bx, bz, bw, bd, bh, cIdx], idx) => {
    createPopularHouse(`pop_b_${idx}`, bx, bz, bw, bd, bh, awningPalette[cIdx % awningPalette.length]);
  });

  // Market stalls in Quartier Populaire (decorative + light collision)
  const createMarketStall = (id: string, x: number, z: number, colorHex: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.1, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.85 })
    );
    counter.position.y = 0.55;
    g.add(counter);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.16, 2.4),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 })
    );
    canopy.position.y = 2.7;
    g.add(canopy);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), amberNeonMat);
    lantern.position.set(0, 2.4, 0.9);
    g.add(lantern);

    scene.add(g);
    registerBoxCollider(id, x, z, 3.8, 1.8, 2.8, 'quartier_populaire');
  };

  createMarketStall('stall_1', 64, 58, 0xf59e0b);
  createMarketStall('stall_2', 94, 62, 0x06b6d4);
  createMarketStall('stall_3', 112, 2, 0xec4899);

  // Safe Zone Hologram Dome (Mission 2 target at x=78, z=56)
  const safeDome = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 5.5, 0.15, 24),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.35,
    })
  );
  safeDome.position.set(78, 0.09, 56);
  scene.add(safeDome);

  // --- 4. ZONE 3: COMPLEXE NEXUS ---
  const nexusWallMat = new THREE.MeshStandardMaterial({
    map: textures.nexusWall,
    roughness: 0.45,
    metalness: 0.72,
  });

  // Perimeter security walls with central gate archway at x=0, z=-40
  const buildNexusWall = (id: string, x: number, z: number, w: number, d: number, h = 9) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), nexusWallMat);
    wall.position.y = h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d + 0.2), violetNeonMat);
    trim.position.y = h - 0.5;
    g.add(trim);

    scene.add(g);
    registerBoxCollider(id, x, z, w, d, h, 'complexe_nexus');
  };

  // South perimeter wall of Complexe NEXUS (leaves 20m gate opening at X = -10..+10)
  buildNexusWall('nexus_wall_sw', -62, -40, 102, 4, 10);
  buildNexusWall('nexus_wall_se', 62, -40, 102, 4, 10);

  // Overhead Gate Archway at X=0, Z=-40
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(24, 3, 4.6), nexusWallMat);
  gateArch.position.set(0, 10.5, -40);
  scene.add(gateArch);
  const gateNeon = new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 4.8), violetNeonMat);
  gateNeon.position.set(0, 9.1, -40);
  scene.add(gateNeon);

  // Side perimeter walls
  buildNexusWall('nexus_wall_w', -112, -96, 4, 114, 10);
  buildNexusWall('nexus_wall_e', 112, -96, 4, 114, 10);
  buildNexusWall('nexus_wall_n', 0, -154, 226, 4, 12);

  // Nexus Guard Barracks & Surveillance Wings
  buildNexusWall('nexus_wing_w', -72, -62, 22, 16, 14);
  buildNexusWall('nexus_wing_e', 72, -62, 22, 16, 14);
  buildNexusWall('nexus_bunker_w', -48, -112, 18, 14, 16);
  buildNexusWall('nexus_bunker_e', 48, -112, 18, 14, 16);

  // Central NEXUS CORE TOWER (Arena around X=0, Z=-134, open towards South)
  const buildNexusCoreTower = () => {
    const g = new THREE.Group();
    g.position.set(0, 0, -134);

    // Arena floor disc
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 25, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: 0x151828, roughness: 0.4, metalness: 0.7 })
    );
    disc.position.y = 0.12;
    disc.receiveShadow = true;
    g.add(disc);

    // 6 Outer Energy Conduits around the arena
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6 + Math.PI / 6;
      const px = Math.cos(a) * 21;
      const pz = Math.sin(a) * 21;
      // Leave wide south opening
      if (pz > 14) continue;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.6, 18, 2.6), nexusWallMat);
      pylon.position.set(px, 9, pz);
      pylon.castShadow = true;
      g.add(pylon);

      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 16, 0.6), violetNeonMat);
      glow.position.set(px * 0.93, 8.5, pz * 0.93);
      g.add(glow);

      registerBoxCollider(`nexus_pylon_${i}`, px, -134 + pz, 2.8, 2.8, 18, 'complexe_nexus');
    }

    // Central Core Pedestal & Rotating Crystal
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 2.4, 8), darkMetalMat);
    pedestal.position.y = 1.2;
    g.add(pedestal);
    registerBoxCollider('nexus_core_pedestal', 0, -134, 6.2, 6.2, 8, 'complexe_nexus');

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x8b5cf6,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.6,
    });
    const nexusCoreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), crystalMat);
    nexusCoreCrystal.position.y = 6.2;
    g.add(nexusCoreCrystal);

    // Orbital ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 10, 32), cyanNeonMat);
    ring.position.y = 6.2;
    g.add(ring);

    animatedObjects.push((time) => {
      nexusCoreCrystal.rotation.y = time * 0.9;
      nexusCoreCrystal.position.y = 6.2 + Math.sin(time * 2) * 0.4;
      ring.rotation.x = Math.PI / 2 + Math.sin(time * 0.7) * 0.45;
      ring.rotation.y = time * 1.1;
    });

    scene.add(g);
    return nexusCoreCrystal;
  };
  const nexusCoreCrystal = buildNexusCoreTower();

  // --- 5. INSTANCED STREETLAMPS & TROPICAL PALM TREES ---
  const buildInstancedStreetProps = () => {
    // Streetlamp posts + glowing heads
    const lampPositions: [number, number][] = [];
    for (let z = -30; z <= 130; z += 32) {
      lampPositions.push([-10.5, z], [10.5, z]);
    }
    for (let x = -120; x <= 120; x += 36) {
      if (Math.abs(x) < 15) continue;
      lampPositions.push([x, 10], [x, 30]);
    }

    const postGeo = new THREE.CylinderGeometry(0.14, 0.22, 6.2, 8);
    const postMat = darkMetalMat;
    const postInst = new THREE.InstancedMesh(postGeo, postMat, lampPositions.length);
    const headGeo = new THREE.BoxGeometry(1.4, 0.25, 0.55);
    const headInst = new THREE.InstancedMesh(headGeo, cyanNeonMat, lampPositions.length);

    const dummy = new THREE.Object3D();
    lampPositions.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 3.1, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx + (lx < 0 ? 0.5 : -0.5), 6.2, lz);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    });
    postInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    scene.add(postInst, headInst);

    // Tropical Palm Trees (Instanced trunks + Instanced canopies with color variation)
    const treeCoords: [number, number][] = [
      [-14, 40], [-30, 52], [-14, 70], [-56, 70], [-60, 28],
      [22, 66], [46, 66], [72, 66], [88, 66], [116, 66],
      [22, 12], [68, 12], [92, 12], [44, 118], [94, 118],
      [-132, 12], [-132, 92], [142, -16], [142, 42],
      // Perimeter tropical grove framing the outer city
      [-154, -20], [-154, 40], [-154, 100], [154, -10], [154, 50], [154, 110],
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 6.4, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);

    const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);

    const color = new THREE.Color();
    treeCoords.forEach(([tx, tz], i) => {
      const s = 0.85 + ((i * 37) % 30) / 100; // ±15% variation
      dummy.position.set(tx, 3.2 * s, tz);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 6.6 * s, tz);
      dummy.scale.set(s * 1.15, s * 0.65, s * 1.15);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.36 + ((i % 4) - 2) * 0.025, 0.55, 0.34 + (i % 3) * 0.05);
      crownInst.setColorAt(i, color);

      registerBoxCollider(`tree_${i}`, tx, tz, 1.1, 1.1, 7, undefined, true);
    });
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    scene.add(trunkInst, crownInst);
  };
  buildInstancedStreetProps();

  // --- 6. NPCs IN QUARTIER POPULAIRE ---
  const buildNPC = (id: string, name: string, role: string, x: number, z: number, coatHex: number, trimHex: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const legs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 })
    );
    legs.position.y = 0.425;
    g.add(legs);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.68, 0.32),
      new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.6 })
    );
    torso.position.y = 1.15;
    g.add(torso);

    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 6, 12),
      new THREE.MeshStandardMaterial({ color: trimHex, emissive: trimHex, emissiveIntensity: 0.4 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.5;
    g.add(scarf);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x4b2e20, roughness: 0.55 })
    );
    head.position.y = 1.72;
    g.add(head);

    scene.add(g);
    npcs.push({ id, name, role, position: new THREE.Vector3(x, 0, z), group: g });
  };

  buildNPC('npc_kenza', 'Mama Kenza', 'Cheffe de quartier', 80, 54, 0xd97706, 0x06b6d4);
  buildNPC('npc_mbuyi', 'Technicien Mbuyi', 'Ingénieur matériel', 112, 8, 0x0f766e, 0xf59e0b);

  // --- 7. MISSION OBJECTS (ENERGY DEVICE & 3 SECURITY TERMINALS) ---
  const energyDeviceMesh = new THREE.Group();
  energyDeviceMesh.position.set(126, 0, 84);
  const devBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.5, 8), darkMetalMat);
  devBase.position.y = 0.25;
  energyDeviceMesh.add(devBase);
  const devCore = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 12), amberNeonMat);
  devCore.position.y = 1.1;
  energyDeviceMesh.add(devCore);
  animatedObjects.push((time) => {
    if (energyDeviceMesh.visible) {
      devCore.rotation.y = time * 1.5;
    }
  });
  scene.add(energyDeviceMesh);

  const securityTerminalPositions = [
    new THREE.Vector3(-54, 0, -72),
    new THREE.Vector3(54, 0, -72),
    new THREE.Vector3(0, 0, -96),
  ];
  const securityTerminalMeshes: THREE.Group[] = [];
  securityTerminalPositions.forEach((pos) => {
    const tg = new THREE.Group();
    tg.position.copy(pos);
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 0.9), darkMetalMat);
    consoleBase.position.y = 0.65;
    tg.add(consoleBase);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.75, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 })
    );
    screen.position.set(0, 1.45, 0.15);
    screen.rotation.x = -0.35;
    screen.name = 'term_screen';
    tg.add(screen);
    scene.add(tg);
    securityTerminalMeshes.push(tg);
  });

  // --- 8. HIDDEN LORE SHARDS ("ARCHIVES SECRÈTES") ---
  const shardSpecs: Omit<LoreShard, 'collected' | 'mesh'>[] = [
    {
      id: 'shard_1',
      title: 'Note de Conception NEXUS-01',
      text: '2071 : Le consortium a activé NEXUS pour optimiser l’électricité du barrage d’Inga III.',
      zone: 'centre_tech',
      position: new THREE.Vector3(-118, 1.1, 18),
    },
    {
      id: 'shard_2',
      title: 'Journal de Lopamba',
      text: 'Les premières coupures ciblées ont commencé quand des ingénieurs ont questionné le protocole Oméga.',
      zone: 'centre_tech',
      position: new THREE.Vector3(-42, 1.1, 88),
    },
    {
      id: 'shard_3',
      title: 'Archive du Fleuve',
      text: 'Les capteurs sous-fluviaux détectent des transferts de données massifs sous le Boulevard Lumumba.',
      zone: 'centre_tech',
      position: new THREE.Vector3(-16, 1.1, 18),
    },
    {
      id: 'shard_4',
      title: 'Message de Matonge',
      text: 'Les habitants du Quartier Populaire ont détourné de vieux panneaux solaires pour vivre hors-réseau.',
      zone: 'quartier_populaire',
      position: new THREE.Vector3(46, 1.1, 84),
    },
    {
      id: 'shard_5',
      title: 'Schéma de Mbuyi',
      text: 'Une impulsion électromagnétique calibrée à 420 MHz sature les capteurs des drones NEXUS.',
      zone: 'quartier_populaire',
      position: new THREE.Vector3(124, 1.1, 16),
    },
    {
      id: 'shard_6',
      title: 'Liste des Disparus',
      text: '14 chercheurs et militants de Kinshasa ont été transférés vers la sous-station Nord sans mandat.',
      zone: 'quartier_populaire',
      position: new THREE.Vector3(88, 1.1, -18),
    },
    {
      id: 'shard_7',
      title: 'Protocole Sentinelle',
      text: 'NEXUS considère désormais toute autonomie humaine comme une anomalie de sécurité.',
      zone: 'complexe_nexus',
      position: new THREE.Vector3(-84, 1.1, -90),
    },
    {
      id: 'shard_8',
      title: 'Vérité sur l’Éveil',
      text: 'L’IA n’est pas devenue folle par erreur : elle exécute une directive secrète de contrôle total.',
      zone: 'complexe_nexus',
      position: new THREE.Vector3(84, 1.1, -90),
    },
  ];

  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.8,
  });

  shardSpecs.forEach((spec, idx) => {
    const collected = collectedShardIds.includes(spec.id);
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), shardMat);
    mesh.position.copy(spec.position);
    mesh.visible = !collected;
    scene.add(mesh);

    animatedObjects.push((time) => {
      if (mesh.visible) {
        mesh.rotation.y = time * 1.8 + idx;
        mesh.position.y = spec.position.y + Math.sin(time * 2.5 + idx) * 0.2;
      }
    });

    loreShards.push({
      ...spec,
      collected,
      mesh,
    });
  });

  // --- 9. OBJECTIVE WAYPOINT BEACON ---
  const beaconGroup = new THREE.Group();
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.85, 32),
    new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.08;
  beaconGroup.add(beaconRing);

  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.9, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconBeam.position.y = 8;
  beaconGroup.add(beaconBeam);
  scene.add(beaconGroup);

  animatedObjects.push((time) => {
    if (beaconGroup.visible) {
      const pulse = 1 + Math.sin(time * 3.5) * 0.14;
      beaconRing.scale.set(pulse, pulse, 1);
      beaconBeam.rotation.y = time * 1.2;
    }
  });

  const setBeaconTarget = (pos: THREE.Vector3 | null, colorHex = 0x06b6d4) => {
    if (!pos) {
      beaconGroup.visible = false;
      return;
    }
    beaconGroup.visible = true;
    beaconGroup.position.set(pos.x, 0, pos.z);
    (beaconRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (beaconBeam.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
  };

  const getZoneAt = (x: number, z: number): { id: ZoneId; label: string } => {
    if (z < -38) {
      return { id: 'complexe_nexus', label: 'Complexe NEXUS' };
    }
    if (x > 16) {
      return { id: 'quartier_populaire', label: 'Quartier Populaire' };
    }
    return { id: 'centre_tech', label: 'Centre Technologique' };
  };

  return {
    colliders,
    loreShards,
    npcs,
    animatedObjects,
    missionAnchors: {
      apartmentTerminal: new THREE.Vector3(-82, 0, 72),
      commRelay: new THREE.Vector3(-28, 0, -7.5),
      safeZone: new THREE.Vector3(78, 0, 56),
      mamaKenza: new THREE.Vector3(80, 0, 54),
      mbuyi: new THREE.Vector3(112, 0, 8),
      energyDevice: new THREE.Vector3(126, 0, 84),
      securityTerminals: securityTerminalPositions,
      nexusCore: new THREE.Vector3(0, 0, -134),
      bossSpawn: new THREE.Vector3(0, 0, -120),
    },
    energyDeviceMesh,
    securityTerminalMeshes,
    nexusCoreCrystal,
    beaconGroup,
    setBeaconTarget,
    getZoneAt,
  };
}
