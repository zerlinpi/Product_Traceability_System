// End-to-end smoke test of the built UI against a running server.
//
//   python tools/dev_server.py --port 5090        # seeded throwaway database
//   pnpm e2e                                        # from frontend/
//
// For every role it logs in, opens every page of its navigation and checks:
// no uncaught error, no console error, no CSP violation, no unexpected HTTP
// error, a visible page heading and no horizontal overflow; it also checks
// that pages outside the role's navigation are not reachable. Screenshots go
// to $PTS_E2E_OUT (default: <tmp>/pts-e2e). Uses the locally installed Edge
// (or Chrome with PTS_BROWSER=chrome) through playwright-core — no browser
// download needed.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { chromium } from 'playwright-core'

const BASE = process.env.PTS_BASE_URL || 'http://127.0.0.1:5090'
const OUT = process.env.PTS_E2E_OUT || path.join(os.tmpdir(), 'pts-e2e')
const CHANNEL = process.env.PTS_BROWSER === 'chrome' ? 'chrome' : 'msedge'
fs.mkdirSync(OUT, { recursive: true })

const ALL_PAGES = [
  'dashboard', 'products', 'suppliers', 'users', 'batch-gen', 'batch-entry', 'batch-trace',
  'batch-quality', 'trace', 'my-records', 'purchase-orders', 'inbound-receipts',
  'production-orders', 'scan-gun', 'inventory-sync', 'settings',
]

const ROLES = [
  {
    name: 'admin',
    username: process.env.PTS_ADMIN_USER || 'admin',
    password: process.env.PTS_ADMIN_PASSWORD || 'Dev@Admin#2026',
    landing: 'dashboard',
    pages: ALL_PAGES,
  },
  {
    name: 'warehouse',
    username: 'warehouse.demo',
    password: 'Dev@Store#2026',
    landing: 'batch-gen',
    pages: ['batch-gen', 'batch-entry', 'inbound-receipts', 'production-orders', 'scan-gun', 'batch-trace', 'my-records'],
  },
  {
    name: 'operations',
    username: 'operations.demo',
    password: 'Dev@Ops#2026',
    landing: 'products',
    pages: ['products', 'purchase-orders', 'batch-trace', 'inventory-sync'],
  },
]

const failures = []
function fail(message) {
  failures.push(message)
  console.log(`  ✗ ${message}`)
}

async function newPage(browser, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const events = []
  page.on('console', (message) => {
    if (message.type() === 'error') {
      events.push(`console: ${message.text()}`)
    }
  })
  page.on('pageerror', error => events.push(`pageerror: ${error.message}`))
  page.on('response', (response) => {
    const url = response.url()
    // The session probe before login is expected to answer 401.
    if (response.status() >= 400 && !url.endsWith('/api/auth/me')) {
      events.push(`http ${response.status()}: ${response.request().method()} ${url}`)
    }
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`CSP ${event.violatedDirective} blocked ${event.blockedURI || 'inline'} (${event.sourceFile}:${event.lineNumber}:${event.columnNumber})`)
    })
  })
  return { context, page, events }
}

function drain(events, label, ignore) {
  const expected = /status of 401|\/api\/auth\/me/
  const relevant = events.filter(
    item => !expected.test(item) && !(ignore && ignore.test(item))
  )
  for (const item of relevant) {
    fail(`${label}: ${item}`)
  }
  events.length = 0
}

async function login(page, role) {
  await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' })
  await page.fill('input[name="username"]', role.username)
  await page.fill('input[name="password"]', role.password)
  await page.click('#login-form button[type="submit"]')
  await page.waitForURL(new RegExp(`#/${role.landing}$`), { timeout: 15000 })
}

async function checkPage(page, key, label) {
  await page.goto(`${BASE}/#/${key}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  const state = await page.evaluate(() => ({
    hash: location.hash,
    heading: document.querySelector('#app-content .text-2xl')?.textContent?.trim() ?? '',
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    notAllowed: Boolean(document.querySelector('#app-content')?.textContent?.includes('没有访问权限')),
  }))
  if (state.hash !== `#/${key}`) {
    fail(`${label}: expected #/${key}, landed on ${state.hash}`)
  }
  if (!state.heading) {
    fail(`${label}: no page heading`)
  }
  if (state.overflow) {
    fail(`${label}: horizontal overflow`)
  }
  await page.screenshot({ path: path.join(OUT, `${label.replace(/[^\w-]+/g, '_')}.png`) })
  return state
}

