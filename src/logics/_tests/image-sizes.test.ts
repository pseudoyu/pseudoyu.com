import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import fs from 'fs-extra'
import { sizeOf } from '../../../scripts/image-sizes.js'

// the posts' pictures hold their box before they arrive: the size read from each file's first bytes
describe('picture sizes', () => {
  it('reads a PNG and a GIF header', () => {
    const png = Buffer.alloc(24)
    png.writeUInt32BE(0x89504E47, 0)
    png.writeUInt32BE(1600, 16)
    png.writeUInt32BE(900, 20)
    assert.deepEqual(sizeOf(png), [1600, 900])
    const gif = Buffer.from('GIF89a\0\0\0\0', 'latin1')
    gif.writeUInt16LE(320, 6)
    gif.writeUInt16LE(240, 8)
    assert.deepEqual(sizeOf(gif), [320, 240])
  })

  it('swaps the sides of a JPEG its EXIF turns, and keeps them when it does not', () => {
    const jpeg = (turn: number) => {
      // SOI, APP1 Exif with one IFD0 entry (orientation), SOF0 4000 wide by 3000 high
      const tiff = Buffer.from([
        0x4D,
        0x4D,
        0,
        0x2A,
        0,
        0,
        0,
        8,
        0,
        1,
        0x01,
        0x12,
        0,
        3,
        0,
        0,
        0,
        1,
        0,
        turn,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ])
      const app1 = Buffer.concat([
        Buffer.from([0xFF, 0xE1, 0, 2 + 6 + tiff.length]),
        Buffer.from('Exif\0\0', 'latin1'),
        tiff,
      ])
      const sof = Buffer.from([
        0xFF,
        0xC0,
        0,
        17,
        8,
        0x0B,
        0xB8,
        0x0F,
        0xA0,
        3,
        1,
        0x22,
        0,
        2,
        0x11,
        1,
        3,
        0x11,
        1,
      ])
      return Buffer.concat([
        Buffer.from([0xFF, 0xD8]),
        app1,
        sof,
      ])
    }
    assert.deepEqual(sizeOf(jpeg(1)), [4000, 3000])
    assert.deepEqual(sizeOf(jpeg(6)), [3000, 4000])
  })

  it('says nothing about bytes it does not know', () => {
    assert.equal(sizeOf(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null)
  })

  it('keeps a positive width and height for every picture it lists', () => {
    const sizes = fs.readJSONSync('data/image-sizes.json') as Record<string, [number, number]>
    assert.ok(Object.keys(sizes).length > 1000)
    for (const [url, [w, h]] of Object.entries(sizes))
      assert.ok(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0, url)
  })
})
