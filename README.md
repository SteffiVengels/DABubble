<h1 align="center">DABubble</h1>

<p align="center">
  A real-time team messenger inspired by Slack, built with Angular and Supabase.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-20-DD0031?logo=angular&logoColor=white" alt="Angular 20">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/Supabase-Backend-3ECF8E?logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/SCSS-Styles-CC6699?logo=sass&logoColor=white" alt="SCSS">
</p>

<p align="center">
  <img src="docs/dabubble-messenger.png" alt="DABubble messenger with channel list, main chat and an open thread" width="900">
</p>

---

## About

**DABubble** is a Slack clone that I developed on my own as a learning project at the
[Developer Akademie](https://developerakademie.com/). The design was provided by the
Developer Akademie as a template.

In DABubble you can chat with your team in channels or send direct messages to single people.
You can reply to messages in threads, react with emojis, mention people with `@` and channels
with `#`, and see at a glance who is online right now.

## Live Demo

Try DABubble here: **[Live Demo] https://dabubble.stefanie-vengels.dev**

No account needed: just click **Gäste-Login** (guest login) on the login page.

## Features

- **Accounts** – sign up, log in, reset your password, sign in with Google, or try the app as a guest
- **Channels** – create channels, edit their name and description, add members or leave a channel
- **Direct messages** – private one-to-one chats with any other user
- **Threads** – reply to a message without filling up the main chat
- **Emoji reactions** – react to messages and see who reacted
- **Mentions** – link users with `@name` and channels with `#name` inside a message
- **Edit messages** – change your own messages after sending them
- **Search** – find channels, people and messages from one search bar
- **Online status** – see whether a user is online, away or offline, updated live
- **Unread markers** – see which channels and chats have new messages
- **Profiles** – view other users' profiles and edit your own name and avatar
- **Responsive design** – works on desktop, tablet and mobile

## Tech Stack

| Area      | Technology                                             |
| --------- | ------------------------------------------------------ |
| Frontend  | Angular 20 (standalone components, signals), TypeScript |
| Styling   | SCSS                                                   |
| Backend   | Supabase (Auth, PostgreSQL database, Realtime)         |
| Tooling   | Angular CLI, Prettier, Karma & Jasmine                 |

## Project Structure

The logic and the UI are kept apart: the services in `src/app/` talk to Supabase,
the components in `shared/` show the pages and use these services.

```
src/app/
├── auth.ts, session.ts          # service: login, sign-up and the current user
├── auth-guard.ts                # route guards: messenger only when signed in
├── channel-actions.ts           # service: create, edit and leave channels
├── message-actions.ts           # service: send and edit messages
├── reaction-actions.ts          # service: emoji reactions
├── presence.ts, unread.ts       # service: online status and unread messages
├── search.ts, mention-parser.ts # service: search and @ / # mentions
└── shared/
    ├── auth/                    # UI: login, sign-up and password pages
    ├── messenger/               # UI: main chat, threads, menus and dialogs
    ├── interfaces/              # shared TypeScript types
    └── legal-notice/, privacy-police/
```

## Author

Made by **Stefanie Vengels** as a learning project at the Developer Akademie.
