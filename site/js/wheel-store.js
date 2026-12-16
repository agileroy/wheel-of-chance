// Seul module qui parle à Firebase : connexion, lecture temps réel et écritures.
// Les règles de sécurité (database.rules.json, branche `wheelOfChance`) appliquent
// les mêmes contraintes côté base : une équipe ne se lit que par son identifiant
// (son lien), un nom ne se cherche que mot pour mot, et seule l'administration
// peut lister toutes les équipes.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {
  getAuth, signInAnonymously, onAuthStateChanged,
  GoogleAuthProvider, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import { getDatabase, ref, onValue, get, update } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js';

const ROOT = 'wheelOfChance';

export function createWheelStore(firebaseConfig) {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);
  const at = (path) => ref(db, path ? `${ROOT}/${path}` : ROOT);

  /**
   * Connexion : reprend la session du navigateur (anonyme, ou Google pour l'administration),
   * sinon connexion anonyme. L'identifiant est conservé par le navigateur.
   */
  function start() {
    return new Promise((resolve, reject) => {
      const stop = onAuthStateChanged(auth, (user) => {
        if (user) {
          stop();
          resolve(user.uid);
        } else {
          signInAnonymously(auth).catch(reject);
        }
      }, reject);
    });
  }

  /** Abonnement à une équipe ; `callback(rawTeam | null)` à chaque changement, d'où qu'il vienne. */
  function onTeam(teamId, callback, onError) {
    return onValue(at(`teams/${teamId}`), (snapshot) => callback(snapshot.val()), onError);
  }

  /** Lecture ponctuelle d'une équipe (null si elle n'existe pas). */
  function getTeam(teamId) {
    return get(at(`teams/${teamId}`)).then((snapshot) => snapshot.val());
  }

  /** Identifiant de l'équipe réservée sous cette clé de nom, ou null. */
  function lookupName(key) {
    return get(at(`teamNames/${key}`)).then((snapshot) => (typeof snapshot.val() === 'string' ? snapshot.val() : null));
  }

  /** Abonnement à l'état de la connexion temps réel. */
  function onConnection(callback) {
    return onValue(ref(db, '.info/connected'), (snapshot) => callback(snapshot.val() === true));
  }

  /**
   * Applique une mise à jour multi-chemins (décrite par wheel-core.js) en une
   * seule écriture atomique. Renvoie true si la base l'a acceptée.
   */
  function apply(changes) {
    return update(at(''), changes).then(() => true, () => false);
  }

  // ------------------------------------------------------------ Administration

  /** `callback(user | null)` à chaque changement de compte. */
  function onUser(callback) {
    return onAuthStateChanged(auth, callback);
  }

  /**
   * Connexion Google dans une fenêtre pop-up. Pas de repli par redirection : le site (github.io)
   * et le domaine de connexion de Firebase (firebaseapp.com) diffèrent, et les navigateurs actuels
   * perdent alors le résultat de la redirection sans erreur. Lève `popup-blocked` si la fenêtre
   * est bloquée, `cancelled` si la personne la ferme.
   */
  async function signInWithGoogle() {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') throw new Error('popup-blocked');
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') throw new Error('cancelled');
      throw error;
    }
  }

  /** Déconnexion du compte Google, puis retour à une connexion anonyme. */
  async function signOutAdmin() {
    await signOut(auth);
    await signInAnonymously(auth);
  }

  /** Le compte connecté est-il inscrit (valeur true) dans `wheelOfChance/admins` ? */
  function isAdmin(uid) {
    return get(at(`admins/${uid}`)).then((snapshot) => snapshot.val() === true, () => false);
  }

  /** Abonnement à toute la roue (réservé à l'administration par les règles). */
  function onAll(callback, onError) {
    return onValue(at(''), (snapshot) => callback(snapshot.val() ?? {}), onError);
  }

  return {
    start, onTeam, getTeam, lookupName, onConnection, apply,
    onUser, signInWithGoogle, signOutAdmin, isAdmin, onAll,
  };
}
