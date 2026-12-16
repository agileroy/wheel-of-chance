// Administration : toutes les équipes, réservée aux comptes Google inscrits dans
// `wheelOfChance/admins` (les règles de la base refusent la lecture aux autres).
// Ne parle à Firebase qu'à travers le store.
import { buildTeamsView, trashTeamUpdate, restoreTeamUpdate, purgeTeamUpdate } from './wheel-core.js?v=__VERSION__';

const $ = (id) => document.getElementById(id);
const SAVE_FAILED = 'La modification n\'a pas été enregistrée. Vérifiez la connexion, puis réessayez.';
const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

function show(screenId) {
  for (const id of ['screen-status', 'screen-admin']) $(id).hidden = id !== screenId;
}

export function showFatal(message) {
  $('status-text').textContent = message;
  $('status-text').classList.add('is-error');
  show('screen-status');
}

let toastTimer;
function toast(message, tone = 'info') {
  const el = $('toast');
  el.textContent = message;
  el.dataset.tone = tone;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 4500);
}

/** Confirmation. Résout true si l'action est confirmée. */
function confirmAction({ title, text, ok }) {
  const dialog = $('ask');
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  $('ask-ok').textContent = ok;
  return new Promise((resolve) => {
    dialog.returnValue = 'cancel';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.showModal();
  });
}

