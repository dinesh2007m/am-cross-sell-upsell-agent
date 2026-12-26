import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Generates a procedural glossy purple-magenta vertical gradient texture with
 * subtle metallic banding so the rocket body mirrors studio light cleanly.
 */
function createRocketBodyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Vertical gradient from magenta-pink nose cone to deep royal purple tail
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#f034b6');
  grad.addColorStop(0.18, '#c820df');
  grad.addColorStop(0.45, '#8f18dc');
  grad.addColorStop(0.75, '#6b14be');
  grad.addColorStop(1.0, '#4a0d8d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Crisp subtle panel seam rings
  ctx.fillStyle = 'rgba(40, 6, 72, 0.34)';
  ctx.fillRect(0, 148, 256, 5);
  ctx.fillRect(0, 344, 256, 5);

  ctx.fillStyle = 'rgba(255, 210, 252, 0.25)';
  ctx.fillRect(0, 153, 256, 2);
  ctx.fillRect(0, 349, 256, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a lightweight procedural studio environment map using PMREMGenerator
 * so metallic/clearcoat materials catch crisp softbox reflections with zero
 * external HDR downloads.
 */
function createStudioEnvironment(renderer, isDark) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x1a1033 : 0xf4effd);

  // Overhead white softbox strip
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  );
  topBox.position.set(0, 9, 2);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Key left softbox strip (creates the crisp glossy white streak on the rocket)
  const keyBox = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff5ff, side: THREE.DoubleSide }),
  );
  keyBox.position.set(-8, 3, 5);
  keyBox.lookAt(0, 0, 0);
  envScene.add(keyBox);

  // Pink-magenta rim reflector
  const pinkBox = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 10),
    new THREE.MeshBasicMaterial({ color: 0xff62c8, side: THREE.DoubleSide }),
  );
  pinkBox.position.set(8, -2, -2);
  pinkBox.lookAt(0, 0, 0);
  envScene.add(pinkBox);

  // Soft violet back-left reflector
  const violetBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({ color: 0x9b6cff, side: THREE.DoubleSide }),
  );
  violetBox.position.set(-5, -5, -7);
  violetBox.lookAt(0, 0, 0);
  envScene.add(violetBox);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT;
}

/**
 * Builds a fluffy stylized 3D cloud cluster out of overlapping matte spheres.
 */
function createCloudCluster(scale = 1, colorHex = 0xfefeff, opacity = 1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.94,
    metalness: 0.0,
    transparent: opacity < 1,
    opacity,
  });

  const puffs = [
    [0, 0, 0, 0.62],
    [-0.55, -0.06, 0.08, 0.48],
    [0.54, -0.08, 0.05, 0.5],
    [-0.25, 0.28, -0.06, 0.44],
    [0.24, 0.24, 0.08, 0.46],
    [-0.92, -0.2, -0.04, 0.34],
    [0.95, -0.22, -0.02, 0.36],
    [0.02, -0.22, 0.28, 0.38],
  ];

  const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
  for (const [x, y, z, r] of puffs) {
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(r, r * 0.88, r * 0.9);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  group.scale.setScalar(scale);
  return { group, material: mat, geometry: sphereGeo };
}

/**
 * Builds a single curved glossy rocket tail fin via extruded bezier shape.
 */
function createRocketFin(material) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.35);
  shape.quadraticCurveTo(0.45, 0.08, 0.82, -0.58);
  shape.quadraticCurveTo(0.88, -0.78, 0.72, -0.84);
  shape.quadraticCurveTo(0.44, -0.62, 0.14, -0.44);
  shape.lineTo(0, -0.44);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.026,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0325);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the glossy purple rocket with riveted seam rings, 3 curved fins,
 * metallic exhaust nozzle, and multi-layered animated pink/purple flame cones.
 */
