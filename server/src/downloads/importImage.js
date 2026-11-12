const fs = require('fs').promises
const processImage = require('./imageWorker')
async function staticHeader(input, extension) {
  const handle = await fs.open(input, 'r')
  try {
    const h = Buffer.alloc(64)
    await handle.read(h, 0, 64, 0)
    const type =
      h[0] === 255 && h[1] === 216 && h[2] === 255
        ? 'jpeg'
        : h
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? 'png'
        : /^GIF8[79]a/.test(h.subarray(0, 6).toString())
        ? 'gif'
        : h.subarray(0, 4).toString() === 'RIFF' &&
          h.subarray(8, 12).toString() === 'WEBP'
        ? 'webp'
        : h.subarray(0, 2).toString() === 'BM'
        ? 'bmp'
        : ['49492a00', '4d4d002a'].includes(h.subarray(0, 4).toString('hex'))
        ? 'tiff'
        : h.subarray(4, 8).toString() === 'ftyp' &&
          /avif|avis/.test(h.subarray(8).toString())
        ? 'avif'
        : (h[0] === 255 && h[1] === 10) ||
          h.subarray(4, 8).toString() === 'JXL '
        ? 'jxl'
        : ''
    const expected = extension
      .toLowerCase()
      .replace(/^jpg$/, 'jpeg')
      .replace(/^tif$/, 'tiff')
    if (!type || type !== expected)
      throw new Error('图片内容与文件扩展名不符，已拒绝上传')
    if (
      type === 'webp' &&
      h.subarray(12, 16).toString() === 'VP8X' &&
      h[20] & 2
    )
      throw new Error('不支持动画 WebP，只能上传静态图片')
    // Read dimensions directly: ImageMagick's WebP ping may decode pixels.
    if (type === 'webp') {
      const end = h.readUInt32LE(4) + 8
      if (end !== (await handle.stat()).size) throw new Error('WebP 文件不完整')
      let offset = 12,
        image = false,
        chunks = 0
      const header = Buffer.alloc(32)
      while (offset + 8 <= end) {
        if (++chunks > 4096) throw new Error('WebP 图像头异常')
        header.fill(0)
        const { bytesRead } = await handle.read(
          header,
          0,
          Math.min(32, end - offset),
          offset
        )
        const chunk = header.subarray(0, 4).toString()
        const size = header.readUInt32LE(4)
        if (bytesRead < 8 || offset + 8 + size > end)
          throw new Error('WebP 文件不完整')
        let width = 0,
          height = 0
        if (chunk === 'ANIM' || chunk === 'ANMF')
          throw new Error('只能上传静态图片')
        if (chunk === 'VP8X' && size >= 10) {
          if (header[8] & 2) throw new Error('只能上传静态图片')
          width = header.readUIntLE(12, 3) + 1
          height = header.readUIntLE(15, 3) + 1
        } else if (
          chunk === 'VP8 ' &&
          size >= 10 &&
          header.subarray(11, 14).equals(Buffer.from([157, 1, 42]))
        ) {
          width = header.readUInt16LE(14) & 16383
          height = header.readUInt16LE(16) & 16383
          image = true
        } else if (chunk === 'VP8L' && size >= 5 && header[8] === 47) {
          const bits = header.readUInt32LE(9)
          width = (bits & 16383) + 1
          height = ((bits >>> 14) & 16383) + 1
          image = true
        } else if (['VP8X', 'VP8 ', 'VP8L'].includes(chunk))
          throw new Error('WebP 图像头异常')
        if (
          ['VP8X', 'VP8 ', 'VP8L'].includes(chunk) &&
          (!width || !height || width * height > 40000000)
        )
          throw new Error('WebP 图片尺寸无效或超过 4000 万像素')
        offset += 8 + size + (size & 1)
      }
      if (!image || offset !== end) throw new Error('WebP 图像头异常')
    }
    if (type === 'avif' && h.includes(Buffer.from('avis')))
      throw new Error('只能上传静态图片')
    if (type === 'png') {
      let offset = 8
      let found = false
      const chunk = Buffer.alloc(8)
      for (let count = 0; count < 4096; count++) {
        const { bytesRead } = await handle.read(chunk, 0, 8, offset)
        if (bytesRead !== 8) throw new Error('PNG 文件不完整')
        const name = chunk.subarray(4).toString()
        if (name === 'acTL')
          throw new Error('不支持 APNG 动画，只能上传静态图片')
        if (name === 'IDAT') {
          found = true
          break
        }
        if (name === 'IEND') throw new Error('PNG 文件缺少图像数据')
        offset += 12 + chunk.readUInt32BE(0)
      }
      if (!found) throw new Error('PNG 图像头异常')
    }
  } finally {
    await handle.close()
  }
}
module.exports = async function importImage(input, output, extension) {
  await staticHeader(input, extension)
  await processImage(input, output, extension)
}
