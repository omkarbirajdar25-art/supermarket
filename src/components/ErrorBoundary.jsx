import React from "react";

export class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Keep error details out of the UI; a production logger can be added here later.
    this.error = error;
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="not-found-page" role="alert">
          <div className="not-found-card">
            <span className="not-found-code">OOPS</span>
            <h1>We couldn’t load this page.</h1>
            <p>Try again or return to the SuperMart welcome page.</p>
            <div className="not-found-actions">
              <button className="primary-cta" onClick={() => window.location.reload()}>Try again <span aria-hidden="true">↻</span></button>
              <button className="secondary-cta" onClick={() => { window.location.assign("/"); }}>Go to homepage <span aria-hidden="true">→</span></button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
