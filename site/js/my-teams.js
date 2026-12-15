// Équipes connues de cet appareil : celles créées, ouvertes ou retrouvées ici.
// L'accueil ne liste qu'elles ; les autres restent accessibles par leur lien, ou par leur nom exact.
export const MY_TEAMS_KEY = 'wheel-of-chance.my-teams';

const browserStorage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function myTeamIds(storage = browserStorage()) {
  try {
    const ids = JSON.parse(storage?.getItem(MY_TEAMS_KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
}

export function rememberTeam(id, storage = browserStorage()) {
  const ids = myTeamIds(storage);
  if (ids.includes(id)) return;
  try { storage?.setItem(MY_TEAMS_KEY, JSON.stringify([...ids, id])); } catch { /* stockage plein ou interdit : l’équipe reste accessible par son lien */ }
}

export function forgetTeam(id, storage = browserStorage()) {
  try { storage?.setItem(MY_TEAMS_KEY, JSON.stringify(myTeamIds(storage).filter((x) => x !== id))); } catch { /* idem */ }
}
