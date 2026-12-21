import test from 'node:test';
import assert from 'node:assert/strict';
import {regions,moves} from '../src/data.js';
test('every region references valid moves and a view',()=>{
 for(const r of Object.values(regions)){
  assert.ok(['front','back'].includes(r.view));
  for(const id of r.moves) assert.ok(moves[id],id);
 }
});
test('all movement poses contain four finite angles and known equipment',()=>{
 for(const m of Object.values(moves)){
  assert.ok(['bodyweight','dumbbell','barbell'].includes(m.equipment));
  for(const pose of [m.a,m.b]){assert.equal(pose.length,4);assert.ok(pose.every(Number.isFinite))}
 }
});
