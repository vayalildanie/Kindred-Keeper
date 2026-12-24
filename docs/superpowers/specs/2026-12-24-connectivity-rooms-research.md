# Rooms, shared commands and Google login (research spec)

Status: **research only, not scheduled.** Requested by the owner on 2026-12-24 to be written down and kept. Nothing here
is part of version 1.11, and no plan should be made from it until the owner has answered "Questions for the owner".
Firebase facts were read from Google's own pages on 2026-12-24 (see Sources); check them again before building.

## What the owner asked for

- A central online database that records the commands run and who ran them.
- Rooms joined with a room code. Once a player is in a room, the DM can run commands on that player's character.
- Firebase as a simple online database, and possibly a Google login.
- It should suit the site once it lives on a domain the owner buys (`kindred-keeper.app`).
- Room for a chat later.

Expected size: one table, about 10 people at most.

## Short answer

It fits. Firebase's free plan is far larger than one table needs, and the site can stay a static site with no server of
our own. The recommendation:

1. **Cloud Firestore** as the database and **Firebase Authentication** with Google for the login.
2. The player's own device keeps the character and runs every command on it. The DM **sends a command to the player's
   app**, which runs it with the code that exists today and reports the result back.
3. Everything online is optional. Without a room, the app works exactly as it does now: offline, no account.

## What it changes about the app

Three rules in `docs/AGENT-CONTEXT.md` ("Fully local") would need new wording, because the project states and tests them:

| Today | With rooms |
| --- | --- |
| The app makes no network requests after it loads. | None **until the player signs in to join a room**. The Firebase code loads only then. |
| No accounts, no sync. | An account only for rooms. |
| All character data stays on the device. | The character file stays on the device. A room gets the receipts and a short status (below). |

The offline test (`tests/e2e/offline.spec.ts`, "makes no requests to other origins") stays as it is and keeps guarding the
app without a room.

## Approaches

### Where a DM's command runs

| Way | Trade-off |
| --- | --- |
| **A. On the player's device (recommended)** | The DM's command waits in the room; the player's app picks it up, runs it and posts the receipt. Only one device ever writes the character, so nothing can overwrite anything, and `undo` keeps working. The player's app must be open; if it isn't, the command waits. |
| B. On the DM's device, with characters stored online | Works while the player is away. But two devices write one file, so clashes need solving, and the DM's app can read the whole file, private notes included. |
| C. On a server (Cloud Functions) | Nobody can fake a roll. Needs the paid Blaze plan with a card on file, and the rules code would have to run in a second place. |

A can grow into B later if characters are ever stored online.

### Which Firebase database

| | Cloud Firestore (recommended) | Realtime Database |
| --- | --- | --- |
| Google's advice | Recommended for new projects | For simple data and very fast updates |
| Works offline on the web | Yes | Apple and Android only |
| "Who is online" | Not built in | Built in |
| Free plan | 50,000 reads, 20,000 writes and 20,000 deletes a day; 1 GiB stored; 10 GiB a month sent | 100 connections at once; 1 GB stored; 10 GB a month downloaded |

Either would carry one table. Firestore also gives queries and stricter per-record rules, which the DM's permissions need.
If a true "online now" dot is wanted later, both can live in the same project.

### Signing in

| Way | Trade-off |
| --- | --- |
| **Google only (recommended to start)** | One button; the same person on every device. Everyone needs a Google account. |
| Google, or join as a guest | A guest can play at once, and can link a Google account later. A guest who clears their browser loses their place in the room. |

## How it would work

**DM:** More → Rooms → Sign in with Google → Create a room. The app shows a code such as `K7QM-4XRD`.

**Player:** More → Rooms → Sign in → type the code → choose which character to bring. The DM sees them arrive.

**During play:**

1. A player runs `(dex, stealth) diff 3`. It runs on their device as now, and the receipt also appears in the room's log
   with the character's name.
2. The DM opens the room, picks a character and types `dmg 2`. The room holds the request.
3. The player's app runs `dmg 2`, saves it in the character file as a receipt marked "from the DM", and posts it back.
4. The player can `undo` it like any other command, and the log shows that it was undone.

**Not free to run at any moment:** commands run only while a character is locked (settled in 1.05). If the player is
editing or spending experience, the request waits and the DM sees "waiting: Marguerite is being edited".

**If a request goes wrong:** a request has a state (`waiting`, `done`, `refused`) and is marked done only with the receipt
it produced. Before running one, the app checks that no saved receipt already carries that request's id, so a lost
connection can't apply the same damage twice. This needs a new optional `request:` field on receipts, which is a
change to the character format.

## What is stored online

```
codes/{CODE}                      roomId, expiresAt
rooms/{roomId}                    name, dmUid, createdAt
rooms/{roomId}/members/{uid}      display name, character name, clan, role, status, last active
rooms/{roomId}/log/{id}           who, character, command, result, dice, time, undone
rooms/{roomId}/requests/{id}      from, to, command, state, receipt number, time
rooms/{roomId}/messages/{id}      (later: chat)
```

- **Status** is Hunger, Health, Willpower and Humanity: what a DM asks for at the table.
- **Never sent:** the character file, `notes:`, sire, ambition, desire, or the person's email address. Members choose the
  name others see; the app must not fill it with their Google name without asking.
