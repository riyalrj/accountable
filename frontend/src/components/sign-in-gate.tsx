import { type QueryClient, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { RotateCwIcon } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Waking } from "@/components/waking";
import { APP_SETTINGS, useAppSettings } from "@/lib/app-settings";
import { useMe } from "@/lib/queries";
import { subscribe, useSignedIn } from "@/lib/session";
import { SignInFrame, SignInPage } from "@/pages/sign-in";
import { YourNamePage } from "@/pages/your-name";

/**
 * Shows the sign-in screen, then the name screen, then the app (U1, U6). It's outside the router,
 * so the address never changes, and the one that was opened shows once someone has signed in.
 */
export function SignInGate({ children }: { children: ReactNode }) {
  const settings = useAppSettings();
  const userId = useSignedIn();
  useForgetOnSignOut(useQueryClient());

  let screen: ReactNode;
  if (settings.data === undefined || userId === undefined) {
    screen = <Waiting query={settings} />;
  } else if (userId === null) {
    screen = <SignInPage settings={settings.data} />;
  } else {
    // A new person starts afresh, with nothing that was loaded for the last one.
    screen = <Named key={userId}>{children}</Named>;
  }
  return (
    <>
      {screen}
      <Waking />
    </>
  );
}

/** U8: nothing loaded for one person stays for the next, and any message closes. */
function useForgetOnSignOut(client: QueryClient) {
  useEffect(
    () =>
      // This runs as soon as the person changes, before anything is drawn for the next one.
      subscribe(() => {
        client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== APP_SETTINGS });
        toast.dismiss();
      }),
    [client],
  );
}

function Named({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.data === undefined) return <Waiting query={me} />;
  return me.data.name === null ? <YourNamePage /> : children;
}

/** Loading, or what went wrong, before the app can be shown */
function Waiting({ query }: { query: UseQueryResult<unknown> }) {
  if (!query.isError) {
    return (
      <p role="status" className="animate-late p-9 text-center text-quiet">
        Loading
      </p>
    );
  }
  return (
    <SignInFrame title="Not loaded">
      <div role="alert" className="grid gap-1">
        <h1 className="text-xl">Accountable couldn't be loaded</h1>
        <p className="text-quiet">{query.error?.message}</p>
      </div>
      <Button
        variant="soft"
        className="justify-self-start"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        <RotateCwIcon />
        Try again
      </Button>
    </SignInFrame>
  );
}
