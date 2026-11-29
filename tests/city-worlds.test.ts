import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CityKit } from '../src/lib/city-kit.ts';
import { buildUrbanCity } from '../src/lib/city-worlds-urban.ts';
import { buildRuralCity } from '../src/lib/city-worlds-rural.ts';
import { buildOtherworldCity } from '../src/lib/city-worlds-otherworld.ts';
import { moveWithinWalkable } from '../src/lib/first-person-navigation.ts';

const ids = ['alexandria', 'lindblum', 'burmecia', 'treno', 'dali', 'esto-gaza', 'conde-petie', 'madain-sari', 'cleyra', 'black-mage-village', 'daguerreo', 'bran-bal'];
function makeKit() {
  const keys = ['stone', 'paleStone', 'trim', 'darkStone', 'paving', 'slate', 'redRoof', 'plaster', 'timber', 'gold', 'brass', 'foliage', 'leafLight', 'rock', 'dark', 'window', 'windowDim', 'banner'];
  const base = Object.fromEntries(keys.map(key => [key, new THREE.MeshStandardMaterial()]));
  return { kit: new CityKit(base), dispose: () => Object.values(base).forEach(m => m.dispose()) };
}

for (const id of ids) test(`${id} builds a finite, grounded scene with a usable spawn`, () => {
  const { kit, dispose } = makeKit();
  try {
    const layout = buildUrbanCity(id, kit) ?? buildRuralCity(id, kit) ?? buildOtherworldCity(id, kit);
    assert.ok(layout, `builder exists for ${id}`);
    const group = kit.finish(); group.updateMatrixWorld(true);
    assert.ok(layout.landmarks.length > 0);
    assert.ok(layout.walkable.length > 0);
    let triangles = 0;
    group.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const positions = object.geometry.getAttribute('position');
      for (const value of positions.array) assert.ok(Number.isFinite(value), 'no invalid geometry');
      triangles += (object.geometry.index?.count ?? positions.count) / 3;
    });
    assert.ok(triangles > 1000, 'scene contains constructed architecture');
    assert.ok(triangles < 800000, 'mobile geometry budget');
    const s = layout.spawn;
    const floor = layout.heightAt?.(s.x, s.z) ?? 0;
    assert.ok([s.x, s.z, s.yaw, floor].every(Number.isFinite));
    const hit = new THREE.Raycaster(new THREE.Vector3(s.x, floor + .6, s.z), new THREE.Vector3(0, -1, 0), 0, 1.2).intersectObject(group, true)[0];
    assert.ok(hit && Math.abs(hit.point.y - floor) < .22, 'camera begins over a real floor');
    for(const region of layout.walkable) {
      const x=(region.minX+region.maxX)/2,z=(region.minZ+region.maxZ)/2,y=layout.heightAt?.(x,z)??0;
      const ground=new THREE.Raycaster(new THREE.Vector3(x,y+.2,z),new THREE.Vector3(0,-1,0),0,.45).intersectObject(group,true)[0];
      assert.ok(ground&&Math.abs(ground.point.y-y)<.22,`walking surface exists at ${x},${z}`);
    }
    const attempts = [{x:0,z:-.5},{x:.5,z:0},{x:0,z:.5},{x:-.5,z:0}];
    assert.ok(attempts.some(delta => {
      const end = moveWithinWalkable(s, delta, layout.walkable, .38);
      return Math.hypot(end.x - s.x, end.z - s.z) > .4;
    }), 'player can leave the spawn');
    kit.update(1.25);
    kit.dispose(); kit.dispose();
    assert.equal(kit.group.children.length, 0, 'closing releases scene graph');
  } finally { kit.dispose(); dispose(); }
});
