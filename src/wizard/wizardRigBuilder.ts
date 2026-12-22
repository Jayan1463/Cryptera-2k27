import * as THREE from 'three';

export interface WizardRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  glasses: THREE.Group;
  hat: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  wandTip: THREE.Mesh;
  wandLight: THREE.PointLight;
  book: THREE.Group;
  bookCover: THREE.Mesh;
  scarfSegments: THREE.Mesh[];
  broom: THREE.Group;
  contactShadow: THREE.Mesh;
  hitProxy: THREE.Mesh;
  dispose: () => void;
}

export interface OwlRig {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  letter: THREE.Group;
  dispose: () => void;
}

export interface GoldenOrbRig {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  dispose: () => void;
}

function trackGeo<T extends THREE.BufferGeometry>(list: THREE.BufferGeometry[], g: T): T {
  list.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(list: THREE.Material[], m: T): T {
  list.push(m);
  return m;
}

export function createWizardRig(): WizardRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  root.name = 'ApprenticeWizardRoot';

  const body = new THREE.Group();
  body.position.y = 0.0;
  root.add(body);

  // Materials with realistic roughness/metalness contrast
  const robeMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x1e2438,
    roughness: 0.86,
    metalness: 0.05,
  }));
  const robeTrimMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xc99c4a,
    roughness: 0.32,
    metalness: 0.82,
  }));
  const scarfRedMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x7e2432,
    roughness: 0.9,
    metalness: 0.02,
  }));
  const scarfGoldMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xd4a853,
    roughness: 0.84,
    metalness: 0.08,
  }));
  const skinMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xf1c7a6,
    roughness: 0.68,
    metalness: 0.0,
  }));
  const hairMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x2c2018,
    roughness: 0.9,
    metalness: 0.02,
  }));
  const brassMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xd8aa55,
    roughness: 0.24,
    metalness: 0.92,
  }));
  const eyeMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x151314,
    roughness: 0.14,
    metalness: 0.1,
  }));
  const bootMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x2b1e15,
    roughness: 0.52,
    metalness: 0.12,
  }));
  const woodMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0x5c3921,
    roughness: 0.62,
    metalness: 0.05,
  }));
  const strawMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xb68a44,
    roughness: 0.92,
    metalness: 0.0,
  }));
  const parchmentMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xf0e2c6,
    roughness: 0.88,
    metalness: 0.0,
  }));
  const emberMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    emissive: 0xffb347,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  }));

  // 1. Flared Apprentice Robe via LatheGeometry
  const robePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.42, 0.28),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.27, 0.92),
    new THREE.Vector2(0.31, 1.12),
    new THREE.Vector2(0.22, 1.24),
    new THREE.Vector2(0.11, 1.26),
    new THREE.Vector2(0.0, 1.26),
  ];
  const robeGeo = trackGeo(geometries, new THREE.LatheGeometry(robePoints, 24));
  const robeMesh = new THREE.Mesh(robeGeo, robeMat);
  robeMesh.position.y = 0.18;
  robeMesh.castShadow = true;
  robeMesh.receiveShadow = true;
  body.add(robeMesh);

  // Hem gold trim ring
  const hemTrimGeo = trackGeo(geometries, new THREE.TorusGeometry(0.455, 0.018, 10, 28));
  const hemTrim = new THREE.Mesh(hemTrimGeo, robeTrimMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = 0.21;
  body.add(hemTrim);

  // Waist belt & brass buckle
  const beltGeo = trackGeo(geometries, new THREE.TorusGeometry(0.295, 0.028, 10, 24));
  const belt = new THREE.Mesh(beltGeo, bootMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.88;
  body.add(belt);

  const buckleGeo = trackGeo(geometries, new THREE.BoxGeometry(0.11, 0.09, 0.04));
  const buckle = new THREE.Mesh(buckleGeo, brassMat);
  buckle.position.set(0, 0.88, 0.305);
  body.add(buckle);

  // Shoulder cloak mantle
  const capeGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.19, 0.39, 0.38, 20, 1, true));
  const cape = new THREE.Mesh(capeGeo, robeMat);
  cape.position.y = 1.24;
  cape.scale.set(1.06, 1, 0.92);
  body.add(cape);

  // Robe clasp
  const claspGeo = trackGeo(geometries, new THREE.OctahedronGeometry(0.055, 0));
  const clasp = new THREE.Mesh(claspGeo, brassMat);
  clasp.position.set(0, 1.32, 0.24);
  body.add(clasp);

  // 2. Flowing Multi-Segment Scarf
  const scarfCollarGeo = trackGeo(geometries, new THREE.TorusGeometry(0.215, 0.058, 10, 22));
  const scarfCollar = new THREE.Mesh(scarfCollarGeo, scarfRedMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 1.41;
  body.add(scarfCollar);

  const scarfSegments: THREE.Mesh[] = [];
  const segGeo = trackGeo(geometries, new THREE.BoxGeometry(0.145, 0.14, 0.042));
  // Shift geometry pivot to top edge so each segment hinges seamlessly on the previous one
  segGeo.translate(0, -0.065, 0);
  let scarfParent: THREE.Object3D = body;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? scarfRedMat : scarfGoldMat);
    if (i === 0) {
      seg.position.set(0.13, 1.39, -0.17);
      seg.rotation.set(0.28, 0.25, 0.08);
    } else {
      seg.position.set(0, -0.125, -0.005);
    }
    scarfParent.add(seg);
    scarfSegments.push(seg);
    scarfParent = seg;
  }

  // 3. Head, Face, Eyes, Eyebrows, Spectacles, Hair, Hat
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0.02);
  body.add(head);

  const headGeo = trackGeo(geometries, new THREE.SphereGeometry(0.245, 24, 20));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Soft back hair crown + side tufts
  const hairGeo = trackGeo(geometries, new THREE.SphereGeometry(0.258, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 0.03, -0.04);
  hair.rotation.x = -0.35;
  head.add(hair);

  const tuftGeo = trackGeo(geometries, new THREE.ConeGeometry(0.055, 0.14, 8));
  const leftTuft = new THREE.Mesh(tuftGeo, hairMat);
  leftTuft.position.set(-0.21, 0.04, 0.08);
  leftTuft.rotation.set(0.2, 0, 2.55);
  head.add(leftTuft);
  const rightTuft = new THREE.Mesh(tuftGeo, hairMat);
  rightTuft.position.set(0.21, 0.04, 0.08);
  rightTuft.rotation.set(0.2, 0, -2.55);
  head.add(rightTuft);

  // Subtle cheerful mouth arc
  const mouthGeo = trackGeo(geometries, new THREE.TorusGeometry(0.048, 0.008, 6, 14, Math.PI));
  const mouthMat = trackMat(materials, new THREE.MeshBasicMaterial({ color: 0x6b3b2a }));
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.09, 0.232);
  head.add(mouth);

  // Nose
  const noseGeo = trackGeo(geometries, new THREE.ConeGeometry(0.035, 0.075, 10));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.255);
  head.add(nose);

  // Eyes + eyelids for blinking
  const eyeGeo = trackGeo(geometries, new THREE.SphereGeometry(0.032, 12, 12));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.082, 0.03, 0.22);
  head.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.082, 0.03, 0.22);
  head.add(rightEye);

  const glintGeo = trackGeo(geometries, new THREE.SphereGeometry(0.009, 8, 8));
  const glintMat = trackMat(materials, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const leftGlint = new THREE.Mesh(glintGeo, glintMat);
  leftGlint.position.set(0.01, 0.012, 0.027);
  leftEye.add(leftGlint);
  const rightGlint = new THREE.Mesh(glintGeo, glintMat);
  rightGlint.position.set(0.01, 0.012, 0.027);
  rightEye.add(rightGlint);

  const lidGeo = trackGeo(geometries, new THREE.BoxGeometry(0.075, 0.068, 0.03));
  const leftLid = new THREE.Mesh(lidGeo, skinMat);
  leftLid.position.set(-0.082, 0.06, 0.228);
  leftLid.scale.y = 0.05;
  head.add(leftLid);
  const rightLid = new THREE.Mesh(lidGeo, skinMat);
  rightLid.position.set(0.082, 0.06, 0.228);
  rightLid.scale.y = 0.05;
  head.add(rightLid);

  // Expressive eyebrows
  const browGeo = trackGeo(geometries, new THREE.BoxGeometry(0.085, 0.018, 0.02));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.084, 0.095, 0.224);
  head.add(leftBrow);
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.084, 0.095, 0.224);
  head.add(rightBrow);

  // Round brass spectacles
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.03, 0.242);
  head.add(glasses);
  const rimGeo = trackGeo(geometries, new THREE.TorusGeometry(0.056, 0.008, 8, 20));
  const leftRim = new THREE.Mesh(rimGeo, brassMat);
  leftRim.position.x = -0.082;
  glasses.add(leftRim);
  const rightRim = new THREE.Mesh(rimGeo, brassMat);
  rightRim.position.x = 0.082;
  glasses.add(rightRim);
  const bridgeGeo = trackGeo(geometries, new THREE.BoxGeometry(0.056, 0.01, 0.01));
  const bridge = new THREE.Mesh(bridgeGeo, brassMat);
  glasses.add(bridge);

  // Pointed Wizard Hat with curled tip & band
  const hat = new THREE.Group();
  hat.position.set(0, 0.16, -0.01);
  hat.rotation.x = -0.08;
  head.add(hat);

  const brimGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.42, 0.44, 0.035, 28));
  const brim = new THREE.Mesh(brimGeo, robeMat);
  brim.castShadow = true;
  hat.add(brim);

  const hatBandGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.245, 0.262, 0.075, 24));
  const hatBand = new THREE.Mesh(hatBandGeo, scarfRedMat);
  hatBand.position.y = 0.055;
  hat.add(hatBand);

  const hatBuckle = new THREE.Mesh(trackGeo(geometries, new THREE.BoxGeometry(0.07, 0.055, 0.025)), brassMat);
  hatBuckle.position.set(0, 0.058, 0.252);
  hat.add(hatBuckle);

  const coneLowerGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.145, 0.24, 0.34, 22));
  const coneLower = new THREE.Mesh(coneLowerGeo, robeMat);
  coneLower.position.set(0, 0.24, -0.01);
  coneLower.rotation.x = -0.08;
  hat.add(coneLower);

  const coneUpperGeo = trackGeo(geometries, new THREE.ConeGeometry(0.15, 0.42, 20));
  const coneUpper = new THREE.Mesh(coneUpperGeo, robeMat);
  coneUpper.position.set(0.04, 0.54, -0.14);
  coneUpper.rotation.set(-0.55, 0, -0.22);
  hat.add(coneUpper);

  // 4. Articulated Left Arm + Spellbook
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.24, 0.03);
  body.add(leftArm);

  const sleeveGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.068, 0.11, 0.42, 14));
  const leftSleeve = new THREE.Mesh(sleeveGeo, robeMat);
  leftSleeve.position.set(-0.04, -0.18, 0.04);
  leftSleeve.rotation.set(0.28, 0, -0.18);
  leftArm.add(leftSleeve);

  const handGeo = trackGeo(geometries, new THREE.SphereGeometry(0.058, 12, 12));
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(-0.08, -0.37, 0.11);
  leftArm.add(leftHand);

  // Mini enchanted spellbook held by left arm
  const book = new THREE.Group();
  book.position.set(-0.08, -0.37, 0.24);
  book.rotation.set(-0.4, 0.25, 0);
  leftArm.add(book);
  const bookBaseGeo = trackGeo(geometries, new THREE.BoxGeometry(0.24, 0.05, 0.31));
  const bookCoverMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0x5c1f29, roughness: 0.72, metalness: 0.15 }));
  const bookBase = new THREE.Mesh(bookBaseGeo, bookCoverMat);
  book.add(bookBase);
  const pagesMesh = new THREE.Mesh(trackGeo(geometries, new THREE.BoxGeometry(0.21, 0.045, 0.27)), parchmentMat);
  pagesMesh.position.y = 0.025;
  book.add(pagesMesh);
  const bookCover = new THREE.Mesh(trackGeo(geometries, new THREE.BoxGeometry(0.24, 0.022, 0.31)), bookCoverMat);
  bookCover.position.set(-0.11, 0.045, 0);
  bookCover.geometry.translate(0.11, 0, 0);
  book.add(bookCover);

  // 5. Articulated Right Arm + Carved Wand
  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.24, 0.03);
  body.add(rightArm);

  const rightSleeve = new THREE.Mesh(sleeveGeo, robeMat);
  rightSleeve.position.set(0.04, -0.18, 0.04);
  rightSleeve.rotation.set(0.28, 0, 0.18);
  rightArm.add(rightSleeve);

  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0.08, -0.37, 0.11);
  rightArm.add(rightHand);

  const wandGroup = new THREE.Group();
  wandGroup.position.set(0.09, -0.36, 0.16);
  wandGroup.rotation.x = Math.PI * 0.32;
  rightArm.add(wandGroup);

  const wandShaft = new THREE.Mesh(trackGeo(geometries, new THREE.CylinderGeometry(0.011, 0.022, 0.56, 10)), woodMat);
  wandShaft.position.y = 0.26;
  wandGroup.add(wandShaft);
  const wandRing = new THREE.Mesh(trackGeo(geometries, new THREE.TorusGeometry(0.021, 0.005, 8, 14)), brassMat);
  wandRing.rotation.x = Math.PI / 2;
  wandRing.position.y = 0.1;
  wandGroup.add(wandRing);
  const wandTip = new THREE.Mesh(trackGeo(geometries, new THREE.SphereGeometry(0.032, 12, 12)), emberMat);
  wandTip.position.y = 0.55;
  wandGroup.add(wandTip);

  const wandLight = new THREE.PointLight(0xffc966, 1.6, 4.5, 2);
  wandLight.position.set(0, 0.56, 0);
  wandGroup.add(wandLight);

  // 6. Articulated Legs & Boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.22, 0.02);
  body.add(leftLeg);
  const legGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.072, 0.065, 0.2, 12));
  const bootGeo = trackGeo(geometries, new THREE.BoxGeometry(0.14, 0.09, 0.24));
  leftLeg.add(new THREE.Mesh(legGeo, bootMat));
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.set(0, -0.1, 0.055);
  leftLeg.add(leftBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.22, 0.02);
  body.add(rightLeg);
  rightLeg.add(new THREE.Mesh(legGeo, bootMat));
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.set(0, -0.1, 0.055);
  rightLeg.add(rightBoot);

  // 7. Swept-Twig Broomstick (hidden/tucked when resting on ground, slides in for flight)
  const broom = new THREE.Group();
  broom.position.set(0, 0.26, -0.05);
  broom.visible = false;
  root.add(broom);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 1.08),
    new THREE.Vector3(0, 0.03, 0.42),
    new THREE.Vector3(0, 0.0, -0.25),
    new THREE.Vector3(0, 0.08, -0.82),
  ]);
  const broomShaftGeo = trackGeo(geometries, new THREE.TubeGeometry(curve, 20, 0.042, 10, false));
  const broomShaft = new THREE.Mesh(broomShaftGeo, woodMat);
  broom.add(broomShaft);

  const bandGeo = trackGeo(geometries, new THREE.TorusGeometry(0.062, 0.014, 8, 16));
  const band1 = new THREE.Mesh(bandGeo, brassMat);
  band1.position.set(0, 0.075, -0.78);
  broom.add(band1);
  const band2 = new THREE.Mesh(bandGeo, brassMat);
  band2.position.set(0, 0.09, -0.92);
  broom.add(band2);

  const tailPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.065, 0.0),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.15, 0.68),
    new THREE.Vector2(0.04, 0.85),
    new THREE.Vector2(0.0, 0.88),
  ];
  const tailGeo = trackGeo(geometries, new THREE.LatheGeometry(tailPts, 16));
  const tail = new THREE.Mesh(tailGeo, strawMat);
  tail.rotation.x = -Math.PI / 2 - 0.1;
  tail.position.set(0, 0.08, -0.82);
  broom.add(tail);

  // Soft radial contact shadow disc for grounding
  const shadowGeo = trackGeo(geometries, new THREE.CircleGeometry(0.58, 24));
  const shadowMat = trackMat(materials, new THREE.MeshBasicMaterial({
    color: 0x050508,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  }));
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Invisible simplified proxy collider for fast click-the-mascot raycasting
  const hitProxyGeo = trackGeo(geometries, new THREE.CylinderGeometry(0.52, 0.58, 2.2, 8));
  const hitProxyMat = trackMat(materials, new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.y = 1.05;
  root.add(hitProxy);

  return {
    root,
    body,
    head,
    leftEye,
    rightEye,
    leftLid,
    rightLid,
    leftBrow,
    rightBrow,
    glasses,
    hat,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    wandTip,
    wandLight,
    book,
    bookCover,
    scarfSegments,
    broom,
    contactShadow,
    hitProxy,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function createOwlRig(): OwlRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  root.name = 'CourierOwl';

  const bodyMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.82, metalness: 0.02 }));
  const wingTipMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0xb7a78e, roughness: 0.88, metalness: 0.02 }));
  const beakMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0xd49d43, roughness: 0.5, metalness: 0.1 }));
  const waxMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0x9b2434, roughness: 0.38, metalness: 0.08 }));
  const eyeMat = trackMat(materials, new THREE.MeshStandardMaterial({ color: 0xf5b83d, emissive: 0xd88e1d, emissiveIntensity: 0.6 }));

  const bodyMesh = new THREE.Mesh(trackGeo(geometries, new THREE.SphereGeometry(0.22, 16, 14)), bodyMat);
  bodyMesh.scale.set(0.85, 0.9, 1.35);
  root.add(bodyMesh);

  const headMesh = new THREE.Mesh(trackGeo(geometries, new THREE.SphereGeometry(0.16, 14, 12)), bodyMat);
  headMesh.position.set(0, 0.08, 0.25);
  root.add(headMesh);

  const beak = new THREE.Mesh(trackGeo(geometries, new THREE.ConeGeometry(0.036, 0.08, 8)), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.05, 0.42);
  root.add(beak);

  const eyeGeo = trackGeo(geometries, new THREE.SphereGeometry(0.028, 10, 10));
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(-0.068, 0.1, 0.37);
  root.add(lEye);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(0.068, 0.1, 0.37);
  root.add(rEye);

  const wingGeo = trackGeo(geometries, new THREE.BoxGeometry(0.56, 0.035, 0.26));
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.14, 0.08, 0.02);
  const lWingMesh = new THREE.Mesh(wingGeo, wingTipMat);
  lWingMesh.position.x = -0.26;
  leftWing.add(lWingMesh);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.14, 0.08, 0.02);
  const rWingMesh = new THREE.Mesh(wingGeo, wingTipMat);
  rWingMesh.position.x = 0.26;
  rightWing.add(rWingMesh);
  root.add(rightWing);

  // Carried parchment envelope with crimson wax seal
  const letter = new THREE.Group();
  letter.position.set(0, -0.24, 0.08);
  const env = new THREE.Mesh(trackGeo(geometries, new THREE.BoxGeometry(0.32, 0.02, 0.22)), bodyMat);
  letter.add(env);
  const seal = new THREE.Mesh(trackGeo(geometries, new THREE.CylinderGeometry(0.045, 0.045, 0.028, 14)), waxMat);
  seal.position.y = 0.014;
  letter.add(seal);
  root.add(letter);

  return {
    root,
    leftWing,
    rightWing,
    letter,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function createGoldenOrbRig(): GoldenOrbRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  root.name = 'GoldenWingedOrb';

  const goldMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xe6b94c,
    emissive: 0x7d5314,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.96,
  }));
  const wingMat = trackMat(materials, new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xd4a853,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.65,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  }));

  const hitMesh = new THREE.Mesh(trackGeo(geometries, new THREE.SphereGeometry(0.16, 18, 18)), goldMat);
  root.add(hitMesh);

  const ringGeo = trackGeo(geometries, new THREE.TorusGeometry(0.165, 0.014, 8, 22));
  const ring = new THREE.Mesh(ringGeo, goldMat);
  root.add(ring);

  // Sculpted extruded feathered wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.22, 0.16, 0.48, 0.08);
  wingShape.quadraticCurveTo(0.32, -0.02, 0.18, -0.08);
  wingShape.lineTo(0, -0.02);
  const wingGeo = trackGeo(geometries, new THREE.ShapeGeometry(wingShape));

  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.scale.x = -1;
  leftWing.position.set(-0.14, 0.02, 0);
  root.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.14, 0.02, 0);
  root.add(rightWing);

  return {
    root,
    hitMesh,
    leftWing,
    rightWing,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
