const MAX_IMAGE_BYTES = 100 * 1024 * 1024
/** @param {Array<{name:string,size:number}>} files
 * @param {{direction:'left'|'right',digits:number} | null} [options]
 */
function validateUploadFiles(files, options = null) {
  if (
    options &&
    (!['left', 'right'].includes(options.direction) ||
      ![2, 3, 4].includes(options.digits))
  )
    throw new Error('自定义序号规则无效')
  if (!Array.isArray(files) || !files.length || files.length > 10000)
    throw new Error('请选择 1–10000 张静态图片')
  const sorted = files
    .map((file) => {
      const match =
        typeof file?.name === 'string' &&
        file.name.match(/^(.*)\.(webp|jpe?g|png|gif|bmp|tiff?|avif|jxl)$/i)
      if (!match) throw new Error('请选择支持的静态图片文件')
      const stem = match[1]
      const sequence = options
        ? options.direction === 'left'
          ? stem.slice(0, options.digits)
          : stem.slice(-options.digits)
        : stem
      if (
        !/^\d{1,8}$/.test(sequence) ||
        (options && sequence.length !== options.digits)
      )
        throw new Error(
          options
            ? '文件名指定位置必须是所选位数的数字'
            : '文件名必须是纯数字序号和图片扩展名，如 001.jpg、002.webp'
        )
      if (
        !Number.isSafeInteger(file.size) ||
        file.size <= 0 ||
        file.size > MAX_IMAGE_BYTES
      )
        throw new Error('图片不能为空，且每张不能超过 100 MB')
      return { name: file.name, size: file.size, number: Number(sequence) }
    })
    .sort((a, b) => a.number - b.number)
  if (sorted.some((file, index) => file.number !== index + 1))
    throw new Error('图片序号必须从 1 开始连续排列，不能缺号或重复')
  return sorted
}
module.exports = { validateUploadFiles, MAX_IMAGE_BYTES }
