import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTeam, drawRecordUpdate, HISTORY_MAX } from '../site/js/wheel-core.js';

test("historique des tirages : le plus récent d'abord, entrées illisibles ignorées sans casser l'équipe", () => {
  const team = findTeam({ teams: { t1: { name: 'Produit', createdAt: 1, history: { a: { name: 'Léa', at: 10 }, b: { name: 'Hugo', at: 30 }, c: { name: 'Inès', at: 20 }, d: null } } } }, 't1');
  assert.deepEqual(team.history.filter((e) => e.name).map((e) => e.name), ['Hugo', 'Inès', 'Léa']);
  assert.deepEqual(findTeam({ teams: { t2: { name: 'Vide', createdAt: 1 } } }, 't2').history, []);
});

test(`un tirage s'ajoute, et seuls les ${HISTORY_MAX} derniers sont gardés`, () => {
  const history = Array.from({ length: 12 }, (_, i) => ({ id: `h${String(i).padStart(2, '0')}`, name: 'X', at: 100 - i }));
  const update = drawRecordUpdate({ id: 't1', history }, { name: 'Léa' }, 'new');
  assert.deepEqual(update['teams/t1/history/new'].name, 'Léa');
  assert.ok(update['teams/t1/history/new'].at);
  const removed = Object.entries(update).filter(([, v]) => v === null).map(([k]) => k.split('/').at(-1));
  assert.deepEqual(removed, ['h09', 'h10', 'h11']);
  assert.equal(Object.keys(drawRecordUpdate({ id: 't1', history: [] }, { name: 'A' }, 'n')).length, 1);
});

import { speakingOrder, speakingOrderText } from '../site/js/wheel-core.js';

test("ordre de passage : toute l'équipe, chacun une fois, texte numéroté", () => {
  const members = ['Léa', 'Hugo', 'Inès', 'Malik'].map((name, i) => ({ id: `m${i}`, name, withdrawn: i === 1 }));
  const seen = new Set();
  for (let k = 0; k < 200; k += 1) {
    const order = speakingOrder(members);
    assert.deepEqual([...order].sort(), ['Hugo', 'Inès', 'Léa', 'Malik']);
    seen.add(order[0]);
  }
  assert.equal(seen.size, 4);
  assert.equal(speakingOrderText('Phénix', ['Léa', 'Hugo']), 'Ordre de passage · Phénix\n1. Léa\n2. Hugo');
});
