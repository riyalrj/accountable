import { type FormEvent, type ReactNode, useRef, useState } from "react";

import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AppSettings, Teammate } from "@/lib/app-settings";
import { initials } from "@/lib/format";
import { chooseTeammate, signInWithPassword } from "@/lib/session";

/** One panel in the middle of the page, with "Accountable" above it, and no top bar. */
export function SignInFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen content-center justify-items-center gap-6 px-6 py-12">
      <PageTitle>{title}</PageTitle>
      <p className="text-[23px] font-semibold tracking-[-0.025em]">Accountable</p>
      <section className="grid w-full max-w-[400px] gap-5 rounded-panel bg-panel px-8 py-8">
        {children}
      </section>
    </main>
  );
}

/** The sign-in screen: the teammates on the local app, and an email and password on the shared one. */
export function SignInPage({ settings }: { settings: AppSettings }) {
  return settings.teammates ? (
    <ChooseTeammate teammates={settings.teammates} />
  ) : (
    <EmailAndPassword />
  );
}

/** U9: choosing a teammate signs in as them, with no password. */
function ChooseTeammate({ teammates }: { teammates: Teammate[] }) {
  return (
    <SignInFrame title="Sign in">
      <h1 className="text-xl">Choose a teammate</h1>
      <ul className="-mx-3 grid gap-1">
        {teammates.map(({ user_id, name }) => (
          <li key={user_id}>
            <button
              type="button"
              onClick={() => chooseTeammate(user_id)}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left font-medium transition-colors hover:bg-page"
            >
              <Initials name={name} />
              {name ?? "New teammate"}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[14px] text-quiet">
        This is the local app, with its own data. No password needed.
      </p>
    </SignInFrame>
  );
}

function Initials({ name }: { name: string | null }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-page text-[14px] font-semibold"
    >
      {name ? initials(name) : "?"}
    </span>
  );
}

/** U2 to U4: the email and password go straight to Supabase. */
function EmailAndPassword() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const sending = useRef(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    if (email.trim() === "" || password === "") {
      setProblem("Enter your email and password.");
      return;
    }
    sending.current = true;
    setSigningIn(true);
    const wrong = await signInWithPassword(email, password);
    sending.current = false;
    setSigningIn(false);
    setProblem(wrong);
    // The email stays, so only the password needs typing again.
    if (wrong) setPassword("");
  }

  return (
    <SignInFrame title="Sign in">
      <h1 className="sr-only">Sign in</h1>
      <form noValidate onSubmit={(event) => void signIn(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-[14px] font-medium">
          Email
          <Input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="text-base font-normal"
          />
        </label>
        <label className="grid gap-1.5 text-[14px] font-medium">
          Password
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="text-base font-normal"
          />
        </label>
        {problem && (
          <p role="alert" className="text-sm text-alert">
            {problem}
          </p>
        )}
        <Button type="submit" variant="main" disabled={signingIn} className="mt-1 w-full">
          Sign in
        </Button>
      </form>
      <p className="text-[14px] text-quiet">
        No account, or forgotten your password? Ask whoever looks after Accountable for your team.
      </p>
    </SignInFrame>
  );
}