- A character file is small (the sample is about 3 KB, against Firestore's limit of 1 MiB per record), so storing
  whole characters later is possible. It is left out here on purpose.

## Who may do what

Firebase's settings in the page are public by design; they only identify the project. What protects the data is the
**security rules**, so they are the most important code in this feature and need their own tests (Firebase supplies a
local emulator for that).

| Action | Allowed for |
| --- | --- |
| Open a code | Anyone signed in who already has it. Listing codes is refused. |
| Read a room, its members, log and requests | Members of that room |
| Add to the log | A member, as themselves only |
| Change a log entry | Its author, and only to mark it undone |
| Send a request | The room's DM |
| Mark a request done or refused | The player it was sent to |
| Remove a member, close the room | The DM; members can remove themselves |

- **Codes:** 8 characters without look-alikes (no 0/O, 1/I/L), about 850 billion combinations, expiring after a day.
  The DM can make a new one at any time. Being in the room lasts until the player leaves, not until the code expires.
- **Joining:** the rule must check the code on the server's side when a member record is created, not only in the app.
- **Requests are plain commands:** the player's app runs them through the same `parseCommand` and refuses anything else.
  It should also refuse `clear`, `undo`, `redo` and `reroll` from the DM unless the owner decides otherwise.
- **Honesty:** dice are rolled on each player's device, so a determined player could fake a result. That is acceptable
  among friends. Preventing it needs approach C.

## Cost for one table

An estimate for a four-hour session: 6 people, 200 commands, 30 of them sent by the DM.

| | Writes | Reads |
| --- | --- | --- |
| Log entries (each delivered to 6 people) | 200 | 1,200 |
| Status changes (each delivered to 6 people) | 200 | 1,200 |
| Requests (sent, then marked done) | 60 | 120 |
| Opening the room (last 50 entries, members), once each | 6 | about 350 |
| Rule checks (two lookups per write, as a guess) | | about 900 |
| **Total** | **about 470** | **about 3,800** |
| **Share of the free daily allowance** | **about 2%** | **about 8%** |

- On the free Spark plan there is no card on file. Past a daily limit Firestore stops until the next day,
  and past a monthly one until the next month; it can't send a bill.
- **Avoid an "I'm here" signal every minute.** Six people for four hours would add 1,440 writes and 8,640 reads, more than
  twice everything else. Show "last active" from the last command instead.
- Automatic clean-up of old records (Firestore's TTL) needs billing turned on. On the free plan, the DM's app deletes old
  entries when the room is opened, or the room is deleted when the story ends.

## The domain

- **Buy and move first, then add rooms.** Browsers keep characters per address, so moving to `kindred-keeper.app` already
  makes every player export and import once. Login doesn't change that, because characters stay on the device.
- Each address that offers the login must be on Firebase's list of authorised domains: the GitHub Pages address, the new
  domain, and `localhost` for development.
- **Use the pop-up login.** The other kind (redirect) breaks in current Chrome, Firefox and Safari unless the site is on
  Firebase Hosting or adds a workaround. Test the pop-up in the installed app on an iPhone or iPad early: this
  research didn't confirm that it works there, and it could change the plan.
- Google's login window will say "Continue to: *project*.firebaseapp.com". Showing our own name instead means pointing a
  subdomain such as `auth.kindred-keeper.app` at Firebase Hosting. The site itself can stay where it is.

## Privacy and licence

- Google login means holding personal data (an account id, and an email address in Firebase's console). The site then needs
  a short privacy page: what is kept, for how long, and how to have it deleted. The app needs "Leave room" and
  "Delete my account" buttons that really delete.
- Firebase is a Google service, so players' data is held by Google. The database's region is chosen at the start; choose
  one near the players, as it can't be changed later.
- The Dark Pack notes list what the agreement does and doesn't mention. Rooms must stay free, with no paid tier, and the
  Dark Pack notice must stay visible. Re-read the agreement before launch, since this turns a tool into a service.

## If it is built: suggested stages

Each is useful alone, and each gets its own design and plan.

| Stage | What players get |
| --- | --- |
| 0. Domain | The site at its own address |
| 1. Rooms and shared log | Login, codes, everyone's rolls in one log. Nobody can change anyone else's character. |
| 2. DM commands | Requests, waiting and refusals, "from the DM" receipts |
| 3. Chat | Messages in the room, with a length limit and a way to remove them |
| 4. Characters online (optional) | Backup and use on several devices; approach B becomes possible |

Stage 1 carries most of the risk (login, rules, privacy), so it is worth trying as a throwaway test first: login and one
shared log line, on a phone and a computer.

## Questions for the owner

1. **Does a player approve each DM command, or does it run at once?** Suggested: it runs at once, clearly marked and
   undoable, with a "let the DM run commands" switch the player controls.
2. Can the DM roll in secret? Suggested: yes, kept on the DM's device and never sent.
3. Do players see each other's Hunger, Health and Willpower, or only the DM? Suggested: only the DM. (The table above
   lets all members read status, so this answer changes where status is stored.)
4. Is Google login for everyone fine, or must someone be able to join as a guest?
5. How long should a room's log be kept?

## Sources

All read on 2026-12-24.

- [Firebase pricing](https://firebase.google.com/pricing), [what the plans do at their limits](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) and [Firestore quotas](https://firebase.google.com/docs/firestore/quotas) (free limits; TTL needs billing)
- [Firestore billing](https://firebase.google.com/docs/firestore/pricing) (listeners, rule lookups)
- [Database regions](https://firebase.google.com/docs/firestore/locations), [choosing a database](https://firebase.google.com/docs/firestore/rtdb-vs-firestore) and [Realtime Database limits](https://firebase.google.com/docs/database/usage/limits)
- [Google sign-in on the web](https://firebase.google.com/docs/auth/web/google-signin) and [redirect sign-in problems](https://firebase.google.com/docs/auth/web/redirect-best-practices)
- [Guest (anonymous) accounts](https://firebase.google.com/docs/auth/web/anonymous-auth)
- [Security rules](https://firebase.google.com/docs/firestore/security/rules-conditions), [testing them](https://firebase.google.com/docs/rules/emulator-setup) and [why the keys are public](https://firebase.google.com/docs/projects/api-keys)
