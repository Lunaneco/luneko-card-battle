import { CARD_BY_ID } from '../data/cards';
import { isExclusive, rarityLabel, sourceLabel } from '../data/rarity';
import { SPECIALTY_JA, type CardDef } from '../engine/types';
import type { SaveData } from '../state/save';
import { cardHtml } from './card';
import { COLLECTION_LEAD } from './copy';
import { helpFab } from './inspect';

export type ColFilter = 'owned' | 'secret' | 'all';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function collectionVisible(owned: Record<string, number>, filter: ColFilter): CardDef[] {
  return Object.values(CARD_BY_ID).filter((c) => {
    const n = owned[c.id] ?? 0;
    if (filter === 'owned') return n > 0;
    if (filter === 'secret') return isExclusive(c.id);
    return true;
  });
}

export function collectionScreenHtml(s: SaveData, filter: ColFilter = 'owned'): string {
  const all = Object.values(CARD_BY_ID);
  const rows = collectionVisible(s.cards, filter)
    .map((c) => {
      const n = s.cards[c.id] ?? 0;
      const src = sourceLabel(c.id);
      return `<div class="col-card" data-owned="${!!n}" data-inspect="${c.id}" data-group="${c.kind === 'beast' ? c.specialty : 'option'}" data-search="${esc(c.name + ' ' + (c.kind === 'beast' ? c.skillName : c.text) + ' ' + (src || ''))}">
        ${cardHtml(c, { lazy: true, hideInfo: true })}
        <div class="sub">×${n}　${esc(rarityLabel(c.id))}</div>
        ${src ? `<div class="sub secret-tag">${n ? esc(src) : `未所持・${esc(src)}`}</div>` : ''}
      </div>`;
    })
    .join('');
  return `<section class="screen scroll" id="collection-screen">
    <div class="topbar"><button class="btn sm ghost" id="back">戻る</button><h2>図鑑 ${Object.keys(s.cards).length}/${all.length}</h2>${helpFab()}</div>
    <details class="col-help"><summary>カードの入手方法</summary><p class="sub">${COLLECTION_LEAD}</p></details>
    <div class="library-tools"><div class="finder"><input type="search" id="collection-q" placeholder="名前・技・入手先" aria-label="図鑑を検索"/>
      <select id="collection-type" aria-label="属性">
        <option value="">全属性</option>
        ${Object.entries(SPECIALTY_JA).map(([kind, label]) => `<option value="${kind}">${label}</option>`).join('')}
        <option value="option">どうぐ</option>
      </select></div>
    <div class="deck-filters">
      <button class="btn sm ${filter === 'owned' ? 'gold' : ''}" aria-pressed="${filter === 'owned'}" data-col="owned">所持</button>
      <button class="btn sm ${filter === 'secret' ? 'gold' : ''}" aria-pressed="${filter === 'secret'}" data-col="secret">秘蔵</button>
      <button class="btn sm ${filter === 'all' ? 'gold' : ''}" aria-pressed="${filter === 'all'}" data-col="all">全部</button>
    </div>
    </div>
    <p id="collection-count" class="sub" role="status">カードをタップして大きく見る</p>
    <div class="hand">${rows}</div>
  </section>`;
}
