import { LINKABLE_SELECTOR } from '../lib/map-link-selector';
/**
 * 地図の形・目印と国旗タイルを連動させる。
 * ページ内の [data-code] の要素に乗せる（pointerenter）かフォーカスする（focusin）と、
 * 同じ data-code を持つ要素すべてに .is-hot を付け、離れる（pointerleave / focusout）と外す。
 * 乗せている国とフォーカスしている国は別々に覚え、どちらかが続いている間は光らせたままにする。
 * [data-code] の要素がないページでは何もしない。
 */
const HOT = 'is-hot';
/** 光らせる・連動させる対象。灰色の形（他の大陸・加盟国でない地域）は押せないので含めない。 */
const LINKABLE = LINKABLE_SELECTOR;
const elements = [...document.querySelectorAll<Element>(LINKABLE)];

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
  const el = target.closest(LINKABLE) ?? target.querySelector(LINKABLE);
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
  // ブラウザの「戻る」でページが復元されたとき、光りっぱなしにならないようにする
  window.addEventListener('pageshow', () => {
    hovered = null;
    focused = null;
    for (const el of document.querySelectorAll('.' + HOT)) el.classList.remove(HOT);
  });
}