function createRocket() {
  const rocketGroup = new THREE.Group();

  const bodyTexture = createRocketBodyTexture();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: bodyTexture,
    color: 0xffffff,
    metalness: 0.62,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
  });

  const finMat = new THREE.MeshPhysicalMaterial({
    color: 0xa21caf,
    metalness: 0.58,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b0f5c,
    metalness: 0.85,
    roughness: 0.25,
  });

  const rivetMat = new THREE.MeshStandardMaterial({
    color: 0x2a0845,
    metalness: 0.88,
    roughness: 0.22,
  });

  // Fusiform rocket body profile (nose at +Y = 2.05, nozzle collar at -Y = -1.35)
  const pts = [
    new THREE.Vector2(0.001, 2.15),
    new THREE.Vector2(0.11, 2.02),
    new THREE.Vector2(0.28, 1.72),
    new THREE.Vector2(0.46, 1.32),
    new THREE.Vector2(0.61, 0.86),
    new THREE.Vector2(0.71, 0.36),
    new THREE.Vector2(0.74, -0.1),
    new THREE.Vector2(0.7, -0.56),
    new THREE.Vector2(0.6, -0.96),
    new THREE.Vector2(0.46, -1.26),
    new THREE.Vector2(0.38, -1.36),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 48);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  rocketGroup.add(bodyMesh);

  // Subtle decorative collar bands + 3D rivets
  const ringConfigs = [
    { y: 0.72, radius: 0.642, rivetCount: 14 },
    { y: -0.66, radius: 0.678, rivetCount: 14 },
  ];
  const rivetGeo = new THREE.SphereGeometry(0.026, 10, 8);
  for (const cfg of ringConfigs) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.radius, 0.018, 10, 48),
      trimMat,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = cfg.y;
    rocketGroup.add(band);

    for (let i = 0; i < cfg.rivetCount; i += 1) {
      const a = (i / cfg.rivetCount) * Math.PI * 2;
      const rivet = new THREE.Mesh(rivetGeo, rivetMat);
      rivet.position.set(
        Math.cos(a) * (cfg.radius + 0.008),
        cfg.y + 0.055,
        Math.sin(a) * (cfg.radius + 0.008),
      );
      rocketGroup.add(rivet);
    }
  }

  // Three curved glossy tail fins spaced 120° around the rear fuselage
  const finAngles = [0.22, 0.22 + (Math.PI * 2) / 3, 0.22 + (Math.PI * 4) / 3];
  for (const angle of finAngles) {
    const finPivot = new THREE.Group();
    finPivot.rotation.y = angle;
    const fin = createRocketFin(finMat);
    fin.position.set(0.55, -0.76, 0);
    finPivot.add(fin);
    rocketGroup.add(finPivot);
  }

  // Tapered metallic exhaust nozzle
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.48, 0.34, 36, 1, false),
    trimMat,
  );
  nozzle.position.y = -1.46;
  nozzle.castShadow = true;
  rocketGroup.add(nozzle);

  const nozzleRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.032, 12, 36),
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xc026d3,
      emissiveIntensity: 0.75,
      metalness: 0.4,
      roughness: 0.3,
    }),
  );
  nozzleRim.rotation.x = Math.PI / 2;
  nozzleRim.position.y = -1.61;
  rocketGroup.add(nozzleRim);

  // Inner glowing exhaust ring
  const glowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd1f4 }),
  );
  glowDisc.rotation.x = Math.PI / 2;
  glowDisc.position.y = -1.62;
  rocketGroup.add(glowDisc);

  // Layered animated flame cones
  const flameGroup = new THREE.Group();
  flameGroup.position.y = -1.62;

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.32, 24),
    outerFlameMat,
  );
  outerFlame.rotation.x = Math.PI;
  outerFlame.position.y = -0.62;
  flameGroup.add(outerFlame);

  const midFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff5bbd,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const midFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.96, 20),
    midFlameMat,
  );
  midFlame.rotation.x = Math.PI;
  midFlame.position.y = -0.45;
  flameGroup.add(midFlame);

  const coreFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.56, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfff5fb,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  coreFlame.rotation.x = Math.PI;
  coreFlame.position.y = -0.26;
  flameGroup.add(coreFlame);

  rocketGroup.add(flameGroup);

  return {
    rocketGroup,
    flameGroup,
    outerFlame,
    midFlame,
    coreFlame,
    bodyTexture,
  };
}

/**
 * Builds the stylized 3D businessman riding astride the rocket in a navy-purple
 * suit, white shirt, magenta tie, glossy dress shoes, and swinging briefcase.
 */
