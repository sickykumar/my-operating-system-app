import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

function ErrorPage({ error }) {
  const message = error?.message || String(error || 'Unknown application error');
  const details = error?.stack || message;

  return (
    <main
      role="alert"
      className="relative flex min-h-screen items-center justify-center overflow-auto px-4 py-8"
      style={{
        backgroundColor: 'var(--os-bg-void)',
        backgroundImage: 'var(--os-bg-gradient)',
        color: 'var(--os-text-primary)',
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-32 left-1/4 h-80 w-80 rounded-full blur-[110px]"
          style={{ backgroundColor: 'var(--os-glow-1)' }}
        />
        <div
          className="absolute -bottom-36 right-1/4 h-80 w-80 rounded-full blur-[110px]"
          style={{ backgroundColor: 'var(--os-glow-2)' }}
        />
      </div>

      <section className="relative z-10 w-full max-w-xl glass-card rounded-3xl p-6 sm:p-8 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-300/20 bg-rose-500/10">
          <AlertTriangle className="h-7 w-7 text-rose-300" />
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-200/80">
          Application error
        </p>
        <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold text-white">
          Something went wrong
        </h1>
        <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm text-slate-400">
          The application hit an unexpected error. Reload to restore the workspace.
        </p>

        <div className="mt-5 rounded-xl border border-rose-300/10 bg-black/20 p-3 text-left">
          <p className="break-words font-mono text-xs text-rose-100">{message}</p>
          <details className="mt-3 text-left">
            <summary className="cursor-pointer text-[10px] text-slate-400 hover:text-slate-200">
              Technical details
            </summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-slate-500">
              {details}
            </pre>
          </details>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors"
          style={{
            background: 'linear-gradient(120deg, var(--os-accent-1), var(--os-accent-2))',
            boxShadow: '0 8px 22px -8px var(--os-glow-1)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reload application
        </button>
      </section>
    </main>
  );
}

export class AppErrorBoundary extends React.Component {
  state = { error: null };

  componentDidMount() {
    window.addEventListener('error', this.handleWindowError);
    window.addEventListener('unhandledrejection', this.handleUnhandledRejection);
  }

  componentWillUnmount() {
    window.removeEventListener('error', this.handleWindowError);
    window.removeEventListener('unhandledrejection', this.handleUnhandledRejection);
  }

  componentDidCatch(error, errorInfo) {
    console.error('Unhandled application render error:', error, errorInfo);
  }

  handleWindowError = (event) => {
    if (event.error) this.captureError(event.error);
  };

  handleUnhandledRejection = (event) => {
    const reason = event.reason;
    this.captureError(reason instanceof Error ? reason : new Error(String(reason)));
  };

  captureError(error) {
    console.error('Unhandled application error:', error);
    this.setState({ error });
  }

  render() {
    if (this.state.error) return <ErrorPage error={this.state.error} />;
    return this.props.children;
  }
}
