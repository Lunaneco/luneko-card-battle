import { resolveLockedCombat } from './battle';
import type { AttackSlot, LastCombat, MatchState, PlayerState } from './types';

/** One hypothetical exchange on an isolated board. Never reveal a locked
 * command, an opposing hand, or either draw pile through the preview. */
export function previewCombat(s: MatchState, seat: 0 | 1, slot: AttackSlot,
  theirSlot: AttackSlot, target = 'none'): LastCombat {
  const player = (id: 0 | 1): PlayerState => ({
    ...s.players[id], deck: [], discard: [],
    hand: id === seat ? s.players[id].hand : [],
    chosenAttack: id === seat ? slot : theirSlot,
    chosenSupport: 'none', combatSupport: null,
  });
  const probe: MatchState = structuredClone({
    ...s, events: [], log: [], lastCombat: null,
    players: [player(0), player(1)],
  });
  const me = probe.players[seat];
  me.chosenSupport = me.hand.find(c => c.instanceId === target) ?? 'none';
  resolveLockedCombat(probe);
  return probe.lastCombat!;
}
