import * as T from 'three';
import { pitch } from './stone';
import { dustFormed } from './tourMotion';

// Build an area-weighted surface distribution once, in the guide's idle pose.
// Meshopt quantization, skin weights and nested transforms are resolved here.
function sample(meshes: T.Mesh[], count: number) {
  const triangles = new T.Triangle(),
    cumulative = new Float32Array(
      meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0) * 4,
    ),
    vertices = new Float32Array(
      meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0) * 3,
    );
  let area = 0,
    vertex = 0,
    cursor = 0;
  const { a, b, c } = triangles;
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry;
    // The beard contains many overlapping hair strips. Sampling their full
    // area puts two fifths of the entire cloud in a single bright clump.
    const weight =
      !Array.isArray(mesh.material) && mesh.material.name === 'wizard_beard'
        ? 0.045
        : 1;
    const base = vertex;
    for (let i = 0; i < attributes.position.count; i++) {
      mesh.getVertexPosition(i, a).applyMatrix4(mesh.matrixWorld);
      a.toArray(vertices, vertex);
      vertex += 3;
    }
    for (let i = 0; i < index!.count; i += 3) {
      const x = base + 3 * index!.getX(i),
        y = base + 3 * index!.getX(i + 1),
        z = base + 3 * index!.getX(i + 2);
      a.fromArray(vertices, x);
      b.fromArray(vertices, y);
      c.fromArray(vertices, z);
      area += weight * triangles.getArea();
      cumulative[cursor++] = area;
      cumulative[cursor++] = x;
      cumulative[cursor++] = y;
      cumulative[cursor++] = z;
    }
  }
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const f = Math.random() * area;
    let l = 0,
      r = cumulative.length / 4 - 1;
    while (l < r) {
      const mid = (l + r) >>> 1;
      if (cumulative[mid * 4] < f) l = mid + 1;
      else r = mid;
    }
    const j = l * 4,
      u = Math.sqrt(Math.random()),
      v = Math.random() * u;
    a.fromArray(vertices, cumulative[j + 1])
      .multiplyScalar(1 - u)
      .addScaledVector(b.fromArray(vertices, cumulative[j + 2]), u - v)
      .addScaledVector(c.fromArray(vertices, cumulative[j + 3]), v)
      .toArray(points, 3 * i);
  }
  return new T.BufferAttribute(points, 3);
}

// Evaluate the same ragged wave in the guide's local space in both passes.
// It sweeps from the hat down, then retraces the surface from the boots up.
const field = `
uniform vec2 bounds;
const float formed = ${dustFormed};
float hash(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float edge(vec3 p){
  float height=clamp((p.y-bounds.x)*bounds.y,0.,1.);
  float ripple=.018*sin(11.*p.x+5.*p.y)+.012*sin(15.*p.z-6.*p.y);
  float grain=.055*(hash(floor(p*78.))-.5);
  return mix(formed-.065,.065,height)+ripple+grain;
}
`;

