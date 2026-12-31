import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readBearing, resolveBearing } from '../src/utils/bearing-number';

const ROUTES = [
  '/',
  '/projects',
  '/projects/ai-assistant',
  '/projects/mcp-server',
  '/projects/catalog-search',
  '/projects/cdc-snowflake-pipeline',
  '/projects/ai-adoption-agent-harness',
  '/projects/company-ai-adoption',
  '/projects/eparts-brain',
  '/projects/workflow-automations',
  '/projects/platform-and-reliability',
  '/writing',
  '/writing/part-number-search',
  '/open-source',
  '/about',
  '/resume',
  '/404.html',
];

test.describe('Accessibility', () => {
  for (const route of ROUTES) {
    for (const theme of ['dark', 'light'] as const) {
      test(`${route} has no WCAG 2.2 AA violations in ${theme}`, async ({ page }) => {
        await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
        await page.goto(route, { waitUntil: 'networkidle' });
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }
});

test.describe('Responsive layout', () => {
  for (const width of [320, 375, 768, 1024, 1440, 2560]) {
    test(`nothing overflows sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${route} at ${width}px`).toBe(false);
      }
    });
  }
});

test.describe('Bearing numbers', () => {
  const cases: [string, string, string | null][] = [
    ['6204-2RS/C3', 'exact', '6204-2RS/C3'],
    ['62042rsc3', 'same', '6204-2RS/C3'],
    ['6204 2rs c3', 'same', '6204-2RS/C3'],
    ['6305 zz', 'same', '6305-ZZ'],
    ['6240-2rs', 'closest', '6204-2RS'],
    ['62', 'partial', null],
    ['hello', 'unknown', null],
    ['9999', 'unknown', null],
  ];
  for (const [typed, status, designation] of cases) {
    test(`"${typed}" is ${status}`, () => {
      const result = resolveBearing(typed);
      expect(result.status).toBe(status);
      expect(result.bearing?.designation ?? null).toBe(designation);
    });
  }

  test('the bore code follows the standard', () => {
    expect(resolveBearing('6200').bearing?.bore).toBe(10);
    expect(resolveBearing('6203').bearing?.bore).toBe(17);
    expect(resolveBearing('6208').bearing?.bore).toBe(40);
    expect(readBearing(resolveBearing('6208').bearing!)[1]?.meaning).toBe('Fits a 40 mm shaft');
  });
});

test.describe('Home page', () => {
  test('typing a messy number finds the bearing', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Type a bearing number').fill('6305zz');
    await expect(page.locator('#part-status')).toContainText('Found 6305-ZZ');
    await expect(page.locator('#part-status')).toContainText('25 × 62 × 17 mm');
    await expect(page.locator('[data-part="seal"]')).toContainText('Steel shield on both sides');
  });

  test('choosing a piece of the number marks it', async ({ page }) => {
    await page.goto('/');
    const seal = page.locator('[data-part="seal"]');
    await seal.click();
    await expect(seal).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-mirror] b[data-on]')).toHaveText('2RS');
  });

  test('an approval works once', async ({ page }) => {
    await page.goto('/');
    const demo = page.locator('[data-approval]');
    await demo.getByRole('button', { name: 'Approve' }).click();
    await expect(demo.getByRole('status')).toContainText('Added 40');
    await demo.getByRole('button', { name: 'Approve again' }).click();
    await expect(demo.getByRole('status')).toContainText('already used');
  });

  test('an approval expires', async ({ page }) => {
    await page.goto('/');
    const demo = page.locator('[data-approval]');
    await demo.getByRole('button', { name: 'Wait five minutes' }).click();
    await demo.getByRole('button', { name: 'Approve' }).click();
    await expect(demo.getByRole('status')).toContainText('nothing was changed');
    await expect(demo.locator('[data-quantity]')).toHaveText('0, will become 40');
  });

  test('the load slider updates the hours awake', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Loads per day').fill('4');
    await expect(page.locator('[data-awake]')).toHaveText('awake 1 hour 20 minutes');
    await expect(page.locator('[data-day] i')).toHaveCount(4);
  });

  test('the theme can be switched and is remembered', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.locator('[data-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('Case studies', () => {
  test('part search ranks the punctuation-free match first', async ({ page }) => {
    await page.goto('/projects/catalog-search');
    await page.getByLabel('example parts').fill('lc1d09bd');
    await expect(page.locator('[data-hits] li').first()).toContainText('LC1D09/BD');
    await page.getByLabel('example parts').fill('zzzzzz');
    await expect(page.locator('[data-hits]')).toContainText('Nothing matches');
  });

  test('a mismatched access rule stops the service', async ({ page }) => {
    await page.goto('/projects/mcp-server');
    await page.getByLabel('Access rule for add_project_item').selectOption('Viewer');
    await expect(page.locator('[data-state]')).toContainText('refused to start');
  });

  test('an automation waits through a restart', async ({ page }) => {
    await page.goto('/projects/workflow-automations');
    const demo = page.locator('[data-automation]');
    await demo.getByRole('button', { name: 'Submit a $12,000 order' }).click();
    await demo.getByRole('button', { name: 'Restart the server' }).click();
    await expect(demo.getByRole('status')).toContainText('still waiting');
    await demo.getByRole('button', { name: 'Approve' }).click();
    await expect(demo.getByRole('status')).toContainText('The order was sent');
  });

  test('a document with a password stops at the scan', async ({ page }) => {
    await page.goto('/projects/eparts-brain');
    await page.getByLabel('A ticket with a password in it').check();
    await expect(page.locator('[data-brain] [data-step][data-on]')).toHaveCount(3);
  });

  test('the harness shows only what a task needs', async ({ page }) => {
    await page.goto('/projects/ai-adoption-agent-harness');
    await expect(page.locator('[data-piece][data-on]')).toHaveCount(4);
    await page.getByLabel('Change a page').check();
    await expect(page.locator('[data-piece][data-on] strong')).toHaveText([
      'Root file',
      'Frontend notes',
      'Hooks',
    ]);
  });

  test('old addresses still lead somewhere', async ({ page }) => {
    await page.goto('/projects/agentic-ai-mcp-platform');
    await page.waitForURL('**/projects/ai-assistant');
    await expect(page.locator('h1')).toHaveText('AI assistant for procurement');
  });
});

test('internal links all resolve', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const route of ROUTES) {
    await page.goto(route);
    const links = await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')!.split('#')[0]!));
    for (const link of links) if (link) seen.add(link);
  }
  for (const link of seen) {
    expect((await request.get(link)).status(), link).toBe(200);
  }
});
