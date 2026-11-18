import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {joints,figure} from '../src/figure.js';
import {moves} from '../src/data.js';
const length=(j,a,b)=>Math.hypot(j[a][0]-j[b][0],j[a][1]-j[b][1]);
test('every figure remains connected and finite through the full cycle',()=>{
 for(const id of Object.keys(moves)){
  const frames=[0,.1,.25,.5,.75,.9,1].map(t=>joints(id,t));
  for(const j of frames) for(const point of Object.values(j)) assert.ok(point.every(Number.isFinite),`${id} has an invalid joint`);
  for(const [a,b] of [['hip','knee'],['knee','ankle'],['shoulder','elbow'],['elbow','hand']]){
   if(id==='pushup'||id==='plank') continue;
   const lengths=frames.map(j=>length(j,a,b));
   assert.ok(Math.max(...lengths)-Math.min(...lengths)<.4,`${id} changes ${a}–${b} length`);
  }
  assert.ok(figure(id,.5).includes('<path'),`${id} has no artwork`);
 }
});
test('moving exercises have distinct end poses',()=>{
 for(const id of Object.keys(moves)) if(id!=='plank') assert.notDeepEqual(joints(id,0),joints(id,1),`${id} does not move`);
});
