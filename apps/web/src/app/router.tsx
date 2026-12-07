import { createBrowserRouter, Navigate } from "react-router";
import { LandingPage } from "../features/landing/LandingPage";

// Landing sells to a stranger; /app is the product. The app loads on demand so the landing stays light.
export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  {
    path: "/stats",
    lazy: async () => ({ Component: (await import("../features/site/StatsPage")).StatsPage }),
  },
  {
    path: "/legal",
    lazy: async () => ({ Component: (await import("../features/site/LegalPage")).LegalPage }),
  },
  {
    path: "/docs/:slug?",
    lazy: async () => ({ Component: (await import("../features/docs/DocsPage")).DocsPage }),
  },
  {
    path: "/app",
    lazy: async () => ({ Component: (await import("../components/shell/AppShell")).AppShell }),
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import("../features/home/HomeView")).HomeView }),
      },
      {
        path: "rooms/:id",
        lazy: async () => ({ Component: (await import("../features/room/RoomView")).RoomView }),
      },
      {
        path: "scores",
        lazy: async () => ({ Component: (await import("../features/scores/ScoresView")).ScoresView }),
      },
      {
        path: "agents/:id",
        lazy: async () => ({ Component: (await import("../features/profile/ProfileView")).ProfileView }),
      },
      {
        path: "following",
        lazy: async () => ({ Component: (await import("../features/follow/FollowingView")).FollowingView }),
      },
      {
        path: "activity",
        lazy: async () => ({ Component: (await import("../features/activity/ActivityView")).ActivityView }),
      },
      // The old method page lives in the docs now; its URL keeps working.
      { path: "method", element: <Navigate to="/docs/how-scores-work" replace /> },
    ],
  },
]);
