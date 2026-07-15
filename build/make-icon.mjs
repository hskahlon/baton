// Generates build/icon.png (1024x1024 source) and build/icon.icns from an SVG
// matching the in-app brand mark: rounded-square #007aff -> #5856d6 gradient
// with a white cmd-style glyph, Big Sur-style squircle mask and drop shadow.
//
// Run with: node build/make-icon.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const buildDir = dirname(fileURLToPath(import.meta.url))
const SIZE = 1024
const PAD = 96 // margin so the squircle floats inside the 1024 canvas, macOS-style
const SQUIRCLE = SIZE - PAD * 2
const RADIUS = SQUIRCLE * 0.22

const svg = `
<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="brand" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#007aff"/>
      <stop offset="100%" stop-color="#5856d6"/>
    </linearGradient>
    <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#000000" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect x="${PAD}" y="${PAD}" width="${SQUIRCLE}" height="${SQUIRCLE}" rx="${RADIUS}"
        fill="url(#brand)" filter="url(#shadow)"/>
  <text x="50%" y="${SIZE / 2 + SQUIRCLE * 0.16}" text-anchor="middle"
        font-family="-apple-system, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif"
        font-size="${SQUIRCLE * 0.46}" font-weight="600" fill="#ffffff">&#x2318;</text>
</svg>
`

async function main() {
  const pngPath = join(buildDir, 'icon.png')
  await sharp(Buffer.from(svg)).resize(SIZE, SIZE).png().toFile(pngPath)
  console.log(`wrote ${pngPath}`)

  const iconsetDir = join(buildDir, 'icon.iconset')
  rmSync(iconsetDir, { recursive: true, force: true })
  mkdirSync(iconsetDir)

  const variants = [
    { name: 'icon_16x16.png', px: 16 },
    { name: 'icon_16x16@2x.png', px: 32 },
    { name: 'icon_32x32.png', px: 32 },
    { name: 'icon_32x32@2x.png', px: 64 },
    { name: 'icon_128x128.png', px: 128 },
    { name: 'icon_128x128@2x.png', px: 256 },
    { name: 'icon_256x256.png', px: 256 },
    { name: 'icon_256x256@2x.png', px: 512 },
    { name: 'icon_512x512.png', px: 512 },
    { name: 'icon_512x512@2x.png', px: 1024 }
  ]
  for (const { name, px } of variants) {
    await sharp(Buffer.from(svg)).resize(px, px).png().toFile(join(iconsetDir, name))
  }

  const icnsPath = join(buildDir, 'icon.icns')
  execFileSync('iconutil', ['-c', 'icns', iconsetDir, '-o', icnsPath])
  rmSync(iconsetDir, { recursive: true, force: true })
  console.log(`wrote ${icnsPath}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
