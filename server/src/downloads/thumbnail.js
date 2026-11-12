const { spawn } = require('child_process')
// One bounded, background conversion; the original page is never modified.
module.exports = function thumbnail(source, target) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'convert',
      [
        '-limit',
        'thread',
        '1',
        '-limit',
        'memory',
        '256MiB',
        '-limit',
        'map',
        '0',
        '-limit',
        'disk',
        '0',
        source + '[0]',
        '-auto-orient',
        '-thumbnail',
        '256x384>',
        '-background',
        'white',
        '-alpha',
        'remove',
        '-alpha',
        'off',
        '-colorspace',
        'sRGB',
        '-strip',
        '-quality',
        '75',
        target,
      ],
      {
        stdio: ['ignore', 'ignore', 'pipe'],
        env: { ...process.env, MAGICK_THREAD_LIMIT: '1' },
      }
    )
    let diagnostic = ''
    child.stderr.on('data', (chunk) => {
      if (diagnostic.length < 2048)
        diagnostic += chunk.toString().slice(0, 2048 - diagnostic.length)
    })
    const timer = setTimeout(() => child.kill('SIGKILL'), 20000)
    child.once('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      code === 0
        ? resolve()
        : reject(new Error(diagnostic.trim() || '本地封面生成失败'))
    })
  })
}
