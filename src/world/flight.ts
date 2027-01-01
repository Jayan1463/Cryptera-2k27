import * as T from 'three';
import { smokeFront, smokeOnly } from './tourMotion';

// The dissolving skin and instanced smoke share one height boundary.
export function wizardSmoke(guide: T.Object3D) {
  const grain = new Uint8Array(64 * 64);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 256;
  const noise = new T.DataTexture(grain, 64, 64, T.RedFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.needsUpdate = true;
  const uniforms = {
    noiseMap: { value: noise },
    clock: { value: 0 },
    phase: { value: 0 },
  };
  // Both passes track the same moving boundary in guide-local units.
  // The skinned model spans 0 (boots) to 1.924 (hat) in its idle pose.
  const toGuide = { value: new T.Matrix4() };
  const front = { value: smokeFront(0) };
  const skins = new Set<T.Material>();
  guide.traverse((part) => {
    if (!(part instanceof T.Mesh) || !part.material.name.startsWith('wizard_')) return;
    const skin: T.Material = part.material;
    skins.add(skin);
    skin.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { toGuide, front, ...uniforms });
      shader.vertexShader = 'uniform mat4 toGuide; uniform float clock, phase, front; varying vec3 localBody;\n' +
        shader.vertexShader.replace('#include <project_vertex>', `
          localBody = (toGuide * modelMatrix * vec4(transformed, 1.)).xyz;
          #include <project_vertex>
          if (phase > 0.) {
            float w = smoothstep(-.17,.08,localBody.y-front)*smoothstep(0.,.12,phase);
            float drift = sin(localBody.y*16. + localBody.x*6. - clock*5.);
            mvPosition.xy += length(modelMatrix[0].xyz)*w*vec2(.055*drift,.065);
            gl_Position = projectionMatrix * mvPosition;
          }
        `);
      shader.fragmentShader = `
        uniform sampler2D noiseMap;
        uniform float front, clock, phase;
        varying vec3 localBody;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        if (phase > 0.) {
          vec2 flowUV = localBody.xy + vec2(.38, -.25)*localBody.z;
          flowUV.y -= clock*.32;
          float curl = texture2D(noiseMap, flowUV*.16).r - .5;
          float edge = front - localBody.y + curl*.13;
          if (edge < 0.) discard;
          float vapor = (1.-smoothstep(0.,.14,edge))*smoothstep(0.,.08,phase);
          outgoingLight = mix(outgoingLight, vec3(.18,.12,.29)+curl*.25, vapor);
        }
        #include <opaque_fragment>
      `);
    };
  });
  // Cross sections of the idle rig, from the boots to the hat tip.
  // Each lobe expands out of its own part of the body, then curls inward
  // along the same path when the figure is rebuilt.
  const lobes = [
    [-.13,.14,.21],[.13,.14,.21],
    [-.16,.36,.28],[.15,.36,.29],[0,.54,.33],
    [-.13,.72,.27],[.13,.74,.27],[0,.93,.32],
    [-.32,.88,.17],[.32,.88,.17],[-.29,1.09,.19],[.29,1.09,.19],
    [0,1.16,.35],[0,1.39,.28],[-.2,1.51,.18],[.2,1.51,.18],
    [0,1.59,.26],[0,1.76,.2],[.02,1.9,.12],
  ];
  const plane = new T.PlaneGeometry();
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('lobe', new T.InstancedBufferAttribute(new Float32Array(lobes.flat()), 3));
  geometry.instanceCount = lobes.length;
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, front },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      attribute vec3 lobe;
      uniform float phase, front, clock;
      varying vec2 st;
      varying float seed, weight, relativeHeight;
      void main(){
        st=position.xy*2.;
        seed=float(gl_InstanceID)*2.39996;
        weight=smoothstep(-lobe.z,.09,lobe.y-front);
        float swirl=seed+phase*3.8+clock*1.6;
        vec3 center=vec3(lobe.xy, .05);
        center.xy+=weight*vec2(.09*sin(swirl),.1*phase+.045*cos(swirl));
        center.z+=weight*.09*cos(swirl);
        // The last wisps contract before the camera leaves the room.
        float release=smoothstep(${smokeOnly},1.,phase);
        center.y+=release*.15;
        float radius=lobe.z*weight*(1.22+.31*phase)*(1.-release);
        // Clip each individual wisp at the same height as the changing skin.
        relativeHeight=center.y+st.y*radius-front;
        vec4 eye=modelViewMatrix*vec4(center,1.);
        eye.xy+=st*radius*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float clock, phase;
      varying vec2 st;
      varying float seed, weight, relativeHeight;
      float field(vec2 p){
        vec2 f=fract(p);
        return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/64.).r;
      }
      void main(){
        vec2 q=st*1.65+vec2(seed,seed*.6-clock*1.5);
        q+=vec2(field(q),field(q.yx+13.))-.5;
        float n=.58*field(q)+.28*field(q*2.3+clock*.6)+.14*field(q*5.1);
        float d=length(st)+.56*(.5-n);
        float opacity=1.-smoothstep(.46,.95,d);
        float shade=smoothstep(.2,.92,n+.12*st.y);
        vec3 color=mix(vec3(.12,.075,.19),vec3(.76,.68,.86),shade);
        color+=vec3(.16,.12,.16)*smoothstep(.42,.84,d);
        float boundary=smoothstep(-.14,.06,relativeHeight+.12*(n-.5));
        gl_FragColor=vec4(color,opacity*weight*boundary);
      }`,
  });
  const cloud = new T.Mesh(geometry, material);
  cloud.frustumCulled = false;
  cloud.name = 'wizard-smoke';
  cloud.visible = false;
  cloud.renderOrder = 20;
  return {
    cloud,
    update(actor: T.Object3D, phase: number, time: number) {
      cloud.visible = actor.visible && phase > 0 && phase < 1;
      uniforms.phase.value = cloud.visible ? phase : 0;
      if (!cloud.visible) return;
      front.value = smokeFront(phase);
      actor.updateWorldMatrix(true, false);
      toGuide.value.copy(actor.matrixWorld).invert();
      uniforms.clock.value = time;
      cloud.scale.copy(actor.scale);
      cloud.position.copy(actor.position);
      cloud.quaternion.copy(actor.quaternion);
    },
    dispose() {
      for (const skin of skins) skin.onBeforeCompile = T.Material.prototype.onBeforeCompile;
      noise.dispose();
      cloud.geometry.dispose();
      material.dispose();
    },
  };
}
