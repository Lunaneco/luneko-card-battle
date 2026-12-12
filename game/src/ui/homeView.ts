import { attackMotionFor } from '../fx/characterAttack';
import { isPartnerSeed } from '../engine/battle';
import { getCard } from '../data/cards';
import { BADGES, badgeRowHtml, loginCalendarHtml, ownedBadges, type LoginClaim } from '../data/rewards';
import { CITIES, CITY_ACT, STORY, nextStoryNode, stageSrc } from '../data/story';
import type { SaveData } from '../state/save';
import { faceSrc } from './card';
import { helpFab } from './inspect';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** What the partner says on the home screen. Reacts to progress so the screen feels alive. */
export function partnerChatter(s: SaveData): string {
  const streak = s.streak ?? 0;
  const badges = ownedBadges(s.clearedFights).length;
  if (s.chapter >= STORY.length) return '六番勝負、制覇！ モチニャフェが最初のコートで待ってるよ！';
  if (s.clearedFights.includes('tower-zero')) return 'コート再開記念の六番勝負だ！ 次の相手は誰かな？';
  if (badges === BADGES.length) return 'バッジが全部光ってる！ ツキネコと一緒に塔へ行こう！';
  if (streak >= 3) return `${streak}連勝中！ このまま突っ走ろう！`;
  if (streak === 2) return '2連勝！ あと1回で3連勝だ！';
  if (s.chapter === 0) return 'いっしょにがんばろう！ まずはバトルで勝ってみよう！';
  if (badges >= 7) return 'バッジはあと少し！ 塔はもう目の前だよ！';
  if (s.gold >= 500) return `${s.gold}Gもある！ ショップでパックをひこうよ！`;
  if (s.losses > s.wins) return '負けてもへっちゃら！ デックを組み直して、もう一回！';
  return `バッジ ${badges}/${BADGES.length}！ 次のコートへ行こう！`;
}

function loginOverlayHtml(claim: LoginClaim): string {
  return `<div class="login-overlay" id="login-overlay">
    <div class="login-sheet">
      <div class="login-title">ログインボーナス！</div>
      <p class="login-day-big">${claim.day}日目</p>
      <div class="login-prize"><span>今日のごほうび</span><b>${esc(claim.reward.label)}</b></div>
      ${loginCalendarHtml(claim.day)}
      <p class="sub">毎日ひらくと、7日目にプレミアムパック！</p>
      <button class="btn gold big" id="login-ok">${claim.cards.length ? 'パックをあける！' : '受け取る！'}</button>
    </div>
  </div>`;
}

export function currentPartner(s: SaveData) {
  return s.decks[s.activeDeck]?.find(isPartnerSeed) ?? s.starter;
}

const paths = {
  deck: 'M4 18 2 5l13-2 1 3 M7 7h14v15H7z M14 10l3 4-3 4-3-4z',
  shop: 'M4 7h16l1 14H3z M8 9V6a4 4 0 0 1 8 0v3 M8 14q4 6 8 0',
  collection: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15 M5 10h4m-4 4h4m6-4h4m-4 4h4',
  partner: 'M3 10V3l6 4h6l6-4v10c0 10-18 10-18 0z M8 12v1m8-1v1m-5 3h2',
  duel: 'M3 3l5 1 12 14-2 2L4 8z M14 20l6-6m-1 5 3 3 M14 8l3-4 5-1-1 5-4 3 M9 15l-7 7m2-8 6 6',
  settings: 'M12 2l3 3 4 .2.3 4L22 12l-2.7 2.8-.3 4-4 .2-3 3-3-3-4-.2-.3-4L2 12l2.7-2.8.3-4L9 5z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
};
function icon(key: keyof typeof paths) {
  return `<svg viewBox="0 0 24 24" width="29" height="29" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}

export function homeScreenHtml(s: SaveData, login?: LoginClaim | null): string {
  const next = nextStoryNode(s.chapter);
  const city = next ? CITIES.find((c) => c.id === next.city) : undefined;
  const act = next?.id.startsWith('extra-') ? '再開記念・六番勝負' : next ? CITY_ACT[next.city]?.label ?? '' : '';
  const done = s.chapter >= STORY.length;
  const partner = getCard(currentPartner(s));
  const rec = s.partners[partner.id];
  const xp = rec ? Math.min(100, rec.xp / Math.max(1, rec.xpToNext) * 100) : 0;
  const streak = s.streak ?? 0;
  const foe = next && !done ? faceSrc(next.battle.opponentFace) : '';
  const boss = next && (next.battle.ai === 'boss' || next.battle.ai === 'scripted');
  return `<section class="screen scroll home" id="home-screen">
    <div class="home-top">
      <div class="home-player"><b>${esc(s.playerName)}</b><small>${s.wins}勝 ${s.losses}敗${s.bestStreak ? `　最高${s.bestStreak}連勝` : ''}</small></div>
      <div class="gold-chip big" id="home-gold"><i class="coin-ico"></i>${s.gold ?? 0}</div>
      ${helpFab()}
    </div>
    <div class="home-hero">
      <picture>
        <source media="(min-width:760px) and (min-height:551px) and (min-aspect-ratio:6/5)" srcset="/art/ui/title_splash.jpg"/>
        <img class="hero-stage" src="${stageSrc(next?.city ?? 'beginner')}" alt=""/>
      </picture>
      <button id="hero-inspect" data-inspect="${partner.id}" aria-label="${esc(partner.name)}のカードを見る">
        <img class="hero-partner" src="${attackMotionFor(partner.id)?.poster ?? `/art/partners/${partner.id}.jpg`}" alt="${esc(partner.name)}"/>
      </button>
      ${rec ? `<div class="hero-rank"><b>RANK ${rec.rank}</b><span>EXP　${rec.xp} / ${rec.xpToNext}</span><i style="--xp:${xp}%"></i></div>` : ''}
      <div class="hero-speech"><b>${esc(partner.name)}</b>${esc(partnerChatter(s))}</div>
      ${streak >= 2 ? `<div class="streak-chip">${streak}連勝中！</div>` : ''}
    </div>
    ${badgeRowHtml(s.clearedFights)}
    <button class="story-btn${boss ? ' boss' : ''}" id="story">
      <img class="story-scene" src="${stageSrc(next?.city ?? 'beginner')}" alt=""/>
      ${foe ? `<img class="story-face" src="${foe}" alt=""/>` : '<span class="story-crown">★</span>'}
      <span class="story-text">
        <small>${done ? 'ストーリー クリア！' : `STAGE ${s.chapter + 1}　${esc(act)}`}</small>
        <b>${done ? 'もう一度あそぶ' : `VS ${esc(next?.battle.opponentName ?? '')}`}</b>
        <span>${done ? '全ステージの回想と再戦' : esc(`${city?.name ?? ''}　${next?.title ?? ''}`)}</span>
      </span>
      <span class="story-go">${boss ? 'BOSS' : 'GO!'}</span>
    </button>
    <div class="menu menu-grid">
      <button class="tile" id="deck">${icon('deck')}<b>デック</b></button>
      <button class="tile hot" id="shop">${icon('shop')}<b>ショップ</b>${(s.gold ?? 0) >= 120 ? '<em>!</em>' : ''}</button>
      <button class="tile" id="col">${icon('collection')}<b>図鑑</b></button>
      <button class="tile" id="part">${icon('partner')}<b>パートナー</b></button>
      <button class="tile" id="online">${icon('duel')}<b>フリー対戦</b></button>
      <button class="tile" id="set">${icon('settings')}<b>設定</b></button>
    </div>
    ${login ? loginOverlayHtml(login) : ''}
  </section>`;
}