const browser = await chromium.launch({ channel: CHANNEL, headless: true })
try {
  for (const role of ROLES) {
    console.log(`▶ ${role.name}`)
    const { context, page, events } = await newPage(browser)
    await login(page, role)
    drain(events, `${role.name}/login`)
    for (const key of role.pages) {
      const state = await checkPage(page, key, `${role.name}-${key}`)
      drain(events, `${role.name}/${key}`)
      console.log(`  ✓ ${key} — ${state.heading}`)
    }
    // Pages outside the role's navigation are not registered for it.
    for (const key of ALL_PAGES.filter(item => !role.pages.includes(item))) {
      await page.goto(`${BASE}/#/${key}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(300)
      const text = await page.evaluate(() => document.body.textContent ?? '')
      if (!/404|找不到页面|没有访问权限/.test(text)) {
        fail(`${role.name}: ${key} should not be reachable`)
      }
      events.length = 0
    }
    await context.close()
  }

  // The idempotency key has to outlive the page it was minted on. An operator
  // whose submit died on a flaky factory LAN reloads the page — it is the first
  // thing anyone does with a hung screen — and a key that died with the page
  // turns that second submit into a new write. Observed by aborting the first
  // POST at the network layer, reloading, submitting again, and comparing the
  // Idempotency-Key the two requests carried.
  console.log('▶ idempotency key survives a reload')
  {
    const { context, page, events } = await newPage(browser)
    await login(page, ROLES[0])
    drain(events, 'idempotency/login')

    const keys = []
    await page.route('**/api/production-batches', async (route, request) => {
      if (request.method() !== 'POST') {
        return route.fallback()
      }
      keys.push(request.headers()['idempotency-key'] ?? '')
      // The first submit never reaches the server, exactly as a dropped
      // connection looks from the browser.
      if (keys.length === 1) {
        return route.abort('connectionfailed')
      }
      return route.fallback()
    })

    const submitGenerate = async () => {
      await page.goto(`${BASE}/#/batch-gen`, { waitUntil: 'networkidle' })
      // The seeded catalogue holds one product with a production plan and one
      // without; picking the first dropdown entry lands on the second and the
      // create is rejected with 409 before any of this is observable. So ask the
      // API which product can actually be turned into a batch.
      const wanted = await page.evaluate(async () => {
        const response = await fetch('/api/products', { credentials: 'include' })
        const body = await response.json()
        const product = (body.data ?? []).find(item => (item.componentCount ?? 0) > 0)
        return product?.name ?? ''
      })
      if (!wanted) {
        fail('idempotency: no seeded product has components to generate from')
        return
      }
      await page.click('#open-batch-generate-modal')
      await page.waitForSelector('#batch-generate-form')
      await page.click('#batch-generate-form .el-select')
      const option = page.locator('.el-select-dropdown:visible .el-select-dropdown__item', { hasText: wanted })
      await option.first().waitFor({ state: 'visible', timeout: 10000 })
      await option.first().click()
      await page.fill('#batch-generate-form input[placeholder="例如：TW04-A"]', 'ZZ')
      await page.click('.el-dialog__footer button.el-button--primary')
    }

    await submitGenerate()
    await page.waitForTimeout(1500)
    if (keys.length !== 1) {
      fail(`idempotency: expected the first submit to fire one POST, saw ${keys.length}`)
    }

    // The operator's response to a hung page.
    await page.reload({ waitUntil: 'networkidle' })
    await submitGenerate()
    await page.waitForTimeout(2500)

    if (keys.length < 2) {
      fail(`idempotency: the submit after the reload fired no POST (saw ${keys.length})`)
    }
    else if (keys[0] !== keys[1]) {
      fail(`idempotency: key changed across the reload — ${keys[0]} then ${keys[1]}`)
    }
    else {
      console.log(`  ✓ same Idempotency-Key before and after the reload (${keys[0].slice(0, 20)}…)`)
    }
    // The aborted request is this scenario's own doing: the browser logs the
    // connection failure it was told to produce, and that log is the point of
    // the exercise rather than a defect. Everything else is still checked.
    drain(events, 'idempotency/submit', /ERR_CONNECTION_FAILED/)
    await context.close()
  }

  // Every role, every page it can open, at a phone viewport. The original
  // mobile check covered only two warehouse pages, so a page that overflowed
  // or failed to render on a phone could ship unseen by CI.
  console.log('▶ mobile layout (390×844)')
  {
    for (const role of ROLES) {
      const { context, page, events } = await newPage(browser, { width: 390, height: 844 })
      await login(page, role)
      drain(events, `${role.name}/mobile-login`)
      for (const key of role.pages) {
        const state = await checkPage(page, key, `mobile-${role.name}-${key}`)
        drain(events, `mobile-${role.name}/${key}`)
        console.log(`  ✓ ${role.name}/${key}`)
      }
      await context.close()
    }
  }

  // The admin's trace screen is a 7-column / ~1080px table with a 210px action
  // column that is not pinned — on a phone the buttons sat 3.4 screens to the
  // right. It is now cards below the breakpoint; this asserts the card view is
  // what renders, because the table still looks fine in a desktop screenshot.
  console.log('▶ mobile trace uses cards (390×844)')
  {
    const { context, page, events } = await newPage(browser, { width: 390, height: 844 })
    await login(page, ROLES[0])
    await page.goto(`${BASE}/#/trace`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(900)

    // Open a product that actually has batches, so the tab is not just an
    // empty-state card list.
    const withBatches = page.locator('#trace-product-grid .pts-product-card')
      .filter({ hasText: /[1-9]\d* 个生产批次/ })
    if (await withBatches.count() === 0) {
      fail('mobile trace: no seeded product has batches to open')
    }
    else {
      await withBatches.first().click()
      await page.waitForTimeout(1300)
      const state = await page.evaluate(() => ({
        table: Boolean(document.querySelector('#trace-record-table')),
        cardList: Boolean(document.querySelector('.pts-card-list')),
        cards: document.querySelectorAll('.pts-card').length,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      }))
      if (state.table) {
        fail('mobile trace: the wide table is still rendered instead of cards')
      }
      if (!state.cardList || state.cards === 0) {
        fail(`mobile trace: expected cards, saw ${state.cards}`)
      }
      if (state.overflow) {
        fail('mobile trace: horizontal overflow')
      }
      if (!state.table && state.cards > 0 && !state.overflow) {
        console.log(`  ✓ trace — ${state.cards} 张批次卡片，无横向溢出`)
      }
    }
    drain(events, 'mobile/trace')
    await context.close()
  }
}
finally {
  await browser.close()
}

console.log(failures.length ? `\n${failures.length} problem(s); screenshots in ${OUT}` : `\nall checks passed; screenshots in ${OUT}`)
process.exit(failures.length ? 1 : 0)
