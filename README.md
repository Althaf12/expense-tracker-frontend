# Expense Tracker frontend

React 18, MUI 7, Vite 7, TypeScript, CSS modules. Port 5176. Expenses, income, budgets, recurring expenses, tags,
receipts, warranties, goals and insights. Guests get a working demo.

- `src/api/index.ts` and `src/api/features.ts` hold every API call. They go through `authFetch` (`src/auth/`), which
  refreshes the session on 401.
- `src/utils/guestStore.ts` is the guests' copy of the API, kept in `sessionStorage`. A new call in `index.ts` that
  works on a user's data needs a guest branch.
- `src/types/app.ts` holds the shared types. Update them first when an API shape changes.
- `src/context/` holds session data, preferences, theme and notifications.

```
npm run dev     # needs eternivity-auth on 8080, the backend on 8081 and the portal on 5175
npm run build
npm test
```

Pushes to `main` are built on GitHub and go live on Cloudflare Pages. Pushes to `develop` go to the test server.
