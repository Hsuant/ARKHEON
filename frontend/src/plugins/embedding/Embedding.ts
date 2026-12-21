import * as T from "three";
import type { Palette, Subject } from "../../scene/plugin";
import type { Pose } from "../../scene/pose";

// Three bands of vectors on the unit sphere, linked to nearby neighbours.
function band(index:number, palette:Palette) {
  const group = new T.Group();
  const points:T.Vector3[] = [];
  const lines:T.Vector3[] = [];
  const count = 220;
  const nodes = new T.InstancedMesh(new T.SphereGeometry(1,12,8),
    new T.MeshStandardMaterial({metalness:.25,roughness:.27}),count);
  const ink = new T.Color(palette.ink);
  const light = new T.Color(palette.light);
  const matrix = new T.Matrix4();
  for (let i=0;i<count;i++) {
    const k = i+index*count;
    const y = (k+.5)/(count*1.5)-1;
    const angle = k*Math.PI*(3-Math.sqrt(5));
    const radius = Math.sqrt(1-y*y);
    const point = new T.Vector3(radius*Math.sin(angle),y,radius*Math.cos(angle)).multiplyScalar(1.21);
    for (const other of points) if (point.distanceToSquared(other)<.057) lines.push(point,other);
    points.push(point);
    const accent = k%19===0;
    const size = accent ? .054 : .014+(k%7)*.002;
    nodes.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(point));
    nodes.setColorAt(i,accent ? new T.Color(palette.edge) : ink.clone().lerp(light,(k%13)/17));
  }
  const wire = new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),
    new T.LineBasicMaterial({color:palette.ink,transparent:true,opacity:.31,depthWrite:false}));
  group.add(nodes,wire);
  return group;
}

export class Embedding extends T.Group implements Subject {
  private bands:T.Group[];
  private orbits = new T.Group();

  constructor(palette:Palette) {
    super();
    this.bands = [0,1,2].map(i=>band(i,palette));
    const core = new T.Mesh(new T.IcosahedronGeometry(.46,2),
      new T.MeshStandardMaterial({color:palette.ink,metalness:.45,roughness:.2,flatShading:true}));
    this.add(...this.bands,core,this.orbits);
    for (let i=0;i<4;i++) {
      const ring = new T.Mesh(new T.TorusGeometry(1.39+i*.064,i===0 ? .009 : .004,6,180),
        new T.MeshStandardMaterial({color:i%2 ? palette.ink : palette.edge,metalness:.26,roughness:.3}));
      ring.rotation.set(1.14+.28*i,.1+i*.41,.2);
      this.orbits.add(ring);
    }
  }

  applyPose(p:Pose) {
    this.rotation.set(p.pitch,p.yaw,p.roll,"ZXY");
    this.orbits.rotation.set(p.gap,p.spread,-p.yaw*.36);
    this.bands.forEach((layer,i)=>{
      const offset = i-1;
      layer.position.set(offset*p.spread*.8,offset*(p.gap-.54)*.78,p.focus===2-i ? .32 : 0);
      layer.rotation.y = offset*p.spread*1.75;
    });
  }

  dispose() {
    this.traverse(node=>{
      if (node instanceof T.InstancedMesh) node.dispose();
      if (node instanceof T.Mesh || node instanceof T.LineSegments) {
        node.geometry.dispose();
        node.material.dispose();
      }
    });
  }
}
