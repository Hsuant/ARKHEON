import { Mesh, MeshStandardMaterial, TorusGeometry } from "three";
import { Embedding } from "./Embedding";
import type { Palette } from "../../scene/plugin";
import type { Pose } from "../../scene/pose";

export class Orbit extends Embedding {
  private rings:Mesh[] = [];
  constructor(palette:Palette) {
    super(palette);
    for (let i=0;i<3;i++) {
      const ring = new Mesh(new TorusGeometry(1.55+i*.08,.012,8,128),
        new MeshStandardMaterial({color:i===1 ? palette.ink : palette.edge,metalness:.4,roughness:.35}));
      this.rings.push(ring);
      this.add(ring);
    }
  }
  applyPose(p:Pose) {
    super.applyPose({...p,roll:p.roll+.4});
    this.rings.forEach((ring,i)=>ring.rotation.set(i*.15+p.gap*.38,p.yaw*.55+.1*i,.2));
  }
}
