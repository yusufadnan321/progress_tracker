// Generates the PNG app icons in /public without any extra dependencies.
// Run with: npm run icons
// It draws an indigo rounded square with a white clock, pixel by pixel,
// and encodes it as PNG using Node's built-in zlib.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

// Distance from point p to segment a-b (used to draw clock hands)
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function makeIcon(size, { rounded = true } = {}) {
  const s = size / 64 // design is on a 64x64 grid
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter byte
    for (let x = 0; x < size; x++) {
      const gx = (x + 0.5) / s, gy = (y + 0.5) / s
      // rounded square mask
      const r = rounded ? 14 : 0
      const qx = Math.max(r - gx, 0, gx - (64 - r)), qy = Math.max(r - gy, 0, gy - (64 - r))
      const inside = !rounded || Math.hypot(qx, qy) <= r
      let col = inside ? [79, 70, 229, 255] : [0, 0, 0, 0]
      if (inside) {
        const d = Math.hypot(gx - 32, gy - 32)
        const ring = Math.abs(d - 18) <= 2.5
        const hand = segDist(gx, gy, 32, 32, 32, 20) <= 2.5 || segDist(gx, gy, 32, 32, 40, 38) <= 2.5
        if (ring || hand) col = [255, 255, 255, 255]
      }
      raw.set(col, y * (size * 4 + 1) + 1 + x * 4)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

writeFileSync('public/pwa-192.png', makeIcon(192))
writeFileSync('public/pwa-512.png', makeIcon(512, { rounded: false })) // full-bleed works for "maskable"
writeFileSync('public/apple-touch-icon.png', makeIcon(180, { rounded: false }))
console.log('Icons written to /public')

// Windows .ico for the desktop shortcut (an .ico file can simply wrap a PNG).
const png256 = makeIcon(256)
const header = Buffer.alloc(6 + 16)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(1, 4) // one image
header[6] = 0; header[7] = 0 // 0 means 256 px wide / high
header.writeUInt16LE(1, 10) // color planes
header.writeUInt16LE(32, 12) // bits per pixel
header.writeUInt32LE(png256.length, 14)
header.writeUInt32LE(22, 18) // image data starts after this header
writeFileSync('public/app.ico', Buffer.concat([header, png256]))
console.log('Windows icon written to public/app.ico')
