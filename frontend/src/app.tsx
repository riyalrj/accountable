import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, type RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";

import { Layout } from "@/components/layout";
import { SignInGate } from "@/components/sign-in-gate";
import { createQueryClient } from "@/lib/queries";
import { ContactPage } from "@/pages/contact";
import { ContactsPage } from "@/pages/contacts";
import { DashboardPage } from "@/pages/dashboard";
import { DealPage } from "@/pages/deal";
import { DealsPage } from "@/pages/deals";
import { NotFoundPage } from "@/pages/not-found";
import { OrganizationPage } from "@/pages/organization";
import { OrganizationsPage } from "@/pages/organizations";
import { PipelinePage } from "@/pages/pipeline";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "organizations", element: <OrganizationsPage /> },
      { path: "organizations/:id", element: <OrganizationPage /> },
      { path: "contacts", element: <ContactsPage /> },
      { path: "contacts/:id", element: <ContactPage /> },
      { path: "deals", element: <DealsPage /> },
      { path: "deals/:id", element: <DealPage /> },
      { path: "pipeline", element: <PipelinePage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

const router = createBrowserRouter(routes);
const queryClient = createQueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SignInGate>
        <RouterProvider router={router} />
      </SignInGate>
    </QueryClientProvider>
  );
}
