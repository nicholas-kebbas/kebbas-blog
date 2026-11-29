import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCityAtmosphere } from '../src/lib/city-atmosphere.ts';
import type { CityLayout } from '../src/lib/city-kit.ts';

const layout:CityLayout={spawn:{x:0,z:0,yaw:0},walkable:[{minX:-3,maxX:3,minZ:-6,maxZ:6}],landmarks:[],sky:'#456',fog:'#567',light:'#fff'};

test('rain splashes remain on stepped walking surfaces',()=>{
  const heightAt=(x:number,z:number)=>z<0?1.2:0;
  const effect=createCityAtmosphere('burmecia',{...layout,weather:'rain',heightAt});
  const rings=effect.group.getObjectByName('Rain rings on paving') as THREE.Mesh;
  assert.ok(rings);
  const p=rings.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)));
  // Each four-vertex ring sits on its sampled ground height, not a world y=0 plane.
  for(let i=0;i<p.count;i+=4) {
    const x=(p.getX(i)+p.getX(i+3))/2,z=(p.getZ(i)+p.getZ(i+3))/2;
    assert.ok(Math.abs(p.getY(i)-heightAt(x,z)-.035)<1e-5);
  }
  effect.dispose();
});

test('closing an atmospheric scene releases each GPU resource once',()=>{
  const effect=createCityAtmosphere('burmecia',{...layout,weather:'rain',indoor:true});
  const resources=new Set<THREE.BufferGeometry|THREE.Material>();
  effect.group.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])resources.add(m);}});
  const calls=new Map<object,number>();
  for(const resource of resources)resource.addEventListener('dispose',()=>calls.set(resource,(calls.get(resource)??0)+1));
  effect.update(10);effect.dispose();effect.dispose();effect.update(20);
  assert.ok(resources.size>=6);
  for(const resource of resources)assert.equal(calls.get(resource),1);
  assert.equal(effect.group.children.length,0);
});

test('snow cover and woodland scenery do not introduce unsupported weather',()=>{
  for(const [id,weather] of [['esto-gaza','snow'],['black-mage-village','none']] as const) {
    const effect=createCityAtmosphere(id,{...layout,weather});
    assert.equal(effect.group.children.length,0);effect.dispose();
  }
});