export async function startAdmin(store) {
  let user = null;
  let admin = false;
  let raw = null;
  let stopAll = null;
  let filter = '';
  const screen = $('screen-admin');

  const save = async (update) => {
    const ok = await store.apply(update);
    if (!ok) toast(SAVE_FAILED, 'error');
    return ok;
  };

  try {
    await store.start();
  } catch {
    showFatal('Impossible de se connecter au service temps réel. Vérifiez votre connexion, puis rechargez la page.');
    return;
  }

  let everConnected = false;
  store.onConnection((connected) => {
    if (connected) everConnected = true;
    const banner = $('banner');
    banner.hidden = connected || !everConnected;
    banner.textContent = 'Connexion perdue, reconnexion…';
  });

  const account = () => h('p', { class: 'page-intro' },
    'Connecté en tant que ', h('b', {}, user.email || user.displayName || 'compte Google'), '. ',
    h('button', { type: 'button', class: 'btn btn-small btn-quiet', onclick: signOut }, 'Se déconnecter'));

  async function signIn() {
    try {
      await store.signInWithGoogle();
    } catch (error) {
      if (error?.message === 'cancelled') return;
      toast(error?.message === 'popup-blocked'
        ? 'La fenêtre de connexion Google a été bloquée : autorisez les fenêtres pop-up pour ce site, puis réessayez.'
        : 'Connexion Google impossible. Réessayez.', 'error');
    }
  }

  async function signOut() {
    try { await store.signOutAdmin(); } catch { toast('Déconnexion impossible. Réessayez.', 'error'); }
  }

  function teamRow(t) {
    const meta = t.deletedAt === null
      ? `${plural(t.members.length, 'personne', 'personnes')}, créée le ${dateFmt.format(new Date(t.createdAt))}`
      : `${plural(t.members.length, 'personne', 'personnes')}, à la corbeille depuis le ${dateFmt.format(new Date(t.deletedAt))}`;
    const actions = t.deletedAt === null
      ? [
        h('a', { class: 'btn btn-small', href: `./#/team/${t.id}` }, 'Ouvrir'),
        h('button', {
          type: 'button', class: 'btn btn-small',
          onclick: async () => {
            const ok = await confirmAction({
              title: `Mettre « ${t.name} » à la corbeille ?`,
              text: 'L\'équipe ne sera plus accessible par son lien. Elle pourra être restaurée.',
              ok: 'Mettre à la corbeille',
            });
            if (ok && await save(trashTeamUpdate(t.id))) toast(`« ${t.name} » mise à la corbeille.`);
          },
        }, 'Mettre à la corbeille'),
      ]
      : [
        h('button', {
          type: 'button', class: 'btn btn-small',
          onclick: async () => { if (await save(restoreTeamUpdate(t.id))) toast(`« ${t.name} » restaurée.`); },
        }, 'Restaurer'),
        h('button', {
          type: 'button', class: 'btn btn-small btn-danger',
          onclick: async () => {
            const ok = await confirmAction({
              title: `Supprimer « ${t.name} » définitivement ?`,
              text: 'L\'équipe, ses membres et son historique seront effacés. Cette action est irréversible.',
              ok: 'Supprimer définitivement',
            });
            if (ok && await save(purgeTeamUpdate(t))) toast(`« ${t.name} » supprimée définitivement.`);
          },
        }, 'Supprimer définitivement'),
      ];
    return h('li', {},
      h('div', {}, h('span', { class: 'team-name' }, t.name), h('span', { class: 'team-meta' }, meta)),
      h('div', { class: 'row-actions' }, actions));
  }

  function render() {
    if (!user) return;
    show('screen-admin');
    if (user.isAnonymous) {
      screen.dataset.view = '';
      screen.replaceChildren(
        h('h1', { class: 'page-title' }, 'Administration'),
        h('p', { class: 'page-intro' }, 'L\'administration montre toutes les équipes et permet de les supprimer. Elle est réservée aux comptes inscrits comme administrateurs.'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: signIn }, 'Se connecter avec Google'));
      return;
    }
    if (!admin) {
      screen.dataset.view = '';
      const uidField = h('input', { class: 'admin-uid', readonly: true, value: user.uid, 'aria-label': 'Identifiant du compte' });
      screen.replaceChildren(
        h('h1', { class: 'page-title' }, 'Ce compte n\'est pas encore administrateur'),
        account(),
        h('p', {}, 'Identifiant du compte :'),
        h('div', { class: 'add-form' }, uidField,
          h('button', {
            type: 'button', class: 'btn',
            onclick: async () => {
              try { await navigator.clipboard.writeText(user.uid); toast('Identifiant copié.'); } catch { uidField.select(); }
            },
          }, 'Copier')),
        h('ol', {},
          h('li', {}, 'Ouvrez la console Firebase du projet wheel-of-chance-vleroy, puis Realtime Database → Données.'),
          h('li', {}, 'Sous wheelOfChance, ajoutez l\'enfant admins, puis sous admins l\'enfant ', h('code', {}, user.uid), ' avec la valeur true.'),
          h('li', {}, 'Rechargez cette page.')));
      return;
    }
    // En-tête et champ de filtre construits une fois : la saisie n'est pas interrompue par les mises à jour.
    if (screen.dataset.view !== `admin:${user.uid}`) {
      screen.dataset.view = `admin:${user.uid}`;
      screen.replaceChildren(
        h('h1', { class: 'page-title' }, 'Administration'),
        account(),
        h('div', { class: 'add-form' }, h('input', {
          type: 'search', placeholder: 'Filtrer par nom', autocomplete: 'off', 'aria-label': 'Filtrer les équipes par nom',
          oninput: (event) => { filter = event.target.value; renderLists(); },
        })),
        h('div', { id: 'admin-lists' }));
    }
    renderLists();
  }

  function renderLists() {
    const container = $('admin-lists');
    if (!container) return;
    if (!raw) {
      container.replaceChildren(h('p', { class: 'status-text' }, 'Chargement des équipes…'));
      return;
    }
    const { active, trash } = buildTeamsView(raw);
    const needle = filter.trim().toLocaleLowerCase('fr-FR');
    const match = (t) => !needle || t.name.toLocaleLowerCase('fr-FR').includes(needle);
    const list = (teams, empty) => (teams.length
      ? h('ul', { class: 'trash-list' }, teams.map(teamRow))
      : h('p', { class: 'empty' }, needle ? 'Aucune équipe ne correspond.' : empty));
    container.replaceChildren(
      h('h2', { class: 'section-title' }, 'Équipes ', h('span', { class: 'count' }, String(active.length))),
      list(active.filter(match), 'Aucune équipe.'),
      h('h2', { class: 'section-title' }, 'Corbeille ', h('span', { class: 'count' }, String(trash.length))),
      list(trash.filter(match), 'La corbeille est vide.'));
  }

  store.onUser(async (next) => {
    user = next;
    admin = false;
    raw = null;
    if (stopAll) { stopAll(); stopAll = null; }
    if (!user) return;
    if (!user.isAnonymous) {
      admin = await store.isAdmin(user.uid);
      if (admin) {
        stopAll = store.onAll((value) => { raw = value; render(); },
          () => showFatal('Lecture refusée par la base : vérifiez que ce compte est bien inscrit dans admins et que les règles sont publiées.'));
      }
    }
    render();
  });
}
