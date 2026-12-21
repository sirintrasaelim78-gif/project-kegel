import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFile, mkdir } from 'node:fs/promises'
import { start, browser } from '../tools/server.mjs'
const fps = 24,
  preview = process.argv.includes('--preview')
await mkdir('.work', { recursive: true })
const s = await start(),
  b = await browser()
try {
  const page = await b.newPage()
  page.on('pageerror', console.error)
  await page.goto(s.url + 'video/stage.html')
  await page.waitForFunction(() => window.frame !== undefined)
  const frame = async (t) => Buffer.from(await page.evaluate((t) => window.frame(t), t), 'base64')
  for (const t of [3, 6, 11.8, 13.2, 21, 29, 32, 39, 43])
    await writeFile('.work/frame-' + t + '.jpg', await frame(t))
  await writeFile('video/cover.jpg', await frame(3.5))
  if (!preview) {
    const proc = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-v',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-f',
        'image2pipe',
        '-c:v',
        'mjpeg',
        '-i',
        'pipe:0',
        '-i',
        '.work/score.wav',
        '-map_metadata',
        '-1',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '17',
        '-preset',
        'fast',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        'video/project-kegel.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
    const done = once(proc, 'close')
    for (let i = 0; i < 45 * fps; i++) {
      if (i % fps === 0) console.log(i / fps, '/ 45 s')
      if (!proc.stdin.write(await frame(i / fps))) await once(proc.stdin, 'drain')
    }
    proc.stdin.end()
    if ((await done)[0]) throw Error('Encoding failed')
  }
} finally {
  await b.close()
  s.close()
}
