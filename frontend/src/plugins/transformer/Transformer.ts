import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Pose } from "../../scene/pose";

import type { Palette, Subject } from "../../scene/plugin";

// A curved dielectric surface samples a virtual softbox. The network below
// stays visible without one full-screen refraction pass per plane.
function glass(palette: Palette) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { lightTint: { value: new T.Color(palette.light) }, edgeTint: { value: new T.Color(palette.edge) } },
    vertexShader: `
      varying vec3 n, eye, p;
      void main(){
        vec4 point = modelViewMatrix * vec4(position,1.);
        p = position;
        eye = -point.xyz;
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * point;
      }`,
    fragmentShader: `
      varying vec3 n, eye, p;
      uniform vec3 lightTint, edgeTint;
      void main(){
        vec3 N = normalize(n), V = normalize(eye);
        vec3 ray = refract(-V,N,0.68);
        float f = pow(1. - abs(dot(N,V)), 3.);
        vec3 r = reflect(-V,N);
        float strip = pow(max(0.,1.-abs(r.y + r.x*.36-.47)),14.);
        float rim = smoothstep(1.09,1.19,max(abs(p.x),abs(p.z)));
        float band = .5+.5*sin(3.*p.x+2.*p.z+ray.x*7.);
        vec3 tint = mix(lightTint, edgeTint, smoothstep(-.1,1.8,p.x + .42*p.z + ray.z*.5));
        vec3 c = mix(tint,vec3(.99),band*.58);
        c = mix(c, mix(tint*.35,vec3(1.),smoothstep(-.7,.3,r.y)),rim*.85);
        c += strip*.65 + .24*f;
        gl_FragColor = vec4(c, min(.97,.30+.22*band+.5*rim+.28*f));
        #include <colorspace_fragment>
      }`,
  });
}

function traces(color: string) {
  const lines: number[] = [];
  for (let q = 0; q < 4; q++) {
    const a = Math.PI * q / 2;
    const point = (x: number, z: number) => [x*Math.cos(a)-z*Math.sin(a), .066, z*Math.cos(a)+x*Math.sin(a)];
    for (let i = -16; i <= 16; i++) {
      const x = i * .038, skew = i * .021, bend = .69 + Math.abs(i) * .009;
      const t = point(x,bend), u = point(x+skew,bend+.15);
      lines.push(...point(x,.58), ...t, ...t, ...u, ...u, ...point(x+skew,1.1));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(lines,3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color, transparent:true, opacity:.55 }));
}

function lattice(index: number, palette: Palette) {
  const nodes = new T.InstancedMesh(
    new RoundedBoxGeometry(.112,.09,.112,1,.014),
    new T.MeshStandardMaterial({ metalness:.26, roughness:.22 }), 81);
  const m = new T.Matrix4();
  const color = new T.Color();
  for (let k=0;k<81;k++) {
    const x = k%9-4, z = Math.floor(k/9)-4;
    const value = (1 + Math.sin(x*1.37+z*.5+index)*Math.cos(z*1.72-index))/2;
    const h = index === 1 ? 1.2 + 2.4*value : .32 + .74*value;
    m.makeScale(1,h,1).setPosition(x*.135, .062+.045*h, z*.135);
    nodes.setMatrixAt(k,m);
    color.set(palette.ink).lerp(new T.Color(palette.light),value*value);
    if (value > .89) color.set(palette.edge);
    nodes.setColorAt(k,color);
  }
  return nodes;
}

// Unit-height fibers are sheared between matching token positions on adjacent planes.
function fibers(palette: Palette) {
  const points: number[] = [];
  for (let k = 0; k < 81; k++) {
    const x = k%9-4, z = Math.floor(k/9)-4;
    points.push(x*.135,0,z*.135, z*.135,1,-x*.135);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points,3));
  const mesh = new T.LineSegments(g,new T.LineBasicMaterial({
    color:palette.ink, transparent:true, opacity:.36, depthWrite:false,
  }));
  mesh.matrixAutoUpdate = false;
  return mesh;
}

export class Transformer extends T.Group implements Subject {
  private planes = [new T.Group(),new T.Group(),new T.Group()];
  private links: ReturnType<typeof fibers>[];

  constructor(palette: Palette) {
    super();
    const slab = new RoundedBoxGeometry(2.4,.12,2.4,4,.053);
    const surface = glass(palette);
    const border = new T.EdgesGeometry(new T.BoxGeometry(2.34,.10,2.34));
    const silver = new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.9});
    this.planes.forEach((layer,index) => {
      const plate = new T.Mesh(slab,surface);
      layer.add(plate,new T.LineSegments(border,silver),traces(palette.ink),lattice(index,palette));
      this.add(layer);
    });
    this.links = [fibers(palette),fibers(palette)];
    this.add(...this.links);
  }

  applyPose(p: Pose) {
    this.rotation.set(p.pitch,p.yaw,p.roll,"ZXY");
    this.planes.forEach((layer,i) => {
      const n = i-1;
      layer.position.set(n*p.spread, n*p.gap, p.focus === 2-i ? .28 : 0);
    });
    this.links.forEach((fiber,i) => {
      const a = this.planes[i].position, b = this.planes[i+1].position;
      fiber.matrix.set(1,b.x-a.x,0,a.x, 0,b.y-a.y,0,a.y, 0,b.z-a.z,1,a.z, 0,0,0,1);
      fiber.matrixWorldNeedsUpdate = true;
    });
  }

  dispose() {
    const resources = new Set<T.Material | T.BufferGeometry>();
    this.traverse(node => {
      if (node instanceof T.InstancedMesh) node.dispose();
      if (node instanceof T.Mesh || node instanceof T.LineSegments) {
        resources.add(node.geometry);
        resources.add(node.material);
      }
    });
    resources.forEach(resource => resource.dispose());
  }
}

