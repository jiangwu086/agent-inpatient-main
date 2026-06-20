const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:18800';
const ROUTES = [
  '/dashboard', '/patients', '/patients/1001', '/runs/new',
  '/reports', '/reports/1001',
  '/agents', '/agents/new', '/agents/1001', '/agents/1001/edit',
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
  '/admin/dictionaries', '/admin/data-quality', '/admin/data-import',
  '/admin/users', '/admin/users/new', '/admin/users/1001', '/admin/users/1001/edit',
  '/admin/roles', '/admin/roles/new', '/admin/roles/super_admin', '/admin/roles/super_admin/edit',
  '/admin/depts', '/admin/audit-logs',
  '/admin/agent-executions', '/admin/agent-executions/1001',
  '/admin/settings', '/admin/monitoring',
  '/admin/billing-charges', '/admin/billing-charges/1001',
  '/admin/his-integration', '/admin/his-integration/1001',
  '/admin/adr-submissions', '/admin/adr-submissions/1001',
];

// 注意：很多按钮中文字符之间有空格（如 antd Button "登 录"），匹配前需去空格
const DANGER = /^(删除|危险|退出|登出|清空|确认删除|提交审核|审核通过|发布|归档|签字|批量审核|批量驳回|确认|确定|是的|提交|保存|新建|创建|启用|禁用|重置|停用|应用|应用更改|发送|强制下线|撤销|执行|立即|手动|批准|拒绝|运行|开始|结束|删|批量|登录|登入|SSO|确认登录|sso使用|忘记密码)/;

