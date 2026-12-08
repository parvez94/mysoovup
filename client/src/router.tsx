import { createBrowserRouter } from 'react-router';
import { lazy, Suspense, type ReactNode } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { RequireRole } from '@/components/RequireRole';
import { HomePage } from '@/pages/Home';
import { LoginPage } from '@/pages/auth/Login';
import { RegisterPage } from '@/pages/auth/Register';
import { NotFoundPage, PlaceholderPage } from '@/pages/Placeholder';
import { SearchPage } from '@/pages/Search';
import { ArtistPage } from '@/pages/Artist';
import { GenrePage } from '@/pages/Genre';
import { LibraryPage, LikedSongsPage } from '@/pages/Library';
import { PlaylistPage } from '@/pages/Playlist';
import { TrackPage } from '@/pages/TrackPage';

// The artist studio is loaded only when an artist opens it, keeping the listener app small.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, key: K) => lazy(() => load().then((m) => ({ default: m[key] })));
const StudioLayout = named(() => import('@/pages/studio/StudioLayout'), 'StudioLayout');
const StudioOverviewPage = named(() => import('@/pages/studio/StudioOverview'), 'StudioOverviewPage');
const StudioTracksPage = named(() => import('@/pages/studio/StudioTracks'), 'StudioTracksPage');
const StudioUploadPage = named(() => import('@/pages/studio/StudioUpload'), 'StudioUploadPage');
const StudioTrackEditPage = named(() => import('@/pages/studio/StudioTrackEdit'), 'StudioTrackEditPage');
const StudioProfilePage = named(() => import('@/pages/studio/StudioProfile'), 'StudioProfilePage');
const AdminLayout = named(() => import('@/pages/admin/AdminLayout'), 'AdminLayout');
const AdminOverviewPage = named(() => import('@/pages/admin/AdminOverview'), 'AdminOverviewPage');
const AdminArtistsPage = named(() => import('@/pages/admin/AdminArtists'), 'AdminArtistsPage');
const AdminTracksPage = named(() => import('@/pages/admin/AdminTracks'), 'AdminTracksPage');
const AdminUsersPage = named(() => import('@/pages/admin/AdminUsers'), 'AdminUsersPage');
const AdminHomePage = named(() => import('@/pages/admin/AdminHome'), 'AdminHomePage');
const AdminGenresPage = named(() => import('@/pages/admin/AdminGenres'), 'AdminGenresPage');
const AdminPlaylistsPage = named(() => import('@/pages/admin/AdminPlaylists'), 'AdminPlaylistsPage');

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="mt-2 h-64 animate-pulse rounded-xl bg-velvet" />}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'artist/:slug', element: <ArtistPage /> },
      { path: 'genre/:slug', element: <GenrePage /> },
      { path: 'playlist/:id', element: <PlaylistPage /> },
      { path: 'track/:id', element: <TrackPage /> },
      {
        path: 'library',
        element: (
          <RequireRole>
            <LibraryPage />
          </RequireRole>
        ),
      },
      {
        path: 'library/liked',
        element: (
          <RequireRole>
            <LikedSongsPage />
          </RequireRole>
        ),
      },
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
            <Lazy><StudioLayout /></Lazy>
          </RequireRole>
        ),
        children: [
          { index: true, element: <Lazy><StudioOverviewPage /></Lazy> },
          { path: 'tracks', element: <Lazy><StudioTracksPage /></Lazy> },
          { path: 'tracks/:id', element: <Lazy><StudioTrackEditPage /></Lazy> },
          { path: 'upload', element: <Lazy><StudioUploadPage /></Lazy> },
          { path: 'profile', element: <Lazy><StudioProfilePage /></Lazy> },
        ],
      },
      {
        path: 'admin',
        element: (
          <RequireRole roles={['admin']}>
            <Lazy>
              <AdminLayout />
            </Lazy>
          </RequireRole>
        ),
        children: [
          { index: true, element: <Lazy><AdminOverviewPage /></Lazy> },
          { path: 'artists', element: <Lazy><AdminArtistsPage /></Lazy> },
          { path: 'tracks', element: <Lazy><AdminTracksPage /></Lazy> },
          { path: 'users', element: <Lazy><AdminUsersPage /></Lazy> },
          { path: 'home', element: <Lazy><AdminHomePage /></Lazy> },
          { path: 'genres', element: <Lazy><AdminGenresPage /></Lazy> },
          { path: 'playlists', element: <Lazy><AdminPlaylistsPage /></Lazy> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
