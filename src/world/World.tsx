import { portraitWidth } from './celestial';
import { cardHeight, cardWidth } from './cardArt';
import { DeveloperCaption } from '../components/DeveloperCaption';
import { Sun, MoonStar, Leaf } from 'lucide-react';
import { tour } from '../data/tour';
import { useStatus } from '../registration/Availability';
import { money } from '../registration/api';
import { passes, developers, pending, sponsors } from '../data/programme';
import { wizardSmoke } from './flight';
import { models, modelUrls, textures } from './delivery';
import { Countdown } from '../components/AcademyExtras';
import { createGoldenOrbRig } from '../wizard/wizardRigBuilder';
import { Canvas, useThree, useLoader, useFrame } from '@react-three/fiber';
import {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  Suspense,
} from 'react';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TourMotion, floorAt } from './tourMotion';
import { mentor } from './guide';
import { type RoomItem, castle, names, items, accents, labels } from './rooms';
import { pitch, rise } from './stone';
import {
  FACULTY_PORTRAITS,
  SECTION_ORDER,
  type SectionId,

} from '../data/symposiumData';
import { academyAudio } from '../utils/audio';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeOff,
  Map,
  Settings2,
  Mouse,
  Compass,
  Move,
  X,
} from 'lucide-react';
import './world.css';
type Props = {
  phone: boolean;
  index: number;
  go: (id: SectionId) => void;
  read: (itemIndex?: number) => void;
  open: (e: RoomItem) => void;
  quality: string;
  adapt?: (quality: string) => void;
  register: () => void;
  portrait: (index: number) => void;
  guide: string;
  still: boolean;
  instantHome: boolean;
  map: () => void;
  audio: boolean;
  sound: () => void;
  lit: (ready: boolean) => void;
  fail: () => void;
  paused: boolean;
  orb: () => void;
  chat: () => void;
};
type SceneProps = Props & {
  roaming: boolean;
  roam: (v: boolean) => void;
  settled: boolean;
  ready: () => void;
  say: (s: string) => void;
  hint: (s: string) => void;
  travel: (phase: TourMotion['panel']) => void;
  command: { name: string } | null;
  selected: number;
  select: (j: number) => void;
  nameplates: React.RefObject<HTMLDivElement | null>;
  coverLabels: React.RefObject<HTMLDivElement | null>;
  skip: number;
};
const configureModels = (loader: GLTFLoader) => loader.setMeshoptDecoder(MeshoptDecoder);
// Start both batches together. Otherwise the texture hook suspends before
// the model loader can start a single download.
// These textures are same-origin. Leave crossOrigin unset so WebKit can
// reuse the invitation and vellum preloads made by the HTML and CSS.
const textureLoader = new T.TextureLoader();
delete (textureLoader as Partial<T.TextureLoader>).crossOrigin;
useLoader.preload(textureLoader, textures);
useLoader.preload(GLTFLoader, modelUrls, configureModels);
const roomNotes: Partial<Record<SectionId, string>> = {
  lab: 'View workshop availability.',
  sponsors: sponsors.length ? sponsors.map(s => s.name).join(' · ') : pending,
  contact: 'Reach the organising team for symposium enquiries.',
  register: 'Choose a pass or restore your Cryptera ID.',
};

