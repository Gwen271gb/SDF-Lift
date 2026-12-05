import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// UTF-8 text decoded as Windows-1252 then saved again ("Clé" -> "ClÃ©", "n’est" -> "nâ€™est").
// Happened once when a file was rewritten by a Windows PowerShell 5.1 command.
const MOJIBAKE = /Ã[\u0080-¿]|Â[ -¿]|â€/

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|css|html)$/.test(name) ? [path] : []
  })
}

describe('source encoding', () => {
  it('has no mojibake in the app sources (both interfaces)', () => {
    const root = join(__dirname, '..', '..')
    const broken = [join(root, 'src'), join(root, 'classic', 'src')]
      .flatMap(sourceFiles)
      .filter((file) => !file.endsWith('encoding.test.ts'))
      .filter((file) => MOJIBAKE.test(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file))
    expect(broken).toEqual([])
  })
})
