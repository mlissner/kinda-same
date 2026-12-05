// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Engine } from '../src/content/engine.ts';

const FIXTURES = join(import.meta.dirname, 'fixtures');
const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

function load(html: string): { engine: Engine; before: string } {
  document.body.innerHTML = html;
  return { engine: new Engine(document.body), before: document.body.innerHTML };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('fixtures', () => {
  const files = readdirSync(FIXTURES).filter((f) => f.endsWith('.html'));
  it.each(files)('%s', (file) => {
    const { engine } = load(readFileSync(join(FIXTURES, file), 'utf8'));
    engine.setLevel('normal');
    const checks = [...document.querySelectorAll('[data-expect]')];
    expect(checks.length).toBeGreaterThan(0);
    for (const el of checks) {
      expect(text(el), `${file}: ${el.outerHTML.slice(0, 120)}`).toBe(el.getAttribute('data-expect'));
    }
  });
});

describe('Engine', () => {
  it('restores the page exactly when turned off', () => {
    const { engine, before } = load(readFileSync(join(FIXTURES, 'amazon-split-price.html'), 'utf8'));
    engine.setLevel('normal');
    expect(document.body.innerHTML).not.toBe(before);
    engine.setLevel(null);
    expect(document.body.innerHTML).toBe(before);
  });

  it('re-rounds from the original text when the level changes', () => {
    load('<p id="p">$1,340</p>');
    const engine = new Engine(document.body);
    engine.setLevel('normal');
    expect(text(document.getElementById('p')!)).toBe('$1,300');
    engine.setLevel('aggressive');
    expect(text(document.getElementById('p')!)).toBe('$1,250');
    engine.setLevel('gentle');
    expect(text(document.getElementById('p')!)).toBe('$1,350');
  });

  it('rounds prices added after load', async () => {
    const { engine } = load('<div id="list"></div>');
    engine.setLevel('normal');
    const li = document.createElement('p');
    li.textContent = 'New result: $802';
    document.getElementById('list')!.append(li);
    await Promise.resolve(); // let the MutationObserver queue the change
    engine.flush();
    expect(text(li)).toBe('New result: $800');
  });

  it('follows the site when it changes a price we rounded', async () => {
    const { engine } = load('<p id="p">$778</p>');
    engine.setLevel('normal');
    const p = document.getElementById('p')!;
    (p.firstChild as Text).data = '$23,850';
    await Promise.resolve();
    engine.flush();
    expect(text(p)).toBe('$25,000');
    engine.setLevel(null);
    expect(text(p)).toBe('$23,850');
  });

  it('gives up on a node the site keeps reverting', async () => {
    const { engine } = load('<p id="p">$778</p>');
    engine.setLevel('normal');
    const node = document.getElementById('p')!.firstChild as Text;
    for (let i = 0; i < 30; i++) {
      node.data = '$778';
      await Promise.resolve();
      engine.flush();
    }
    expect(node.data).toBe('$778');
  });

  it('does nothing when off', () => {
    const { engine, before } = load('<p>$778</p>');
    engine.setLevel(null);
    expect(document.body.innerHTML).toBe(before);
  });
});
