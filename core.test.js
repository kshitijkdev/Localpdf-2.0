import test from 'node:test'
import assert from 'node:assert/strict'
import {pages,security} from './core.js'
test('preserves order and duplicates',()=>assert.deepEqual(pages('3,1-2,1',3),[2,0,1,0]))
test('empty selects all',()=>assert.deepEqual(pages('',2),[0,1]))
test('invalid ranges fail',()=>{for(const s of ['0','-1','2-1','1,','4','1x','1-999999']) assert.throws(()=>pages(s,3))})
test('reject ambiguous password options',()=>assert.throws(()=>security(null,null,'test,encrypt=none',true)))