export function goldenDust(actor: T.Object3D) {
  const phase = { value: 0 },
    toGuide = { value: new T.Matrix4() },
    bounds = { value: new T.Vector2() },
    clock = { value: 0 },
    flow = { value: 0 },
    size = { value: 1 },
    spread = { value: 1 },
    quiet = { value: 0 };
  const meshes: T.Mesh[] = [];
  actor.updateMatrixWorld(true);
  actor.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.material.name.startsWith('wizard_'))
      return;
    meshes.push(o);
    const mat: T.Material = o.material;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { phase, toGuide, bounds });
      shader.vertexShader =
        'varying vec3 relative; uniform mat4 toGuide;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
         relative=(toGuide*modelMatrix*vec4(transformed,1.)).xyz;`,
        );
      shader.fragmentShader =
        'varying vec3 relative; uniform float phase;\n' +
        field +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `if(phase>0.){
          float d=edge(relative)-phase;
          if(d<0.)discard;
          outgoingLight+=vec3(3.2,1.02,.09)*(1.-smoothstep(0.,.055,d))*smoothstep(0.,.05,phase);
        }
        #include <opaque_fragment>`,
        );
    };
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', sample(meshes, 8192));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  bounds.value.set(min.y, 1 / (max.y - min.y));
  const material = new T.ShaderMaterial({
    uniforms: { phase, bounds, clock, flow, size, spread, quiet },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    // Curl two filaments around the path. Compress the outer fringe at
    // each doorway. Fixed slots keep grains continuous even on reversal.
    vertexShader:
      field +
      `
    uniform float phase,clock,flow,size,spread,quiet;
    varying vec4 tint;
    void main(){
      float a=hash(position*191.), b=hash(position.zxy*377.), c=hash(position.yzx*91.);
      float e=edge(position);
      float on=smoothstep(e-.035,e+.035,phase)*smoothstep(0.,.06,phase);
      float release=smoothstep(formed+.065*b,.93+.07*b,phase);
      float f=a;
      float t=clock*3.4, h=6.28*f;
      float angle=h*1.41-flow*5.+step(.62,b)*3.14+c*c*5.6;
      float radius=.04+.11*sin(3.14*f)+.43*c*c*c;
      vec3 ribbon=vec3(
        spread*(.84*sin(h*.76+.7+t*.35)+radius*cos(angle)),
        1.04+.32*sin(h*.97-t*.53)+radius*sin(angle),
        (f-.39)*3.9+(b-.5)*.22);
      // The grains hover close to the surface until the entire figure is
      // legible in gold. They return to these same points before it solidifies.
      float flutter=.012+.054*c*c*smoothstep(e,e+.25,phase);
      vec3 form=position+flutter*vec3(cos(t+47.*a),sin(t+31.*b),sin(t+47.*a));
      vec3 p=mix(form,ribbon,release);
      float arc=sin(release*3.14159);
      p.xz+=arc*(.18+.43*b)*vec2(cos(t+7.*a),sin(t+7.*a));
      p.y+=arc*(c-.25)*.72;
      if(quiet>0.) {p=position*1.035; on=quiet;}
      vec4 world=modelMatrix*vec4(p,1.);
      float door=abs(mod(world.z,${pitch}.0)-${pitch / 2}.0);
      world.x=mix(1.1*tanh(world.x),world.x,smoothstep(.6,3.,door));
      vec4 mv=viewMatrix*world;
      gl_Position=projectionMatrix*mv;
      float tail=mix(1.,smoothstep(0.,.08,f)*(1.-smoothstep(.58,1.,f)),release);
      float glint=step(.96,hash(position*29.));
      float pulse=.78+.22*sin(t*3.+73.*b);
      gl_PointSize=clamp(size*(1.5+2.3*b+glint*5.)/max(1.,-mv.z),1.,11.);
      tint=vec4(mix(vec3(1.,.29,.024),vec3(1.,.86,.31),b*b),
        on*tail*pulse*(.42+.43*glint)*mix(.74,1.44,release));
    }`,
    fragmentShader: `
    varying vec4 tint;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float k=max(0.,1.-dot(q,q));
      gl_FragColor=vec4(tint.rgb,tint.a*k*k*(.53+1.35*k*k*k));
    }`,
  });
  const sparks = new T.Points(geometry, material);
  sparks.frustumCulled = sparks.visible = false;
  return {
    sparks,
    update(
      enabled: boolean,
      amount: number,
      time: number,
      direction: number,
      quality: string,
      height: number,
      narrow: boolean,
      still: number,
    ) {
      phase.value = amount;
      sparks.visible = enabled && (amount > 0 || still > 0);
      if (!sparks.visible) return;
      actor.updateWorldMatrix(true, false);
      toGuide.value.copy(actor.matrixWorld).invert();
      sparks.position.copy(actor.position);
      sparks.scale.copy(actor.scale);
      sparks.quaternion.copy(actor.quaternion);
      clock.value = time;
      flow.value = direction;
      quiet.value = still;
      spread.value = narrow ? 0.82 : 1.24;
      const low = quality === 'Low';
      size.value = Math.min(6.6, height / 180) * (low ? 1.24 : 1);
      geometry.setDrawRange(
        0,
        still ? 640 : low ? 2048 : quality === 'Medium' ? 5120 : 8192,
      );
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      for (const mesh of meshes)
        if (!Array.isArray(mesh.material))
          mesh.material.onBeforeCompile = T.Material.prototype.onBeforeCompile;
    },
  };
}