const NOISY = [
  /Download the React DevTools/,
  /Failed to load resource: net::ERR_/,
  /Warning: validateDOMNesting/,
  /antd: compatible/,
  /antd: deprecated/,
  /vite\?token/,
  /HMR/,
  /favicon/,
  /\[antd: /,
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  const errors = [];
  const interactions = [];
  let currentRoute = '/login';

  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const text = m.text();
    if (NOISY.some((re) => re.test(text))) return;
    errors.push({ route: currentRoute, type: m.type() === 'error' ? 'console' : 'console-warn', msg: text.slice(0, 600) });
  });
  page.on('pageerror', (e) => {
    errors.push({ route: currentRoute, type: 'pageerror', msg: (e.stack || e.message || String(e)).slice(0, 800) });
  });
  page.on('response', (r) => {
    const url = r.url();
    if (!url.startsWith(BASE)) return;
    if (/\.(js|css|woff|woff2|png|jpg|svg|ico|map)(\?|$)/.test(url)) return;
    if (r.status() >= 400) errors.push({ route: currentRoute, type: 'http', status: r.status(), url: url.replace(BASE, '') });
  });

  // 登录 —— 通过 API 直接拿 token，然后写入 localStorage，避免 UI 表单点击副作用
  const loginRes = await fetch(BASE + '/api/v1/iam/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  }).then(r => r.json()).catch(e => ({ error: e.message }));
  const token = loginRes?.data?.accessToken;
  const userJson = loginRes?.data?.user ? JSON.stringify(loginRes.data.user) : null;
  if (!token) {
    errors.push({ route: '/login', type: 'login-fail', msg: 'API login failed: ' + JSON.stringify(loginRes).slice(0, 300) });
    console.error('Login API failed:', loginRes);
    await browser.close();
    fs.writeFileSync(path.join(__dirname, 'enhanced-errors.json'), JSON.stringify({ errors, interactions }, null, 2));
    process.exit(1);
  }
  // 先 navigate 到任意页面以便 localStorage 可写（同源）
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.evaluate(({ t, u }) => {
    try {
      const user = u ? JSON.parse(u) : null;
      const state = {
        state: {
          token: t,
          user,
          permissions: user?.permissions ?? [],
        },
        version: 0,
      };
      localStorage.setItem('inpatient-auth', JSON.stringify(state));
    } catch {}
  }, { t: token, u: userJson });
  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
  // 校验登录成功
  if (!/\/dashboard/.test(page.url())) {
    errors.push({ route: '/login', type: 'login-fail', msg: 'expected /dashboard, got ' + page.url() });
  }
  await page.waitForTimeout(500);

  let routeIdx = 0;
  for (const route of ROUTES) {
    routeIdx++;
    currentRoute = route;
    let routeInteractions = 0;
    console.log(`(${routeIdx}/${ROUTES.length}) ${route}`);
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(1500);

      // 1. 切所有 Tab
      try {
        const tabCount = await page.$$eval('.ant-tabs-tab', (els) => els.length);
        for (let i = 0; i < tabCount; i++) {
          try {
            await page.evaluate((idx) => {
              const t = document.querySelectorAll('.ant-tabs-tab')[idx];
              if (t) t.click();
            }, i);
            await page.waitForTimeout(300);
            routeInteractions++;
          } catch {}
        }
      } catch {}

      // 2. 点所有非危险 button
      try {
        const safeBtns = await page.$$eval('button', (btns, dangerSrc) => {
          const re = new RegExp(dangerSrc);
          return btns
            .filter(b => !b.disabled && b.offsetParent !== null)
            // 去掉中文字符之间的空格再匹配（antd "登 录" → "登录"）
            .map((b, idx) => {
              const raw = (b.innerText || b.textContent || '').trim();
              const compact = raw.replace(/\s+/g, '');
              const isSubmit = (b.getAttribute('type') || '').toLowerCase() === 'submit';
              return { idx, text: raw, compact, isSubmit };
            })
            .filter(x => x.text && x.text.length > 0 && x.text.length <= 20 && !re.test(x.compact) && !x.isSubmit);
        }, DANGER.source);
        for (const { text } of safeBtns.slice(0, 15)) {
          try {
            await page.evaluate((t) => {
              const btn = Array.from(document.querySelectorAll('button')).find(
                b => (b.innerText || b.textContent || '').trim() === t && !b.disabled && b.offsetParent !== null
                  && (b.getAttribute('type') || '').toLowerCase() !== 'submit'
              );
              if (btn) btn.click();
            }, text);
            await page.waitForTimeout(220);
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(150);
            routeInteractions++;
          } catch {}
        }
      } catch {}

      // 3. 打开 Select
      try {
        const selectCount = await page.$$eval('.ant-select-selector', els => els.length);
        for (let i = 0; i < Math.min(selectCount, 4); i++) {
          try {
            await page.evaluate((idx) => {
              const s = document.querySelectorAll('.ant-select-selector')[idx];
              if (s) s.click();
            }, i);
            await page.waitForTimeout(280);
            const opt = await page.$('.ant-select-item-option:not(.ant-select-item-option-disabled)');
            if (opt) await opt.click({ timeout: 400 }).catch(() => {});
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(150);
            routeInteractions++;
          } catch {}
        }
      } catch {}

      // 4. 点表格前 3 行
      try {
        const rowCount = await page.$$eval('tbody tr.ant-table-row', els => els.length);
        for (let i = 0; i < Math.min(rowCount, 3); i++) {
          try {
            await page.evaluate((idx) => {
              const r = document.querySelectorAll('tbody tr.ant-table-row')[idx];
              if (r) r.click();
            }, i);
            await page.waitForTimeout(350);
            routeInteractions++;
          } catch {}
          if (page.url() !== BASE + route) {
            await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 10000 }).catch(() => {});
            await page.waitForTimeout(400);
            break;
          }
        }
      } catch {}

      // 5. 输入文本
      try {
        const inputs = await page.$$('input[type=text], input:not([type]), input[type=search]');
        for (let i = 0; i < Math.min(inputs.length, 5); i++) {
          try {
            await inputs[i].fill('测试', { timeout: 300 });
            await page.waitForTimeout(80);
            routeInteractions++;
          } catch {}
        }
      } catch {}

      // 6. Radio / Switch
      try {
        const radios = await page.$$('.ant-radio-button-wrapper:not(.ant-radio-button-wrapper-checked)');
        for (let i = 0; i < Math.min(radios.length, 3); i++) {
          try { await radios[i].click({ timeout: 400 }); await page.waitForTimeout(150); routeInteractions++; } catch {}
        }
        const switches = await page.$$('.ant-switch:not([disabled])');
        for (let i = 0; i < Math.min(switches.length, 3); i++) {
          try { await switches[i].click({ timeout: 400 }); await page.waitForTimeout(120); routeInteractions++; } catch {}
        }
      } catch {}

      // 7. Collapse 展开
      try {
        const panels = await page.$$('.ant-collapse-header[aria-expanded=false]');
        for (let i = 0; i < panels.length; i++) {
          try { await panels[i].click({ timeout: 400 }); await page.waitForTimeout(120); routeInteractions++; } catch {}
        }
      } catch {}

      // 8. Pagination / Sort
      try {
        const nextPage = await page.$('.ant-pagination-next:not(.ant-pagination-disabled)');
        if (nextPage) { try { await nextPage.click({ timeout: 400 }); await page.waitForTimeout(400); routeInteractions++; } catch {} }
        const sorters = await page.$$('.ant-table-column-sorter');
        for (let i = 0; i < Math.min(sorters.length, 2); i++) {
          try { await sorters[i].click({ timeout: 400 }); await page.waitForTimeout(150); routeInteractions++; } catch {}
        }
      } catch {}

      interactions.push({ route, count: routeInteractions });
    } catch (e) {
      errors.push({ route, type: 'navigation', msg: (e.message || String(e)).slice(0, 300) });
    }
  }

  await browser.close();

  const outPath = path.join(__dirname, 'enhanced-errors.json');
  fs.writeFileSync(outPath, JSON.stringify({ errors, interactions }, null, 2));

  const byRoute = {};
  for (const e of errors) byRoute[e.route] = (byRoute[e.route] || 0) + 1;
  const byType = {};
  for (const e of errors) byType[e.type] = (byType[e.type] || 0) + 1;

  console.log('\n=== Summary ===');
  console.log('By type:', byType);
  console.log('By route (errors):');
  for (const r of Object.keys(byRoute).sort((a,b) => byRoute[b]-byRoute[a])) {
    console.log(`  ${r}: ${byRoute[r]}`);
  }
  console.log(`Total errors: ${errors.length}`);
  console.log(`Total interactions: ${interactions.reduce((s, x) => s + x.count, 0)}`);
  console.log(`Output: ${outPath}`);
})().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
