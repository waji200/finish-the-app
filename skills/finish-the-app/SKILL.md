---
name: finish-the-app
description: Finish an app that was started with an AI builder such as Lovable, Bolt, v0, Replit or Cursor, or any React or Next.js prototype. Use it when someone asks to finish an app, make it production ready, get it ready to launch, fix buttons that do nothing, replace fake data with real data, or asks what is still missing or whether it is safe to go live.
---

# Finish the app

The app looks done. Your job is to find what it only pretends to do, and make it true, one thing at a time, so that it works after every step.

## Rules

- **Never fake it.** No made-up data, no `setTimeout` in place of a request, no button that only shows a message. If something can't work yet, because a key is missing or a decision isn't yours, take it out of the page and put it on the list for the owner.
- **Try it, then say it works.** A build that passes proves nothing about a button. Run the app, click, reload, and look in the database.
- **One thing per commit**, and the app runs after each.
- **Ask before what can't be undone or costs money:** changing live data, live keys, deploying, sending real mail, buying anything.
- **Secrets stay out** of code, commits and your messages. Say which key is needed and where it goes. The owner puts it in.
- **Keep the design.** You were asked to finish it, not to redo it.

## 1. Learn what it is

Read the README, `package.json`, the routes and the database migrations. Then write down in a few lines who uses the app, the one thing they come to do, and what is needed for it. That one thing is the **main path**. If you can't tell what it is, ask. It's the only question worth asking first.

## 2. Make the list

```sh
npx github:waji200/finish-the-app --markdown > LEFT.md
```

It lists dead buttons, forms and links, made-up data, swallowed errors, secrets in git and what's left from the template, with file and line. Then add what a script can't see:

1. Start the app and walk the main path as somebody new. Write down every place where it stops being true.
2. Do it again badly: empty fields, a wrong password, twice the same click, the back button, a reload halfway, no internet.
3. At 375 pixels wide.

Run the ones that fit the project. They only read:

| If it has | Run | It answers |
| --- | --- | --- |
| Supabase migrations | `npx github:waji200/whosees` | Who can read and change whose rows? |
| Supabase migrations | `npx github:waji200/replay-migrations` | Do they still build the database from nothing? |
| Next.js server actions or API routes | `npx github:waji200/unguarded` | Which ones can anybody call? |
| Environment variables | `npx github:waji200/env-trace` | Which are missing in the browser, and which leak into it? |
| Anything from Lovable | `npx github:waji200/moveout` | What stops working outside Lovable? |
| A page that is too wide | `npx github:waji200/why-wide <url>` | What makes it scroll sideways? |

What they say is a lead. Read the code before you change anything because of it.

## 3. Work in this order

Sort `LEFT.md` by what hurts people most:

1. **Secrets in git, and data that strangers can read.** Today, before anything else. Tell the owner right away. A new key first, then take the old one out of the code. The old one stays in the history, so taking it out isn't enough.
2. **The main path**, from the first click to the thing they came for, with real data.
3. **Accounts and money.** Forgotten passwords. Mail that arrives. What people paid for comes from the payment provider's webhook, checked with its signature, and not from the success page. The same event can arrive twice.
4. **When it goes wrong.** Every request can fail: say so next to what they clicked, keep what they typed, and let them try again. Lists are empty on the first day, so show what to do then. A page for errors and one for wrong addresses.
5. **The other buttons and links.** Make each one work or take it out. A small app where everything works is better than a big one where half does.
6. **How it presents itself.** Title, description, share picture, icon, real words and pictures.

## 4. Finish one thing

For each line on the list:

1. Say what should happen, in one sentence that somebody could check: "After Save, the note is there when you reload."
2. Make it happen all the way: the page, the server, the database, and the rules for who may do it. Check permission on the server. What the page hides, anybody can still call.
3. Try it for real, also the way it fails.
4. Tick it off, commit, go on.

When you replace made-up data, keep its shape until the page works, and then look at what the real data has that the fake one didn't: long names, missing pictures, hundreds of rows, and none.

## 5. Before it goes live

- A new clone builds and runs with only what the README says.
- Every environment variable is in `.env.example` without its value, and the owner has them for production.
- The main path works on the real address, on a phone, with a new account.
- Someone who isn't logged in, and someone else who is, can't open another person's things by changing the address.
- Somebody will hear about it when it breaks.
- The owner knows how to go back to the last version that worked, and that backups of the data exist.

Run step 2 again. What's left gets a reason.

## What to tell the owner

They may not read code. Tell them what works now that didn't, what you took out and why, what only they can do (keys, domains, texts, prices, legal pages), and what you couldn't test. Write what you tried and saw, and not "production ready".
