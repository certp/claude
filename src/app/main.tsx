import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { VersionNotice } from '#/ui/VersionNotice.tsx';

import { router } from './router';

import '../../styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');

createRoot(root).render(
  <StrictMode>
    <VersionNotice />
    <RouterProvider router={router} />
  </StrictMode>,
);
