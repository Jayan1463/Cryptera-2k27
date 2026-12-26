import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const SuPortal = lazy(() => import('./portal/SuPortal'));
const AdminPortal = lazy(() => import('./portal/AdminPortal'));

const pathname = window.location.pathname;
const content =
  pathname.startsWith('/su') ? (
    <Suspense fallback={<main className="min-h-screen bg-slate-950 text-slate-300 p-6">Loading...</main>}>
      <SuPortal />
    </Suspense>
  ) : pathname.startsWith('/admin') ? (
    <Suspense fallback={<main className="min-h-screen bg-slate-950 text-slate-300 p-6">Loading...</main>}>
      <AdminPortal />
    </Suspense>
  ) : (
    <App />
  );

createRoot(document.getElementById('root')!).render(content);
