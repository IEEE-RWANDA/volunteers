import assert from 'node:assert/strict';
import test from 'node:test';
import {orderByDate} from './date-order.ts';

test('dated lists default to newest first, reverse without mutating data, and keep undated entries last',()=>{
 const rows=[{id:'old',date:'2026-01-01',cents:100},{id:'none',date:'',cents:200},{id:'new',date:'2026-11-29',cents:300},{id:'bad',date:'unknown',cents:400}];
 assert.deepEqual(orderByDate(rows,r=>r.date).map(r=>r.id),['new','old','none','bad']);
 assert.deepEqual(orderByDate(rows,r=>r.date,'oldest').map(r=>r.id),['old','new','none','bad']);
 assert.equal(orderByDate(rows,r=>r.date).reduce((s,r)=>s+r.cents,0),1000);
 assert.equal(rows[0].id,'old');
});
