import { LogOutIcon } from "lucide-react";
import { useRef } from "react";

import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { initials } from "@/lib/format";
import { useMe } from "@/lib/queries";
import { signOut } from "@/lib/session";
import { chooseTheme, type Theme, THEMES, useTheme } from "@/lib/theme";

/** The button with your initials at the end of the top bar, and its menu (U7, G7). */
export function UserMenu() {
  // The app only shows once the signed-in person has a name, so it's already loaded.
  const name = useMe().data?.name ?? "";
  const theme = useTheme();
  const opener = useRef<HTMLButtonElement>(null);
  const clickedElsewhere = useRef(false);
  const shown = initials(name);
  return (
    <Menu>
      <MenuTrigger
        ref={opener}
        // It starts with what the button shows, so someone using speech can say what they see.
        aria-label={`${shown}, menu for ${name}`}
        title={`Menu for ${name}`}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-panel text-[14px] font-semibold text-ink transition-colors hover:bg-hover"
      >
        <span aria-hidden="true">{shown}</span>
      </MenuTrigger>
      <MenuContent
        onInteractOutside={() => (clickedElsewhere.current = true)}
        // The focus goes back to the button, without scrolling the page up to it, unless something
        // else was clicked.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!clickedElsewhere.current) opener.current?.focus({ preventScroll: true });
          clickedElsewhere.current = false;
        }}
      >
        <MenuLabel>{name}</MenuLabel>
        <MenuSeparator />
        <MenuRadioGroup
          aria-label="Theme"
          value={theme}
          onValueChange={(value) => chooseTheme(value as Theme)}
        >
          {THEMES.map(({ value, name }) => (
            <MenuRadioItem key={value} value={value}>
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem onSelect={() => void signOut()}>
          <LogOutIcon />
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
