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
    <div className="flex min-h-screen w-full min-w-0 max-w-full bg-[#F5F7FC] text-ink">
      <Sidebar />

      <div className="flex w-0 min-w-0 flex-1 flex-col">
        <Header />

        <main className="flex-1 min-w-0 max-w-full overflow-x-auto px-3 py-4 sm:px-5 xl:px-8">
          <div className="mx-auto w-full min-w-0 max-w-[1600px]">
            <ErrorBoundary key={location.pathname}>
              <React.Suspense fallback={<LoadingPage />}>
                <motion.div
                  key={location.pathname}
                  className="min-w-0 max-w-full"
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

        <footer className="no-print border-t border-border-subtle/50 px-4 py-2 sm:px-6 xl:px-8 flex justify-end items-center">
          <p className="text-[10px] text-ink-subtle">
            Powered by <span className="font-medium text-ink-muted">Bharat Expert Gen Technologies Pvt. Ltd.</span>
          </p>
        </footer>
      </div>

      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
    </div>
  );
}
