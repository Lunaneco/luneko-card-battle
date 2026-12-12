import { getCard } from '../data/cards';
import { legalActions } from '../engine/battle';
import { previewCombat } from '../engine/forecast';
import { EFFECT_JA, SLOT_JA, type Action, type AttackSlot, type MatchState } from '../engine/types';
import { supportText } from './card';

const slots: AttackSlot[] = ['circle', 'triangle', 'cross'];

export function forecastHtml(s: MatchState, seat: 0 | 1, slot: AttackSlot, target: string) {
  const opp = seat === 0 ? 1 : 0;
  const me = s.players[seat], foe = s.players[opp];
  const field = me.field!, enemy = foe.field!;
  const support = s.phase === 'support';
  const recent = s.stats.attackSlots[opp].slice(-5).map(k => SLOT_JA[k]).join(' ');
  const choices = support
    ? legalActions(s, seat).map(act => {
      if (act.type !== 'playSupport' || act.target === 'deck') return '';
      const id = me.hand.find(c => c.instanceId === act.target)?.cardId;
      const card = id && getCard(id);
      return `<button data-support="${act.target}" aria-pressed="${target === act.target}">${card ? card.name : '援護なし'}<small>${card ? supportText(card) : '手札を温存'}</small></button>`;
    }).join('')
    : slots.map(k => `<button data-move="${k}" aria-pressed="${slot === k}">${SLOT_JA[k]} ${field[k].power}<small>${EFFECT_JA[field[k].effect] || (k === 'circle' ? field.skillName : k === 'triangle' ? '通常' : '特殊')}</small></button>`).join('');
  const rows = slots.map(k => {
    const result = previewCombat(s, seat, slot, k, target);
    const hp = (id: 0 | 1) => {
      const n = Math.max(0, result.hpAfter[id]);
      const pct = Math.min(100, n / s.players[id].field!.maxHp * 100);
      const defeat = id === seat ? '戦闘不能' : '撃破';
      return `<td class="${id === seat ? 'mine' : 'theirs'}">${n || `<em>${defeat}</em>`}<i style="--hp:${pct}%"></i></td>`;
    };
    const interrupted = result.beats.find(b => b.outcome === 'interrupted')?.actor;
    const order = interrupted === undefined ? (result.hitFirst === seat ? '自分' : '相手')
      : (interrupted === seat ? '相手のみ' : '自分のみ');
    return `<tr><th>${SLOT_JA[k]} ${enemy[k].power}<small>${EFFECT_JA[enemy[k].effect]}</small></th>
      <td>${order}</td>${hp(seat)}${hp(opp)}</tr>`;
  }).join('');
  return `<header><b>${support ? '援護を試す' : '攻撃を試す'}</b><button id="forecast-x" aria-label="閉じる">×</button></header>
    <div class="sim-options ${support ? 'support' : ''}">${choices}</div>
    <div class="predictions" aria-live="polite"><h3>${SLOT_JA[slot]} を出した後の残りHP</h3>
    <table><thead><tr><th>相手の技</th><th>先に攻撃</th><th>自分<small>今 ${field.hp}</small></th><th>相手<small>今 ${enemy.hp}</small></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p>${support ? '相手は援護なし' : '双方とも援護なし'}で計算。弱点や先制も反映します。${recent ? `<br>直近の相手の技　${recent}` : ''}</p>
    <div class="row"><button class="btn ghost" id="forecast-back">戻る</button>
    <button class="btn gold" id="forecast-lock">${support ? target === 'none' ? '援護なしで決定' : 'この援護で決定' : SLOT_JA[slot] + ' で決定'}</button></div>`;
}

/** Keep tentative choices outside the match. Only the gold button submits. */
export function openForecast(root: HTMLElement, s: MatchState, seat: 0 | 1, commit: (action: Action) => void) {
  if (!s.players.every(p => p.field) || !['attack','support'].includes(s.phase)) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'forecast-drawer';
  dialog.setAttribute('aria-label', '戦闘予測');
  root.appendChild(dialog);
  let slot = s.players[seat].chosenAttack ?? 'circle';
  let target = 'none';
  const paint = () => {
    dialog.innerHTML = forecastHtml(s, seat, slot, target);
    dialog.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  };
  dialog.onclose = () => dialog.remove();
  dialog.onclick = e => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;
    if (button.dataset.move) slot = button.dataset.move as AttackSlot;
    else if (button.dataset.support) target = button.dataset.support;
    else {
      dialog.close();
      if (button.id === 'forecast-lock') commit(s.phase === 'attack'
        ? { type: 'chooseAttack', slot } : { type: 'playSupport', target });
      return;
    }
    paint();
  };
  paint();
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
}
