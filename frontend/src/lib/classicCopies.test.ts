/**
 * The classic interface keeps its own copy of the stats engine. A fix made in only one
 * of them gives different figures for the same workouts: both must stay identical
 * (import paths aside).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const read = (file: string) =>
  readFileSync(path.resolve(__dirname, '../..', file), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/'(?:@|(?:\.\.\/)+src)\/lib\//g, "'@/lib/")

it('statsEngine is the same in both interfaces', () => {
  expect(read('classic/src/lib/statsEngine.ts')).toBe(read('src/lib/statsEngine.ts'))
})