function Chamber(p: SceneProps) {
  const { gl, camera, scene, size, invalidate } = useThree();
  const maps = useLoader(textureLoader, textures);
  const files = useLoader(GLTFLoader, modelUrls, configureModels);
  const stage = useMemo(() => {
    const assets = Object.fromEntries(
      models.map((name, i) => [name, files[i]]),
    );
    const kit = castle(maps, assets, p.phone);
    const root = new T.Group();
    // Start with just the visible room. Populate the sparse cache
    // between frames, or immediately if travel reaches a room first.
    const rooms: ReturnType<typeof kit.build>[] = [];
    const ensureRoom = (index: number) => (rooms[index] ??= kit.build(index));
    ensureRoom(p.index);

    const mage = mentor(assets.wizard);
    const orb = createGoldenOrbRig();
    orb.root.scale.setScalar(0.49);
    orb.root.userData.action = 'orb';
    root.add(orb.root);
    root.add(mage.root);
    const wake = wizardSmoke(mage.root);
    root.add(wake.cloud);
    const feet = new T.Group();
    kit.shadow(feet, 0, 0, 0, 1.8);
    root.add(feet);
    const moon = new T.DirectionalLight('#bddbff', 1.24);
    root.add(moon, moon.target);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.normalBias = 0.029;
    Object.assign(moon.shadow.camera, {
      left: -7,
      right: 7,
      top: 7,
      bottom: -7,
      far: 35,
    });
    const sconces = Array.from(
      { length: 6 },
      () => new T.PointLight('#ff9b47', 23, 10, 1.8),
    );
    const fill = new T.PointLight('#ffd199', 6, 7);
    const rim = new T.PointLight('#8dc7ff', 63, 14);
    root.add(...sconces, fill, rim);
    const key = new T.HemisphereLight('#d9e0ff', '#a57861', 0.98);
    root.add(key);
    const ray = new T.Raycaster();
    const motion = Object.assign(new TourMotion(), {
      inverse: new T.Quaternion(),
      forward: 0,
      side: 0,
      look: 0,
      pitch: 0,
      playerX: 0,
      playerY: 0,
      hover: -1,
      caught: -100,
      light: true,
    });
    return {
      tint: new T.Color(),
      wake,
      rooms,
      ensureRoom,
      root,
      orb,
      mage,
      feet,
      moon,
      sconces,
      fill,
      rim,
      ray,
      motion,
    };
  }, [files, maps]);
  const {
    rooms,
    root,
    orb,
    mage,
    feet,
    moon,
    sconces,
    fill,
    rim,
    ray,
    motion: m,
  } = stage;
  const latest = useRef(p);
  latest.current = p;
  const coverCenter = useMemo(() => new T.Vector3(), []);
  const coverRight = useMemo(() => new T.Vector3(), []);
  const coverBottom = useMemo(() => new T.Vector3(), []);
  const galleryCenter = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (!p.phone || p.roaming || SECTION_ORDER[p.index] !== 'developers') return;
    const header = document.querySelector('header.sky');
    const panel = p.nameplates.current?.parentElement?.querySelector<HTMLElement>('.inscription');
    if (!header || !panel) return;
    const measure = () => {
      galleryCenter.current = (header.getBoundingClientRect().bottom + panel.offsetTop) / 2;
      invalidate();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(panel);
    measure();
    return () => {
      observer.disconnect();
      galleryCenter.current = null;
    };
  }, [p.phone, p.roaming, p.index, p.nameplates, size.height, size.width, invalidate]);
  const viewDirection = useMemo(() => new T.Vector3(), []);
  const keys = useRef(new Set<string>());
  const visited = useRef(new Set<string>());

  const firstFrame = useRef<number | null>(null);
  useLayoutEffect(() => {
    scene.background = new T.Color('#101b38');
    scene.fog = new T.FogExp2('#24365a', 0.041);
    const report = () => latest.current.fail();
    gl.domElement.addEventListener('webglcontextlost', report);
    invalidate();
    return () => {
      if (firstFrame.current !== null) cancelAnimationFrame(firstFrame.current);
      firstFrame.current = null;
      gl.domElement.removeEventListener('webglcontextlost', report);
      stage.wake.dispose();
      mage.dispose();
      moon.shadow.dispose();
      const shared = new Set<T.Material | T.BufferGeometry | T.Texture>();
      files.forEach((asset) =>
        asset.scene.traverse((o) => {
          if (o instanceof T.Mesh) {
            shared.add(o.geometry);
            shared.add(o.material);
          }
        }),
      );
      const dispose = new Set<T.Material | T.BufferGeometry | T.Texture>();
      rooms.forEach((room) => {
        if (!room.space.parent) root.add(room.space);
      });
      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Sprite) {
          if (!shared.has(o.material)) {
            dispose.add(o.material);
            if (o.material.map && !maps.includes(o.material.map))
              dispose.add(o.material.map);
          }
          if (o instanceof T.InstancedMesh) o.dispose();
          if (o instanceof T.Mesh && !shared.has(o.geometry))
            dispose.add(o.geometry);
        }
      });
      dispose.forEach((o) => o.dispose());
    };
  }, [stage]);
  useEffect(() => {
    if (p.paused) return;
    // Prepare one room per idle slice. On a long flight, build the intervening
    // rooms during takeoff so they don't all allocate on crossing a doorway.
    const queue: number[] = [];
    if (p.settled) {
      if (p.index + 1 < names.length) queue.push(p.index + 1);
    } else if (m.travel && !p.still) {
      const start = Math.floor((12 - m.z) / pitch);
      const step = Math.sign(p.index - start);
      for (let d = 1; d < Math.abs(p.index - start); d++) queue.push(start + d * step);
    }
    let handle = 0;
    function schedule() {
      while (queue.length && rooms[queue[0]]) queue.shift();
      if (!queue.length) return;
      handle = window.requestIdleCallback
        ? window.requestIdleCallback(prepare, { timeout: p.settled ? 1200 : 140 })
        : window.setTimeout(prepare, p.settled ? 400 : 64);
    }
    function prepare() {
      if (document.hidden || latest.current.paused) return;
      const next = queue.shift()!;
      if (!rooms[next]) {
        const room = stage.ensureRoom(next);
        void gl.compileAsync(room.props, camera, scene);
      }
      schedule();
    }
    schedule();
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, [stage, p.index, p.settled, p.paused, p.still, gl, camera, scene]);

  useLayoutEffect(() => {
    keys.current.clear();
    m.side = 0;
    m.hover = -1;
    const instant = p.still || (p.instantHome && p.index === 0);
    m.go(p.index, mage.root, instant);
    const destination = stage.ensureRoom(p.index);
    if (SECTION_ORDER[p.index] === 'developers') {
      destination.icons.forEach(frame => frame.userData.loadPortrait?.(invalidate));
    }
    invalidate();
    p.travel(m.panel);
    p.say('');
    p.hint('');
  }, [p.index, p.still, p.instantHome, p.skip, stage, invalidate]);
  // On phones, composite the original canvases with the names at screen
  // resolution. Restore the 3D planes for travel and free camera movement.
  useLayoutEffect(() => {
    if (!p.phone || !p.settled || p.roaming || SECTION_ORDER[p.index] !== 'developers') return;
    const slots = p.nameplates.current?.querySelectorAll('.portrait-photo');
    if (!slots) return;
    const frames = stage.ensureRoom(p.index).icons;
    const unmount = Array.from(slots, (slot, j) => frames[j].userData.mountPortrait(slot));
    invalidate();
    return () => {
      unmount.forEach(restore => restore());
      invalidate();
    };
  }, [stage, p.index, p.phone, p.settled, p.roaming, p.nameplates, invalidate]);
  useEffect(() => {
    if (p.command && !p.still) m.interact(p.command.name);
  }, [p.command]);
  useEffect(() => {
    if (p.phone || p.paused || p.roaming || p.guide === 'Off' || !items(p.index).length)
      return;
    const e = items(p.index)[p.selected];
    if (!e || visited.current.has(e.id)) return;
    const t = setTimeout(() => {
      if (
        m.travel ||
        m.state !== 'IDLE' ||
        document.querySelector('dialog[open]') ||
        document.hidden
      )
        return;
      visited.current.add(e.id);
      p.say(e.title + ' · ' + e.mascotTip);
    }, 3100);
    return () => clearTimeout(t);
  }, [p.phone, p.index, p.selected, p.guide, p.paused, p.roaming, stage]);
  useEffect(() => {
    const el = gl.domElement;
    let pending = 0;
    let down: number[] | null = null,
      drag = false,
      lastRay = 0;
    function pick(e: PointerEvent) {
      const pt = new T.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      );
      ray.setFromCamera(pt, camera);
      const r = stage.ensureRoom(latest.current.index);
      if (m.travel) {
        return mage.root.visible &&
          ray
            .intersectObject(mage.root)
            .some((hit) => !(hit.object instanceof T.Sprite))
          ? { action: 'mage' }
          : null;
      }
      // The guide's hat can overlap a floating cover in the library.
      if (latest.current.index === 1 && r.props.visible) {
        const cover = ray.intersectObjects(r.covers, false)[0];
        if (cover) return cover.object.parent!.parent!.userData;
      }
      // The wizard and floating candles can cross a portrait on small screens.
      if (SECTION_ORDER[latest.current.index] === 'developers' && r.props.visible) {
        const portraitHit = ray.intersectObjects(r.icons, true)
          .find(hit => !(hit.object instanceof T.Sprite));
        if (portraitHit) {
          let node = portraitHit.object;
          while (node.parent && !node.userData.action) node = node.parent;
          if (portraitHit.uv) {
            node.userData.aimX = portraitHit.uv.x - .5;
            node.userData.aimY = portraitHit.uv.y - .5;
          }
          return node.userData;
        }
      }
      const hits = ray.intersectObjects([
        ...(orb.root.visible ? [orb.root] : []),
        r.props,
        ...r.space.children[0].children.filter((o) => o.visible && o.userData.action),
        ...(mage.root.visible ? [mage.root] : []),
      ]);
      for (const hit of hits) {
        if (hit.object instanceof T.Sprite) continue;
        let o: T.Object3D | null = hit.object;
        while (o) {
          if (o === mage.root) return { action: 'mage' };
          if (o.userData.action) return o.userData;
          o = o.parent;
        }
      }
      return null;
    }
    function press(e: PointerEvent) {
      down = [e.clientX, e.clientY, m.look, m.pitch];
      drag = false;
      el.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      const p = latest.current;
      if (down) {
        const dx = e.clientX - down[0],
          dy = e.clientY - down[1];
        if (Math.hypot(dx, dy) > 6) drag = true;
        if (
          drag &&
          !m.travel &&
          (p.roaming || SECTION_ORDER[p.index] !== 'developers') &&
          !(e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx))
        ) {
          m.look = T.MathUtils.clamp(down[2] - (dx / innerWidth) * 2, -1, 1);
          m.pitch = T.MathUtils.clamp(
            down[3] + (dy / innerHeight) * 0.72,
            -0.35,
            0.65,
          );
        }
        return;
      }
      m.playerX = e.clientX / innerWidth - 0.5;
      m.playerY = e.clientY / innerHeight - 0.5;
      if (m.travel || performance.now() - lastRay < 50) return;
      lastRay = performance.now();
      const target = pick(e),
        j = target?.j;
      m.hover = j ?? -1;
      if (j != null && items(p.index)[j]) p.select(j);
      const name =
        target?.action === 'item'
          ? SECTION_ORDER[p.index] === 'developers'
            ? developers[j]?.name
            : SECTION_ORDER[p.index] === 'pass'
            ? passes[j]?.name
            : items(p.index)[j]?.title || labels[p.index]
          : (
              {
                orb: 'Catch the winged orb',
                mage: 'Speak to the wizard',
                door: 'Open the doors',
                statue: 'Discover the hidden sigil',
                light: 'Toggle candlelight',
                shelf: labels[p.index],
              } as Record<string, string>
            )[target?.action];
      el.style.cursor = name ? 'pointer' : 'grab';
      p.hint(name || '');
    }
    function lift(e: PointerEvent) {
      if (!down) return;
      const dy = e.clientY - down[1],
        p = latest.current;
      if (
        e.pointerType === 'touch' &&
        Math.abs(dy) > 56 &&
        Math.abs(dy) > Math.abs(e.clientX - down[0])
      ) {
        m.look = down[2];
        m.pitch = down[3];
        // The tour container handles vertical gestures, including over controls.
        down = null;
        return;
      }
      down = null;
      if (drag || p.paused) return;
      const hit = pick(e);
      if (m.travel) {
        if (hit?.action === 'mage') p.chat();
        return;
      }
      if (!hit) {
        const point = ray.ray.intersectPlane(
          new T.Plane(new T.Vector3(0, 1, 0), -p.index * rise - 0.8),
          new T.Vector3(),
        );
        if (
          point &&
          Math.abs(point.x) < 3.4 &&
          point.z + p.index * pitch < -7 &&
          point.z + p.index * pitch > -13
        ) {
          if (p.index < names.length - 1) p.go(SECTION_ORDER[p.index + 1]);
          else p.read();
          return;
        }
        m.pitch = m.look = 0;
        return;
      }
      academyAudio.playSpellChime();
      if (hit.action === 'light') {
        m.light = !m.light;
        for (const f of rooms[p.index].flames)
          f.userData.velocity = (f.position.x < 0 ? -1 : 1) * 0.68;
      }
      if (hit.action === 'statue') {
        m.caught = m.time - 4;
        p.say(
          'A winged orb is circling the hall. Catch it before it moves away.',
        );
      }
      if (hit.action === 'orb') {
        m.caught = m.time;
        p.orb();
      }
      if (hit.action === 'door')
        SECTION_ORDER[p.index] === 'register' ? p.read() : p.go(SECTION_ORDER[p.index + 1]);
      if (hit.action === 'shelf') p.read();
      if (hit.action === 'item') {
        const target = rooms[p.index].icons[hit.j];
        if (!p.still && target && SECTION_ORDER[p.index] !== 'developers') target.userData.pulse = m.time;
        const ev = items(p.index)[hit.j];
        if (ev) {
          if (p.still || p.index !== 1) p.open(ev);
          else {
            clearTimeout(pending);
            target.userData.cover = target.getObjectByName('hinged-cover');
            pending = window.setTimeout(() => {
              if (
                !m.travel &&
                latest.current.index === 1 &&
                !latest.current.paused
              )
                p.open(ev);
            }, 430);
          }
        } else if (['pass', 'developers'].includes(SECTION_ORDER[p.index])) p.read(hit.j);
        else if (SECTION_ORDER[p.index] === 'owl-tower') p.portrait(hit.j);
        else p.read();
      }
      if (hit.action === 'mage') {
        p.chat();
      }
    }
    const cancel = () => {
      down = null;
      drag = false;
    };
    const downKey = (e: KeyboardEvent) => {
      if (
        latest.current.paused ||
        document.querySelector('dialog[open],[role=dialog]')
      )
        return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        keys.current.add(e.code);
        latest.current.roam(true);
      }
      if (e.code === 'Escape') latest.current.roam(false);
    };
    const upKey = (e: KeyboardEvent) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', downKey);
    window.addEventListener('keyup', upKey);
    window.addEventListener('blur', clear);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', lift);
    return () => {
      clearTimeout(pending);
      window.removeEventListener('keydown', downKey);
      window.removeEventListener('keyup', upKey);
      window.removeEventListener('blur', clear);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('pointerdown', press);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', lift);
    };
  }, [stage]);
  useEffect(() => {
    m.look = m.pitch = m.playerX = m.playerY = 0;
  }, [p.index]);
  useEffect(() => {
    if (!p.roaming) {
      m.look = m.pitch = 0;
      keys.current.clear();
    }
  }, [p.roaming]);
  const budget = useRef({ seconds: 0, frames: 0, fast: 0 });
  useEffect(() => {
    const sampling = p.quality === 'Low' ? 1 : p.quality === 'Medium' ? 2 : 4;
    for (const map of maps)
      if (map.anisotropy !== sampling) {
        map.anisotropy = sampling;
        map.needsUpdate = true;
      }
    const resolution = p.quality === 'Ultra' ? 1024 : 512;
    moon.shadow.map?.dispose();
    moon.shadow.map = null;
    moon.shadow.mapSize.set(resolution, resolution);
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    sconces.forEach(
      (light, i) => (light.visible = p.quality !== 'Low' || i >= 2),
    );
    budget.current = { seconds: 0, frames: 0, fast: 0 };
  }, [p.quality, stage]);
  useLayoutEffect(() => {
    // Reduced motion uses demand rendering and needs a frame after resuming.
    if (!p.paused) invalidate();
  }, [p.paused, invalidate]);
  useFrame((_, delta) => {
    // The room is attached below, inside the frame loop. Prepare it once
    // behind the invitation even while travel and input are paused.
    if (
      (p.paused && firstFrame.current !== null) ||
      document.hidden ||
      m.room < 0
    )
      return;
    if (firstFrame.current === null) {
      // R3F draws after useFrame. Reveal the canvas on the following frame.
      firstFrame.current = requestAnimationFrame(() => latest.current.ready());
    }

    if (p.adapt && !p.still && !p.paused && !m.travel && delta < 1) {
      const sample = budget.current;
      sample.seconds += delta;
      sample.frames++;
      if (sample.seconds >= (p.phone ? 1.5 : 3)) {
        const fps = sample.frames / sample.seconds;
        sample.fast = fps > 56 ? sample.fast + 1 : 0;
        if (fps < 36 && p.quality !== 'Low')
          p.adapt(p.quality === 'High' ? 'Medium' : 'Low');
        else if (sample.fast >= (p.phone ? 6 : 3) && p.quality === 'Low') p.adapt('Medium');
        sample.seconds = sample.frames = 0;
      }
    }
    if (
      m.travel ||
      p.roaming ||
      Math.floor(m.time * 15) !== Math.floor((m.time + delta) * 15)
    )
      moon.shadow.needsUpdate = true;
    const dt = p.paused ? 0 : Math.min(delta, 1 / 20);
    const aspect = size.width / size.height,
      narrow = aspect < 0.95;
    const previousPanel = m.panel;
    m.tick(dt, mage.root, aspect, p.still);
    if (m.panel !== previousPanel) p.travel(m.panel);
    const t = m.time;
    const bay = T.MathUtils.clamp(Math.floor((12 - m.z) / pitch), 0, names.length - 1),
      z0 = -pitch * bay,
      local = m.z - z0;
    if (!p.still) {
      moon.intensity = 1.24 + 0.22 * Math.sin(t * 0.35);
      if (scene.fog instanceof T.FogExp2)
        scene.fog.density = 0.041 + 0.003 * Math.sin(t * 0.24);
    }
    const base = floorAt(m.z - 1.65);
    // Keep the gallery still until the visitor explicitly chooses Look around.
    const galleryView = SECTION_ORDER[p.index] === 'developers' && !p.roaming;
    const x = p.still || galleryView ? 0 : m.playerX,
      y = p.still || galleryView ? 0 : m.playerY;
    const damp = (a: number, b: number, rate = 6) =>
      p.still ? b : T.MathUtils.damp(a, b, rate, dt);
    const k = keys.current;
    const stride = dt * 3.2,
      forward = +k.has('KeyW') - +k.has('KeyS'),
      strafe = +k.has('KeyD') - +k.has('KeyA');
    if (p.roaming && !m.travel) {
      const a = camera.rotation.y;
      m.forward = T.MathUtils.clamp(
        m.forward + stride * (Math.cos(a) * forward + Math.sin(a) * strafe),
        -2,
        p.index ? 3 : 14.7,
      );
      m.side = T.MathUtils.clamp(
        m.side + stride * (Math.cos(a) * strafe - Math.sin(a) * forward),
        -2.25,
        2.25,
      );
    } else {
      m.forward = damp(m.forward, 0);
      m.side = damp(m.side, 0);
    }
    const zoom = camera as T.PerspectiveCamera;
    const fov = narrow ? 70 : 54;
    if (zoom.fov !== fov) {
      zoom.fov = fov;
      zoom.updateProjectionMatrix();
    }
    const lift = m.lift;
    const rest = 1 - lift;
    const home = m.home;
    const yaw = narrow ? -0.055 : 0.085 + 0.11 * home;
    const tilt = narrow ? -0.405 + 0.075 * home : -0.073 + 0.126 * home;
    camera.position.set(
      damp(camera.position.x, -0.35 + rest * (x * 0.16 + m.side)),
      base + 1.65 + 0.19 * lift,
      m.z - m.forward,
    );
    // Lift already eases the turn. Follow it closely so the camera has
    // settled by the time the boots start to reform, especially on phones.
    const cameraRate = m.travel ? 16 : 6;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = damp(
      camera.rotation.y,
      rest * ((p.roaming ? 0 : yaw) - (galleryView ? 0 : m.look) - x * 0.045),
      cameraRate,
    );
    camera.rotation.x = damp(
      camera.rotation.x,
      rest * (tilt + (galleryView ? 0 : m.pitch) - y * 0.04) + lift * 0.07,
      cameraRate,
    );
    stage.ensureRoom(bay);
    if (local < -3 && bay + 1 < names.length) stage.ensureRoom(bay + 1);
    camera.updateMatrixWorld();
    rooms.forEach((r, i) => {
      // Hidden descendants otherwise still receive matrix updates every frame.
      if (i !== bay && !(i === bay + 1 && local < -3)) {
        if (r.space.parent) root.remove(r.space);
        return;
      }
      if (!r.space.parent) root.add(r.space);
      const offset = m.z + i * pitch;
      const open = T.MathUtils.smoothstep(-offset, 0.75, 5.35);
      r.doors.forEach((d, j) => (d.rotation.y = (j ? -1 : 1) * open * 1.56));
      // Leave the architecture in place. Only the floating exhibits
      // withdraw, so shelves never jump up through the floor on arrival.
      const exhibit = bay === i ? m.exhibit : 0;
      r.props.visible = offset > -2;
      r.props.scale.setScalar(narrow ? 0.72 : 1);
      const developerRoom = SECTION_ORDER[i] === 'developers';
      const desk = SECTION_ORDER[i] === 'register' || SECTION_ORDER[i] === 'contact';
      r.props.position.x = developerRoom ? (narrow ? 0 : 0.08)
        : desk ? (narrow ? -0.73 : -0.55) : (narrow ? -0.09 : 0);
      if (developerRoom) {
        r.props.scale.setScalar(narrow
          ? Math.min(.72, aspect * 1.36)
          : T.MathUtils.clamp(aspect / 1.8, .62, 1));
      }
      r.flames.forEach((o, j) => {
        o.visible =
          (p.quality !== 'Low' && (!p.phone || p.quality !== 'Medium') || j % 2 === 0) &&
          (p.roaming || o.position.z < offset + 0.8);
        if (!o.visible) return;
        o.userData.home ??= o.position.x;
        if (!p.still) {
          const h = Math.min(dt, 0.05);
          o.userData.velocity =
            ((o.userData.velocity || 0) +
              (o.userData.home - o.position.x) * 19 * h) *
            Math.exp(-2 * h);
          o.position.x += o.userData.velocity * h;
          o.rotation.z = -o.userData.velocity * 0.27;
          o.userData.baseY ??= o.position.y;
          o.position.y = o.userData.baseY - 0.065 * Math.cos(t + j);
        }
      });
      const wallView = r.updateWall(camera, gl.shadowMap.enabled);
      r.updateScenery(camera, m.light, wallView);
      r.torches.forEach((o) => (o.visible = m.light));
      if (!r.props.visible) return;
      r.updateShelves?.(camera, gl.shadowMap.enabled);
      if (SECTION_ORDER[i] === 'register') {
        const owl = r.props.getObjectByName('post-owl')!;
        const phase = p.still ? 0 : t * 0.68;
        owl.position.set(
          3.6 * Math.sin(phase),
          3.65 + 0.23 * Math.sin(phase * 2),
          -2 + 3 * Math.cos(phase),
        );
        owl.rotation.y = Math.atan2(
          3.6 * Math.cos(phase),
          -3 * Math.sin(phase),
        );
        owl.rotation.z = -0.21;
        for (const part of owl.children)
          if (part.name === 'wing')
            part.rotation.z =
              Math.sign(part.position.x) * (0.17 + 0.56 * Math.sin(phase * 19));
      }
      // Move the whole row along the shield plane so the projected cards
      // and their 3D tap targets stay together without changing their size.
      const rowY = narrow ? (size.height < 660 ? 1.64 : 1.94) : 1.55 / r.props.scale.x;
      let rowShift = 0;
      if (developerRoom && narrow && galleryCenter.current !== null && exhibit > 0) {
        const center = camera.worldToLocal(r.props.localToWorld(coverCenter.set(0, rowY, -.35)));
        const targetY = (1 - 2 * galleryCenter.current / size.height) * -center.z / zoom.projectionMatrix.elements[5];
        rowShift = (targetY - center.y) / r.props.scale.y * exhibit;
      }
      r.icons.forEach((o, j) => {
        o.visible = exhibit > 0;
        o.scale.setScalar(exhibit);
        const riseIn = (1 - exhibit) * .46;
        if (developerRoom) {
          // Put the three frames on one plane facing the resting camera.
          if (narrow) o.scale.setScalar(exhibit * .88);
          // Leave room for each trail between shields on wider screens.
          o.position.x = (j - 1) * (narrow ? 1.96 : 2.10);
          o.position.y = rowY;
          o.position.z = -.35 - o.position.x * Math.tan(yaw);
          o.rotation.set(tilt, yaw, 0, 'YXZ');
          o.translateY(rowShift);
          const focus = o.userData.focus = damp(o.userData.focus ?? 0,
            !p.still && !m.travel && m.hover === j ? 1 : 0, 7);
          if (!p.still) {
            // Stagger the shields and lift within their plane to avoid zooming.
            const wave = Math.sin(t * Math.PI / 2.3 - j * 1.25);
            const lift = (j === 1 ? .13 : .03) + .055 * wave + .045 * focus;
            const clearance = narrow || size.height >= 480 ? 1 : .45;
            o.translateY(lift * clearance * o.scale.y);
          }
          o.userData.reflection.set((o.userData.aimX ?? 0) * focus, (o.userData.aimY ?? 0) * focus, focus);
          if (o.visible) o.userData.fire(p.still ? 0 : t);
          return;
        }
        const pulse = t - o.userData.pulse;
        if (pulse >= 0) {
          o.scale.setScalar(
            exhibit * (1 + 0.18 * Math.sin(Math.PI * Math.min(1, pulse / 0.48))),
          );
          if (o.userData.cover)
            o.userData.cover.rotation.y =
              -2.68 *
              T.MathUtils.smoothstep(Math.min(pulse, 1.21 - pulse), 0, 0.48);
          if (pulse >= 1.21) {
            delete o.userData.pulse;
            delete o.userData.cover;
          }
        }
        o.userData.start ??= o.position.y;
        o.position.y =
          o.userData.start +
          (narrow ? (SECTION_ORDER[i] === 'pass' ? 0.32 : 0.65) : 0) -
          riseIn +
          Math.sin(t * 1.6 + j) * 0.075;
        o.rotation.y = Math.sin(t * 0.56 + j) * 0.11 - j * 0.06 - 0.04;
        o.position.z = damp(
          o.position.z,
          (i === 1 ? 0 : -0.35) + (m.hover === j ? 0.5 : 0),
        );
      });
    });
    // Keep lettering and phone portraits sharp even when the scene is downsampled.
    const cardLabels = p.nameplates.current;
    if (cardLabels) {
      // The destination changes at departure. Follow the rendered room
      // instead, including the first and last visible frames of travel.
      const hide = SECTION_ORDER[bay] !== 'developers' || !m.exhibit || p.roaming;
      if (cardLabels.hidden !== hide) cardLabels.hidden = hide;
      if (!hide) {
        rooms[bay].icons.forEach((frame, j) => {
          // The HTML controls share the shield's centre, scale and rotation.
          frame.updateWorldMatrix(true, false);
          const left = coverCenter.set(-portraitWidth / 2, 0, 0)
            .applyMatrix4(frame.matrixWorld).project(camera);
          const right = coverRight.set(portraitWidth / 2, 0, 0)
            .applyMatrix4(frame.matrixWorld).project(camera);
          const a = (right.x - left.x) * size.width / 1120;
          const b = (left.y - right.y) * size.height / 1120;
          const x = (1 + left.x) * size.width / 2 - (cardWidth - 560) / 2 * a + cardHeight / 2 * b;
          const y = (1 - left.y) * size.height / 2 - (cardWidth - 560) / 2 * b - cardHeight / 2 * a;
          const label = cardLabels.children[j] as HTMLDivElement;
          label.style.transform = `matrix(${a},${b},${-b},${a},${x},${y})`;
        });
      }
    }
    const labels = p.coverLabels.current;
    if (labels) {
      const hide = bay !== 1 || !m.exhibit || p.roaming;
      if (labels.hidden !== hide) labels.hidden = hide;
      if (!labels.hidden) {
        const opacity = String(T.MathUtils.smoothstep(m.exhibit, .32, .82));
        if (labels.style.opacity !== opacity) labels.style.opacity = opacity;
        // Follow both projected axes of the hinged cover. Use a 2D transform
        // so WebKit paints the lettering in the same layer as the other labels.
        const hw = size.width / 2,
          hh = size.height / 2;
        rooms[1].covers.forEach((plate, j) => {
          const label = labels.children[j] as HTMLElement;
          const { width, height } = plate.geometry.parameters;
          plate.updateWorldMatrix(true, false);
          const center = coverCenter
            .set(0, 0, 0)
            .applyMatrix4(plate.matrixWorld)
            .project(camera);
          const right = coverRight
            .set(width / 2, 0, 0)
            .applyMatrix4(plate.matrixWorld)
            .project(camera)
            .sub(center);
          const bottom = coverBottom
            .set(0, -height / 2, 0)
            .applyMatrix4(plate.matrixWorld)
            .project(camera)
            .sub(center);
          const pixels = right.x * size.width;
          const hidden =
            pixels < 36 || rooms[1].icons[j].userData.cover != null;
          if (label.hidden !== hidden) label.hidden = hidden;
          if (hidden) return;
          label.classList.toggle('compact', pixels < 100);
          const x = (1 + center.x - right.x - bottom.x) * hw;
          const y = (1 - center.y + right.y + bottom.y) * hh;
          label.style.transform = `matrix(${(right.x * hw) / 150},${(-right.y * hh) / 150},${(bottom.x * hw) / 220},${(-bottom.y * hh) / 220},${x},${y})`;
        });
      }
    }
    // Blend the lighting rig across the doorway in either direction.
    const next = Math.min(names.length - 1, bay + 1);
    const mix = T.MathUtils.smoothstep(-local, 5, 12);
    const lightRoom = T.MathUtils.lerp(bay, next, mix);
    const y0 = lightRoom * rise;
    const lightZ = -lightRoom * pitch;
    moon.position.set(3, y0 + 10, lightZ + 3);
    moon.target.position.set(0, y0, lightZ - 2);
    sconces.forEach((l, i) => {
      l.position.set(
        (i % 2 ? 1 : -1) * 3.36,
        y0 + 2.05,
        lightZ + (i < 2 ? -6.5 : i < 4 ? 1.8 : 6.1),
      );
      l.intensity = m.light ? 29 + Math.sin(t * 5 + i) * 1.9 : 0;
    });
    rim.color.set(accents[bay]).lerp(stage.tint.set(accents[next]), mix);
    rim.position.set(0, y0 + 5, lightZ - 8);
    rim.intensity = 95;
    fill.position.set(0.85, base + 2.5, m.z - 1.55);
    orb.root.visible =
      !m.travel &&
      t - m.caught > 3.9 &&
      (p.roaming || t - m.caught < 15);
    orb.root.position.set(
      0.8 + 1.24 * Math.sin(t * 0.86),
      base + 2.58 + 0.43 * Math.cos(t * 1.24),
      m.z - 3.8 + Math.sin(t * 0.5) * 0.5,
    );
    orb.leftWing.rotation.z = Math.sin(t * 15) * 0.8;
    orb.rightWing.rotation.z = -orb.leftWing.rotation.z;
    const actor = mage.root;
    actor.visible = p.guide === '3D' && m.roomHasGuide;
    if (actor.visible && (p.roaming || m.look || m.pitch)) {
      viewDirection.copy(actor.position).sub(camera.position);
      viewDirection.y += actor.scale.y;
      viewDirection.applyQuaternion(m.inverse.copy(camera.quaternion).invert());
      const extent = -viewDirection.z * Math.tan((zoom.fov * Math.PI) / 360);
      actor.visible =
        Math.abs(viewDirection.x) < extent * aspect + 1 &&
        Math.abs(viewDirection.y) < extent + 1;
    }
    stage.wake.update(actor, m.smoke, t);
    actor.visible = actor.visible && !m.concealed;
    feet.visible = actor.visible;
    if (actor.visible) {
      feet.scale.setScalar(actor.scale.x * (1 - T.MathUtils.smoothstep(m.smoke, .58, .86)));
      feet.position.copy(actor.position);

      mage.update(
        p.still ? 0 : dt,
        t,
        m.pose,
        x,
        m.elapsed,
        p.quality,
        m.compression,
      );
    }
  });
  return <primitive object={root} />;
}
export default function World(p: Props) {
  const { data: registration } = useStatus();
  const menu = useRef<HTMLDialogElement>(null);
  const [actions, expand] = useState(false);
  const [command, perform] = useState<{ name: string } | null>(null);
  const [covered, cover] = useState(document.hidden);
  useEffect(() => {
    const check = () =>
      cover(document.hidden || !!document.querySelector('dialog[open]'));
    // React can detach an open dialog before its cleanup calls close().
    // Its open attribute change then happens outside the observed document.
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            record.type === 'attributes' ||
            [...record.removedNodes, ...record.addedNodes].some(
              (node) =>
                node instanceof Element && !node.classList.contains('wand-spark') &&
                (node.matches('dialog') || node.querySelector('dialog[open]')),
            ),
        )
      )
        check();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  function interact() {
    p.chat();
    expand(false);
    menu.current?.showModal();
  }
  const nameplates = useRef<HTMLDivElement>(null);
  const coverLabels = useRef<HTMLDivElement>(null);
  const [roaming, roam] = useState(false);
  const [ready, setReady] = useState(false),
    [panel, setPanel] = useState<{ phase: TourMotion['panel']; room: number }>({
      phase: 'settled', room: p.index,
    }),
    [text, say] = useState(''),
    [hint, setHint] = useState(''),
    [selected, select] = useState(0),
    [skip, setSkip] = useState(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const last = useRef({ at: -2000, dir: 0, sum: 0, when: 0 });
  const i = p.index;
  const travel = panel.phase !== 'settled';
  // Keep the departing copy mounted until it has faded, even though the
  // navigation already identifies the destination.
  const obscured = panel.phase === 'leaving' || panel.phase === 'crossing';
  const page = panel.room;
  const entries = items(page);
  const step = (n: number) => {
    if (i + n >= 0 && i + n < names.length) p.go(SECTION_ORDER[i + n]);
  };
  useEffect(() => {
    roam(false);
    select(0);
    say('');
    setHint('');
  }, [i]);
  useEffect(() => {
    if (text) {
      const t = setTimeout(() => say(''), 6500);
      return () => clearTimeout(t);
    }
  }, [text]);
  useLayoutEffect(() => {
    function wheel(e: WheelEvent) {
      if (
        p.paused ||
        document.querySelector('dialog[open],[role=dialog]') ||
        e.ctrlKey ||
        !e.deltaY
      )
        return;
      const now = performance.now(),
        input = last.current,
        dir = Math.sign(e.deltaY);
      const reverse = dir !== input.dir;
      if (now - input.at < (reverse ? 260 : 1050) || (travel && !reverse))
        return;
      if (now - input.when > 175 || input.sum * dir < 0) input.sum = 0;
      input.when = now;
      input.sum += e.deltaY * (e.deltaMode ? 40 : 1);
      if (Math.abs(input.sum) < (travel ? 92 : 52)) return;
      input.sum = 0;
      if (i + dir < 0 || i + dir >= names.length) return;
      input.dir = dir;
      input.at = now;
      step(dir);
    }
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        p.paused ||
        document.querySelector('dialog[open],[role=dialog]')
      )
        return;
      if (
        e.altKey || e.ctrlKey || e.metaKey ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.closest('input, select, textarea')))
      ) return;
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) step(1);
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) step(-1);
    }
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
    };
  }, [travel, i, p.paused, p.go]);
  return (
    <div
      className={'journey3d' + (roaming ? ' roaming' : '')}
      data-presentation={panel.phase}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        const target = e.target as Element;
        const panel = target.closest('.inscription');
        const scrolling = panel && panel.scrollHeight > panel.clientHeight &&
          getComputedStyle(panel).overflowY === 'auto';
        swipe.current = e.touches.length === 1 && !scrolling && !target.closest('dialog')
          ? { x: touch.clientX, y: touch.clientY } : null;
      }}
      onTouchCancel={() => { swipe.current = null; }}
      onTouchEnd={(e) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || p.paused || travel) return;
        const touch = e.changedTouches[0];
        const dy = start.y - touch.clientY;
        if (Math.abs(dy) > 56 && Math.abs(dy) > Math.abs(start.x - touch.clientX))
          step(Math.sign(dy));
      }}
      aria-label="Castle tour"
      inert={p.paused}
      role="main"
    >
      <Canvas
        style={{
          opacity: ready ? 1 : 0,
          transition: p.still ? 'none' : 'opacity 280ms ease-out',
        }}
        frameloop={
          covered || p.paused || (p.still && !roaming) ? 'demand' : 'always'
        }
        shadows={
          p.quality === 'Low' || p.quality === 'Medium' ? false : 'percentage'
        }
        dpr={
          p.quality === 'Low'
            ? 0.68
            : p.quality === 'Medium'
              ? 0.9
              : p.quality === 'Ultra'
                ? Math.min(devicePixelRatio, 1.65)
                : 1
        }
        camera={{ near: 0.045, far: 52, position: [0, 1.65, 10] }}
        gl={{
          // Context attributes are fixed at creation. Keep smooth edges
          // unless this phone starts with a constrained render budget.
          antialias: !p.phone || p.quality !== 'Low',
          powerPreference: 'default',
          toneMapping: T.ACESFilmicToneMapping,
          toneMappingExposure: 1.35,
        }}
      >
        <Suspense fallback={null}>
          <Chamber
            {...p}
            paused={p.paused || covered}
            command={command}
            chat={interact}
            roaming={roaming}
            roam={roam}
            settled={ready && !travel && !covered && !p.paused}
            ready={() => {
              setReady(true);
              p.lit(true);
            }}
            travel={(phase) => setPanel(previous => ({
              phase,
              room: phase === 'leaving' ? previous.room : i,
            }))}
            say={say}
            hint={setHint}
            selected={selected}
            select={select}
            nameplates={nameplates}
            coverLabels={coverLabels}
            skip={skip}
          />
        </Suspense>
      </Canvas>
      <dialog
        className="atlas wizard-menu"
        ref={menu}
        aria-label="Wizard"
        onClick={(e) => {
          if (e.target === menu.current) menu.current.close();
        }}
      >
        <div>
          <button
            className="float-right"
            aria-label="Close"
            onClick={() => menu.current?.close()}
          >
            <X />
          </button>
          {i === 0 ? (
            <>
              <h2>About Cryptera 2K27</h2>
              <div className="wizard-story">
                <p>
                  Cryptera 2K27 is an exciting and dynamic national-level technical
                  symposium organized by the Department of Computer Science and
                  Engineering at Coimbatore Institute of Technology.
                </p>
                <p>
                  This premier event serves as a platform for tech enthusiasts,
                  innovators, and students from across the country to showcase
                  their knowledge, skills, and creativity in the rapidly evolving
                  fields of computer science and engineering.
                </p>
              </div>
            </>
          ) : (
            <>
              <h2>The academy guide</h2>
              <p>{entries[selected]?.mascotTip || 'What would you like to see?'}</p>
            </>
          )}
          <button
            className="row"
            aria-expanded={actions}
            onClick={() => expand(!actions)}
          >
            Interact with Wizard <span aria-hidden="true">✧</span>
          </button>
          {actions &&
            Object.entries({
              dance: 'Dance',
              laugh: 'Laugh',
              wave: 'Wave',
              cast: 'Cast a Spell',
            }).map(([name, label]) => (
              <button
                className="row"
                key={name}
                onClick={() => {
                  menu.current?.close();
                  perform({ name });
                  say(p.still ? label + ' · Motion reduced' : '');
                  if (name === 'cast') academyAudio.playSpellChime();
                }}
              >
                {label}
              </button>
            ))}
          <button
            className="row"
            onClick={() => {
              menu.current?.close();
              p.register();
            }}
          >
            Registration
          </button>
        </div>
      </dialog>
      <div className="travel-shade" aria-hidden="true" />
      <div className={obscured ? 'veil transit' : 'veil'} data-room={SECTION_ORDER[page]} />
      <div className="portrait-names" ref={nameplates} inert={travel || roaming} hidden>
        {developers.map(({name}, index) => (
          <div key={name} className="developer-shield" style={{width: cardWidth, height: cardHeight}}>
            {p.phone && <span className="portrait-photo" aria-hidden="true" />}
            <DeveloperCaption index={index} onOpen={() => p.read(index)} />
          </div>
        ))}
      </div>
      <div className="cover-labels" ref={coverLabels} aria-hidden="true" hidden>
        {items(1).map((event) => (
          <div key={event.id} className={event.id === 'volume-Non-Technical' ? 'long-title' : undefined}>
            <strong>
              {event.title.split(' ').map((word, k) => (
                <span key={k}>{word}</span>
              ))}
            </strong>
            <small>{event.code}</small>
          </div>
        ))}
      </div>
      <button
        className="roam"
        inert={obscured}
        aria-label={roaming ? 'Return to view' : 'Look around'}
        aria-pressed={roaming}
        onClick={() => {
          roam(!roaming);
          say('');
        }}
      >
        <Move size={16} />
        <span>{roaming ? 'Return to view' : 'Look around'}</span>
      </button>
      {roaming && (
        <p className="walkhelp">
          {p.phone ? 'Drag to look · Swipe up or down to travel' : 'Drag to look · WASD to walk · Scroll or swipe to travel'}
        </p>
      )}
      <div
        hidden={roaming}
        inert={obscured}
        className={'inscription ' + (travel ? 'moving' : '')}
      >
        <div className="rubric">
          <span />
          {page
            ? 'Chapter 0' + page + (tour[page].title === tour[page].nav ? '' : ' · ' + tour[page].nav)
            : 'National Level Technical Symposium'}
        </div>
        <h1
          aria-label={page ? undefined : 'CRYPTERA 2K27'}
          className={page ? 'room-title' : ''}
        >
          {page ? names[page] : 'Cryptera'}
        </h1>
        {!page && (
          <>
            <div className="edition">2K27</div>
            <button
              className="wizard-welcome"
              aria-haspopup="dialog"
              onClick={interact}
            >
              <span>{p.guide === 'Off' ? 'About Cryptera' : 'A word from the wizard'} <ChevronRight size={16} /></span>
              Welcome to Cryptera 2K27, the national technical symposium at
              Coimbatore Institute of Technology!
            </button>
          </>
        )}
        {SECTION_ORDER[page] === 'developers' && (
          <div className="crest-directory">
            {developers.map((person, index) => {
              const Symbol = [Sun, MoonStar, Leaf][index];
              return (
                <button key={person.name} onClick={() => p.read(index)}>
                  <Symbol size={21} aria-hidden="true" />
                  {person.name}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
        {roomNotes[SECTION_ORDER[page]] && (
          <p className="room-note">{roomNotes[SECTION_ORDER[page]]}</p>
        )}
        {SECTION_ORDER[page] === 'pass' && (
          <div className="pass-options">
            {passes.map((pass, index) => (
              <button key={pass.name} onClick={() => p.read(index)}>
                <span>{pass.name}</span><strong>{money(registration?.prices[pass.track])}</strong>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        )}
        {entries.length > 0 && (
          <div className="tomes volumes">
            {entries.map((e, j) => (
              <button
                key={e.id}
                onFocus={() => select(j)}
                onPointerEnter={() => select(j)}
                onClick={() => p.open(e)}
              >
                <span>{e.title}</span>
                {page === 1 && <small>{e.code}</small>}
              </button>
            ))}
          </div>
        )}
        {SECTION_ORDER[page] === 'owl-tower' && (
          <div className="tomes">
            {FACULTY_PORTRAITS.map((person, j) => (
              <button key={person.id} onClick={() => p.portrait(j)}>
                <span>
                  {person.name}
                  <small className="block">{person.role}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="commands">
          <button className="begin" onClick={() => {
            p.read();
          }}>
            {labels[page]} <ArrowRight size={17} />
          </button>
          {!page && (
            <button onClick={p.map}>
              <Map size={17} /> Academy Map
            </button>
          )}
        </div>
      </div>
      {!page && !roaming && <Countdown />}
      <div className="stops" hidden={p.phone}>
        {names.map((name, j) => (
          <button
            key={j}
            aria-label={'Travel to ' + name}
            title={name}
            aria-current={i === j ? 'step' : undefined}
            onClick={() => p.go(SECTION_ORDER[j])}
          >
            <span />
          </button>
        ))}
      </div>
      <div className="deck" data-travelling={travel || undefined}>
        <div>
          <button
            disabled={i === 0}
            aria-label="Previous room"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <Compass />
          <span>{names[i]}</span>
          <button
            disabled={SECTION_ORDER[i] === 'register'}
            aria-label="Next room"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <button
          className="directions"
          onClick={() =>
            travel ? setSkip((n) => n + 1) : SECTION_ORDER[i] === 'register' ? p.read() : step(1)
          }
        >
          <Mouse size={16} />
          {!ready
            ? 'Lighting the hall…'
            : travel
              ? 'Skip travel'
              : hint || (SECTION_ORDER[i] === 'register' ? 'Open registration' : 'Scroll to travel')}
        </button>
        <div>
          {p.guide === '3D' && (
            <button aria-label="Wizard menu" onClick={interact}>
              ✧
            </button>
          )}
          <button
            aria-label="Academy map"
            hidden={p.phone && !i && !roaming && !travel}
            onClick={p.map}
          >
            <Map />
          </button>
          <button
            aria-label={p.audio ? 'Sound on' : 'Sound off'}
            onClick={p.sound}
          >
            {p.audio ? <Volume2 /> : <VolumeOff />}
          </button>
          <button
            aria-label="Experience settings"
            onClick={() => window.dispatchEvent(new Event('experience'))}
          >
            <Settings2 />
          </button>
        </div>
      </div>
      {text && p.guide !== 'Off' && (
        <div role="status" className="speech">
          <button aria-label="Dismiss" onClick={() => say('')}>
            <X size={18} />
          </button>
          {text}
        </div>
      )}
    </div>
  );
}
