'use client';

import dynamic from 'next/dynamic';

const GameViewport = dynamic(
  () =>
    import('@/components/canvas/GameViewport').then((mod) => mod.GameViewport),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-orange-500" />
          <p className="text-sm font-medium tracking-wide text-slate-400">
            Initializing Solara Bay&hellip;
          </p>
        </div>
      </div>
    ),
  },
);

export default function HomePage() {
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <GameViewport />
    </main>
  );
}
