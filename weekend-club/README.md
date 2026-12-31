# Weekend Club

A private shared calendar for one group of friends: busy weekends, events with
lists and comments, and polls. Works from the phone's Home Screen.

## Putting it online (Vercel)

1. Import this project in Vercel. The project name becomes the address
   (`your-name.vercel.app`).
2. In the project, open **Storage** and add a **Neon** Postgres database. That
   fills in `DATABASE_URL` and `DATABASE_URL_UNPOOLED`; there is nothing else
   to configure.
3. Redeploy. Each deploy creates or updates the tables itself.
4. Open the address and sign up straight away: the **first person to sign up**
   owns the club. Everyone after that needs the invite link from Profile.

## Good to know

- The owner can reset a friend's PIN or remove someone. Five wrong PINs lock
  that name for 15 minutes.
- The headline font is Rammetto One (free, SIL OFL). To use another, replace
  `public/display.woff2`.
