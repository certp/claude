import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { router } from './router';
import { VersionNotice } from './ui/VersionNotice';

import '../styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');

const previewPr = import.meta.env.VITE_PREVIEW_PR;

createRoot(root).render(
  <StrictMode>
    {previewPr && (
      <div
        className="bg-warn-soft py-1 text-center text-xs font-medium text-warn"
        role="status"
      >
        Preview · PR #{previewPr}
      </div>
    )}
    <VersionNotice />
    <RouterProvider router={router} />
  </StrictMode>,
);
