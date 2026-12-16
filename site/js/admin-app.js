// Point d'entrée de l'administration : branche la page sur Firebase.
import { firebaseConfig } from './firebase-config.js?v=__VERSION__';
import { startAdmin, showFatal } from './admin.js?v=__VERSION__';

if (!firebaseConfig) {
  showFatal('Configuration Firebase manquante : renseignez site/js/firebase-config.js.');
} else {
  import('./wheel-store.js?v=__VERSION__')
    .then(({ createWheelStore }) => startAdmin(createWheelStore(firebaseConfig)))
    .catch(() => showFatal('Service temps réel injoignable : vérifiez votre réseau (le VPN de l\'entreprise peut le bloquer) ou ouvrez l\'outil depuis votre téléphone, puis rechargez la page.'));
}
