import { type PartName, type Resolved, readBearing, resolveBearing } from '../utils/bearing-number';
import type { BearingScene } from './bearing-scene';

const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(`[data-hero] ${selector}`)!;

const input = find<HTMLInputElement>('[data-input]');
const mirror = find('[data-mirror]');
const entry = find('[data-entry]');
const status = find('[data-status]');
const stage = find('[data-stage]');
const canvas = find<HTMLCanvasElement>('[data-canvas]');
const assemble = find<HTMLButtonElement>('[data-assemble]');
const readings = [...document.querySelectorAll<HTMLButtonElement>('[data-hero] [data-part]')];

let scene: BearingScene | null = null;
let current = resolveBearing(input.value).bearing!;
let pinned: PartName | null = null;

/** Which part of the bearing each typed character describes. */
function partOf(index: number, clean: string): PartName | null {
  if (index < 2) return 'outer';
  if (index < 4) return 'inner';
  const fit = clean.search(/c[2-5]$/);
  if (fit >= 4 && index >= fit) return 'balls';
  return 'seal';
}

function paintNumber() {
  const clean = input.value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const nodes: HTMLElement[] = [];
  let index = 0;
  for (const char of input.value) {
    const counts = /[a-z0-9]/i.test(char);
    const part = counts ? partOf(index, clean) : null;
    if (counts) index++;
    const last = nodes[nodes.length - 1];
    if (last && (last.dataset.is ?? '') === (part ?? '')) {
      last.textContent += char;
      continue;
    }
    const node = document.createElement(part ? 'b' : 'i');
    node.dataset.is = part ?? '';
    node.textContent = char;
    nodes.push(node);
  }
  mirror.replaceChildren(...nodes);
  entry.style.setProperty('--n', String(Math.max(11, input.value.length)));
}

function light(part: PartName | null) {
  scene?.light(part);
  for (const node of mirror.querySelectorAll<HTMLElement>('b')) {
    node.toggleAttribute('data-on', part !== null && node.dataset.is === part);
  }
  for (const button of readings) button.toggleAttribute('data-on', button.dataset.part === part);
}

/** The verdict, which is highlighted when something matched, then the detail. */
function explain({ status: kind, bearing }: Resolved): [string, string] {
  if (!bearing) {
    return kind === 'partial'
      ? ['', 'Bearing numbers here start with four digits, like 6204.']
      : ['', 'No match. This demo knows 6000 to 6310.'];
  }
  const size = `${bearing.bore} × ${bearing.outer} × ${bearing.width} mm.`;
  if (kind === 'exact') return ['Exact match.', size];
  if (kind === 'same') return [`Found ${bearing.designation}.`, size];
  return [`Closest is ${bearing.designation}.`, size];
}

function update() {
  const result = resolveBearing(input.value);
  paintNumber();
  const [verdict, detail] = explain(result);
  const matched = document.createElement('mark');
  matched.textContent = verdict;
  status.replaceChildren(...(verdict ? [matched, ' '] : []), detail);
  if (result.bearing) {
    current = result.bearing;
    scene?.show(current);
    readBearing(current).forEach((reading, i) => {
      const button = readings[i]!;
      button.querySelector('[data-code]')!.textContent = reading.code;
      button.querySelector('[data-meaning]')!.textContent = reading.meaning;
    });
  }
  light(pinned);
}

input.addEventListener('input', update);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') input.blur();
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hero] [data-sample]')) {
  button.addEventListener('click', () => {
    input.value = button.dataset.sample!;
    update();
  });
}
for (const button of readings) {
  const part = button.dataset.part as PartName;
  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') light(part);
  });
  button.addEventListener('pointerleave', () => light(pinned));
  button.addEventListener('focus', () => light(part));
  button.addEventListener('blur', () => light(pinned));
  button.addEventListener('click', () => {
    pinned = pinned === part ? null : part;
    for (const other of readings) {
      other.setAttribute('aria-pressed', String(other.dataset.part === pinned));
    }
    light(pinned);
  });
}

let open = true;
assemble.addEventListener('click', () => {
  open = !open;
  scene?.apart(open);
  assemble.textContent = open ? 'Put it together' : 'Take it apart';
});

async function start() {
  const [{ createBearingScene }] = await Promise.all([
    import('./bearing-scene'),
    document.fonts.load('700 40px "Atkinson Hyperlegible Next Variable"'),
  ]);
  scene = createBearingScene(canvas, {
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onReady: () => {
      stage.dataset.live = '';
      assemble.hidden = false;
    },
  });
  scene?.show(current);
  if (pinned) scene?.light(pinned);
}

paintNumber();
const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200));
if (document.readyState === 'complete') idle(start);
else window.addEventListener('load', () => idle(start), { once: true });
