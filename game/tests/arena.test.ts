import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { starterDeck } from '../src/data/cards';
import { createMatch, legalActions, prepareResolveDemo, resolveLockedCombat, submit } from '../src/engine/battle';
import { previewCombat } from '../src/engine/forecast';
import { forecastHtml } from '../src/ui/forecastView';
import { resolveBoardHtml, roleBadgeHtml } from '../src/ui/battleHud';
import { STORY } from '../src/data/story';

function board() {
  const state = prepareResolveDemo();
  state.phase = 'attack';
  state.lastCombat = null;
  for (const p of state.players) {
    p.field!.hp = p.field!.maxHp;
    p.chosenSupport = 'none';
    p.chosenAttack = 'triangle';
    p.combatSupport = null;
    p.hand = [{ cardId: 'atkchip', instanceId: 'buff' + p.id }];
  }
  return state;
}

describe('court and command preview', () => {
  it('keeps forecast choices separate from locked input, draw piles and match history', () => {
    const state = board();
    for (const seat of [0, 1] as const) {
      const enemy = state.players[1 - seat]!;
      const original = structuredClone(state);
      const expected = previewCombat(state, seat, 'circle', 'cross');
      const html = forecastHtml(state, seat, 'circle', 'none');
      assert.equal(html.match(/<tr>/g)?.length, 4);
      assert.deepEqual(state, original);
      enemy.chosenAttack = 'cross';
      enemy.chosenSupport = 'deck';
      enemy.deck.reverse();
      enemy.hand = [];
      assert.deepEqual(previewCombat(state, seat, 'circle', 'cross'), expected);
      assert.equal(forecastHtml(state, seat, 'circle', 'none'), html);
      assert.ok(!roleBadgeHtml(state, enemy.id, true).includes('先制'));
    }
  });

  it('matches real resolution with hand support across both seats and every command', () => {
    const slots = ['circle','triangle','cross'] as const;
    for (const seat of [0, 1] as const) for (const slot of slots) for (const theirSlot of slots) {
      const state = board();
      const result = previewCombat(state, seat, slot, theirSlot, 'buff' + seat);
      state.players[seat].chosenAttack = slot;
      state.players[seat].chosenSupport = state.players[seat].hand[0]!;
      state.players[1 - seat]!.chosenAttack = theirSlot;
      resolveLockedCombat(state);
      assert.deepEqual(result, state.lastCombat);
    }
  });

  it('plays support healing, damage and capped drain in their actual order', () => {
    const state = board();
    const [p, q] = state.players;
    p.field!.hp = 400;
    p.field!.triangle.power = 100;
    q.field!.triangle = { power: 200, effect: 'drain' };
    p.chosenSupport = { cardId: 'floppy', instanceId: 'heal' };
    p.hand.push(p.chosenSupport);
    resolveLockedCombat(state);
    const result = state.lastCombat!;
    assert.deepEqual(result.hpStart, [400,640]);
    assert.deepEqual(result.hpBefore, [680,640]);
    assert.deepEqual(result.beats.filter(b => b.hpAfter).map(b => b.hpAfter),
      [[680,640], [680,490], [480,640]]);
    assert.deepEqual(result.hpAfter, [480,640]);
  });

  it('labels an interrupted attack from the current player’s perspective', () => {
    const s = board();
    s.players[0].field!.hp = 12;
    const mine = forecastHtml(s, 0, 'triangle', 'none');
    const theirs = forecastHtml(s, 1, 'cross', 'none');
    assert.match(mine, /相手のみ<\/td><td class="mine"><em>戦闘不能/);
    assert.match(theirs, /自分のみ<\/td>.*?class="theirs"><em>撃破/);
  });

  it('shows an interrupted second attack and does not create another damage snapshot', () => {
    const s = board();
    s.players[0].field!.hp = 12;
    s.players[1].chosenAttack = 'cross';
    s.players[1].name = '<em>Player</em>';
    resolveLockedCombat(s);
    const hits = s.lastCombat!.beats.filter(b => b.kind === 'hit' || b.kind === 'attack');
    assert.equal(hits[1]!.outcome, 'interrupted');
    assert.equal(hits[1]!.hpAfter, undefined);
    const html = resolveBoardHtml(s, 1, { played: true, fast: true });
    assert.ok(!html.includes('<em>Player'));
    assert.match(html, /windfeather\.png/);
    assert.match(html, /id="replay"/);
    assert.match(html, /id="pace" aria-pressed="true"/);
  });

  it('prevents duplicate submissions while waiting for the other seat', () => {
    const d = starterDeck('moonember');
    let s = createMatch([d,d], ['A','B']);
    s = submit(s, 0, { type: 'mulligan', redraw: false });
    assert.deepEqual(legalActions(s, 0), []);
    assert.deepEqual(submit(s, 0, { type: 'mulligan', redraw: true }).players, s.players);
    s = submit(s, 1, { type: 'mulligan', redraw: false });
    const move = legalActions(s, 0)[0]!;
    s = submit(s, 0, move);
    assert.deepEqual(legalActions(s, 0), []);
  });

  it('connects the lost card, the tower clue and the postgame rematch', () => {
    const lines = (id: string) => {
      const n = STORY.find(node => node.id === id)!;
      return [...n.before, ...n.after].map(l => l.text).join('');
    };
    assert.match(lines('flame-2'), /デックの隣/);
    assert.match(lines('dark-2'), /拾ってくれた/);
    assert.match(lines('tower-zero'), /次は向かい側/);
    assert.match(lines('extra-tsuki'), /向かい側/);
    assert.match(lines('extra-giga'), /モチニャフェ/);
  });
});
