# Signing in and teammates

Who can use Accountable, the menu under your initials, and who added and changed each record. A teammate is someone who signs in to Accountable. A contact is someone the business deals with.

The app runs in two ways, the local app and the shared app, which are compared in [deployment.md](deployment.md). How the themes work is in [look-and-feel.md](look-and-feel.md).

## Requirements

### Signing in

- **U1** Nobody sees any records until they've signed in. Signed out, every address shows the sign-in screen, and every request under `/api` is refused.
- **U2** On the shared app, people sign in with an email and a password. They then land on the address they opened, so a link to a record still works.
- **U3** If the email or the password is wrong, the screen says "That email and password don't match." without saying which one is wrong, and keeps the email. If sign-in can't be reached, or Supabase has had too many tries, it says that instead.
- **U4** There's no sign-up page and no password reset. People are added, given a new password and removed in Supabase's dashboard. The sign-in screen says what to do: "No account, or forgotten your password? Ask whoever looks after Accountable for your team."
- **U5** Signing in lasts through a refresh and a restart, until that person signs out. Losing the connection doesn't sign anyone out. If it does end by itself, such as when someone is removed, their next request shows the sign-in screen. Signing in again goes back to the same address, but anything typed and not saved is lost.
- **U6** Someone signing in for the first time is asked for their name before they see anything else. It's required, and it's asked once: another computer or browser doesn't ask again.
- **U7** The button at the very end of the top bar shows your initials, on every screen. It opens a menu with your name, the theme (G7) and "Sign out".
- **U8** Signing out is for that browser, in all its tabs. The sign-in screen shows, and nothing that was loaded stays behind for the next person. Other computers stay signed in.
- **U9** On the local app, the sign-in screen lists the made-up teammates, and choosing one signs in as them with no password. One of them hasn't given a name yet, so U6 can be tried too.

### Who added and changed what

- **U10** Accountable keeps who added each organization, contact, deal and activity and when, and who last changed it and when. It also keeps who made each change of stage. It's always the person signed in. P5 in [records.md](records.md) and A5 in [activities.md](activities.md) say where it's shown.

What counts as a change to a record:

| Counts | Doesn't count |
|---|---|
| Saving its form with something changed | Saving its form with nothing changed |
| Moving a deal to another stage, or undoing that | A card changing places within its column |
| A contact becoming a customer through a win (D3), or being put back by Undo. It's credited to whoever moved the deal. | Logging an activity on it |
| Marking a follow-up done, or not done again | Losing a link because the record it pointed to was deleted (T8) |

Everyone can see, change and delete everything. There are no roles or permissions.

## Layout

- **Sign-in screen:** one panel in the middle of the page, with "Accountable" above it. It holds the email, the password, a "Sign in" button as wide as the panel, then the line about who to ask in quieter text. There's no top bar. It's in the theme last chosen in that browser.
- **On the local app:** the same panel lists the teammates, each with their initials and name, under the heading "Choose a teammate". The line below says "This is the local app, with its own data. No password needed." The one without a name is listed as "New teammate".
- **Asking for a name:** the same panel, with the heading "What's your name?", the line "Your team will see it on what you add.", one box, a "Continue" button, and "Sign out" in the quiet style for someone who used the wrong account.
- **The menu:** the button is a circle in the panel color with the initials in the main text color. Its name for screen readers starts with the initials it shows, then "menu for" and your name, such as "AR, menu for Alex Rivera", so someone using speech can say what they see. On hover it says "Menu for" and your name. The menu has your name at the top, then Light, Dark and System, with the current one in the chosen colors and a tick, then "Sign out".
- **Initials** are the first letters of the first and last words of the name, in capitals. "Priya Shah" is PS, and a name of one word has one letter.

## How signing in works

- **The password goes only to Supabase.** The browser sends the email and password straight to Supabase Auth, and gets back a token that lasts an hour and a way to renew it. Both are kept in the browser's local storage, and the token is renewed before it runs out.
- **The browser holds only the publishable key,** which is made to be public. On its own it can ask to sign in, and reads no data.
- **Every request under `/api` carries the token.** The backend checks that it was signed by our own Supabase project, that it's for someone who has signed in and that it hasn't run out. The person comes from the token. Nothing else in a request can say who it's from, and one that tries is refused.
- **The check uses the project's public keys,** which the backend fetches once and keeps. It fetches them again when a token names a key it hasn't seen. It accepts no other kind of signature.
- **Someone who's removed can carry on for up to an hour,** because the backend doesn't ask Supabase about every request. Their token then can't be renewed.
- **On the local app,** the browser sends the chosen teammate in place of a token. Only a backend started by `npm run dev` or the tests accepts that. The shared app has no list of teammates, and refuses them like any other wrong token.

## Data

What every table shares is in [architecture.md](architecture.md#data).

| Table | Fields |
|---|---|
| `people` | id, user_id, name, created_at |

- **`user_id`** is the person's id in Supabase, and no two people share one. The made-up teammates have ids that Supabase never gives out. The email isn't kept here.
- **People are never deleted,** so a record still says who added it after they've left. If someone is removed and then added to Supabase again, they count as a new person and are asked for their name.
- **On the records:** `organizations`, `contacts`, `deals` and `activities` each have `created_by`, `updated_at` and `updated_by` beside `created_at`, and `stage_changes` has `changed_by`. They link to `people` and are never blank. A new record was last changed by the person who added it.

## API

The first one isn't under `/api`, because the sign-in screen needs it. What every request under `/api` shares is in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET` `/app-settings` | What the browser needs before anyone signs in: Supabase's address and the publishable key, or the local app's teammates, and the team's time zone. It needs no sign-in and holds nothing private. |
| `GET` `/api/me` | The person signed in, with no name if they haven't given one. |
| `POST` `/api/me` | Gives the name, the first time. If it's already been given, such as in another tab, the first one stays. |

- Until the name is given, every other request under `/api` is refused with a 403, because there'd be nobody to credit.
