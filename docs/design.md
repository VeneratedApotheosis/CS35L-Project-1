# Habit Garden: Design

Habit Garden is a habit tracker where every habit is a plant. Logging activities makes the plant grow, and meeting recurring goals keeps it healthy. When a habit ends, the user earns a badge based on how well they did. Achievement badges for the whole account are collected on the Badges page.

This page is the map. The detail lives in the documents below.

---

## Contents

- [1. Where to read](#1-where-to-read)
- [2. How it fits together](#2-how-it-fits-together)
- [3. Rules that cut across layers](#3-rules-that-cut-across-layers)
- [4. Deployment](#4-deployment)
- [5. Shared habits](#5-shared-habits)
- [6. Out of scope](#6-out-of-scope)

---

## 1. Where to read

| Document | Read it for |
| --- | --- |
| [frontend/screens.md](frontend/screens.md) | What each screen shows and does |
| [frontend/design.md](frontend/design.md) | How it looks and how the frontend is built |
| [backend/design.md](backend/design.md) | Endpoints, request flow, and the rules behind every number |
| [database/design.md](database/design.md) | Tables, access control, migrations |
| [frontend/plant-generation.md](frontend/plant-generation.md) | How plants are drawn |
| [frontend/login-wall.md](frontend/login-wall.md) | The login screen's shelf wall, and how to change its plants |
| [badges-plan.md](badges-plan.md), [badges-ideas.md](badges-ideas.md) | How achievement badges are built, and the badge list |
| [dev/](dev) | How we work: branches, PRs, issues, deploying, test cases |

---

## 2. How it fits together

```mermaid
flowchart LR
    F[Frontend: Next.js] -->|API calls with the user's token| B[Backend: Express]
    F -->|sign-in, sign-out, session| A[(Supabase Auth)]
    B -->|as the signed-in user| D[(Supabase Postgres)]
```

| Part | Owns |
| --- | --- |
| **Frontend** | Screens and forms. Sends the user's token with every API call |
| **Backend** | Validating requests, the rules, and every calculation |
| **Database** | Stored data and who may touch it |

---

## 3. Rules that cut across layers

- **The frontend only talks to the backend.** The only direct Supabase use is Supabase Auth: sign-in, sign-out and the session.
- **The backend acts as the signed-in user.** No valid token gets 401. There is no admin key.
- **Store facts, compute stats.** Habits and logs are stored; progress, streaks, health, growth and habit finishing levels are calculated by the backend. Earned achievement badges are stored permanently.
- **One timezone per user,** stored on the profile. "Today" and period boundaries use it.
- **Accountability comes before flexibility.** A habit is a commitment, so it cannot be edited after it is created. Letting users keep reshaping a habit would stop holding them to it. To change one, delete it and create a new one.
- **One owner per rule.** If a detail has a document above, link to it instead of copying it here.

---

## 4. Deployment

Not final. The test deploy splits the app in two: the Express backend on Render (`render.yaml`) and the frontend as a static export on GitHub Pages. This replaces the earlier proposal of one Render service serving both. Render's free tier sleeps after 15 minutes without traffic, so the first request after a pause is slow. Steps: [DEPLOY.md](dev/DEPLOY.md).

Whatever the host, update the Google and Supabase redirect URLs to the deployed address.

---

## 5. Shared habits

A shared habit is one goal that several people follow together. Creation, invitations, joining, group and personal progress, logging, Garden plants, and owner/member management are implemented. Finished shared habits also appear in the completed Garden, History and the Badges page's Habit finishes section (#342), with the group plant and the caller's own final level.

- **One owner, invited members.** The creator owns the habit and invites others with a private code, shared as a link such as `/join?code=<code>`. The cap is 2–50 people including the owner. Joining closes after the joiner's local join-by date, when any current member reaches the start, or when the owner closes it. Shared creation defaults to tomorrow and warns if today is chosen; the saved link is offered only after a successful availability check.
- **Same goal for everyone.** The target, start date and duration are the same for every member.
- **Each member logs for themselves.** Each person keeps their own logs and streak, and can change only their own logs.
- **One shared plant.** Everyone sees the same plant. It grows with the average of the members' progress, and its health follows the average of their health.
- **Names and summaries only.** The Express API shows names and progress summaries, with only the caller's exact logs. Direct authenticated RPC access currently exposes other members' daily counts; see the privacy limitation in the backend design.
- **Editing is still not allowed,** with one exception: the owner can edit a shared habit before it starts. Once someone else has joined, the goal and start date lock; the join-by date and member cap can still change within backend limits. Editing fields is available through the API, but the app has no editing form.

Owners can transfer ownership, remove members, replace or close the invite, and delete the habit. Regular members can leave. All app actions ask for confirmation. Leaving preserves past logs but removes the member from group averages; deleting a habit removes all its members and logs. Membership timezones are fixed on join, and group periods finish when the last current member reaches their end.

The tables, access rules and functions are in [the database design](database/design.md#8-shared-habits). The endpoints and the rules behind the group numbers are in [the backend design](backend/design.md#66-shared-habits). The screens are in [the screens](frontend/screens.md#8-shared-habits).

---

## 6. Out of scope

Pomodoro is removed from the feature plan. Templates, unlockables and indefinite habits are stretch goals, not core deliverables. Reduction habits, reminders, advanced analytics, chat between members and public profiles remain out of scope.