function createBusinessman() {
  const rider = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x2b1b54,
    roughness: 0.62,
    metalness: 0.08,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: 0x211442,
    roughness: 0.55,
    metalness: 0.1,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8f7fc,
    roughness: 0.5,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0xc81e6b,
    roughness: 0.42,
    metalness: 0.12,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf2baa0,
    roughness: 0.52,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2d1a2e,
    roughness: 0.46,
    metalness: 0.12,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c342f,
    roughness: 0.24,
    metalness: 0.15,
    clearcoat: 0.8,
  });
  const caseMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfa3a0,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xead09e,
    roughness: 0.26,
    metalness: 0.82,
  });

  // Hips / pelvis seated cleanly on top of the rocket spine
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), suitMat);
  pelvis.scale.set(1.02, 0.82, 0.96);
  pelvis.position.set(0, 0.08, 0);
  pelvis.castShadow = true;
  rider.add(pelvis);

  // Near leg (camera side) straddling clearly outside the glossy rocket fuselage
  const nearLegGroup = new THREE.Group();
  nearLegGroup.position.set(-0.04, 0.04, 0.28);
  const nearThigh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.145, 0.42, 10, 16),
    suitMat,
  );
  nearThigh.rotation.set(0.55, 0, 0.62);
  nearThigh.position.set(-0.18, -0.14, 0.22);
  nearThigh.castShadow = true;
  nearLegGroup.add(nearThigh);

  const nearShin = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.122, 0.46, 10, 16),
    suitMat,
  );
  nearShin.rotation.set(0.12, 0, -0.25);
  nearShin.position.set(-0.32, -0.52, 0.42);
  nearShin.castShadow = true;
  nearLegGroup.add(nearShin);

  const nearShoe = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), shoeMat);
  nearShoe.scale.set(1.5, 0.66, 0.78);
  nearShoe.position.set(-0.42, -0.84, 0.44);
  nearShoe.castShadow = true;
  nearLegGroup.add(nearShoe);
  rider.add(nearLegGroup);

  // Far leg tucked over opposite side of rocket
  const farLegGroup = new THREE.Group();
  farLegGroup.position.set(0.06, -0.02, -0.24);
  const farThigh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.36, 10, 14),
    suitMat,
  );
  farThigh.rotation.set(-0.32, 0, 0.66);
  farThigh.position.set(-0.16, -0.14, -0.12);
  farLegGroup.add(farThigh);
  rider.add(farLegGroup);

  // Tailored upper torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.16, 0);

  const jacket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.27, 0.92, 24),
    suitMat,
  );
  jacket.scale.set(0.84, 1.0, 1.08);
  jacket.position.y = 0.46;
  jacket.castShadow = true;
  torso.add(jacket);

  // Rounded shoulders cap
  const shoulders = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.17, 0.46, 10, 16),
    suitMat,
  );
  shoulders.rotation.x = Math.PI / 2;
  shoulders.position.set(0, 0.85, 0);
  shoulders.castShadow = true;
  torso.add(shoulders);

  // Crisp white shirt V-front
  const shirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.08, 0.46, 16),
    shirtMat,
  );
  shirt.position.set(-0.22, 0.72, 0);
  shirt.rotation.z = 0.12;
  torso.add(shirt);

  // Suit lapels
  const lapelLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.11), lapelMat);
  lapelLeft.position.set(-0.24, 0.72, 0.14);
  lapelLeft.rotation.set(-0.22, 0.25, 0.14);
  torso.add(lapelLeft);

  const lapelRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.11), lapelMat);
  lapelRight.position.set(-0.24, 0.72, -0.14);
  lapelRight.rotation.set(0.22, -0.25, 0.14);
  torso.add(lapelRight);

  // Vibrant magenta-crimson necktie
  const tie = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.42, 4), tieMat);
  tie.rotation.x = Math.PI;
  tie.rotation.z = -0.08;
  tie.scale.set(0.45, 1, 1);
  tie.position.set(-0.31, 0.65, 0);
  torso.add(tie);

  const tieKnot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), tieMat);
  tieKnot.position.set(-0.29, 0.86, 0);
  torso.add(tieKnot);

  // Left arm (camera side) holding the leather briefcase
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.02, 0.84, 0.36);

  const leftUpperArm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.38, 10, 14),
    suitMat,
  );
  leftUpperArm.rotation.set(0.35, 0, -0.18);
  leftUpperArm.position.set(-0.05, -0.22, 0.1);
  leftUpperArm.castShadow = true;
  leftArmPivot.add(leftUpperArm);

  const leftForearm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.095, 0.32, 10, 14),
    suitMat,
  );
  leftForearm.rotation.set(0.1, 0, 0.52);
  leftForearm.position.set(-0.18, -0.48, 0.18);
  leftForearm.castShadow = true;
  leftArmPivot.add(leftForearm);

  const leftCuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12),
    shirtMat,
  );
  leftCuff.rotation.z = 0.52;
  leftCuff.position.set(-0.29, -0.58, 0.19);
  leftArmPivot.add(leftCuff);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), skinMat);
  leftHand.position.set(-0.34, -0.64, 0.2);
  leftArmPivot.add(leftHand);

  // Leather Briefcase swinging gently from left hand
  const briefcasePivot = new THREE.Group();
  briefcasePivot.position.set(-0.34, -0.64, 0.2);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.026, 10, 20, Math.PI),
    caseMat,
  );
  handle.position.set(0, -0.06, 0);
  handle.rotation.y = Math.PI / 2;
  briefcasePivot.add(handle);

  const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.68), caseMat);
  caseBody.position.set(0, -0.34, 0);
  caseBody.castShadow = true;
  caseBody.receiveShadow = true;
  briefcasePivot.add(caseBody);

  // Soft rounded briefcase flap & metallic clasps
  const caseFlap = new THREE.Mesh(new THREE.BoxGeometry(0.256, 0.22, 0.69), caseMat);
  caseFlap.position.set(0, -0.2, 0);
  briefcasePivot.add(caseFlap);

  for (const cz of [-0.18, 0.18]) {
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.07), goldMat);
    clasp.position.set(0.128, -0.28, cz);
    briefcasePivot.add(clasp);
    const claspBack = clasp.clone();
    claspBack.position.x = -0.128;
    briefcasePivot.add(claspBack);
  }

  briefcasePivot.rotation.z = -0.18;
  briefcasePivot.rotation.y = 0.22;
  leftArmPivot.add(briefcasePivot);
  torso.add(leftArmPivot);

  // Right arm (forward) reaching down confidently to hold the rocket spine
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.06, 0.84, -0.34);

  const rightUpperArm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.42, 10, 14),
    suitMat,
  );
  rightUpperArm.rotation.set(-0.22, 0, 0.62);
  rightUpperArm.position.set(-0.22, -0.16, -0.06);
  rightUpperArm.castShadow = true;
  rightArmPivot.add(rightUpperArm);

  const rightForearm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.095, 0.36, 10, 14),
    suitMat,
  );
  rightForearm.rotation.set(-0.08, 0, 0.96);
  rightForearm.position.set(-0.48, -0.38, -0.08);
  rightForearm.castShadow = true;
  rightArmPivot.add(rightForearm);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), skinMat);
  rightHand.position.set(-0.66, -0.5, -0.08);
  rightArmPivot.add(rightHand);
  torso.add(rightArmPivot);

  // Neck + Expressive Stylized Head
  const headGroup = new THREE.Group();
  headGroup.position.set(-0.02, 0.98, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 16), skinMat);
  neck.position.y = 0.08;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 24), skinMat);
  head.scale.set(0.95, 1.08, 0.92);
  head.position.set(-0.02, 0.36, 0);
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  const earLeft = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
  earLeft.position.set(0.03, 0.34, 0.29);
  earLeft.scale.set(0.65, 1.05, 0.55);
  headGroup.add(earLeft);

  const earRight = earLeft.clone();
  earRight.position.z = -0.29;
  headGroup.add(earRight);

  // Subtle nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
  nose.position.set(-0.32, 0.35, 0);
  nose.scale.set(1.25, 0.95, 0.85);
  headGroup.add(nose);

  // Eyes + specular catchlights + brows
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e1326, roughness: 0.2 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), eyeMat);
    eye.position.set(-0.285, 0.4, side * 0.105);
    headGroup.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), glintMat);
    glint.position.set(-0.312, 0.412, side * 0.114);
    headGroup.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.092), hairMat);
    brow.position.set(-0.285, 0.465, side * 0.105);
    brow.rotation.x = side * -0.14;
    headGroup.add(brow);
  }

  // Friendly confident smile arc
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.078, 0.016, 8, 16, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  smile.position.set(-0.28, 0.275, 0);
  smile.rotation.y = -Math.PI / 2;
  smile.rotation.z = Math.PI + 0.22;
  headGroup.add(smile);

  // Stylized swept-back dark hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.335, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.set(0.02, 0.41, 0);
  hairCap.rotation.z = -0.34;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const hairQuiff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), hairMat);
  hairQuiff.position.set(-0.14, 0.64, 0.02);
  hairQuiff.scale.set(1.25, 0.72, 1.15);
  hairQuiff.rotation.z = 0.28;
  headGroup.add(hairQuiff);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), hairMat);
  hairBack.position.set(0.2, 0.38, 0);
  hairBack.scale.set(0.86, 1.05, 1.05);
  headGroup.add(hairBack);

  torso.add(headGroup);
  rider.add(torso);

  return { rider, torso, headGroup, briefcasePivot, leftArmPivot };
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeInCubic(x) {
  return x * x * x;
}

