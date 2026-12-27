import {
  DoubleSide,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  SkinnedMesh,
  TextureLoader,
  WebGLRenderer,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { rigDragon } from './rig';
import type { Motion } from './motion';

const vertexShader = `
  #include <common>
  #include <skinning_pars_vertex>
  attribute vec4 pigment;
  varying vec4 paint;
  varying float coverage;
  varying vec2 tex;
  varying vec3 facing;
  varying vec3 original;
  varying vec3 point;
  void main(){
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 p=modelViewMatrix*vec4(transformed,1.);
    facing=normalMatrix*objectNormal;
    original=position;
    point=p.xyz;
    tex=uv;
    paint=pigment;
    coverage=abs(normal.z);
    gl_Position=projectionMatrix*p;
  }
`;

// The original portrait is projected once in the bind pose in Blender.
// Occluded vertices use a second material underneath the painted surface.
const fragmentShader = `
  varying float coverage;
  uniform float profile;
  uniform vec2 gaze;
  varying vec4 paint;
  varying vec2 tex;
  varying vec3 facing;
  varying vec3 original;
  varying vec3 point;
  uniform sampler2D portrait;
  uniform float warmth;
  uniform float glow;
  uniform float lamp;
  uniform float sun;
  uniform float handheld;
  uniform float lift;
  uniform float clock;
  float hash(vec2 p) {
    p=fract(p*vec2(.1031,.11369));
    p+=dot(p,p.yx+19.19);
    return fract((p.x+p.y)*p.x);
  }
  void main(){
    vec3 n=normalize(facing);
    if(n.z<0.)n=-n;
    vec3 tint=pow(max(paint.rgb,vec3(0.)),vec3(.45454));
    // The two iris meshes share the near eye's portrait coordinates.
    // Counter the mirrored UV direction and keep the lid rims stationary.
    vec2 iris=(tex*1254.-vec2(644.,425.))/vec2(34.,26.);
    float pupil=1.-smoothstep(.48,1.,length(iris));
    vec2 offset=gaze*vec2(original.x>.57?-7.:7.,5.)*pupil;
    vec3 pic=texture2D(portrait,tex-offset/1254.).rgb;
    float light=max(0.,dot(n,normalize(vec3(-.34,.82,.4))));
    float edge=pow(1.-clamp(n.z,0.,1.),2.9);
    vec3 key=vec3(1.,.616,.276);
    float rim=pow(max(0.,dot(n,normalize(vec3(sun,.38,-.06)))),3.);
    // Fine overlapping scales on the backs of the wings, lids and joints.
    vec2 tile=vec2(original.x+.46*original.z,original.y-.37*original.z)*14.;
    tile.x+=.5*floor(tile.y);
    vec2 cell=abs(fract(tile)-.5);
    float scale=1.-smoothstep(.36,.595,max(cell.x+.22*cell.y,cell.y+.094*cell.x));
    float grain=.77+.217*scale+.138*hash(floor(tile));
    vec3 under=tint*grain*(vec3(.54,.51,.52)+vec3(.783,.678,.575)*light);
    under+=key*edge*(.048+.32*light);
    float sheen=pow(max(0.,dot(n,normalize(vec3(-.38,.57,1.)))),21.);
    under+=key*sheen*.122;
    // Let the scales continue over the flanks as the painted front turns
    // away. Sample the plate detail from the center of the near foreleg.
    vec2 wrap=abs(fract(vec2(original.x+original.z,original.y)*2.1)*2.-1.);
    vec3 detail=texture2D(portrait,(vec2(602.,614.)+wrap*vec2(38.,56.))/1254.).rgb;
    float hide=1.-smoothstep(.19,.28,tint.r);
    float flank=profile*hide*(1.-smoothstep(1.24,1.68,original.y));
    under*=mix(vec3(1.),clamp(detail*5.2,vec3(.48),vec3(1.85)),hide*.82);
    float visible=paint.a*mix(1.,smoothstep(.03,.62,coverage)*.8,flank);
    vec3 surface=mix(under,pic,visible);
    // Warm overhead pool by the books. The edge of the keyboard receives
    // soft cool fill from the monitor and the brightest remaining window.
    vec3 bounce=mix(vec3(.764,.824,.905),vec3(.979,.931,.907),lamp);
    vec3 color=surface*bounce;
    color+=surface*light*lamp*vec3(.052,.046,.042);
    color+=vec3(.86,.94,1.)*(1.-lamp)*.038*max(0.,n.y);
    color+=key*rim*(.106+.052*handheld);
    // Window reflected on the upward-facing scales and warm wood under the jaw.
    float skylight=max(0.,n.y)*smoothstep(1.65,3.28,point.y);
    color+=key*skylight*lamp*.068;
    color+=vec3(.043,.018,.008)*max(-n.y,0.)*(.38+.62*lamp);
    color+=key*edge*light*(.08+.057*lamp);
    float contact=1.-smoothstep(-.01,.204,point.y);
    color*=1.-contact*(1.-lift)*.171;
    float heat=smoothstep(.36,.75,pic.r-pic.b)*smoothstep(.09,.39,pic.r-pic.g);
    color+=vec3(.095,.046,.013)*paint.a*heat*(glow*(.71+.29*sin(clock*3.1))+warmth);
    gl_FragColor=vec4(color,1.);
  }
`;

export async function makeDragon(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [{ scene: model }, portrait] = await Promise.all([
    loader.loadAsync('/art/emberwing.glb'),
    new TextureLoader().loadAsync('/art/readingNook.webp'),
  ]);
  if (context.isContextLost()) throw new Error('3D graphics unavailable');
  portrait.flipY = false;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.debug.onShaderError = () => {
    throw new Error('Could not compile character materials');
  };
  const scene = new Scene();
  const camera = new OrthographicCamera(-3.65, 3.65, 4.3, -3, -10, 24);
  camera.position.z = 8;
  const uniforms = {
    portrait: { value: portrait },
    profile: { value: 0 },
    gaze: { value: [0, 0] },
    glow: { value: 0 },
    warmth: { value: 0 },
    lamp: { value: 1 },
    sun: { value: 1 },
    clock: { value: 0 },
    handheld: { value: 0 },
    lift: { value: 0 },
  };
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms,
    vertexShader,
    fragmentShader,
  });
  const assets: SkinnedMesh[] = [];
  model.traverse((item) => {
    if (!(item instanceof SkinnedMesh)) return;
    item.frustumCulled = false;
    item.geometry.setAttribute('pigment', item.geometry.getAttribute('color'));
    for (const old of [item.material].flat()) old.dispose();
    item.material = material;
    assets.push(item);
  });
  scene.add(model);
  const move = rigDragon(model);
  const shadows = ['PawL', 'PawR', 'HeelL', 'HeelR', 'Tail3', 'Tail5'].map(
    (name) => ({
      bone: model.getObjectByName(name)!,
      point: new Vector3(),
    }),
  );
  let size = 0;
  return {
    render(state: Motion, yaw: number, along: number, pixels: number) {
      if (size !== pixels) {
        size = pixels;
        renderer.setSize(size, size, false);
      }
      model.rotation.y = 0;
      model.updateMatrixWorld(true);
      move(state, yaw);
      model.rotation.y = yaw;
      uniforms.lamp.value = state.desk
        ? 0.24 + 0.76 * Math.exp(-along * along * 8)
        : 0.48;
      uniforms.sun.value = state.desk ? 1 - 2 * along : -0.82;
      uniforms.glow.value = state.life;
      uniforms.profile.value = state.profile;
      uniforms.gaze.value[0] = state.gazeX;
      uniforms.gaze.value[1] = state.gazeY;
      uniforms.warmth.value = state.fond;
      uniforms.clock.value = state.time;
      uniforms.lift.value = state.air;
      uniforms.handheld.value = state.desk ? 0 : 1;
      renderer.render(scene, camera);
      for (const { bone, point } of shadows)
        point.setFromMatrixPosition(bone.matrixWorld);
      return shadows;
    },
    dispose() {
      for (const item of assets) {
        item.skeleton.dispose();
        item.geometry.dispose();
      }
      portrait.dispose();
      material.dispose();
      renderer.dispose();
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
