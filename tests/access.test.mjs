// Accès en lecture : une équipe ne se lit que par son identifiant (son lien), un nom ne se
// cherche que mot pour mot, et seule l'administration peut lister toute la roue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  nameKey, legacyNameKey, nameKeys, teamFromRaw, takenNameMessage, MESSAGES,
} from '../site/js/wheel-core.js';

const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules;

/** Instantané minimal, comme `root` dans les règles : child(), val(), exists(). */
function snapshot(value) {
  return {
    child(path) {
      let node = value;
      for (const segment of String(path).split('/').filter(Boolean)) node = node && typeof node === 'object' ? node[segment] ?? null : null;
      return snapshot(node ?? null);
    },
    val: () => value ?? null,
    exists: () => value !== null && value !== undefined,
  };
}

/**
 * Lecture permise ? Comme la base : la première règle `.read` vraie sur le chemin ou un de ses
 * parents l'accorde, et rien plus bas ne peut la retirer.
 */
function canRead(path, uid, db = {}) {
  const auth = uid ? { uid } : null;
  const root = snapshot(db);
  const vars = {};
  let node = rules;
  const segments = path.split('/').filter(Boolean);
  for (let i = 0; ; i++) {
    const rule = node['.read'];
    if (rule === true) return true;
    if (typeof rule === 'string') {
      const names = Object.keys(vars);
      // eslint-disable-next-line no-new-func
      if (new Function('auth', 'root', ...names, `return (${rule});`)(auth, root, ...names.map((n) => vars[n]))) return true;
    }
    if (i === segments.length) return false;
    const segment = segments[i];
    if (node[segment]) { node = node[segment]; continue; }
    const wildcard = Object.keys(node).find((k) => k.startsWith('$') && k !== '$other');
    if (!wildcard) return false;
    vars[wildcard] = segment;
    node = node[wildcard];
  }
}

const ADMIN = 'admin-uid';
const db = { wheelOfChance: { admins: { [ADMIN]: true }, teamNames: { phenix: 'abcdefghijkl' }, teams: { abcdefghijkl: { name: 'Phénix', createdAt: 1 } } } };

test('personne ne liste les équipes ni les noms réservés, sauf l\'administration', () => {
  for (const path of ['wheelOfChance', 'wheelOfChance/teams', 'wheelOfChance/teamNames', 'wheelOfChance/admins']) {
    assert.equal(canRead(path, 'visiteur', db), false, path);
    assert.equal(canRead(path, null, db), false, `${path} sans connexion`);
  }
  assert.equal(canRead('wheelOfChance', ADMIN, db), true);
  assert.equal(canRead('wheelOfChance/teams', ADMIN, db), true);
});

test('une valeur autre que true dans admins ne donne pas l\'administration', () => {
  const other = { wheelOfChance: { admins: { [ADMIN]: 'oui' } } };
  assert.equal(canRead('wheelOfChance', ADMIN, other), false);
});

test('une équipe se lit par son identifiant, un nom réservé par sa clé exacte', () => {
  assert.equal(canRead('wheelOfChance/teams/abcdefghijkl', 'visiteur', db), true);
  assert.equal(canRead('wheelOfChance/teams/abcdefghijkl/members', 'visiteur', db), true);
  assert.equal(canRead('wheelOfChance/teamNames/phenix', 'visiteur', db), true);
  assert.equal(canRead('wheelOfChance/teams/abcdefghijkl', null, db), false);
});

test('chacun ne lit que sa propre inscription comme administrateur', () => {
  assert.equal(canRead(`wheelOfChance/admins/${ADMIN}`, ADMIN, db), true);
  assert.equal(canRead(`wheelOfChance/admins/${ADMIN}`, 'visiteur', db), false);
  assert.equal(canRead('wheelOfChance/admins/visiteur', 'visiteur', db), true);
});

test('les admins ne s\'inscrivent pas eux-mêmes : aucune règle d\'écriture sur admins', () => {
  const admins = rules.wheelOfChance.admins;
  assert.equal(admins['.write'], undefined);
  assert.equal(admins.$uid['.write'], undefined);
  assert.equal(rules.wheelOfChance['.write'], undefined);
});

test('nameKeys : la clé actuelle, puis l\'ancienne (accents gardés) si elle diffère', () => {
  assert.deepEqual(nameKeys('Phénix'), ['phenix', 'phénix']);
  assert.deepEqual(nameKeys('  Équipe   Data '), ['equipe data', 'équipe data']);
  assert.deepEqual(nameKeys('Produit'), ['produit']);
  assert.deepEqual(nameKeys('   '), []);
  assert.equal(legacyNameKey('A.B'), 'a%2Eb');
  assert.equal(nameKey('A.B'), 'a%2Eb');
});

test('teamFromRaw : équipe lue seule, ou null', () => {
  assert.equal(teamFromRaw('abcdefghijkl', null), null);
  const team = teamFromRaw('abcdefghijkl', { name: 'Phénix', createdAt: 1, deletedAt: 5 });
  assert.equal(team.name, 'Phénix');
  assert.equal(team.deletedAt, 5);
  assert.deepEqual(team.members, []);
});

test('takenNameMessage : la corbeille n\'est citée que pour une équipe visible sur cet appareil', () => {
  const active = { id: 'a', name: 'Phénix', deletedAt: null };
  const trashed = { id: 'b', name: 'Archives', deletedAt: 5 };
  assert.equal(takenNameMessage(null, { mine: false }), null);
  assert.equal(takenNameMessage(active, { mine: true }), MESSAGES.teamTaken('Phénix'));
  assert.equal(takenNameMessage(trashed, { mine: true }), MESSAGES.teamTakenInTrash('Archives'));
  assert.equal(takenNameMessage(active, { mine: false }), MESSAGES.teamTakenElsewhere('Phénix'));
  assert.equal(takenNameMessage(trashed, { mine: false }), MESSAGES.teamTakenElsewhere('Archives'));
  assert.match(MESSAGES.teamTakenElsewhere('X'), /Retrouver une équipe/);
});
