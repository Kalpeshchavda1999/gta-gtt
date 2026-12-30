'use client';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorBoundary({ error, reset }: ErrorPageProps) {
  return (
    <main
      role="alert"
      className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6 text-slate-100"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700/60 bg-slate-900/90 p-6 shadow-2xl backdrop-blur-md">
        <h1 className="text-lg font-semibold tracking-tight text-orange-400">
          Solara Bay failed to start
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          An unexpected error occurred while initializing the client viewport or
          physics engine.
        </p>
        {error.message ? (
          <pre className="mt-3 max-h-32 overflow-auto rounded-md border border-slate-800 bg-slate-950/80 p-3 text-xs text-red-300">
            {error.message}
          </pre>
        ) : null}
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          Retry
        </button>
      </div>
    </main>
  );
}
