// Build-time prerender: renders the public routes with a headless browser and
// stores the result next to the SPA shell, so crawlers that do not run JS still
// read the landing page and the brand facts. nginx resolves /home to
// dist/home/index.html through `try_files $uri $uri/ /index.html`.
//
// A missing browser is not an error: the build then ships the plain SPA shell
// (the pre-prerender behaviour) and says so.
import { accessSync, constants, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_FILE = join(ROOT, 'config/vite.config.prod.ts')
const VIEWPORT = { width: 1280, height: 800 }

/** Route → selector that proves the page finished rendering. */
const ROUTES = {
  '/home': '.home-page',
  '/login': '.login-page',
}

const BROWSERS = {
  win32: [
    join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google/Chrome/Application/chrome.exe'),
    join(
      process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
      'Google/Chrome/Application/chrome.exe',
    ),
    join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    join(
      process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
      'Microsoft/Edge/Application/msedge.exe',
    ),
    join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft/Edge/Application/msedge.exe'),
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: [
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/snap/bin/chromium',
  ],
}

function isFile(path) {
  try {
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function findBrowser() {
  const fromEnv =
    process.env.PRERENDER_BROWSER_PATH ||
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    process.env.CHROME_PATH
  if (fromEnv) return isFile(fromEnv) ? fromEnv : null
  return BROWSERS[process.platform]?.find(isFile) ?? null
}

/**
 * The snapshot is served from every deployment's own domain, so nothing
 * origin-specific may be baked into it:
 * - canonical / og:url are removed; the app adds them back at runtime
 * - absolute same-origin URLs (og:image) become root-relative
 * It also must not replay the entrance animation when Vue takes over.
 */
function cleanSnapshot(html, origin) {
  const cleaned = html
    .replace(/<link[^>]*\brel="canonical"[^>]*>/g, '')
    .replace(/<meta[^>]*\bproperty="og:url"[^>]*>/g, '')
    .split(`${origin}/`)
    .join('/')
    // Entrance animation: drop the class and its inline delay, and flag the
    // document so the live app skips the animation on its first render.
    .replace(/\s*cl-fade-up/g, '')
    .replace(/\s*style="animation-delay:[^"]*"/g, '')
    .replace('<body', '<body data-prerendered')
  if (cleaned.includes(origin)) {
    throw new Error(`snapshot still contains the preview origin ${origin}`)
  }
  return cleaned
}

async function render(browser, origin) {
  const page = await browser.newPage()
  await page.setViewport(VIEWPORT)
  for (const [route, readySelector] of Object.entries(ROUTES)) {
    await page.goto(`${origin}${route}`, { waitUntil: 'networkidle0' })
    await page.waitForSelector(readySelector)
    const html = cleanSnapshot(await page.content(), origin)
    const file = join(ROOT, 'dist', route.slice(1), 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
    console.log(`  ${route} -> ${join('dist', route.slice(1), 'index.html')}`)
  }
  await page.close()
}

async function main() {
  const executablePath = findBrowser()
  if (!executablePath) {
    console.warn(
      '\n[prerender] skipped: no Chrome/Chromium found. The build still works, but ' +
        'home and login will be served as an empty shell to crawlers that do not run JS.\n' +
        '         Install Chromium, or point PRERENDER_BROWSER_PATH at a browser executable.\n',
    )
    return
  }

  const server = await preview({
    root: ROOT,
    configFile: CONFIG_FILE,
    logLevel: 'silent',
    preview: { host: '127.0.0.1', port: 4173, strictPort: false, open: false },
  })
  try {
    const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
    const { default: puppeteer } = await import('puppeteer-core')
    const args = []
    // Chromium refuses to start as root without it (Docker build stage).
    if (process.getuid?.() === 0) args.push('--no-sandbox')
    const browser = await puppeteer.launch({ executablePath, args })
    try {
      await render(browser, origin)
    } finally {
      await browser.close()
    }
  } finally {
    await new Promise((done) => server.httpServer.close(done))
  }
}

main().catch((error) => {
  console.warn(`\n[prerender] skipped: ${error.message}\n`)
})
