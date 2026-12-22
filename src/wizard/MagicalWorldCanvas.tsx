import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { MascotContext } from './mascotStateMachine';
import {
  createGoldenOrbRig,
  createOwlRig,
  createWizardRig,
} from './wizardRigBuilder';
import type { SecretSpellId } from '../utils/recommender';

interface MagicalWorldCanvasProps {
  mascotRef: React.MutableRefObject<MascotContext>;
  burstSignal: {
    count: number;
    color: number;
    targetX?: number;
    targetY?: number;
  };
  owlSignal: number;
  activeSpell: SecretSpellId | null;
  quality: string;
  reducedMotion: boolean;
  onOrbCaught: () => void;
  onMascotClick?: () => void;
  onWebGLStatus?: (ready: boolean) => void;
}

// Pre-allocated zero-GC math scratch objects
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dummy = new THREE.Object3D();
const _targetPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function MagicalWorldCanvas({
  mascotRef,
  burstSignal,
  owlSignal,
  activeSpell,
  quality,
  reducedMotion,
  onOrbCaught,
  onMascotClick,
  onWebGLStatus,
}: MagicalWorldCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef(burstSignal);
  const owlRef = useRef(owlSignal);
  const spellRef = useRef(activeSpell);
  const reducedRef = useRef(reducedMotion);
  const onOrbCaughtRef = useRef(onOrbCaught);
  const onMascotClickRef = useRef(onMascotClick);
  const onWebGLStatusRef = useRef(onWebGLStatus);

  burstRef.current = burstSignal;
  owlRef.current = owlSignal;
  spellRef.current = activeSpell;
  reducedRef.current = reducedMotion;
  onOrbCaughtRef.current = onOrbCaught;
  onMascotClickRef.current = onMascotClick;
  onWebGLStatusRef.current = onWebGLStatus;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      container.setAttribute('data-webgl', 'fallback');
      onWebGLStatusRef.current?.(false);
      return;
    }

    container.setAttribute('data-webgl', 'ready');
    onWebGLStatusRef.current?.(true);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(
            window.devicePixelRatio,
            quality === 'Ultra' ? 2 : quality === 'High' ? 1.5 : 1,
          ),
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio environment reflection for realistic brass, spectacles & golden orb
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studio = new RoomEnvironment();
    const reflections = pmremGenerator.fromScene(studio, 0.04);
    scene.environment = reflections.texture;
    studio.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      60,
    );
    camera.position.set(0, 0.4, 9.2);

    // Balanced warm/cool three-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0x6e8dc2, 0x261d14, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdca0, 2.2);
    keyLight.position.set(5, 7, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ab5e6, 0.9);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Build rigs
    const wizard = createWizardRig();
    wizard.root.scale.setScalar(0.62);
    wizard.root.position.set(-5.8, -2.35, 0.25);
    scene.add(wizard.root);

    const owl = createOwlRig();
    owl.root.visible = false;
    owl.root.scale.setScalar(0.75);
    scene.add(owl.root);

    const orb = createGoldenOrbRig();
    orb.root.scale.setScalar(0.92);
    orb.root.position.set(3.4, 1.5, 0.6);
    scene.add(orb.root);

    // Instanced floating candles tucked strictly inside the outer left/right gutters
    const candleCount = 12;
    const candleGeo = new THREE.CylinderGeometry(0.044, 0.05, 0.42, 10);
    const candleMat = new THREE.MeshStandardMaterial({
      color: 0xe8d5ae,
      roughness: 0.9,
      metalness: 0.0,
    });
    const candleMesh = new THREE.InstancedMesh(
      candleGeo,
      candleMat,
      candleCount,
    );

    const flameGeo = new THREE.ConeGeometry(0.036, 0.13, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    const flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, candleCount);

    const candleData: {
      side: number;
      lane: number;
      baseY: number;
      z: number;
      phase: number;
      speed: number;
      scale: number;
    }[] = [];
    for (let i = 0; i < candleCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = (i % 3) * 0.28;
      const baseY = -1.9 + ((i * 1.15) % 4.4);
      const z = -1.2 - (i % 3) * 0.7;
      candleData.push({
        side,
        lane,
        baseY,
        z,
        phase: i * 1.27,
        speed: 0.45 + (i % 3) * 0.18,
        scale: 0.65 + (i % 3) * 0.14,
      });
    }
    candleMesh.frustumCulled = false;
    flameMesh.frustumCulled = false;
    scene.add(candleMesh);
    scene.add(flameMesh);

    // Soft circular ember sprite texture for spell particles (no harsh squares)
    const sparkCanvas = document.createElement('canvas');
    sparkCanvas.width = 64;
    sparkCanvas.height = 64;
    const sparkCtx = sparkCanvas.getContext('2d');
    if (sparkCtx) {
      const grad = sparkCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,250,232,1)');
      grad.addColorStop(0.35, 'rgba(245,198,98,0.85)');
      grad.addColorStop(1, 'rgba(245,198,98,0)');
      sparkCtx.fillStyle = grad;
      sparkCtx.fillRect(0, 0, 64, 64);
    }
    const sparkTexture = new THREE.CanvasTexture(sparkCanvas);
    sparkTexture.colorSpace = THREE.SRGBColorSpace;

    // Spell particle pool (zero allocations during animation)
    const particleCount = 140;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const lifetimes = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3 + 1] = -999;
      lifetimes[i] = 0;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.28,
      map: sparkTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    particles.frustumCulled = false;
    scene.add(particles);

    const _burstColor = new THREE.Color(0xffcf6e);
    function spawnBurst(
      worldX: number,
      worldY: number,
      worldZ: number,
      hexColor: number,
      count = 28,
    ) {
      _burstColor.setHex(hexColor);
      let spawned = 0;
      for (let i = 0; i < particleCount && spawned < count; i++) {
        if (lifetimes[i] <= 0.02) {
          positions[i * 3] = worldX + (Math.random() - 0.5) * 0.25;
          positions[i * 3 + 1] = worldY + (Math.random() - 0.5) * 0.25;
          positions[i * 3 + 2] = worldZ + (Math.random() - 0.5) * 0.2;
          const angle = Math.random() * Math.PI * 2;
          const speed = 0.8 + Math.random() * 2.4;
          velocities[i * 3] = Math.cos(angle) * speed;
          velocities[i * 3 + 1] = Math.sin(angle) * speed * 0.85 + 0.55;
          velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
          colors[i * 3] = _burstColor.r;
          colors[i * 3 + 1] = _burstColor.g;
          colors[i * 3 + 2] = _burstColor.b;
          lifetimes[i] = 0.65 + Math.random() * 0.75;
          spawned++;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
    }

    // Track pointer for wizard gaze, gentle wand trail sparks & click reactions
    let cursorX = 0;
    let cursorY = 0;
    let lastTrailTime = 0;
    const handlePointerMove = (e: PointerEvent) => {
      cursorX = (e.clientX / window.innerWidth) * 2 - 1;
      cursorY = -(e.clientY / window.innerHeight) * 2 + 1;
      const nowMs = performance.now();
      if (
        e.pointerType === 'mouse' &&
        !reducedRef.current &&
        !isSoftwareGl &&
        nowMs - lastTrailTime > 90
      ) {
        lastTrailTime = nowMs;
        const halfH =
          Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) *
          camera.position.z;
        const halfW = halfH * camera.aspect;
        spawnBurst(cursorX * halfW, cursorY * halfH, 0.2, 0xf2c96c, 1);
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      _pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
      _pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const orbHits = _raycaster.intersectObject(orb.hitMesh, false);
      if (orbHits.length > 0) {
        spawnBurst(
          orb.root.position.x,
          orb.root.position.y,
          orb.root.position.z,
          0xffd76a,
          40,
        );
        orb.root.position.x = -orb.root.position.x * 0.8;
        orb.root.position.y = 1.6;
        onOrbCaughtRef.current();
        return;
      }
      const mascotHits = _raycaster.intersectObject(wizard.hitProxy, false);
      if (mascotHits.length > 0) {
        spawnBurst(
          wizard.root.position.x,
          wizard.root.position.y + 0.9,
          0.5,
          0xffd875,
          22,
        );
        onMascotClickRef.current?.();
      }
    };
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      container.setAttribute('data-webgl', 'fallback');
      onWebGLStatusRef.current?.(false);
    };

    window.addEventListener('pointermove', handlePointerMove, {
      passive: true,
    });
    window.addEventListener('pointerdown', handlePointerDown, {
      passive: true,
    });
    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    let lastBurstCount = burstRef.current.count;
    let lastOwlCount = owlRef.current;
    let owlFlightProgress = -1;
    let blinkTimer = 2.6;
    let blinkDuration = 0;
    let prevTime = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    let character:
      | Awaited<ReturnType<typeof import('./authored').loadApprentice>>
      | undefined;
    if (import.meta.env.VITE_APPRENTICE_URL) {
      import('./authored')
        .then((module) =>
          module.loadApprentice(
            import.meta.env.VITE_APPRENTICE_URL,
            wizard.root,
          ),
        )
        .then((model) => {
          if (disposed) {
            model.dispose();
            return;
          }
          character = model;
          wizard.body.visible = false;
        })
        .catch(() =>
          console.warn('Character unavailable. Using the built-in apprentice.'),
        );
    }
    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function updateAndRender() {
      if (disposed) return;
      if (document.hidden) {
        frameId = window.setTimeout(updateAndRender, 250);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.004, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += reducedRef.current ? 0 : dt;

      const m = mascotRef.current;
      const aspect = camera.aspect;
      const halfH =
        Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.position.z;
      const halfW = halfH * aspect;

      // Dynamic lighting shifts for secret spells
      const spell = spellRef.current;
      const targetKey =
        spell === 'lumos'
          ? 3.5
          : spell === 'nox'
            ? 0.95
            : spell === 'incendio'
              ? 2.8
              : 2.2;
      keyLight.intensity = THREE.MathUtils.damp(
        keyLight.intensity,
        targetKey,
        4,
        dt,
      );
      keyLight.color.setHex(
        spell === 'incendio'
          ? 0xff9452
          : spell === 'lumos'
            ? 0xfff0c4
            : 0xffdca0,
      );

      // Compute safe framed target coordinates so mascot never clips off screen edges
      const isMobile = window.innerWidth < 768;
      const targetScale = isMobile ? 0.2 : 0.42;
      wizard.root.scale.setScalar(
        THREE.MathUtils.damp(wizard.root.scale.x, targetScale, 5, dt),
      );

      const safeX =
        m.targetAnchor.side === 'right'
          ? isMobile
            ? 0.78
            : 0.86
          : isMobile
            ? -0.78
            : -0.86;
      const safeY = isMobile
        ? -0.84
        : m.focusedEventId &&
            ['flying', 'landing', 'pointing'].includes(m.state)
          ? m.targetAnchor.y
          : -0.74;
      _targetPos.set(safeX * halfW, safeY * halfH, 0.25);
      _prevPos.copy(wizard.root.position);

      const moveLambda =
        m.state === 'flying' || m.state === 'struggling_scroll' ? 6.5 : 3.8;
      wizard.root.position.x = THREE.MathUtils.damp(
        wizard.root.position.x,
        _targetPos.x,
        moveLambda,
        dt,
      );
      wizard.root.position.y = THREE.MathUtils.damp(
        wizard.root.position.y,
        _targetPos.y +
          (m.state === 'flying' || m.state === 'struggling_scroll'
            ? Math.sin(elapsed * 6.0) * 0.14
            : Math.sin(elapsed * 1.9) * 0.04),
        moveLambda,
        dt,
      );

      const velX = (wizard.root.position.x - _prevPos.x) / dt;
      const isFlyingLike =
        m.state === 'mounting' ||
        m.state === 'flying' ||
        m.state === 'landing' ||
        m.state === 'struggling_scroll';
      wizard.broom.visible = isFlyingLike || m.state === 'apologizing';
      wizard.contactShadow.visible = !isFlyingLike;

      // Natural facing toward center content + flight banking
      const faceCenterYaw = m.targetAnchor.side === 'right' ? -0.45 : 0.45;
      const targetYaw =
        m.state === 'flying' || m.state === 'struggling_scroll'
          ? THREE.MathUtils.clamp(velX * 0.25, -1.1, 1.1)
          : faceCenterYaw;
      wizard.body.rotation.y = THREE.MathUtils.damp(
        wizard.body.rotation.y,
        targetYaw,
        6,
        dt,
      );

      const targetRoll =
        m.state === 'flying' || m.state === 'struggling_scroll'
          ? THREE.MathUtils.clamp(-velX * 0.09, -0.42, 0.42)
          : 0;
      const targetPitch =
        m.state === 'struggling_scroll'
          ? 0.48
          : m.state === 'flying'
            ? 0.26
            : m.state === 'sleeping'
              ? 0.16
              : m.state === 'apologizing'
                ? 0.22
                : 0;
      wizard.root.rotation.z = THREE.MathUtils.damp(
        wizard.root.rotation.z,
        targetRoll,
        5,
        dt,
      );
      wizard.body.rotation.x = THREE.MathUtils.damp(
        wizard.body.rotation.x,
        targetPitch,
        5,
        dt,
      );

      // Idle breathing (deeper when sleeping)
      const breathRate = m.state === 'sleeping' ? 1.1 : 2.2;
      const breathAmp = m.state === 'sleeping' ? 0.038 : 0.02;
      wizard.body.scale.set(
        1,
        1 + Math.sin(elapsed * breathRate) * breathAmp,
        1,
      );

      // Head gaze toward cursor (gentle nod when sleeping)
      const gazeYaw =
        m.state === 'sleeping'
          ? 0.05
          : THREE.MathUtils.clamp(cursorX * 0.38, -0.45, 0.45);
      const gazePitch =
        m.state === 'sleeping'
          ? 0.34 + Math.sin(elapsed * 1.1) * 0.06
          : THREE.MathUtils.clamp(-cursorY * 0.25, -0.3, 0.28);
      wizard.head.rotation.y = THREE.MathUtils.damp(
        wizard.head.rotation.y,
        gazeYaw,
        7,
        dt,
      );
      wizard.head.rotation.x = THREE.MathUtils.damp(
        wizard.head.rotation.x,
        gazePitch,
        7,
        dt,
      );

      // Blinking (stays closed while sleeping)
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkDuration = 0.14;
        blinkTimer = 2.8 + Math.random() * 2.5;
      }
      if (m.state === 'sleeping' || blinkDuration > 0) {
        if (m.state !== 'sleeping') blinkDuration -= dt;
        wizard.leftLid.scale.y = 1.05;
        wizard.rightLid.scale.y = 1.05;
      } else {
        wizard.leftLid.scale.y = 0.04;
        wizard.rightLid.scale.y = 0.04;
      }

      // Eyebrow expressions & glasses adjustment
      let browY = 0.095;
      let browRot = 0;
      let glassesY = 0.03;
      if (
        m.state === 'surprised' ||
        m.state === 'excited' ||
        m.state === 'encouraging_register'
      ) {
        browY = 0.125;
      } else if (m.state === 'confused' || m.state === 'struggling_scroll') {
        browRot = 0.28;
      } else if (m.state === 'adjusting_glasses') {
        glassesY = 0.045 + Math.sin(elapsed * 8) * 0.008;
      }
      wizard.leftBrow.position.y = THREE.MathUtils.damp(
        wizard.leftBrow.position.y,
        browY,
        10,
        dt,
      );
      wizard.rightBrow.position.y = THREE.MathUtils.damp(
        wizard.rightBrow.position.y,
        browY,
        10,
        dt,
      );
      wizard.leftBrow.rotation.z = THREE.MathUtils.damp(
        wizard.leftBrow.rotation.z,
        browRot,
        8,
        dt,
      );
      wizard.rightBrow.rotation.z = THREE.MathUtils.damp(
        wizard.rightBrow.rotation.z,
        -browRot * 0.7,
        8,
        dt,
      );
      wizard.glasses.position.y = THREE.MathUtils.damp(
        wizard.glasses.position.y,
        glassesY,
        10,
        dt,
      );

      // Arm, wand & spellbook kinematics per state
      let rArmX = -0.25;
      let rArmZ = 0.15;
      let lArmX = -0.2;
      let lArmZ = -0.15;
      let bookOpen = 0;
      let wandGlow = 1.4;

      if (m.state === 'greeting' || m.state === 'encouraging_register') {
        rArmX = -2.1;
        rArmZ = 0.35 + Math.sin(elapsed * 8.5) * 0.28;
        wandGlow = m.state === 'encouraging_register' ? 2.8 : 1.4;
      } else if (m.state === 'struggling_scroll') {
        rArmX = -2.35;
        rArmZ = -0.2;
        lArmX = -1.6;
      } else if (m.state === 'pointing' || m.state === 'guiding') {
        rArmX = -1.25;
        rArmZ = m.targetAnchor.side === 'right' ? -0.45 : 0.45;
      } else if (m.state === 'casting' || m.state === 'celebrating') {
        rArmX = -2.2 + Math.sin(elapsed * 12) * 0.22;
        rArmZ = Math.cos(elapsed * 10) * 0.35;
        lArmX =
          m.state === 'celebrating'
            ? -1.9 + Math.sin(elapsed * 9) * 0.2
            : -0.35;
        wandGlow = 4.2;
      } else if (m.state === 'reading') {
        lArmX = -0.95;
        lArmZ = 0.25;
        bookOpen = 1.25;
      } else if (m.state === 'adjusting_glasses') {
        rArmX = -1.85;
        rArmZ = -0.25;
      } else if (m.state === 'excited') {
        rArmX = -1.9;
        lArmX = -1.7;
        wizard.root.position.y += Math.abs(Math.sin(elapsed * 9)) * 0.08;
      } else if (m.state === 'apologizing') {
        rArmX = -1.1;
        rArmZ = -0.2;
      }

      wizard.rightArm.rotation.x = THREE.MathUtils.damp(
        wizard.rightArm.rotation.x,
        rArmX,
        8,
        dt,
      );
      wizard.rightArm.rotation.z = THREE.MathUtils.damp(
        wizard.rightArm.rotation.z,
        rArmZ,
        8,
        dt,
      );
      wizard.leftArm.rotation.x = THREE.MathUtils.damp(
        wizard.leftArm.rotation.x,
        lArmX,
        8,
        dt,
      );
      wizard.leftArm.rotation.z = THREE.MathUtils.damp(
        wizard.leftArm.rotation.z,
        lArmZ,
        8,
        dt,
      );
      wizard.bookCover.rotation.z = THREE.MathUtils.damp(
        wizard.bookCover.rotation.z,
        bookOpen,
        6,
        dt,
      );
      wizard.wandLight.intensity = THREE.MathUtils.damp(
        wizard.wandLight.intensity,
        wandGlow,
        8,
        dt,
      );

      // Legs tuck during flight or swing playfully when sitting/perched
      const swing = m.state === 'sitting' ? Math.sin(elapsed * 3.1) * 0.26 : 0;
      const legBase = isFlyingLike ? -0.95 : m.state === 'sitting' ? -1.15 : 0;
      wizard.leftLeg.rotation.x = THREE.MathUtils.damp(
        wizard.leftLeg.rotation.x,
        legBase + swing,
        7,
        dt,
      );
      wizard.rightLeg.rotation.x = THREE.MathUtils.damp(
        wizard.rightLeg.rotation.x,
        legBase - swing,
        7,
        dt,
      );

      // Seamless hierarchical scarf hinge rotation driven by wind + velocity
      const scarfSpeed = isFlyingLike ? 11.5 : 3.2;
      const scarfAmp = isFlyingLike ? 0.18 : 0.055;
      for (let i = 0; i < wizard.scarfSegments.length; i++) {
        const seg = wizard.scarfSegments[i];
        seg.rotation.z =
          Math.sin(elapsed * scarfSpeed - i * 0.75) * scarfAmp +
          (i === 0 ? THREE.MathUtils.clamp(-velX * 0.04, -0.35, 0.35) : 0);
        seg.rotation.x =
          i === 0
            ? 0.28 + (isFlyingLike ? 0.35 : 0)
            : Math.cos(elapsed * scarfSpeed * 0.7 - i) * 0.05;
      }

      // Golden winged orb gracefully hovers in upper-right margin away from center headlines
      const orbMarginX = isMobile ? 0.63 : 0.76;
      const orbX =
        halfW * orbMarginX + Math.sin(elapsed * 0.8) * (isMobile ? 0.1 : 0.3);
      const orbY =
        halfH * (isMobile ? 0.68 : 0.52) + Math.sin(elapsed * 1.45) * 0.28;
      orb.root.scale.setScalar(isMobile ? 0.48 : 0.72);
      orb.root.position.x = THREE.MathUtils.damp(
        orb.root.position.x,
        orbX,
        2.6,
        dt,
      );
      orb.root.position.y = THREE.MathUtils.damp(
        orb.root.position.y,
        orbY,
        2.6,
        dt,
      );
      orb.root.rotation.y = elapsed * 0.9;
      const flap = Math.sin(elapsed * 26) * 0.65;
      orb.leftWing.rotation.z = flap;
      orb.rightWing.rotation.z = -flap;

      // Floating candles positioned strictly inside the outer gutters beyond the reading column
      const showCandles = window.innerWidth > 1800 && quality === 'Ultra';
      candleMesh.visible = showCandles;
      flameMesh.visible = showCandles;
      if (showCandles) {
        for (let i = 0; i < candleCount; i++) {
          const c = candleData[i];
          const cy = c.baseY + Math.sin(elapsed * c.speed + c.phase) * 0.14;
          const cx =
            c.side * (halfW * 0.93 * (1 - c.z / camera.position.z) + c.lane);
          _dummy.position.set(cx, cy, c.z);
          _dummy.scale.setScalar(c.scale);
          _dummy.rotation.set(0, 0, Math.sin(elapsed * 0.6 + c.phase) * 0.02);
          _dummy.updateMatrix();
          candleMesh.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(cx, cy + 0.27 * c.scale, c.z);
          const flicker = 0.85 + Math.sin(elapsed * 9 + c.phase * 2.1) * 0.18;
          _dummy.scale.set(c.scale, c.scale * flicker, c.scale);
          _dummy.updateMatrix();
          flameMesh.setMatrixAt(i, _dummy.matrix);
        }
        candleMesh.instanceMatrix.needsUpdate = true;
        flameMesh.instanceMatrix.needsUpdate = true;
      }

      // External burst signal reaction
      if (burstRef.current.count !== lastBurstCount) {
        lastBurstCount = burstRef.current.count;
        const bx =
          burstRef.current.targetX !== undefined
            ? burstRef.current.targetX * halfW
            : wizard.root.position.x;
        const by =
          burstRef.current.targetY !== undefined
            ? burstRef.current.targetY * halfH
            : wizard.root.position.y + 0.65;
        spawnBurst(bx, by, 0.5, burstRef.current.color, 34);
      }

      // Courier owl flight signal
      if (owlRef.current !== lastOwlCount) {
        lastOwlCount = owlRef.current;
        owlFlightProgress = 0;
        owl.root.visible = true;
      }
      if (owlFlightProgress >= 0) {
        owlFlightProgress += dt * 0.32;
        const t = owlFlightProgress;
        owl.root.position.set(
          -halfW * 1.15 + t * halfW * 2.3,
          halfH * 0.45 + Math.sin(t * Math.PI * 2) * 0.38,
          0.8,
        );
        owl.root.rotation.y = Math.PI * 0.48;
        const owlFlap = Math.sin(elapsed * 12) * 0.6;
        owl.leftWing.rotation.z = owlFlap;
        owl.rightWing.rotation.z = -owlFlap;
        if (owlFlightProgress > 1.05) {
          owlFlightProgress = -1;
          owl.root.visible = false;
        }
      }

      // Particle simulation
      let dirtyParticles = false;
      for (let i = 0; i < particleCount; i++) {
        if (lifetimes[i] > 0) {
          lifetimes[i] -= dt;
          positions[i * 3] += velocities[i * 3] * dt;
          positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
          positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
          velocities[i * 3 + 1] -= 1.1 * dt;
          if (lifetimes[i] <= 0) {
            positions[i * 3 + 1] = -999;
          }
          dirtyParticles = true;
        }
      }
      if (dirtyParticles) {
        pGeo.attributes.position.needsUpdate = true;
      }

      if (character) {
        wizard.broom.visible = false;
        character.update(m.state, dt, wizard.body.rotation.y);
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(updateAndRender);
      } else {
        frameId = requestAnimationFrame(updateAndRender);
      }
    }

    // Kick off first render loop
    if (isSoftwareGl) {
      updateAndRender();
    } else {
      frameId = requestAnimationFrame(updateAndRender);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      character?.dispose();
      wizard.dispose();
      owl.dispose();
      orb.dispose();
      candleGeo.dispose();
      candleMat.dispose();
      flameGeo.dispose();
      flameMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      sparkTexture.dispose();
      reflections.dispose();
      candleMesh.dispose();
      flameMesh.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mascotRef, quality]);

  return (
    <div
      ref={mountRef}
      data-testid="magical-webgl-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20"
    />
  );
}
