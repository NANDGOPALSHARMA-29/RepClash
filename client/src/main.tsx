import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
      <Toaster
        theme="dark"
        position="top-center"
        duration={2500}
        toastOptions={{
          style: {
            background: 'var(--color-surface-raised)',
            color: 'var(--color-ink)',
            border: '1px solid var(--color-line-strong)',
          },
        }}
      />
    </MotionConfig>
  </StrictMode>,
);
