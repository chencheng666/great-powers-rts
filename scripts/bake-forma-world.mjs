// 用 Forma 0.4.6 严格编译场景，在构建机上完成坐标变换与材质色烘焙。
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const cli = process.argv[2];
if (!cli) throw new Error('请传入 Forma 0.4.6 的 forma.mjs 路径');
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'forma-world-'));
const library = {};
try {
  for (const name of ['field-helmet','flight-canopy','road-wheel-cover','field-case','equipment-shell','space-nacelle','airframe-fairing','hangar-arch','tree-stem','stone-shelf','stone-spur','stone-snow','stone-basalt','cargo-container','site-office','station-gate','warehouse']) {
    const glb = join(dir, name + '.glb');
    execFileSync(process.execPath, [cli, 'eval','--scene','--strict','--out',glb,join(root,'assets/models/forma',name+'.forma')]);
    const buffer = await readFile(glb);
    const { scene } = await new GLTFLoader().parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'');
    scene.updateMatrixWorld(true);
    const data = {positions:[], normals:[], indices:[]};
    const colored = ['field-case','cargo-container','site-office','station-gate','warehouse'].includes(name);
    if (colored) data.colors = [];
    scene.traverse(part => {
      if (!part.isMesh) return;
      const mesh = part.geometry.clone().applyMatrix4(part.matrixWorld);
      const base = data.positions.length / 3;
      for (const [key, attr] of [['positions','position'],['normals','normal']]) {
        for (const value of mesh.attributes[attr].array) data[key].push(Number(value.toFixed(5)));
      }
      for (const index of mesh.index.array) data.indices.push(base + index);
      if (colored) for (let i=0;i<mesh.attributes.position.count;i++) data.colors.push(...part.material.color.toArray().map(v=>Math.round(255*v)));
      mesh.dispose();
    });
    library[name] = data;
  }
  // 从实体岩架俯视采样，得到可循环使用的小块高度印模；取同一像素处最高的三角面。
  const rock = library['stone-shelf'], size = 32, heights = new Uint8Array(size*size);
  for (let i=0;i<rock.indices.length;i+=3) {
    const [a,b,c]=rock.indices.slice(i,i+3).map(index=>rock.positions.slice(index*3,index*3+3));
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
    if (Math.abs(det)<1e-8) continue;
    for(let row=0;row<size;row++) for(let col=0;col<size;col++){
      const x=2*(col+.5)/size-1, z=2*(row+.5)/size-1;
      const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
      const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
      if(u<0 || v<0 || u+v>1) continue;
      const height=u*a[1]+v*b[1]+(1-u-v)*c[1], index=row*size+col;
      heights[index]=Math.max(heights[index],Math.round(height*255));
    }
  }
  await writeFile(join(root,'src/forma-stone-height.json'),JSON.stringify([...heights])+'\n');
  await writeFile(join(root,'src/forma-world-meshes.json'), JSON.stringify(library)+'\n');
} finally {
  await rm(dir, {recursive:true,force:true});
}
