import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, request } from "@/lib/api";
import { signOut } from "@/lib/session";
import type { Me } from "@/lib/types";
import { SignInFrame } from "@/pages/sign-in";

/** U6: someone signing in for the first time gives their name before they see anything else. */
export function YourNamePage() {
  const client = useQueryClient();
  const id = useId();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    if (name.trim() === "") {
      setProblem("Enter your name.");
      return;
    }
    sending.current = true;
    setSaving(true);
    try {
      // If it was given in another tab first, that one stays, and comes back here.
      client.setQueryData(["me"], await request<Me>("POST", "me", { name }));
    } catch (error) {
      setProblem(error instanceof ApiError ? (error.fields.name ?? error.message) : String(error));
      sending.current = false;
      setSaving(false);
    }
  }

  return (
    <SignInFrame title="Your name">
      <div className="grid gap-1">
        <h1 className="text-xl">What's your name?</h1>
        <p className="text-quiet">Your team will see it on what you add.</p>
      </div>
      <form noValidate onSubmit={(event) => void save(event)} className="grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor={id} className="text-[14px] font-medium">
            Your name
          </label>
          <Input
            id={id}
            autoComplete="name"
            value={name}
            aria-invalid={problem !== null}
            aria-describedby={problem ? `${id}-problem` : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {problem && (
            <p id={`${id}-problem`} className="text-sm text-alert">
              {problem}
            </p>
          )}
        </div>
        <Button type="submit" variant="main" disabled={saving} className="w-full">
          Continue
        </Button>
      </form>
      <Button variant="ghost" className="justify-self-center" onClick={() => void signOut()}>
        Sign out
      </Button>
    </SignInFrame>
  );
}
