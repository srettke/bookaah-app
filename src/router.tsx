import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  // Data a screen showed in the last 20 seconds is shown again straight away without asking the
  // database; screens that need fresher data (messages, unread counts) set their own refetch.
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000 } } });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // A screen's code starts loading when a tab is touched, before the tap finishes.
    defaultPreload: "intent",
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
