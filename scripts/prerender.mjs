// Build-time prerender: renders the public routes with a headless browser and
// stores the result next to the SPA shell, so crawlers that do not run JS still
// read the landing page and the brand facts. nginx resolves /home to
// dist/home/index.html through `try_files $uri $uri/ /index.html`.
//
// Two kinds of failure are told apart:
//  - Environment (no browser, browser crash, page never rendered): the build
//    ships the plain SPA shell (the pre-prerender behaviour) and says so.
//  - Regression (a snapshot fails its checks): the build fails.
// An image that is supposed to carry snapshots cannot tell a crash from a page
// that broke, so builds that install a browser set PRERENDER_STRICT=1: there,
// skipping for any reason fails the build too.
import { accessSync, constants, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_FILE = join(ROOT, 'config/vite.config.prod.ts')
const VIEWPORT = { width: 1280, height: 800 }
const STRICT = process.env.PRERENDER_STRICT === '1'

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
  return (
    html
      .replace(/<link[^>]*\brel="canonical"[^>]*>/g, '')
      .replace(/<meta[^>]*\bproperty="og:url"[^>]*>/g, '')
      .split(`${origin}/`)
      .join('/')
      // Entrance animation: drop the class and its inline delay, and flag the
      // document so the live app skips the animation on its first render.
      .replace(/\s*cl-fade-up/g, '')
      .replace(/\s*style="animation-delay:[^"]*"/g, '')
      .replace('<body', '<body data-prerendered')
  )
}

/**
 * Why a cleaned snapshot must not ship, or an empty string if it may. Both
 * checks mean the app regressed, so unlike an environment problem they fail
 * the build instead of skipping the prerender.
 */
function rejectionReason(html, origin) {
  if (html.includes(origin)) {
    return (
      `the snapshot still contains the preview origin ${origin}, so it would ` +
      "be served with the build machine's URL baked into it."
    )
  }
  // index.html ships `noindex, follow` because it is also what every route
  // without a snapshot falls back to. The public pages must lift that at
  // runtime (src/utils/head.ts) before the snapshot is taken; a snapshot that
  // still says noindex is what crawlers that do not run JS will read. Both
  // attribute values are matched exactly.
  if (!/<meta\b(?=[^>]*\bname="robots")(?=[^>]*\bcontent="index, follow")[^>]*>/.test(html)) {
    return (
      'the snapshot has no <meta name="robots" content="index, follow">, so crawlers ' +
      'that do not run JS would not index this public page: the runtime did not lift ' +
      'the noindex that index.html ships as the SPA shell default (src/utils/head.ts).'
    )
  }
  return ''
}

const REJECTED_HINT =
  'This is a code regression, not an environment problem, so the build fails. ' +
  '(A missing browser is reported separately as "skipped" and does not fail the build.)'

function snapshotDir(route) {
  return join(ROOT, 'dist', route.slice(1))
}

/**
 * Removes the snapshot of a route this run refuses to ship, so one left by an
 * earlier run is not served instead. The whole route directory goes: nginx's
 * `try_files $uri $uri/` would otherwise pick the empty directory and answer
 * 403 instead of falling back to the SPA shell.
 */
function removeSnapshot(route) {
  rmSync(snapshotDir(route), { recursive: true, force: true })
}

const SHELL_WARNING =
  'The build still works, but home and login will be served as an empty shell ' +
  'to crawlers that do not run JS.'

/** Report an environment problem. Fatal only where a browser is expected (STRICT). */
function skip(detail) {
  console.warn(`\n[prerender] skipped: ${detail} ${SHELL_WARNING}\n`)
  if (STRICT) {
    process.exitCode = 1
    console.warn(
      '[prerender] the build fails because PRERENDER_STRICT=1: this build is expected ' +
        'to ship prerendered pages. If the cause really is the environment, fix that ' +
        '(install Chromium, or point PRERENDER_BROWSER_PATH at a browser executable).\n',
    )
  }
}

/**
 * Renders every route. `rejected` is the caller's list so that a route refused
 * here is still reported when a later route throws.
 */
async function render(browser, origin, rejected) {
  const page = await browser.newPage()
  await page.setViewport(VIEWPORT)
  for (const [route, readySelector] of Object.entries(ROUTES)) {
    await page.goto(`${origin}${route}`, { waitUntil: 'networkidle0' })
    await page.waitForSelector(readySelector)
    const html = cleanSnapshot(await page.content(), origin)
    const reason = rejectionReason(html, origin)
    if (reason) {
      rejected.push({ route, reason })
      removeSnapshot(route)
      continue
    }
    const file = join(snapshotDir(route), 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, html)
    console.log(`  ${route} -> ${join('dist', route.slice(1), 'index.html')}`)
  }
  await page.close()
}

async function main() {
  const { executablePath, reason, hint } = findBrowser()
  if (!executablePath) {
    skip(`${reason}\n         ${hint}`)
    return
  }

  // Without a build every route waits out the 30 s navigation timeout and
  // fails with a message that says nothing about the cause.
  if (!exists(join(ROOT, 'dist/index.html'))) {
    skip('dist/index.html not found, run the build first.')
    return
  }

  const server = await preview({
    root: ROOT,
    configFile: CONFIG_FILE,
    logLevel: 'silent',
    preview: { host: '127.0.0.1', port: 4173, strictPort: false, open: false },
  })
  // Printed in the finally below, so the reasons survive an environment error
  // that aborts the run part-way.
  /** @type {{ route: string, reason: string }[]} */
  const rejected = []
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
    try {
      await render(browser, origin, rejected)
    } finally {
      await browser.close()
    }
  } finally {
    for (const { route, reason } of rejected) {
      console.warn(`\n[prerender] rejected ${route}: ${reason}\n         ${REJECTED_HINT}\n`)
    }
    if (rejected.length) process.exitCode = 1
    await new Promise((done) => server.httpServer.close(done))
  }
}

main().catch((error) => {
  // Rejections found before this error were already printed by the finally
  // block, and already made the build fail.
  if (process.exitCode) {
    console.warn(`\n[prerender] aborted by an environment error: ${error.message}\n`)
    return
  }
  skip(error.message)
})
