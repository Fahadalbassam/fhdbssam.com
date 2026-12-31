// Everything the form can say has to exist in both languages, and none of it is a price.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import AR from '../ar.js'
import { KINDS, LANGUAGES, TIMES, ALWAYS_NOT, GOOD_TO_KNOW, empty, isDate } from '../estimate/rules.js'
import { wording } from '../estimate/brief.js'

const code = ['../estimate/estimate.js', '../estimate/brief.js', '../server/worker.js', '../server/email.js'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n')

test('every choice and line has its Arabic', () => {
  const said = [...[KINDS, LANGUAGES, TIMES].flat().map(([, name]) => name), ...ALWAYS_NOT, ...GOOD_TO_KNOW, ...[...code.matchAll(/\bt\('([^']+)'\)/g)].map(m => m[1]), ...[...code.matchAll(/(?:label|chips)\((?:'\w+', )?'([^']+)'/g)].map(m => m[1]), ...wording('en').facts({ ...empty, kind: 'page', language: ['ar'], time: 'soon', who: 'a', email: 'b', name: 'c' }, 'first-line').map(([name]) => name)]
  assert.deepEqual([...new Set(said)].filter(s => !AR[s]), [])
})
test('the form shows no prices', () => { assert.doesNotMatch(readFileSync(new URL('../estimate/rules.js', import.meta.url), 'utf8'), /price: \d|SAR/) })
test('a date is a real day', () => { assert.ok(isDate('2027-02-28')); for (const no of ['2027-02-30', '2027-13-01', '', '1/2/2027', undefined]) assert.ok(!isDate(no), String(no)) })
