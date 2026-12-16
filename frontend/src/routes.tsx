import { createBrowserRouter } from 'react-router'
import { AppLayout } from './layout/AppLayout.tsx'
import { InboxPage } from './pages/InboxPage.tsx'
import { ItemDetailPage } from './pages/ItemDetailPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { SearchPage } from './pages/SearchPage.tsx'

export const routes = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <InboxPage /> },
      { path: 'items/:id', element: <ItemDetailPage /> },
      { path: 'search', element: <SearchPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
