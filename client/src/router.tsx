import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { RequireRole } from '@/components/RequireRole';
import { HomePage } from '@/pages/Home';
import { LoginPage } from '@/pages/auth/Login';
import { RegisterPage } from '@/pages/auth/Register';
import { NotFoundPage, PlaceholderPage } from '@/pages/Placeholder';
import { StudioLayout } from '@/pages/studio/StudioLayout';
import { StudioOverviewPage } from '@/pages/studio/StudioOverview';
import { StudioTracksPage } from '@/pages/studio/StudioTracks';
import { StudioUploadPage } from '@/pages/studio/StudioUpload';
import { StudioTrackEditPage } from '@/pages/studio/StudioTrackEdit';
import { StudioProfilePage } from '@/pages/studio/StudioProfile';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'search', element: <PlaceholderPage title="Search" description="Find songs, artists, albums and playlists." /> },
      {
        path: 'library/*',
        element: (
          <RequireRole>
            <PlaceholderPage title="Your library" description="Your liked songs, playlists and followed artists will live here." />
          </RequireRole>
        ),
      },
      { path: 'genre/:slug', element: <PlaceholderPage title="Genre" description="Songs and artists in this genre." /> },
      {
        path: 'account',
        element: (
          <RequireRole>
            <PlaceholderPage title="Account" description="Edit your profile, email and password." />
          </RequireRole>
        ),
      },
      {
        path: 'studio',
        element: (
          <RequireRole roles={['artist']}>
            <StudioLayout />
          </RequireRole>
        ),
        children: [
          { index: true, element: <StudioOverviewPage /> },
          { path: 'tracks', element: <StudioTracksPage /> },
          { path: 'tracks/:id', element: <StudioTrackEditPage /> },
          { path: 'upload', element: <StudioUploadPage /> },
          { path: 'profile', element: <StudioProfilePage /> },
        ],
      },
      {
        path: 'admin/*',
        element: (
          <RequireRole roles={['admin']}>
            <PlaceholderPage title="Admin" description="Approve artists and tracks, curate the home page and manage partner apps." />
          </RequireRole>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
