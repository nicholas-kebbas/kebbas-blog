import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CityKit } from '../src/lib/city-kit.ts';
import { buildFF678City } from '../src/lib/city-worlds-ff678.ts';
import { moveWithinWalkable } from '../src/lib/first-person-navigation.ts';

function kit() {
  const keys=['stone','paleStone','trim','darkStone','paving','slate','redRoof','plaster','timber','gold','brass','foliage','leafLight','rock','dark','window','windowDim','banner'];
  const base=Object.fromEntries(keys.map(key=>[key,new THREE.MeshStandardMaterial()]));
  return {k:new CityKit(base),dispose:()=>Object.values(base).forEach(m=>m.dispose())};
}
for(const id of ['narshe','midgar','balamb'])test(`${id}: grounded routes, clear headroom, recognizable entry and bounded geometry`,()=>{
  const {k,dispose}=kit();
  try {
    const layout=buildFF678City(id,k)!;
    assert.ok(layout);
    assert.equal(layout.landmarks.length,3);
    const group=k.finish();group.updateMatrixWorld(true);
    let triangles=0,meshes=0;
    group.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      meshes++;
      const p=o.geometry.getAttribute('position');
      for(const v of p.array)assert.ok(Number.isFinite(v));
      triangles+=(o.geometry.index?.count??p.count)/3;
    });
    assert.ok(triangles>5000);
    assert.ok(triangles<180000,`mobile triangle budget: ${triangles}`);
    assert.ok(meshes<40,`geometry batched by material: ${meshes}`);
    for(const r of layout.walkable) {
      for(let x=r.minX+.55;x<r.maxX-.5;x+=1.7)for(let z=r.minZ+.55;z<r.maxZ-.5;z+=1.7) {
        const ground=new THREE.Raycaster(new THREE.Vector3(x,.3,z),new THREE.Vector3(0,-1,0),0,.55).intersectObject(group,true)[0];
        assert.ok(ground&&Math.abs(ground.point.y)<.15,`grounded route ${x},${z}`);
        // Rays at body and eye height catch props/walls accidentally placed in
        // floor-union interiors. Overhead plate and bridge remain above 2.2 m.
        for(const y of [.65,1.7])for(const dir of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]) {
          const hit=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(...dir),0,.25).intersectObject(group,true)[0];
          assert.ok(!hit,`clear player volume ${x},${y},${z} hit ${(hit?.object as THREE.Mesh)?.name}`);
        }
      }
    }
    const s=layout.spawn;
    assert.ok(moveWithinWalkable(s,{x:0,z:-1},layout.walkable,.38).z<s.z-.9);
    for(const aspect of [16/9,390/844]) {
      const camera=new THREE.PerspectiveCamera(64,aspect,.1,200);
      camera.position.set(s.x,1.7,s.z);camera.rotation.set(s.pitch??0,s.yaw,0,'YXZ');camera.updateMatrixWorld(true);
      const visible=new Set<string>();
      for(let x=-.75;x<=.75;x+=.15)for(let y=-.2;y<=.7;y+=.1) {
        const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x,y),camera);
        const first=ray.intersectObject(group,true)[0];
        if(first?.object instanceof THREE.Mesh)visible.add(first.object.name);
      }
      const cue=id==='narshe'?'narshe-wood':id==='midgar'?'mid-plate':'balamb-blue';
      assert.ok(visible.has(cue),`${cue} visible at aspect ${aspect}: ${[...visible]}`);
    }
    k.update(12);k.dispose();k.dispose();assert.equal(k.group.children.length,0);
  } finally {k.dispose();dispose();}
});
test('unrecognized city does not allocate a partial world',()=>{
  const {k,dispose}=kit();try{assert.equal(buildFF678City('unknown',k),null);assert.equal(k.finish().children.length,0);}finally{k.dispose();dispose();}
});
