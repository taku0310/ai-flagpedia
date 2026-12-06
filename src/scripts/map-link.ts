/**
 * 地図の形・目印と国旗タイルを連動させる。
 * ページ内の [data-code] の要素に乗せる（pointerenter）かフォーカスする（focusin）と、
 * 同じ data-code を持つ要素すべてに .is-hot を付け、離れる（pointerleave / focusout）と外す。
 * 乗せている国とフォーカスしている国は別々に覚え、どちらかが続いている間は光らせたままにする。
 * [data-code] の要素がないページでは何もしない。
 */
const HOT = 'is-hot';
const elements = [...document.querySelectorAll<Element>('[data-code]')];

let hovered: string | null = null;
let focused: string | null = null;

function render(): void {
  for (const el of elements) {
    const code = el.getAttribute('data-code');
    el.classList.toggle(HOT, code !== null && (code === hovered || code === focused));
  }
}

/** フォーカスされた要素のコード。タイルは祖先の <li>、地図のリンクは中の形が data-code を持つ。 */
function codeOfFocus(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest('[data-code]') ?? target.querySelector('[data-code]');
  return el?.getAttribute('data-code') ?? null;
}

if (elements.length > 0) {
  for (const el of elements) {
    const code = el.getAttribute('data-code');
    if (!code) continue;
    el.addEventListener('pointerenter', () => {
      hovered = code;
      render();
    });
    el.addEventListener('pointerleave', () => {
      if (hovered === code) hovered = null;
      render();
    });
  }
  document.addEventListener('focusin', (e) => {
    focused = codeOfFocus(e.target);
    render();
  });
  document.addEventListener('focusout', () => {
    focused = null;
    render();
  });
}
