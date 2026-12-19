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

function exists(path) {
  try {
    accessSync(path, constants.F_OK)
    return true
  } catch {
    return false
  }
}

const ENV_PATHS = ['PRERENDER_BROWSER_PATH', 'PUPPETEER_EXECUTABLE_PATH', 'CHROME_PATH']

/**
 * @returns {{ executablePath: string | null, reason: string, hint: string }}
 *   `reason` / `hint` explain the skip and are only read without a browser.
 */
function findBrowser() {
  const fromEnv = ENV_PATHS.find((name) => process.env[name])
  if (fromEnv) {
    const path = process.env[fromEnv]
    if (isFile(path)) return { executablePath: path, reason: '', hint: '' }
    // Docker builds always set the variable, so "no browser found" plus
    // "point PRERENDER_BROWSER_PATH at one" would send the user in a circle.
    return {
      executablePath: null,
      reason: `${fromEnv} points at a path that is not an executable: ${path}.`,
      hint: `Fix or unset ${fromEnv} to fall back to an installed browser.`,
    }
  }
  const path = BROWSERS[process.platform]?.find(isFile) ?? null
  return {
    executablePath: path,
    reason: 'no Chrome/Chromium found.',
    hint: 'Install Chromium, or point PRERENDER_BROWSER_PATH at a browser executable.',
  }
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

/**
 * index.html ships `noindex, follow` because it is also what every route
 * without a snapshot falls back to. The public pages must lift that at runtime
 * (src/utils/head.ts) before the snapshot is taken: a snapshot that still says
 * noindex is what crawlers that do not run JS will read, and they will not
 * index it. Both attribute values are matched exactly.
 */
function isIndexable(html) {
  return /<meta\b(?=[^>]*\bname="robots")(?=[^>]*\bcontent="index, follow")[^>]*>/.test(html)
}

/** @returns {{ route: string, reason: string }[]} the routes whose snapshot was not written */
async function render(browser, origin) {
  const page = await browser.newPage()
  await page.setViewport(VIEWPORT)
  const skipped = []
  for (const [route, readySelector] of Object.entries(ROUTES)) {
    await page.goto(`${origin}${route}`, { waitUntil: 'networkidle0' })
    await page.waitForSelector(readySelector)
    const html = cleanSnapshot(await page.content(), origin)
    if (!isIndexable(html)) {
      skipped.push({
        route,
        reason:
          'the snapshot has no <meta name="robots" content="index, follow">. ' +
          'A public page served as noindex is not indexed by crawlers that do not run JS. ' +
          'Check that src/utils/head.ts lifts the noindex from index.html at runtime.',
      })
      continue
    }
    const file = join(ROOT, 'dist', route.slice(1), 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
    console.log(`  ${route} -> ${join('dist', route.slice(1), 'index.html')}`)
  }
  await page.close()
  return skipped
}

async function main() {
  const { executablePath, reason, hint } = findBrowser()
  if (!executablePath) {
    console.warn(
      `\n[prerender] skipped: ${reason} The build still works, but ` +
        'home and login will be served as an empty shell to crawlers that do not run JS.\n' +
        `         ${hint}\n`,
    )
    return
  }

  // Without a build every route waits out the 30 s navigation timeout and
  // fails with a message that says nothing about the cause.
  if (!exists(join(ROOT, 'dist/index.html'))) {
    console.warn(
      '\n[prerender] skipped: dist/index.html not found, run the build first. ' +
        'The build still works, but home and login will be served as an empty shell ' +
        'to crawlers that do not run JS.\n',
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
    if (process.getuid?.() === 0) {
      // Chromium refuses to start as root without it (Docker build stage).
      args.push('--no-sandbox')
      // The default 64 MB /dev/shm in containers crashes Chromium, and every
      // failure here is swallowed as "skipped": the image would silently ship
      // without snapshots.
      args.push('--disable-dev-shm-usage')
    }
    const browser = await puppeteer.launch({ executablePath, args })
    let skipped
    try {
      skipped = await render(browser, origin)
    } finally {
      await browser.close()
    }
    // Reported here rather than thrown so one bad route does not take the
    // other one's snapshot down with it; the build still exits 0.
    for (const { route, reason } of skipped) {
      console.warn(`\n[prerender] skipped ${route}: ${reason}\n`)
    }
  } finally {
    await new Promise((done) => server.httpServer.close(done))
  }
}

main().catch((error) => {
  console.warn(`\n[prerender] skipped: ${error.message}\n`)
})
