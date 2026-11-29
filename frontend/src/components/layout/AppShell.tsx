import * as React from 'react';
import { motion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import { CommandPalette } from '@/components/ui/command';
import { useUiStore } from '@/stores/uiStore';
import { ErrorBoundary } from './ErrorBoundary';
import { Header } from './Header';
import { LoadingPage } from './LoadingPage';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const location = useLocation();
  const commandPaletteOpen = useUiStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  return (
    <div className="flex min-h-screen bg-background text-ink">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-[1600px]">
            <ErrorBoundary>
              <React.Suspense fallback={<LoadingPage />}>
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  <Outlet />
                </motion.div>
              </React.Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>

      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
    </div>
  );
}
