import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { SkeletonTheme } from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './styles/global.css';
import { AuthProvider } from './app/providers/AuthProvider';
import { AppRoutes } from './app/routes/AppRoutes';
import { GlassOptics } from './shared/components/GlassOptics';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SkeletonTheme baseColor="#e4e9df" highlightColor="#f7f9f3">
        <AuthProvider>
          <GlassOptics />
          <AppRoutes />
        </AuthProvider>
      </SkeletonTheme>
    </BrowserRouter>
  </StrictMode>
);
