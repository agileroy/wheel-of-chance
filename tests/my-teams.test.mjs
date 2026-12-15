import { test } from 'node:test';
import assert from 'node:assert/strict';
import { myTeamIds, rememberTeam, forgetTeam } from '../site/js/my-teams.js';
import { findTeamByName, onlyMine, buildTeamsView } from '../site/js/wheel-core.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const raw = { teams: { t1: { name: 'Équipe Phénix', createdAt: 1 }, t2: { name: 'CDP', createdAt: 2 }, t3: { name: 'Ancienne', createdAt: 3, deletedAt: 10 } } };

test("l'appareil retient ses équipes, sans doublon, et peut en oublier une", () => {
  const s = memory();
  rememberTeam('t1', s); rememberTeam('t3', s); rememberTeam('t1', s);
  assert.deepEqual(myTeamIds(s), ['t1', 't3']);
  forgetTeam('t1', s);
  assert.deepEqual(myTeamIds(s), ['t3']);
});

test("l'accueil et la corbeille ne montrent que les équipes de l'appareil", () => {
  const v = onlyMine(buildTeamsView(raw), ['t1', 't3']);
  assert.deepEqual(v.active.map((t) => t.id), ['t1']);
  assert.deepEqual(v.trash.map((t) => t.id), ['t3']);
});

test('retrouver une équipe par son nom exact, casse et accents ignorés', () => {
  assert.equal(findTeamByName(raw, 'equipe phenix')?.id, 't1');
  assert.equal(findTeamByName(raw, ' cdp ')?.id, 't2');
  assert.equal(findTeamByName(raw, 'Phénix'), null);
  assert.equal(findTeamByName(raw, ''), null);
});
