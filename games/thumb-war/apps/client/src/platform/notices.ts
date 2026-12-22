// The platform's own small UI: one card on Home (update first, else install) and a blocking overlay
// while graphics recover. It never takes focus and never shows during a match.
import './notices.css';

export type Card = { id: string; text: string; actions: { label: string; quiet?: boolean; run(): void }[] };

function buttons(actions: Card['actions']): HTMLButtonElement[] {
  return actions.map((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = a.quiet ? 'tw-btn quiet' : 'tw-btn';
    b.textContent = a.label;
    b.addEventListener('click', a.run);
    return b;
  });
}

export class Notices {
  private card = document.createElement('div');
  private overlay = document.createElement('div');

  constructor(root: HTMLElement = document.body) {
    this.card.className = 'tw-notice';
    this.card.setAttribute('role', 'status');
    this.overlay.className = 'tw-overlay';
    this.overlay.setAttribute('role', 'alert');
    this.card.hidden = this.overlay.hidden = true;
    root.append(this.card, this.overlay);
  }

  get shown(): string | null { return this.card.hidden ? null : this.card.dataset.id ?? null; }
  get blocking(): boolean { return !this.overlay.hidden; }

  setCard(c: Card | null): void {
    if ((c?.id ?? null) === this.shown) return;
    this.card.hidden = !c;
    if (!c) return;
    const text = document.createElement('span');
    text.textContent = c.text;
    this.card.dataset.id = c.id;
    this.card.replaceChildren(text, ...buttons(c.actions));
  }

  setOverlay(text: string | null, actions: Card['actions'] = []): void {
    this.overlay.hidden = !text;
    const p = document.createElement('div');
    p.textContent = text ?? '';
    this.overlay.replaceChildren(p, ...buttons(actions));
  }
}
