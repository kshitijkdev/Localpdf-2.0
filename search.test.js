import {chunks,rank} from './search.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('finds text beyond the old 40-page limit',()=>{
  const parts=chunks([...Array(50).fill('a'.repeat(3000)),'zebra'])
  assert.equal(parts.length,101)
  assert.equal(rank(parts,'zebra')[0],'Page 51\nzebra')
})
test('skip empty scans',()=>assert.deepEqual(chunks(['','  ']),[]))
