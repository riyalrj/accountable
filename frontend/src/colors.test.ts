import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Colors live in one place: the token blocks in styles.css (spec 3.8). A
// color written anywhere else wouldn't follow the mode.

const SRC = import.meta.dirname

const LITERAL = [
  /#[0-9a-f]{3,8}\b/i,
  /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i,
  /['"`](white|black|red|green|blue|gray|grey|silver|navy|teal|orange|yellow|purple|pink)['"`]/i,
  /\[#/,
  // Tailwind's own palette, which @import 'tailwindcss' still provides.
  /\b[a-z]+-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
  /\b(bg|text|border|outline|ring|fill|stroke|accent|decoration|divide|caret|placeholder|from|via|to|shadow)-black\b/,
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'test' ? [] : sourceFiles(path)
    const isCode = /\.(ts|tsx)$/.test(entry.name)
    const isTest = /\.test\.(ts|tsx)$/.test(entry.name) || entry.name === 'test-setup.ts'
    return isCode && !isTest ? [path] : []
  })
}

function literalsIn(text: string): string[] {
  return text
    .split('\n')
    .map((line, i) => ({ line, n: i + 1 }))
    .filter(({ line }) => LITERAL.some((pattern) => pattern.test(line)))
    .map(({ line, n }) => `${n}: ${line.trim()}`)
}

describe('colors', () => {
  it('appear in no component, chart or helper', () => {
    const files = sourceFiles(SRC)
    expect(files.length).toBeGreaterThan(20)
    const found = files.flatMap((file) =>
      literalsIn(readFileSync(file, 'utf8')).map((hit) => `${relative(SRC, file)}:${hit}`),
    )
    expect(found).toEqual([])
  })

  it('appear in styles.css only inside the two token blocks', () => {
    const css = readFileSync(join(SRC, 'styles.css'), 'utf8')
    const outside = css
      .replace(/@theme static \{[\s\S]*?\n\}/, '')
      .replace(/\[data-theme='dark'\] \{[\s\S]*?\n\}/, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
    const named = /:\s*(white|black)\b/i
    const hits = literalsIn(outside).concat(named.test(outside) ? ['a named color'] : [])
    expect(hits).toEqual([])
  })

  it('catches a literal when one is written', () => {
    expect(literalsIn("fill: '#fff'")).toHaveLength(1)
    expect(literalsIn('cursor={{ fill: "rgba(7, 59, 76, 0.04)" }}')).toHaveLength(1)
    expect(literalsIn("className='accent-[#047D5E]'")).toHaveLength(1)
    expect(literalsIn("stroke: 'white'")).toHaveLength(1)
    expect(literalsIn('className="mt-2 text-gray-500"')).toHaveLength(1)
    expect(literalsIn('className="hover:bg-black/40"')).toHaveLength(1)
    expect(literalsIn("fill: 'var(--color-grid)'")).toHaveLength(0)
    expect(literalsIn('className="font-black bg-sea-green text-sea-green-text"')).toHaveLength(0)
  })
})
