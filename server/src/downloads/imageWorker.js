const { spawn } = require('child_process')
const { createInterface } = require('readline')
let worker
let pending
let idle
let sequence = 0
const messages = {
  READ: '图片无法解码，请确认文件完整',
  STATIC: '只能上传单帧静态图片',
  SIZE: '图片尺寸无效或超过 4000 万像素',
  ENCODE: 'WebP 转换失败',
  WRITE: '图片保存失败',
}
function getWorker() {
  if (worker) return worker
  const child = spawn(
    process.env.IMAGE_IMPORT_WORKER || '/opt/download-db/image-worker',
    [],
    {
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { ...process.env, MAGICK_THREAD_LIMIT: '1' },
    }
  )
  worker = child
  const reader = createInterface({ input: child.stdout })
  const fail = () => {
    if (worker === child) worker = undefined
    if (pending?.child === child) {
      clearTimeout(pending.timer)
      pending.reject(new Error('图像处理进程异常或超时，请重试上传'))
      pending = undefined
    }
  }
  child.once('error', fail)
  child.once('close', () => {
    reader.close()
    fail()
  })
  child.stdin.on('error', () => {
    child.kill('SIGKILL')
    fail()
  })
  reader.on('line', (line) => {
    const [id, result] = line.split('\t')
    if (!pending || pending.child !== child || id !== pending.id) return
    const current = pending
    pending = undefined
    clearTimeout(current.timer)
    if (result === 'OK') current.resolve()
    else current.reject(new Error(messages[result] || '图片处理失败'))
    // Release the persistent decoder's retained allocator memory between books.
    idle = setTimeout(() => {
      if (worker === child && !pending) {
        worker = undefined
        child.kill()
      }
    }, 60000)
    idle.unref()
  })
  return child
}
module.exports = function processImage(input, output, extension) {
  if (pending) return Promise.reject(new Error('图片处理队列状态异常'))
  if ([input, output, extension].some((value) => /[\t\r\n]/.test(value)))
    return Promise.reject(new Error('图片路径包含不支持的字符'))
  clearTimeout(idle)
  const child = getWorker()
  return new Promise((resolve, reject) => {
    const id = String(++sequence)
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000)
    pending = { child, id, resolve, reject, timer }
    child.stdin.write(
      `${id}\t${extension.toLowerCase()}\t${input}\t${output}\n`
    )
  })
}
