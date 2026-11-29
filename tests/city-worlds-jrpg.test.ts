import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CityKit } from '../src/lib/city-kit.ts';
import { buildOtherJRPGCity } from '../src/lib/city-worlds-jrpg.ts';
import { moveWithinWalkable } from '../src/lib/first-person-navigation.ts';

function makeKit() {
  const keys = ['stone', 'paleStone', 'trim', 'darkStone', 'paving', 'slate', 'redRoof', 'plaster', 'timber', 'gold', 'brass', 'foliage', 'leafLight', 'rock', 'dark', 'window', 'windowDim', 'banner'];
  const base = Object.fromEntries(keys.map(key => [key, new THREE.MeshStandardMaterial()]));
  return { kit: new CityKit(base), dispose: () => Object.values(base).forEach(m => m.dispose()) };
}

const routes: Record<string, Array<[number, number]>> = {
  luca: [[0, -6], [0, 17.5], [-18, 17.5], [18, 17.5]],
  bale: [[5, 23], [5, -9.5], [0, -9.5], [-5, -9.5], [-5, -1.7], [-17, -1.7], [-5, -1.7], [-5, 6], [0, 6]],
  zeal: [[0, -6], [0, 10], [-13, 10], [13, 10]],
};

for (const id of Object.keys(routes)) test(`${id}: grounded route, landmark access, visible skyline, bounded geometry and disposal`, () => {
  const { kit, dispose } = makeKit();
  try {
    const layout = buildOtherJRPGCity(id, kit)!;
    assert.ok(layout);
    assert.equal(layout.landmarks.length, 3);
    const group = kit.finish(); group.updateMatrixWorld(true);
    let triangles = 0, meshes = 0;
    group.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++;
      const positions = object.geometry.getAttribute('position');
      for (const value of positions.array) assert.ok(Number.isFinite(value));
      triangles += (object.geometry.index?.count ?? positions.count) / 3;
    });
    assert.ok(triangles > 10000 && triangles < 250000, `triangle budget (${triangles})`);
    assert.ok(meshes < 65, `material batching (${meshes} meshes)`);
    for (const region of layout.walkable) for (const tx of [.15, .5, .85]) for (const tz of [.15, .5, .85]) {
      const x = region.minX + (region.maxX - region.minX) * tx, z = region.minZ + (region.maxZ - region.minZ) * tz;
      const floor = new THREE.Raycaster(new THREE.Vector3(x, .15, z), new THREE.Vector3(0, -1, 0), 0, .4).intersectObject(group, true)[0];
      assert.ok(floor && Math.abs(floor.point.y) < .08, `real floor at ${x}, ${z}`);
    }
    let position = { x: layout.spawn.x, z: layout.spawn.z };
    for (const [x, z] of routes[id]) {
      position = moveWithinWalkable(position, { x: x - position.x, z: z - position.z }, layout.walkable, .38);
      assert.ok(Math.hypot(position.x - x, position.z - z) < .01, `route reaches ${x}, ${z}`);
    }
    const stopped = moveWithinWalkable(position, { x: 300, z: 300 }, layout.walkable, .38);
    assert.ok(layout.walkable.some(r => stopped.x >= r.minX && stopped.x <= r.maxX && stopped.z >= r.minZ && stopped.z <= r.maxZ), 'cannot leave the walking floor');
    // First-surface sampling catches regressions where scenery blocks the only
    // recognisable cue, particularly in the narrower phone camera.
    for (const aspect of [1280 / 720, 390 / 844]) {
      const camera = new THREE.PerspectiveCamera(64, aspect, .1, 600);
      camera.position.set(layout.spawn.x, 1.7, layout.spawn.z);
      camera.rotation.set(layout.spawn.pitch ?? 0, layout.spawn.yaw, 0, 'YXZ');
      camera.updateMatrixWorld(true);
      let landmarkVisible = false;
      const ray = new THREE.Raycaster();
      for (let x = -.7; x <= .7; x += .14) for (let y = -.1; y <= .85; y += .095) {
        ray.setFromCamera(new THREE.Vector2(x, y), camera);
        const first = ray.intersectObject(group, true)[0];
        if (!(first?.object instanceof THREE.Mesh)) continue;
        const material = first.object.material as THREE.Material;
        if (id === 'luca' && (material.name === 'luca-dome' || material.name.startsWith('luca-flame'))) landmarkVisible = true;
        if (id === 'bale' && material.name.startsWith('bale-castle')) landmarkVisible = true;
        if (id === 'zeal' && first.point.z < -60 && first.point.y > 30) landmarkVisible = true;
      }
      assert.ok(landmarkVisible, `${id} skyline visible at aspect ${aspect}`);
    }
    kit.update(1.5); kit.dispose(); kit.dispose();
    assert.equal(kit.group.children.length, 0);
  } finally { kit.dispose(); dispose(); }
});

test('the additional JRPG builder leaves unrelated IDs untouched', () => {
  const { kit, dispose } = makeKit();
  try { assert.equal(buildOtherJRPGCity('alexandria', kit), null); assert.equal(kit.finish().children.length, 0); }
  finally { kit.dispose(); dispose(); }
});
