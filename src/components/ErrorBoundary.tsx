import { Component } from 'react';
import type { ReactNode } from 'react';

/** Une erreur imprévue affiche un message et une issue, pas une page blanche. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="notice">
        <h1>Quelque chose s’est mal passé</h1>
        <p>Votre progression est enregistrée. Rechargez la page pour continuer.</p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>Recharger</button>
      </div>
    );
  }
}
