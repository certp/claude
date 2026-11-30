import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initializeTheme } from './core/theme-preference';
import { router } from './router';

import '../styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');

initializeTheme();

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
