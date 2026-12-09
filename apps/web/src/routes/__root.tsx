import { Toaster } from "@sip-and-speak/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import { isPublicSitePath } from "@/public-site";
import { ThemeProvider } from "@/shared/theme/theme-provider";
import type { trpc } from "@/shared/trpc";

import "../index.css";

export interface RouterAppContext {
  queryClient: QueryClient;
  trpc: typeof trpc;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  component: RootComponent,
  head: () => ({
    meta: [
      {
        title: "Sip & Speak — practise a language over coffee in Eindhoven",
      },
      {
        name: "description",
        content:
          "Sip & Speak pairs you with a local in Eindhoven who speaks the language you’re learning — and is learning yours. Meet in person, over a drink.",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
      },
    ],
  }),
});

// Public pages always render in the warm light theme; the admin console and
// sign-in follow the theme the admin picked.
function RootComponent() {
  const isPublic = useRouterState({
    select: (state) => isPublicSitePath(state.location.pathname),
  });

  return (
    <>
      <HeadContent />
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        disableTransitionOnChange
        forcedTheme={isPublic ? "light" : undefined}
        storageKey="vite-ui-theme"
      >
        {/* Public pages bring their own branded shell; /admin its console. */}
        <Outlet />
        <Toaster richColors />
      </ThemeProvider>
      <TanStackRouterDevtools position="bottom-left" />
      <ReactQueryDevtools buttonPosition="bottom-right" position="bottom" />
    </>
  );
}
