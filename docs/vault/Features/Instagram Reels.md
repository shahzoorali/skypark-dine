# Instagram Reels

"Skypark shorts" on the home page: the 8 newest reels of @skyparkcafe, updated by itself. `lib/reels.ts`, `components/Reels.tsx`, `ReelsRail` in `components/Community.tsx`, covers from `/api/reels/<id>`.

- About once an hour, when someone opens the home page, the server reads `instagram.com/skyparkcafe/embed/` (public, no login; lists the latest 6 posts) and saves new reels in doc `reels`, covers in `reel-cover/<id>` (Instagram's image links expire). Seven reels from the start are in the code, covers in `public/reels`.
- If Instagram can't be read, the row stays as it is and it tries again after 15 min. **Health** shows "Instagram reels" and when it was last read.
- A tap opens Instagram: 7 of 8 reels checked refuse to play inside other sites.
- Why not the official API: most reels are collabs posted by partners. Meta's docs suggest a collaborator may not get those, and it needs a Meta app and a token renewed every 60 days. It is the fallback if Instagram blocks the server.
- Gotchas: more than 6 posts within an hour (or while nobody opens the page) can hide a reel from the check. A reel deleted on Instagram stays in the row until 8 newer ones push it out. The embed page is not a promised API and may change.
