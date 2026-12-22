# finish-the-app

**Your AI-built app looks done. What does it only pretend to do?** This lists the buttons that do nothing, the links to nowhere, the data that somebody made up, and what goes wrong without telling anyone.

![finish-the-app lists dead buttons, links to pages that don't exist, a payment that only waits 1.5 seconds, and made-up data, each with its file and line](assets/demo.svg)

```sh
npx github:waji200/finish-the-app
```

Run it in the folder of a React or Next.js app: from Lovable, Bolt, v0, Replit, Cursor, or your own hands. It reads your files. It changes nothing and sends nothing.

## Let your agent finish it

There's a skill in here too. It tells a coding agent what to do with that list: in which order, what to try before it may say that something works, and what it has to ask you first.

In Claude Code:

```
/plugin marketplace add waji200/finish-the-app
/plugin install finish-the-app@finish-the-app
```

In Cursor, Codex and others that read skills, copy [`skills/finish-the-app`](skills/finish-the-app/SKILL.md) to where yours live. It's one Markdown file, so you can also paste it.

Then say: *finish this app*.

## What it finds

**Does nothing yet**
- Buttons without a click, with an empty one, or with one that only writes to the console or says "coming soon"
- Forms that throw away what you type
- Links to `#`, to a section that isn't there, or to a page that doesn't exist. It knows the pages of Next.js, React Router and TanStack Router
- `await new Promise((r) => setTimeout(r, 1500))` where a request should be
- `mockUsers`, `dummyData` and their family
- The notes that the AI left for later: *"In a real app, this would..."*

**Goes wrong quietly**
- Live keys in git, also a Supabase service role key. It says which kind and never prints it
- Errors that only the console hears about
- `localhost` addresses
- A login without "forgot password", a Stripe checkout without a webhook
- No error page, `ignoreBuildErrors`, `@ts-nocheck`, two lock files

**Still looks generated**
- "Create Next App" as the title, "Lovable Generated Project" when someone shares your link, John Doe, lorem ipsum, `/placeholder.svg`

Tests, stories, seeds and `components/ui` are left alone. A button is left alone when something around it takes the click. For anything else that's meant to be that way, write `finish-ok` in a comment on the line or the one above it.

## Options

| | |
| --- | --- |
| `--markdown > LEFT.md` | a list to tick off |
| `--all` | everything, not the first six of each kind |
| `--check` | end with 1 when something does nothing yet or goes wrong quietly, to stop a build |
| `--json` | for other tools |

## What it can't tell you

It reads code, so it finds what isn't there. It can't see whether what is there does the right thing. An empty list doesn't mean that you can launch. It means that it's time to use the app as somebody who has never seen it.

It was tried on ten public starters and templates while it was made, to find out where it was wrong. If it's wrong about yours, [open an issue](https://github.com/waji200/finish-the-app/issues) with the few lines it stumbled over.

## Goes well with

[whosees](https://github.com/waji200/whosees) shows who can read whose rows in Supabase. [unguarded](https://github.com/waji200/unguarded) finds server actions that anybody can call. [moveout](https://github.com/waji200/moveout) takes an app out of Lovable.

Want someone to finish it for you? [Hire me on Upwork](https://www.upwork.com/freelancers/~01bb8851350d60c242).

MIT © Wajahat Baig
