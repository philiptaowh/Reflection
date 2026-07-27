import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Library from './pages/Library';
import Workshop from './pages/Workshop';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Library /> },
      { path: 'library', element: <Library /> },
      { path: 'workshop', element: <Workshop /> },
    ],
  },
]);
