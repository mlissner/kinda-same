/**
 * The page engine: finds prices in the DOM and rewrites them.
 *
 * Security notes (see AGENTS.md):
 *  - We only ever assign `Text.data` (plain text). We never create elements,
 *    never touch attributes, and never parse HTML. Page content cannot inject
 *    anything through us.
 *  - We never read or write form fields or editable content.
 *
 * How it works:
 *  1. Walk the text nodes under a container, skipping code, forms, editable
 *     regions, etc.
 *  2. Group consecutive text nodes that sit inside the same block and are only
 *     separated by inline elements into a "run". Sites often split one price
 *     over several elements (<span>$</span><span>778</span><sup>00</sup>); the
 *     run's joined text is "$778.00", which we can parse.
 *  3. Find money in the run's text, round it, and write the new text back,
 *     touching as few nodes as possible: the number goes into the node where
 *     the number started, and the rest of the old number is removed.
 *  4. Remember every node's original text so the page can be restored when
 *     the user turns the extension off or changes the level.
 */
import { findMoney, formatLike, mightContainMoney } from '../core/money.ts';
import { roundAmount, type Level } from '../core/round.ts';

/** Never look inside these elements. */
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'CODE',
  'PRE',
  'KBD',
  'SAMP',
  'VAR',
  'IFRAME',
  'OBJECT',
  'CANVAS',
  'svg',
  'math',
  'TITLE',
]);

/** Elements that don't break a run of text. Everything else does. */
const INLINE_TAGS = new Set([
  'A',
  'ABBR',
  'B',
  'BDI',
  'BDO',
  'CITE',
  'DATA',
  'DEL',
  'DFN',
  'EM',
  'FONT',
  'I',
  'INS',
  'MARK',
  'Q',
  'S',
  'SMALL',
  'SPAN',
  'STRIKE',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'U',
]);

/** If the site undoes our change to a node this many times, give up on it. */
const MAX_REWRITES_PER_NODE = 20;

/** Delay before processing a batch of DOM mutations, in ms. */
const MUTATION_DELAY_MS = 60;

interface Touched {
  original: string;
  written: string;
}

/** A piece of a run: a real text node, or a virtual separator (node = null). */
interface Segment {
  node: Text | null;
  text: string;
}

export class Engine {
  private readonly root: Element;
  private level: Level | null = null;
  private readonly touched = new Map<Text, Touched>();
  private readonly rewrites = new WeakMap<Text, number>();
  private readonly observer: MutationObserver;
  private readonly pending = new Set<Node>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(root: Element) {
    this.root = root;
    this.observer = new MutationObserver((records) => this.queue(records));
  }

  /** Round with the given level, or restore the page when level is null. */
  setLevel(level: Level | null): void {
    if (level === this.level) return;
    this.level = level;
    if (level === null) {
      this.observer.disconnect();
      this.cancelTimer();
      this.pending.clear();
      this.restoreAll();
      return;
    }
    this.process(this.root);
    this.observer.observe(this.root, { childList: true, subtree: true, characterData: true });
  }

  /** Put every node we changed back the way it was. */
  restoreAll(): void {
    for (const [node, t] of this.touched) {
      if (node.data === t.written) node.data = t.original;
    }
    this.touched.clear();
    this.observer.takeRecords();
  }

  /** Process every run under a container. Exposed for tests. */
  process(container: Node): void {
    const level = this.level;
    if (level === null) return;
    for (const run of this.collectRuns(container)) this.applyRun(run, level);
    // Our own writes queued mutation records; drop them so we don't loop.
    this.observer.takeRecords();
  }

  /** Synchronously handle queued mutations. Exposed for tests. */
  flush(): void {
    this.cancelTimer();
    this.pruneDetached();
    const containers = new Set<Node>();
    for (const node of this.pending) {
      if (!node.isConnected || !this.root.contains(node)) continue;
      if (this.isSkipped(node)) continue;
      containers.add(this.blockOf(node));
    }
    this.pending.clear();
    // Drop containers nested inside other containers.
    const list = [...containers];
    for (const c of list) {
      if (list.some((o) => o !== c && o.contains(c))) containers.delete(c);
    }
    for (const c of containers) this.process(c);
  }

  private queue(records: MutationRecord[]): void {
    for (const r of records) {
      if (r.type === 'characterData') {
        this.pending.add(r.target);
      } else {
        for (const n of r.addedNodes) this.pending.add(n);
        // Removing a node can join two text nodes into one run.
        if (r.removedNodes.length) this.pending.add(r.target);
      }
    }
    if (this.pending.size && this.timer === null) {
      this.timer = setTimeout(() => this.flush(), MUTATION_DELAY_MS);
    }
  }

  private cancelTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private pruneDetached(): void {
    for (const node of this.touched.keys()) {
      if (!node.isConnected) this.touched.delete(node);
    }
  }

  /** The original text of a node, ignoring our own edits. */
  private originalOf(node: Text): string {
    const t = this.touched.get(node);
    if (t) {
      if (node.data === t.written) return t.original;
      // The site changed the node after we did; its new text is the original.
      this.touched.delete(node);
      this.rewrites.set(node, (this.rewrites.get(node) ?? 0) + 1);
    }
    return node.data;
  }

