# Exam App

Next.js and React frontend for the Elevate Exam App API.

## Run locally

Install dependencies with `npm install`, then run `npm run dev` and open
[localhost:3000](http://localhost:3000). Sign in with an existing account on the
Elevate Exam App service.

## Project structure

- `src/app/theme.css` contains the shared design colors and font variables.
- `src/app/globals.css` defines the layouts and styles that consume those variables.
- `src/lib/api.ts` handles the frontend API requests and response types.
- `src/app/api/backend` forwards supported requests and keeps the session token in an HTTP-only cookie.

Set `EXAM_API_ORIGIN` in `.env.local` if you need to use a different backend.
The default is `https://exam-app.elevate-bootcamp.cloud`.

Run `npm run lint` and `npm run build` to check the app.
