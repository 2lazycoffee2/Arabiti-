/* ──────────────────────────────────────────────────────────────────────────
   Mise à jour de l'application.

   Le site fonctionne hors ligne : le navigateur affiche sa copie, et va
   chercher la nouvelle version en arrière-plan. Sans rien faire de plus, elle
   n'apparaît qu'au chargement suivant, et l'élève croit que rien n'a changé.

   On recharge donc la page dès que la nouvelle version est prête, mais jamais
   sous les doigts de quelqu'un : ni pendant une série (`data-session`) ou un
   examen (`data-focus`), ni quand un champ est en cours de saisie. On attend alors qu'il change de page
   ou qu'il quitte l'onglet.
────────────────────────────────────────────────────────────────────────── */

const CHECK_EVERY = 60 * 60 * 1000;

let ready = false;
let touched = false;

/** Quelque chose serait-il perdu en rechargeant maintenant ? */
const isBusy = () => {
  const { activeElement: el, body } = document;
  return Boolean(
    body.dataset.focus
    || document.querySelector('dialog[open], [data-session]')
    || (el instanceof HTMLInputElement && el.value)
    || el instanceof HTMLTextAreaElement,
  );
};

const reloadIfFree = () => {
  if (ready && !isBusy()) window.location.reload();
};

export function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // À la toute première visite, la page est déjà à jour : rien à recharger.
  const wasControlled = Boolean(serviceWorker.controller);

  for (const event of ['pointerdown', 'keydown'] as const) {
    window.addEventListener(event, () => { touched = true; }, { once: true, passive: true });
  }
  serviceWorker.addEventListener('controllerchange', () => {
    if (!wasControlled) return;
    ready = true;
    // Personne n'a encore rien touché : le changement passe inaperçu.
    if (!touched || document.hidden) reloadIfFree();
  });
  // L'écran quitté a le temps de se fermer avant qu'on regarde s'il est libre.
  window.addEventListener('hashchange', () => window.setTimeout(reloadIfFree, 50));
  document.addEventListener('visibilitychange', () => { if (document.hidden) reloadIfFree(); });

  window.addEventListener('load', () => {
    void serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then((registration) => {
        // Installée sur un téléphone, l'application reste ouverte des jours.
        const check = () => { if (navigator.onLine) registration.update().catch(() => undefined); };
        window.setInterval(check, CHECK_EVERY);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      })
      .catch(() => undefined);
  });
}