  private isSkippedElement(el: Element): boolean {
    if (SKIP_TAGS.has(el.tagName) || SKIP_TAGS.has(el.localName)) return true;
    if (el instanceof HTMLElement && el.isContentEditable) return true;
    // Some environments (and older engines) don't implement isContentEditable.
    const ce = el.getAttribute('contenteditable');
    return ce !== null && ce !== 'false';
  }

  /** Is the node inside an element we must not touch? */
  private isSkipped(node: Node): boolean {
    for (let el = node instanceof Element ? node : node.parentElement; el; el = el.parentElement) {
      if (this.isSkippedElement(el)) return true;
      if (el === this.root) break;
    }
    return false;
  }

  /** Nearest ancestor (or self) that is not an inline element. */
  private blockOf(node: Node): Node {
    let el = node instanceof Element ? node : node.parentElement;
    while (el && el !== this.root && INLINE_TAGS.has(el.tagName)) el = el.parentElement;
    return el ?? this.root;
  }

  /** Walk a container and group its text nodes into runs. */
  private collectRuns(container: Node): Segment[][] {
    const runs: Segment[][] = [];
    if (this.isSkipped(container)) return runs;
    const doc = container.ownerDocument ?? (container as Document);
    const walker = doc.createTreeWalker(container, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n instanceof Element && this.isSkippedElement(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    let run: Segment[] = [];
    let runBlock: Node | null = null;
    const endRun = () => {
      if (run.length) runs.push(run);
      run = [];
      runBlock = null;
    };
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n instanceof Element) {
        if (!INLINE_TAGS.has(n.tagName)) endRun();
        continue;
      }
      const text = n as Text;
      const block = this.blockOf(text);
      if (block !== runBlock) endRun();
      runBlock = block;
      const original = this.originalOf(text);
      // "$778<sup>00</sup>": superscript cents with no separator. Add a
      // virtual "." so we don't read it as $77,800.
      const prev = run.at(-1)?.text ?? '';
      if (/\d$/.test(prev) && /^\d{2}$/.test(original) && text.parentElement?.tagName === 'SUP') {
        run.push({ node: null, text: '.' });
      }
      // "<span>Berlin</span><b>1.249,00 €</b>": a label and a price in
      // sibling elements with nothing between them, common in flex rows.
      // Joined, that reads "Berlin1.249,00 €", which looks like part of a
      // word, so add a virtual space. Only after a letter, so split numbers
      // like "<span>$</span><span>778</span>" still join.
      const prevNode = run.at(-1)?.node;
      if (prevNode && prevNode.parentElement !== text.parentElement && /\p{L}$/u.test(prev) && /^[\p{L}\d]/u.test(original)) {
        run.push({ node: null, text: ' ' });
      }
      run.push({ node: text, text: original });
    }
    endRun();
    return runs;
  }

  /** Round the money in one run and write the result back. */
  private applyRun(run: Segment[], level: Level): void {
    const full = run.map((s) => s.text).join('');
    const replacements: { start: number; end: number; text: string }[] = [];
    if (mightContainMoney(full)) {
      for (const m of findMoney(full)) {
        if (m.inRange) continue;
        const r = roundAmount(m.amount, level);
        const text = formatLike(r.value, r.step, m.style);
        if (text !== full.slice(m.numStart, m.numEnd)) {
          replacements.push({ start: m.numStart, end: m.numEnd, text });
        }
      }
    }

    // Work out where each replacement's new text goes: the first real (not
    // virtual) segment that overlaps the old number.
    const insertAt = new Map<number, string>();
    let offset = 0;
    const bounds = run.map((s) => {
      const b = { start: offset, end: offset + s.text.length };
      offset = b.end;
      return b;
    });
    for (const rep of replacements) {
      const idx = run.findIndex((s, i) => s.node !== null && bounds[i]!.end > rep.start && bounds[i]!.start < rep.end);
      if (idx === -1) continue;
      insertAt.set(Math.max(rep.start, bounds[idx]!.start), rep.text);
    }

    run.forEach((seg, i) => {
      if (seg.node === null) return;
      const { start } = bounds[i]!;
      let out = '';
      for (let p = start; p < start + seg.text.length; p++) {
        const ins = insertAt.get(p);
        if (ins !== undefined) out += ins;
        if (!replacements.some((r) => p >= r.start && p < r.end)) out += seg.text[p - start];
      }
      this.write(seg.node, seg.text, out);
    });
  }

  private write(node: Text, original: string, next: string): void {
    if (next === original) {
      if (this.touched.has(node)) {
        node.data = original;
        this.touched.delete(node);
      }
      return;
    }
    // The site keeps undoing our change (some frameworks re-render on every
    // mutation). Leave the node alone rather than fight forever.
    if ((this.rewrites.get(node) ?? 0) > MAX_REWRITES_PER_NODE) return;
    this.touched.set(node, { original, written: next });
    if (node.data !== next) node.data = next;
  }
}
