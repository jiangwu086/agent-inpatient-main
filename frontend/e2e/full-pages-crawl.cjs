/* eslint-disable */
// 全页穷尽测试：用 puppeteer-core + 系统 Chrome
// 访问每个路由 + 浅点击 + 捕获 console/network/page 错误
//
// 用法：node frontend/e2e/full-pages-crawl.cjs

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BASE = process.env.BASE || 'http://localhost:18800';
const USERNAME = process.env.USERNAME || 'admin';
const PASSWORD = process.env.PASSWORD || 'admin123';
const CAPTCHA = 'AB12';

const CHROME_PATH = process.env.CHROME_PATH
  || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const ROUTES = [
  '/dashboard',
  '/patients', '/patients/1001',
  '/runs/new',
  '/reports', '/reports/1001',
  '/agents', '/agents/new', '/agents/1001', '/agents/1001/edit', '/agents/1001/executions',
  '/agent-groups', '/agent-groups/new', '/agent-groups/1001', '/agent-groups/1001/edit',
  '/prompts', '/prompts/new', '/prompts/1001', '/prompts/1001/edit',
  '/skills', '/skills/new', '/skills/1001', '/skills/1001/edit',
  '/cohorts', '/cohorts/new', '/cohorts/1001', '/cohorts/1001/edit',
  '/knowledge', '/knowledge/new', '/knowledge/1001', '/knowledge/1001/edit',
  '/messages', '/profile', '/preferences',
  '/cockpit/director', '/cockpit/hospital', '/cockpit/operations',
  '/prescription-review', '/prescription-review/1001',
  '/monitoring', '/adverse-events', '/discharge-education',
  '/admin/connectors', '/admin/connectors/new', '/admin/connectors/1001', '/admin/connectors/1001/edit',
  '/admin/mappings', '/admin/mappings/new', '/admin/mappings/1001', '/admin/mappings/1001/edit',
  '/admin/dictionaries',
  '/admin/data-quality',
  '/admin/data-import',
  '/admin/users', '/admin/users/new', '/admin/users/1001', '/admin/users/1001/edit',
  '/admin/roles', '/admin/roles/new', '/admin/roles/super_admin', '/admin/roles/super_admin/edit',
  '/admin/depts',
  '/admin/audit-logs',
  '/admin/agent-executions', '/admin/agent-executions/1001',
  '/admin/settings',
  '/admin/monitoring',
  '/admin/billing-charges', '/admin/billing-charges/1001',
  '/admin/his-integration', '/admin/his-integration/1001',
  '/admin/adr-submissions', '/admin/adr-submissions/1001',
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
    defaultViewport: { width: 1440, height: 900 },
  });
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(20000);
  page.setDefaultTimeout(8000);

  const errors = [];

  const noisyConsole = [
    /Download the React DevTools/,
    /Failed to load resource: net::ERR_/,
    /Warning: validateDOMNesting/,
    /antd: compatible/,
    /vite\?token/,
    /HMR/,
    /favicon/,
  ];

  let currentRoute = '/login';

  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const text = msg.text();
    if (noisyConsole.some((re) => re.test(text))) return;
    errors.push({ route: currentRoute, type: msg.type() === 'error' ? 'console-error' : 'console-warn', message: text.slice(0, 600) });
  });
  page.on('pageerror', (err) => {
    errors.push({ route: currentRoute, type: 'pageerror', message: (err.stack || err.message || String(err)).slice(0, 800) });
  });
  page.on('response', (resp) => {
    const url = resp.url();
    if (!url.startsWith(BASE)) return; // 只关心同源
    if (/\.(js|css|woff|woff2|png|jpg|svg|ico|map)(\?|$)/.test(url)) return;
    const s = resp.status();
    if (s >= 400) {
      errors.push({ route: currentRoute, type: 'http', status: s, url: url.replace(BASE, '') });
    }
  });
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (!url.startsWith(BASE)) return;
    if (/\.(js|css|woff|woff2|png|jpg|svg|ico|map)(\?|$)/.test(url)) return;
    errors.push({ route: currentRoute, type: 'reqfail', message: req.failure() && req.failure().errorText, url: url.replace(BASE, '') });
  });

  console.log('[1/3] login');
  currentRoute = '/login';
  await page.goto(BASE + '/login', { waitUntil: 'networkidle2', timeout: 20000 });
  await sleep(800);
  // Antd form: find inputs by placeholder
  await page.evaluate(({ u, p, c }) => {
    function setVal(input, v) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const inputs = Array.from(document.querySelectorAll('input'));
    const findByPh = (re) => inputs.find((i) => re.test(i.placeholder || ''));
    const ui = findByPh(/工号|用户名|手机号/);
    const pi = inputs.find((i) => i.type === 'password');
    const ci = findByPh(/验证码/);
    if (ui) setVal(ui, u);
    if (pi) setVal(pi, p);
    if (ci) setVal(ci, c);
  }, { u: USERNAME, p: PASSWORD, c: CAPTCHA });
  await sleep(300);
  await page.click('button[type=submit]');
  try {
    await page.waitForFunction(() => /\/dashboard/.test(location.pathname), { timeout: 12000 });
  } catch (e) {
    // dump
    const url = page.url();
    errors.push({ route: '/login', type: 'login-fail', message: 'expected /dashboard after login, got ' + url });
    console.error('Login failed, current url:', url);
  }
  await sleep(800);

  console.log('[2/3] crawl ' + ROUTES.length + ' routes');
  let routeCounter = 0;
  for (const route of ROUTES) {
    routeCounter++;
    currentRoute = route;
    process.stdout.write(`  (${routeCounter}/${ROUTES.length}) ${route} `);
    const startErr = errors.length;
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle2', timeout: 15000 });
    } catch (e) {
      errors.push({ route, type: 'navigation', message: e.message.slice(0, 300) });
      process.stdout.write('NAV-ERR\n');
      continue;
    }
    await sleep(1200);

    // 浅点击：safe buttons + tabs
    try {
      const safeTexts = await page.$$eval('button', (btns) => {
        const banned = /删除|危险|登出|退出|清空|提交|删|确定删|确认删|批准|拒绝|发布|停用|启用|执行|运行|开始|结束|重置|保存/;
        return btns.filter((b) => !b.disabled && !banned.test((b.innerText || '').trim()) && b.offsetParent !== null)
          .slice(0, 4).map((b) => (b.innerText || '').trim()).filter(Boolean);
      });
      for (const text of safeTexts.slice(0, 3)) {
        try {
          await page.evaluate((t) => {
            const btn = Array.from(document.querySelectorAll('button')).find(
              (b) => (b.innerText || '').trim() === t && !b.disabled && b.offsetParent !== null
            );
            if (btn) btn.click();
          }, text);
          await sleep(350);
          await page.keyboard.press('Escape').catch(() => {});
          await sleep(200);
        } catch (_) {}
      }
    } catch (_) {}

    // tabs
    try {
      const tabCount = await page.$$eval('.ant-tabs-tab', (els) => els.length);
      for (let i = 0; i < Math.min(tabCount, 5); i++) {
        try {
          await page.evaluate((idx) => {
            const t = document.querySelectorAll('.ant-tabs-tab')[idx];
            if (t) t.click();
          }, i);
          await sleep(350);
        } catch (_) {}
      }
    } catch (_) {}

    const delta = errors.length - startErr;
    process.stdout.write(delta ? `  ${delta} errs\n` : `  ok\n`);
  }

  await browser.close();

  // 输出
  const outPath = path.join(__dirname, 'full-pages-errors.json');
  fs.writeFileSync(outPath, JSON.stringify(errors, null, 2));

  const byRoute = {};
  for (const e of errors) {
    byRoute[e.route] = (byRoute[e.route] || []);
    byRoute[e.route].push(e);
  }
  const byType = {};
  for (const e of errors) byType[e.type] = (byType[e.type] || 0) + 1;

  console.log('\n[3/3] summary');
  console.log('Total errors:', errors.length);
  console.log('By type:', byType);
  console.log('Routes with errors:');
  for (const r of Object.keys(byRoute).sort()) {
    console.log('  ', r, ':', byRoute[r].length);
  }
  console.log('Report written to:', outPath);
})().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