/**
 * Reusable Three.js 3D animated scene depicting the glossy purple rocket,
 * stylized businessman carrying a briefcase, layered fluffy white parallax
 * clouds, animated pink/purple exhaust flame, glowing particles, and billowing
 * white smoke trail — inspired by the reference video's motion & framing.
 */
export function RocketScene({ isDark = false, className = '' }) {
  const containerRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const isDarkRef = useRef(isDark);
  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 0.1, 11.4);

    let envRT = createStudioEnvironment(renderer, isDarkRef.current);
    scene.environment = envRT.texture;

    // Balanced studio lighting rig for sculpted glossy 3D look
    const hemiLight = new THREE.HemisphereLight(
      isDarkRef.current ? 0xc4b5fd : 0xffffff,
      isDarkRef.current ? 0x2e1065 : 0xe9dff7,
      isDarkRef.current ? 1.15 : 1.3,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ff, isDarkRef.current ? 1.85 : 2.1);
    keyLight.position.set(-5.5, 7.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 4;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf472b6, isDarkRef.current ? 1.6 : 1.15);
    rimLight.position.set(6.5, -3.5, 2.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.95);
    fillLight.position.set(5.5, 4.5, 6.5);
    scene.add(fillLight);

    // Master assembly that travels along the entrance / cruise / exit loop
    const heroRig = new THREE.Group();
    scene.add(heroRig);

    const { rocketGroup, flameGroup, outerFlame, midFlame, coreFlame, bodyTexture } =
      createRocket();
    rocketGroup.rotation.z = 0.84; // Angled upward toward top-left
    rocketGroup.rotation.y = 0.26; // Subtle flattering 3/4 depth view
    rocketGroup.rotation.x = 0.06;
    rocketGroup.scale.setScalar(1.04);
    heroRig.add(rocketGroup);

    // Mount stylized businessman cleanly ON TOP of the rocket spine, facing viewer in 3/4 view
    const { rider, torso, headGroup, briefcasePivot } = createBusinessman();
    rider.position.set(0.68, -0.02, 0.04);
    rider.rotation.z = -0.62; // Counter-rotate so businessman sits naturally upright
    rider.rotation.y = 0.56;  // Positive Y rotates -X face TOWARD camera (+Z) for friendly 3/4 pose
    rider.scale.setScalar(0.95);
    rocketGroup.add(rider);

    // Ambient layered 3D parallax clouds drifting around the scene
    const ambientClouds = [
      { x: 2.8, y: 2.1, z: -2.6, scale: 0.72, speed: 0.34, color: 0xf6f4fb },
      { x: 3.1, y: -1.9, z: 1.4, scale: 0.92, speed: 0.68, color: 0xffffff },
      { x: -1.6, y: -2.45, z: -1.4, scale: 0.68, speed: 0.45, color: 0xf7f5fc },
      { x: 1.6, y: 0.15, z: -3.2, scale: 0.62, speed: 0.26, color: 0xf2eef9 },
      { x: 0.35, y: 2.75, z: -3.6, scale: 0.52, speed: 0.22, color: 0xf5f2fa },
    ].map((cfg) => {
      const c = createCloudCluster(cfg.scale, cfg.color);
      c.group.position.set(cfg.x, cfg.y, cfg.z);
      scene.add(c.group);
      return { ...cfg, ...c };
    });

    // Billowing volumetric white smoke puffs erupting behind the nozzle
    const smokeGeo = new THREE.SphereGeometry(1, 16, 14);
    const smokePuffs = Array.from({ length: 18 }, (_, i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      scene.add(mesh);
      return {
        mesh,
        mat,
        phase: i / 18,
        driftY: (Math.random() - 0.5) * 0.48,
        driftX: (Math.random() - 0.5) * 0.34,
        driftZ: (Math.random() - 0.5) * 0.42,
        baseRadius: 0.24 + Math.random() * 0.16,
      };
    });

    // Glowing pink/purple spark particles streaking from exhaust
    const sparkCount = 32;
    const sparkPositions = new Float32Array(sparkCount * 3);
    const sparkSeeds = Array.from({ length: sparkCount }, () => ({
      phase: Math.random(),
      spreadX: (Math.random() - 0.5) * 0.45,
      spreadY: (Math.random() - 0.5) * 0.45,
      spreadZ: (Math.random() - 0.5) * 0.45,
      speed: 0.9 + Math.random() * 0.7,
    }));
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xf472b6,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkPoints);

    // Exhaust world origin helper vector
    const nozzleLocalPos = new THREE.Vector3(0, -1.78, 0);
    const nozzleWorldPos = new THREE.Vector3();
    const tailDir = new THREE.Vector3(0.75, -0.66, 0).normalize();

    // Dynamic frustum bounds computed on every resize so the rocket ALWAYS enters
    // completely from outside the right edge and exits completely past the left edge.
    const viewBounds = { halfW: 5.5, halfH: 3.4 };

    const resize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Frame the hero comfortably inside dedicated stage heights (desktop / tablet / mobile)
      camera.position.z = w < 480 ? 12.2 : w < 720 ? 10.6 : 9.6;
      camera.updateProjectionMatrix();
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      viewBounds.halfH = halfH;
      viewBounds.halfW = halfH * camera.aspect;
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(container);

    // Gentle cursor parallax offset on desktop
    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
    const isFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const onPointerMove = (e) => {
      pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.22;
      pointer.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.16;
    };
    if (isFinePointer && !prefersReducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    /**
     * Exact 5-phase seamless repeating cycle (8.4s total):
     *   Phase 1 (0.00s – 1.50s): RIGHT ENTRY   — starts completely off-screen right, glides in
     *   Phase 2 (1.50s – 5.10s): MAIN TRAVEL   — travels smoothly right-to-left across stage
     *   Phase 3 (5.10s – 6.80s): LEFT EXIT     — leaves completely past left boundary
     *   Phase 4 (6.80s – 8.40s): EMPTY PAUSE   — animation area kept completely clear
     *   Phase 5 (8.40s -> 0s):   RE-ENTRY      — smoothly re-enters from right edge again
     */
    const ENTRANCE_END = 1.5;
    const TRAVEL_END = 5.1;
    const EXIT_END = 6.8;
    const CYCLE_SECONDS = 8.4;

    let rafId = null;
    let hidden = document.hidden;
    let prevDark = isDarkRef.current;
    const startTime = performance.now();

    const updateScene = (elapsed) => {
      // Smoothly update lighting & studio reflections when theme changes
      if (prevDark !== isDarkRef.current) {
        prevDark = isDarkRef.current;
        envRT.dispose();
        envRT = createStudioEnvironment(renderer, prevDark);
        scene.environment = envRT.texture;
        hemiLight.color.setHex(prevDark ? 0xc4b5fd : 0xffffff);
        hemiLight.groundColor.setHex(prevDark ? 0x2e1065 : 0xe9dff7);
        hemiLight.intensity = prevDark ? 1.15 : 1.3;
        keyLight.intensity = prevDark ? 1.85 : 2.1;
        rimLight.intensity = prevDark ? 1.6 : 1.15;
        for (const c of ambientClouds) {
          c.material.color.setHex(prevDark ? 0xe7defa : c.color);
        }
      }

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      const { halfW, halfH } = viewBounds;
      const rightOffscreenX = halfW + 4.8;
      const leftOffscreenX = -(halfW + 7.2); // Clears rocket nose, rider, fins, and smoke trail
      const travelStartX = Math.min(halfW * 0.28, 1.35);
      const travelEndX = -Math.min(halfW * 0.28, 1.35);

      const cycleTime = prefersReducedMotion ? 3.3 : elapsed % CYCLE_SECONDS;

      let posX = 0;
      let posY = -0.15;
      let extraPitch = 0;
      let isVisible = true;
      let smokeFadeMultiplier = 1.0;

      if (cycleTime < ENTRANCE_END) {
        // Phase 1 – Entrance from completely outside right edge
        const p = easeOutCubic(cycleTime / ENTRANCE_END);
        posX = THREE.MathUtils.lerp(rightOffscreenX, travelStartX, p);
        posY = THREE.MathUtils.lerp(-halfH * 0.42 - 0.8, -0.22, p);
        extraPitch = (1 - p) * 0.06;
        smokeFadeMultiplier = THREE.MathUtils.smoothstep(p, 0.08, 0.55);
      } else if (cycleTime < TRAVEL_END) {
        // Phase 2 – Main appearance travelling smoothly right-to-left across the stage
        const p = (cycleTime - ENTRANCE_END) / (TRAVEL_END - ENTRANCE_END);
        posX = THREE.MathUtils.lerp(travelStartX, travelEndX, p);
        posY = THREE.MathUtils.lerp(-0.22, 0.16, p) + Math.sin(p * Math.PI * 2) * 0.08;
        extraPitch = Math.sin(elapsed * 1.45) * 0.03;
      } else if (cycleTime < EXIT_END) {
        // Phase 3 – Smooth exit completely beyond the left edge
        const p = easeInCubic((cycleTime - TRAVEL_END) / (EXIT_END - TRAVEL_END));
        posX = THREE.MathUtils.lerp(travelEndX, leftOffscreenX, p);
        posY = THREE.MathUtils.lerp(0.16, halfH * 0.48 + 1.0, p);
        extraPitch = p * 0.07;
        smokeFadeMultiplier = 1.0 - THREE.MathUtils.smoothstep(p, 0.55, 0.98);
      } else {
        // Phase 4 – Clean empty pause (rocket, businessman, flame & smoke fully hidden)
        isVisible = false;
        smokeFadeMultiplier = 0;
        posX = rightOffscreenX;
        posY = -halfH * 0.42 - 0.8;
      }

      // Scale rocket gracefully to fit the stage height across desktop/tablet/mobile
      const stageScale = THREE.MathUtils.clamp(halfH / 3.4, 0.78, 1.02);
      const bobY = prefersReducedMotion ? 0 : Math.sin(elapsed * 2.15) * 0.1;

      heroRig.visible = isVisible;
      heroRig.position.set(posX + pointer.x * 0.35, posY + bobY - pointer.y * 0.25, 0);
      heroRig.scale.setScalar(stageScale);
      rocketGroup.rotation.z = 0.84 + extraPitch;
      rocketGroup.rotation.y = 0.24 + pointer.x * 0.28;

      // Subtle living character animation (briefcase sway, torso lean, head bob)
      const wobble = prefersReducedMotion ? 0 : Math.sin(elapsed * 2.6);
      torso.rotation.z = wobble * 0.035;
      headGroup.rotation.z = Math.sin(elapsed * 2.1 + 0.4) * 0.04;
      briefcasePivot.rotation.z = -0.18 + Math.sin(elapsed * 3.1) * 0.07;

      // Lively pink/purple exhaust flame flicker
      const flicker = prefersReducedMotion
        ? 1.0
        : 0.9 + Math.sin(elapsed * 24) * 0.08 + Math.cos(elapsed * 17) * 0.06;
      outerFlame.scale.set(1, flicker * 1.05, 1);
      midFlame.scale.set(1, 0.94 + Math.sin(elapsed * 31) * 0.12, 1);
      coreFlame.scale.set(1, 0.9 + Math.cos(elapsed * 27) * 0.12, 1);
      flameGroup.visible = isVisible;

      // Update billowing 3D exhaust smoke trail streaming from nozzle world pos
      heroRig.updateMatrixWorld(true);
      nozzleWorldPos.copy(nozzleLocalPos).applyMatrix4(rocketGroup.matrixWorld);

      for (let i = 0; i < smokePuffs.length; i += 1) {
        const puff = smokePuffs[i];
        const age = prefersReducedMotion
          ? puff.phase
          : (puff.phase + elapsed * 0.66) % 1;
        const dist = age * 3.8 * stageScale;
        puff.mesh.visible = isVisible && smokeFadeMultiplier > 0.02;
        if (!puff.mesh.visible) continue;

        puff.mesh.position.set(
          nozzleWorldPos.x + tailDir.x * dist + puff.driftX * age,
          nozzleWorldPos.y + tailDir.y * dist + puff.driftY * age,
          nozzleWorldPos.z + puff.driftZ * age - age * 0.22,
        );
        const s = (puff.baseRadius + age * 0.58) * stageScale;
        puff.mesh.scale.set(s * 1.12, s * 0.94, s * 0.94);
        puff.mat.opacity =
          Math.max(0, (1 - age) * (1 - age * 0.35) * 0.9) * smokeFadeMultiplier;
        puff.mat.color.setHex(
          age < 0.18 ? 0xfde4f6 : isDarkRef.current ? 0xebe4fb : 0xffffff,
        );
      }

      // Update glowing pink/purple exhaust particles
      const sparkAttr = sparkGeo.getAttribute('position');
      sparkPoints.visible = isVisible && smokeFadeMultiplier > 0.05;
      if (sparkPoints.visible) {
        for (let i = 0; i < sparkCount; i += 1) {
          const s = sparkSeeds[i];
          const age = prefersReducedMotion ? s.phase : (s.phase + elapsed * s.speed * 0.85) % 1;
          const d = age * 2.7 * stageScale;
          sparkAttr.setXYZ(
            i,
            nozzleWorldPos.x + tailDir.x * d + s.spreadX * age * 1.5,
            nozzleWorldPos.y + tailDir.y * d + s.spreadY * age * 1.5,
            nozzleWorldPos.z + s.spreadZ * age * 1.2,
          );
        }
        sparkAttr.needsUpdate = true;
        sparkMat.opacity = 0.85 * smokeFadeMultiplier;
      }

      // Ambient parallax clouds drift smoothly right-to-left & wrap cleanly off-screen
      const cloudSpanX = Math.max(halfW * 2 + 4.4, 12.0);
      for (let i = 0; i < ambientClouds.length; i += 1) {
        const c = ambientClouds[i];
        if (!prefersReducedMotion) {
          const rawX = c.x - elapsed * c.speed * 1.25;
          const wrappedX = ((((rawX + cloudSpanX * 0.5) % cloudSpanX) + cloudSpanX) % cloudSpanX) - cloudSpanX * 0.5;
          c.group.position.x = wrappedX;
          c.group.position.y = c.y + Math.sin(elapsed * 0.4 + i * 1.7) * 0.14;
        }
      }

      renderer.render(scene, camera);
    };

    const tick = (now) => {
      if (hidden) {
        rafId = null;
        return;
      }
      updateScene((now - startTime) * 0.001);
      rafId = window.requestAnimationFrame(tick);
    };

    if (prefersReducedMotion) {
      updateScene(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!hidden && !prefersReducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      envRT.dispose();
      bodyTexture.dispose();
      // Cleanly dispose geometries and materials across the rocket/businessman scene
      scene.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (typeof m.dispose === 'function') m.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        className={`flex items-center justify-center text-sm text-purple-900/60 dark:text-purple-200/70 ${className}`}
      >
        3D animation requires WebGL.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="3D animated businessman riding a glossy purple GrowthPilot AI rocket through clouds"
      role="img"
      className={`h-full w-full select-none ${className}`}
    />
  );
}
