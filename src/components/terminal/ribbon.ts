import {
  AdditiveBlending,
  CatmullRomCurve3,
  DoubleSide,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

// Pairs of rails in normalized screen space and depth. The ripples run along
// the length of each sheet, with its edges moving at different frequencies.
type Rail = [number, number, number][];
const waves: { a: Rail; b: Rail; power: number }[] = [
  {
    a: [
      [-0.2, 1.1, 0],
      [0.22, 0.96, -0.13],
      [0.55, 0.84, 0.03],
      [0.69, 0.46, 0.12],
      [0.86, 0.39, 0.18],
      [1.16, 0.07, 0],
    ],
    b: [
      [-0.2, 1.45, 0],
      [0.35, 1.19, 0.04],
      [0.49, 0.85, 0.19],
      [0.75, 0.68, -0.1],
      [0.94, 0.19, -0.04],
      [1.22, 0.31, 0.2],
    ],
    power: 0.95,
  },
  {
    a: [
      [-0.2, 0.82, 0.02],
      [0.31, 0.85, -0.25],
      [0.59, 0.68, -0.1],
      [0.87, 0.59, 0.06],
      [0.93, 0.24, 0.05],
      [1.14, -0.06, -0.1],
    ],
    b: [
      [-0.2, 1.34, 0.1],
      [0.23, 1.18, 0.04],
      [0.58, 0.77, -0.19],
      [0.74, 0.36, 0.08],
      [0.95, 0.56, 0.09],
      [1.27, 0.31, -0.13],
    ],
    power: 0.54,
  },
  {
    a: [
      [-0.1, 1.5, 0],
      [0.5, 1.1, 0],
      [0.76, 0.72, 0.26],
      [1.03, 0.58, 0.13],
      [1.25, 0.36, 0],
    ],
    b: [
      [-0.1, 1.24, 0],
      [0.46, 1.36, 0.19],
      [0.66, 0.71, -0.18],
      [0.93, 0.87, 0.08],
      [1.19, 0.55, 0.1],
    ],
    power: 0.27,
  },
];

const vertexShader = `
  uniform float tick;
  uniform vec2 cursor;
  varying vec2 thread;
  varying vec3 point;
  void main(){
    thread=uv;
    vec3 p=position;
    float bend=uv.x*7.5-uv.y*1.8;
    p.z += sin(bend + tick*.82)*.082;
    p.y += sin(tick*.73+bend)*.064 - cursor.y*(.65+p.z)*.09;
    p.x += cos(tick + 4.*uv.x + uv.y)*.038 + cursor.x*(.7-p.z)*.08;
    point=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const fragmentShader = `
  varying vec2 thread;
  varying vec3 point;
  uniform float tick;
  uniform float power;
  void main(){
    vec3 normal=normalize(cross(dFdx(point),dFdy(point)));
    vec3 eye=normalize(vec3(0.,0.,3.)-point);
    float edge=1.-abs(dot(eye,normal));
    float rim=pow(edge,2.);
    float v=thread.y;
    float flow=thread.x*13.-tick*.58+v*1.7;
    float gleam= .54+.46*cos(flow);
    float strand=abs(fract(v*39.)-.5);
    float aa=max(fwidth(v)*39.,.022);
    float line=1.-smoothstep(.08,.08+aa,strand);
    line*=1.-smoothstep(.35,1.25,aa);
    float side=pow(abs(2.*v-1.),14.);
    float wisp=.4+.6*pow(abs(sin(6.*v+tick*.4)),3.);
    float shimmer=.52+.48*sin(12.*v+flow);
    float light=(.022+.11*wisp+.19*gleam)*(.2+.8*shimmer);
    light += rim*.62 + side*(.18+.52*gleam);
    light += line*(.12+.25*gleam+.13*side);
    float gate=smoothstep(-.6,1.02,point.x)*smoothstep(-1.15,-.48,point.y)*(1.-smoothstep(.53,1.,point.y));
    light *= power*gate;
    vec3 copper=mix(vec3(.94,.19,.045),vec3(1.,.53,.17),clamp(light*.96+gleam*.27,0.,1.));
    gl_FragColor=vec4(copper*light,1.);
  }
`;

export function makeSilk(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
) {
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.debug.onShaderError = () => {
    throw new Error('Unable to compile the silk shader');
  };
  const scene = new Scene();
  const camera = new PerspectiveCamera(
    (2 * Math.atan(1 / 3) * 180) / Math.PI,
    1.84,
    0.1,
    8,
  );
  camera.position.z = 3;
  const cursor = new Vector2();
  const rail = (points: Rail) =>
    new CatmullRomCurve3(
      points.map(
        ([x, y, z]) => new Vector3((x - 0.5) * 3.68, (0.5 - y) * 2, z),
      ),
    );
  const meshes: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  try {
    waves.forEach(({ a, b, power }, i) => {
      const left = rail(a),
        right = rail(b);
      const shape = new PlaneGeometry(1, 1, 104, 26);
      const { position, uv } = shape.attributes;
      for (let j = 0; j < position.count; j++) {
        const u = uv.getX(j),
          v = uv.getY(j);
        const p = left.getPoint(u).lerp(right.getPoint(u), v);
        p.z += Math.sin(v * Math.PI) * (0.1 + 0.16 * Math.cos(u * 8 + i));
        position.setXYZ(j, p.x, p.y, p.z);
      }
      const material = new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          power: { value: power },
          tick: { value: 0 },
          cursor: { value: cursor },
        },
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
        forceSinglePass: true,
      });
      const mesh = new Mesh(shape, material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      meshes.push(mesh);
    });
  } catch (error) {
    dispose();
    throw error;
  }

  function dispose() {
    try {
      meshes.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
    } finally {
      renderer.dispose();
    }
  }

  return {
    resize() {
      const scale = Math.min(
        1.7,
        window.devicePixelRatio,
        1350 / Math.max(canvas.clientWidth, 1),
      );
      renderer.setSize(
        Math.round(canvas.clientWidth * scale),
        Math.round(canvas.clientHeight * scale),
        false,
      );
    },
    draw(time: number, x: number, y: number) {
      if (context.isContextLost()) throw new Error('Silk context lost');
      cursor.set(x, y);
      meshes.forEach(({ material }, i) => {
        material.uniforms.tick.value = time * 0.45 + i * 1.1;
      });
      renderer.render(scene, camera);
    },
    dispose,
  };
}
