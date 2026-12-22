import { createGoldenOrbRig } from '../wizard/wizardRigBuilder';
import { Canvas, useThree, useLoader, useFrame } from '@react-three/fiber';
import {
  useState,
  useEffect,
  useMemo,
  useRef,
  Suspense,
  Component,
  type ReactNode,
} from 'react';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { gsap } from 'gsap';
import { mentor } from './guide';
import { castle, models, names, items, accents, labels } from './rooms';
import { pitch, rise } from './stone';
import {
  SECTION_ORDER,
  type SectionId,
  type SymposiumEvent,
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
  index: number;
  go: (id: SectionId) => void;
  read: () => void;
  open: (e: SymposiumEvent) => void;
  quality: string;
  guide: string;
  still: boolean;
  map: () => void;
  audio: boolean;
  sound: () => void;
  fail: () => void;
  paused: boolean;
  orb: () => void;
  chat: () => void;
};
type SceneProps = Props & {
  roaming: boolean;
  roam: (v: boolean) => void;
  ready: () => void;
  say: (s: string) => void;
  hint: (s: string) => void;
  travel: (s: boolean) => void;
  selected: number;
  select: (j: number) => void;
  skip: number;
};
const textures = [
  'stone-diff',
  'stone-nor_gl',
  'floor-diff',
  'floor-nor_gl',
].map((n) => '/world/' + n + '.webp');
function Chamber(p: SceneProps) {
  const { gl, camera, scene, size } = useThree();
  const maps = useLoader(T.TextureLoader, textures);
  const files = useLoader(
    GLTFLoader,
    models.map((n) => '/world/' + n + '.glb'),
    (loader) => loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const stage = useMemo(() => {
    const assets = Object.fromEntries(
      models.map((name, i) => [name, files[i]]),
    );
    const kit = castle(maps, assets);
    const root = new T.Group();
    const rooms = names.map((_, i) => kit.build(i));
    rooms.forEach((room) => root.add(room.space));
    const mage = mentor(assets.wizard);
    const orb = createGoldenOrbRig();
    orb.root.scale.setScalar(0.49);
    orb.root.userData.action = 'orb';
    root.add(orb.root);
    root.add(mage.root);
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
    const motion = {
      time: 0,
      z: 12,
      x: 0,
      forward: 0,
      side: 0,
      look: 0,
      pitch: 0,
      playerX: 0,
      playerY: 0,
      gesture: 'wave',
      since: 0,
      travel: false,
      hover: -1,
      caught: -100,
      light: true,
      arrival: 0,
    };
    return {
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
  const keys = useRef(new Set<string>());
  const visited = useRef(new Set<string>());
  const prev = useRef(-1);
  useEffect(() => {
    scene.background = new T.Color('#101b38');
    scene.fog = new T.FogExp2('#24365a', 0.041);
    const report = () => latest.current.fail();
    gl.domElement.addEventListener('webglcontextlost', report);
    p.ready();
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', report);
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
    keys.current.clear();
    m.side = m.forward = 0;
    const first = prev.current < 0,
      delta = Math.abs(prev.current - p.index);
    const dest = (p.index ? 5.2 : 8.45) - pitch * p.index;
    m.hover = -1;
    m.travel = true;
    p.travel(true);
    p.say('');
    p.hint('');
    if (first) m.z = dest + 2.75;
    const snap = p.paused || p.still || (!first && prev.current === p.index);
    prev.current = p.index;
    const tween = gsap.to(m, {
      z: dest,
      duration: snap ? 0 : first ? 1.36 : 1.72 + Math.min(2, delta * 0.31),
      ease: first ? 'power3.out' : 'power2.inOut',
      onComplete: () => {
        m.travel = false;
        p.travel(false);
        m.since = m.arrival = m.time;
        m.gesture = p.index ? 'walk' : 'wave';
      },
    });
    return () => {
      tween.kill();
    };
  }, [p.index, p.still, p.skip, stage]);
  useEffect(() => {
    if (p.paused || p.roaming || p.guide === 'Off' || !items(p.index).length)
      return;
    const e = items(p.index)[p.selected];
    if (!e || visited.current.has(e.id)) return;
    const t = setTimeout(() => {
      if (m.travel || document.querySelector('dialog[open]') || document.hidden)
        return;
      m.gesture = 'point';
      m.since = m.time;
      visited.current.add(e.id);
      p.say(e.title + ' · ' + e.mascotTip);
    }, 3100);
    return () => clearTimeout(t);
  }, [p.index, p.selected, p.guide, p.paused, p.roaming, stage]);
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
      const r = rooms[latest.current.index];
      const hits = ray.intersectObjects([
        ...(orb.root.visible ? [orb.root] : []),
        r.props,
        ...r.torches,
        ...r.flames,
        ...r.space.children[0].children.filter((o) => o.userData.action),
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
        if (drag) {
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
          ? items(p.index)[j]?.title || labels[p.index]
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
        Math.abs(dy) > 80 &&
        Math.abs(dy) > Math.abs(e.clientX - down[0])
      ) {
        m.pitch = down[3];
        p.go(SECTION_ORDER[T.MathUtils.clamp(p.index - Math.sign(dy), 0, 6)]);
      }
      down = null;
      if (drag || m.travel) return;
      const hit = pick(e);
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
          if (p.index < 6) p.go(SECTION_ORDER[p.index + 1]);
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
        p.index === 6 ? p.read() : p.go(SECTION_ORDER[p.index + 1]);
      if (hit.action === 'shelf') p.read();
      if (hit.action === 'item') {
        const target = rooms[p.index].icons[hit.j];
        if (!p.still && target) {
          const axis = target.scale;
          gsap.killTweensOf(axis);
          gsap.fromTo(
            axis,
            { x: 1, y: 1, z: 1 },
            {
              x: 1.18,
              y: 1.18,
              z: 1.18,
              duration: 0.24,
              repeat: 1,
              yoyo: true,
              ease: 'power2.out',
            },
          );
        }
        const ev = items(p.index)[hit.j];
        if (ev) {
          if (p.still || p.index !== 1) p.open(ev);
          else {
            clearTimeout(pending);
            const cover = target.getObjectByName('hinged-cover')!;
            gsap.killTweensOf(cover.rotation);
            gsap.fromTo(
              cover.rotation,
              { y: 0 },
              {
                y: -2.68,
                duration: 0.48,
                ease: 'power2.inOut',
                repeat: 1,
                repeatDelay: 0.25,
                yoyo: true,
              },
            );
            pending = window.setTimeout(() => {
              if (latest.current.index === 1 && !latest.current.paused)
                p.open(ev);
            }, 430);
          }
        } else p.read();
      }
      if (hit.action === 'mage') {
        p.chat();
        m.since = m.time;
        m.gesture = 'talk';
        const event = items(p.index)[p.selected];
        p.say(
          event?.mascotTip ||
            [
              'Welcome to CRYPTERA. Scroll through the doors or drag to look around.',
              '',
              '',
              '',
              'Try the Sorting Oracle for a recommendation.',
              'Select a frame to read the academy dispatches.',
              'Check intake status before completing your parchment.',
            ][p.index],
        );
      }
    }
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
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', lift);
    return () => {
      clearTimeout(pending);
      window.removeEventListener('keydown', downKey);
      window.removeEventListener('keyup', upKey);
      window.removeEventListener('blur', clear);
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
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.12);
    if (!p.still) m.time += dt;
    const t = m.time,
      narrow = size.width / size.height < 0.95;
    const bay = T.MathUtils.clamp(Math.floor((12 - m.z) / pitch), 0, 6),
      z0 = -pitch * bay,
      local = m.z - z0;
    const landing = T.MathUtils.smoothstep(-local, 6.3, 11.2);
    const base = rise * (bay + landing),
      dist = Math.abs(m.z - ((p.index ? 5.2 : 8.45) - p.index * pitch));
    const stopped = 1 - T.MathUtils.smoothstep(dist, 0, 6);
    const x = p.still ? 0 : m.playerX,
      y = p.still ? 0 : m.playerY;
    const damp = (a: number, b: number) =>
      p.still ? b : T.MathUtils.damp(a, b, 6, dt);
    const k = keys.current;
    const stride = dt * 3.2,
      forward = +k.has('KeyW') - +k.has('KeyS'),
      strafe = +k.has('KeyD') - +k.has('KeyA');
    if (p.roaming && !m.travel && !p.paused) {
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
    const away = p.roaming
      ? 0
      : narrow
        ? p.index
          ? -0.097
          : -0.065
        : p.index
          ? 0.11
          : 0.225;
    camera.position.set(
      damp(
        camera.position.x,
        stopped * (-0.35 + x * 0.35 + m.side) +
          0.28 * Math.sin(local * 0.33) * (1 - stopped),
      ),
      base + 1.64 + stopped * (p.index ? 0.35 : 0),
      m.z - m.forward,
    );
    camera.rotation.order = 'YXZ';
    camera.rotation.y = damp(
      camera.rotation.y,
      stopped * (away - m.look - x * 0.105),
    );
    camera.rotation.x = damp(
      camera.rotation.x,
      stopped *
        ((narrow ? (p.index ? -0.29 : -0.028) : p.index ? -0.105 : 0.073) +
          m.pitch -
          y * 0.083),
    );
    rooms.forEach((r, i) => {
      r.space.visible = i === bay || (i === bay + 1 && local < -3);
      if (!r.space.visible) return;
      const offset = m.z + i * pitch;
      const open = T.MathUtils.smoothstep(-offset, 4.7, 10.7);
      r.doors.forEach((d, j) => (d.rotation.y = (j ? -1 : 1) * open * 1.56));
      r.props.visible = offset > -2;
      r.props.scale.setScalar(narrow ? 0.72 : 1);
      r.props.position.x = narrow ? -0.36 : 0;
      r.props.position.y = -4 * T.MathUtils.smoothstep(5.2 - offset, 0.1, 4);
      r.flames.forEach((o, j) => {
        o.visible = p.quality !== 'Low' || j % 2 === 0;
        o.userData.home ??= o.position.x;
        if (!p.still) {
          const h = Math.min(dt, 0.05);
          o.userData.velocity =
            ((o.userData.velocity || 0) +
              (o.userData.home - o.position.x) * 19 * h) *
            Math.exp(-2 * h);
          o.position.x += o.userData.velocity * h;
          o.rotation.z = -o.userData.velocity * 0.27;
          o.position.y += Math.sin(t + j) * dt * 0.065;
        }
        o.children[1].visible = o.children[2].visible = m.light;
      });
      r.torches.forEach((o) => (o.children[1].visible = m.light));
      r.icons.forEach((o, j) => {
        if (i !== 2) {
          o.userData.start ??= o.position.y;
          o.position.y =
            o.userData.start +
            (narrow ? 1.18 : 0) +
            Math.sin(t * 1.6 + j) * 0.075;
        }
        o.rotation.y =
          i === 2 ? t * 0.085 : Math.sin(t * 0.56 + j) * 0.11 - j * 0.06 - 0.04;
        o.position.z = damp(
          o.position.z,
          (i === 1 ? 0 : -0.35) + (m.hover === j ? 0.5 : 0),
        );
        if (i === 4)
          o.children.forEach((r, k) => {
            if (k < 6) r.rotation.y = t * (0.26 + k * 0.068);
          });
      });
    });
    const y0 = bay * rise;
    moon.position.set(3, y0 + 10, z0 + 3);
    moon.target.position.set(0, y0, z0 - 2);
    sconces.forEach((l, i) => {
      l.position.set(
        (i % 2 ? 1 : -1) * 3.36,
        y0 + 2.05,
        z0 + [-6.5, 1.8, 6.1][i >> 1],
      );
      l.intensity = m.light ? 29 + Math.sin(t * 5 + i) * 1.9 : 0;
    });
    rim.color.set(accents[bay]);
    rim.position.set(0, y0 + 5, z0 - 8);
    rim.intensity = 95;
    fill.position.set(1, base + 2.55, m.z - 1.35);
    orb.root.visible =
      !m.travel &&
      t - m.caught > 3.9 &&
      (p.roaming || p.index === 4 || t - m.caught < 15);
    orb.root.position.set(
      0.8 + 1.24 * Math.sin(t * 0.86),
      base + 2.58 + 0.43 * Math.cos(t * 1.24),
      m.z - 3.8 + Math.sin(t * 0.5) * 0.5,
    );
    orb.leftWing.rotation.z = Math.sin(t * 15) * 0.8;
    orb.rightWing.rotation.z = -orb.leftWing.rotation.z;
    const actor = mage.root;
    actor.visible = p.guide === '3D';
    feet.visible = actor.visible;
    if (actor.visible) {
      const elapsed = t - m.since,
        focus = m.gesture === 'point' && elapsed < 6;
      const side = !narrow && p.selected === 2 ? -1 : 1;
      const walk =
        p.index && elapsed < 1.35 && m.gesture === 'walk' && !p.still;
      const aspect = size.width / size.height;
      const X = p.index
        ? (narrow ? 0.78 : Math.min(2.04, aspect * 1.07)) *
          (focus ? side * 0.98 : 1)
        : narrow
          ? 0.53
          : Math.max(0.05, Math.min(1.26, aspect * 1.45 - 1.32));
      const distance = p.index ? (narrow ? 4.6 : 3.85) : narrow ? 4.6 : 5.65;
      const fly = 1 - stopped;
      const arrival = p.still ? 2 : t - m.arrival;
      const landingDip = arrival < 0.5 ? -0.14 * Math.sin(arrival * 6.28) : 0;
      const settling = fly < 0.02 ? landingDip : 0;
      const approach = focus
        ? Math.sin(Math.min(1, elapsed / 1.1) * Math.PI) * 0.48
        : 0;
      actor.position.set(
        damp(actor.position.x, X * stopped + 0.46 * fly),
        base +
          settling +
          approach +
          fly * (0.73 + Math.sin(t * 3) * 0.18) +
          (narrow ? stopped * (p.index ? 0.86 : 1.14) : 0),
        m.z - distance - (walk ? 1.35 - elapsed : 0) + m.forward * 0.84,
      );
      actor.rotation.x = -fly * 0.55;
      actor.scale.setScalar(
        narrow && p.index ? 0.52 : narrow ? 0.78 : p.index ? 0.87 : 1,
      );
      feet.visible = !narrow && fly < 0.2;
      actor.rotation.y = damp(
        actor.rotation.y,
        fly > 0.1 ? -Math.PI * 0.84 : focus ? -side * 0.64 : -0.32,
      );
      actor.rotation.z = fly * -0.21;
      feet.position.set(actor.position.x, base, actor.position.z);
      mage.update(
        p.still ? 0 : dt,
        t,
        fly > 0.25 || approach > 0.06
          ? 'fly'
          : fly > 0.01
            ? 'land'
            : focus
              ? 'point'
              : walk
                ? 'walk'
                : elapsed < 3.2 && ['wave', 'talk'].includes(m.gesture)
                  ? m.gesture
                  : 'idle',
        x,
      );
    }
  });
  return <primitive object={root} />;
}
class Recovery extends Component<
  { fail: () => void; children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(e: Error) {
    console.error(e);
    this.props.fail();
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}
export default function World(p: Props) {
  const [roaming, roam] = useState(false);
  const [ready, setReady] = useState(false),
    [travel, setTravel] = useState(false),
    [text, say] = useState(''),
    [hint, setHint] = useState(''),
    [selected, select] = useState(0),
    [skip, setSkip] = useState(0);
  useEffect(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) p.fail();
    else gl.getExtension('WEBGL_lose_context')?.loseContext();
  }, []);
  const last = useRef(-2000);
  const i = p.index,
    entries = items(i);
  const step = (n: number) =>
    p.go(SECTION_ORDER[T.MathUtils.clamp(i + n, 0, 6)]);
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
  useEffect(() => {
    function wheel(e: WheelEvent) {
      if (
        (travel && i !== 0) ||
        p.paused ||
        document.querySelector('dialog[open],[role=dialog]') ||
        e.ctrlKey ||
        Math.abs(e.deltaY) < 5
      )
        return;
      if (performance.now() - last.current < 1150) return;
      last.current = performance.now();
      step(Math.sign(e.deltaY));
    }
    function key(e: KeyboardEvent) {
      if (p.paused || document.querySelector('dialog[open],[role=dialog]'))
        return;
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) step(1);
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) step(-1);
    }
    window.addEventListener('wheel', wheel);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
    };
  });
  return (
    <div
      className={'journey3d' + (roaming ? ' roaming' : '')}
      aria-label="Castle tour"
      inert={p.paused}
      role="main"
    >
      <Recovery fail={p.fail}>
        <Canvas
          frameloop={p.paused && !travel ? 'demand' : 'always'}
          shadows={
            p.quality === 'Low' || (p.quality === 'Medium' && innerWidth < 800)
              ? false
              : 'percentage'
          }
          dpr={
            p.quality === 'Low'
              ? 0.76
              : p.quality === 'Ultra'
                ? Math.min(devicePixelRatio, 1.65)
                : 1
          }
          camera={{ near: 0.045, far: 52, position: [0, 1.65, 10] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: T.ACESFilmicToneMapping,
            toneMappingExposure: 1.35,
          }}
        >
          <Suspense fallback={null}>
            <Chamber
              {...p}
              roaming={roaming}
              roam={roam}
              ready={() => setReady(true)}
              travel={setTravel}
              say={say}
              hint={setHint}
              selected={selected}
              select={select}
              skip={skip}
            />
          </Suspense>
        </Canvas>
      </Recovery>
      <div className="veil" />
      <button
        className="roam"
        aria-pressed={roaming}
        onClick={() => {
          roam(!roaming);
          say('');
        }}
      >
        <Move size={16} />
        {roaming ? 'Return to view' : 'Look around'}
      </button>
      {roaming && (
        <p className="walkhelp">
          Drag to look · WASD to walk · Scroll or swipe to travel
        </p>
      )}
      <div
        hidden={roaming}
        className={'inscription ' + (travel && i ? 'moving' : '')}
      >
        <div className="rubric">
          <span />
          {i
            ? 'Chapter 0' +
              i +
              ' · ' +
              [
                '',
                'Technical events',
                'Competitions',
                'Workshops',
                'Event finder',
                'Team & announcements',
                'Registration',
              ][i]
            : 'National Level Technical Symposium'}
        </div>
        <h1 className={i ? 'room-title' : ''}>{i ? names[i] : 'Cryptera'}</h1>
        {!i && (
          <>
            <div className="edition">2K27</div>
            <p>
              Department of Computer Science &amp; Engineering
              <br />
              Coimbatore Institute of Technology
            </p>
          </>
        )}
        {entries.length > 0 && (
          <div className="tomes">
            {entries.map((e, j) => (
              <button
                key={e.id}
                onFocus={() => select(j)}
                onPointerEnter={() => select(j)}
                onClick={() => p.open(e)}
              >
                {e.title}
              </button>
            ))}
          </div>
        )}
        <div className="commands">
          <button className="begin" onClick={() => (i ? p.read() : step(1))}>
            {labels[i]} <ArrowRight size={17} />
          </button>
          {!i && (
            <button onClick={p.map}>
              <Map size={17} /> Academy Map
            </button>
          )}
        </div>
      </div>
      <div className="stops">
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
      <div className="deck">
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
            disabled={i === 6}
            aria-label="Next room"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <button
          className="directions"
          onClick={() =>
            travel ? setSkip((n) => n + 1) : i === 6 ? p.read() : step(1)
          }
        >
          <Mouse size={16} />
          {!ready
            ? 'Lighting the hall…'
            : travel
              ? 'Skip travel'
              : hint || (i === 6 ? 'Open registration' : 'Scroll to travel')}
        </button>
        <div>
          <button aria-label="Academy map" onClick={p.map}>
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
