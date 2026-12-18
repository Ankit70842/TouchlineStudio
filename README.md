# Touchline Studio

![Remotion](https://img.shields.io/badge/Remotion-4.0.547-0B84F3)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111827)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Status](https://img.shields.io/badge/status-local_prototype-64748B)

Touchline Studio is a local football-video drafting and rendering prototype. It turns user-entered facts and scenes into short vertical motion-graphics videos, with a local project/job store and a simulated publishing workflow. Its bundled example uses fictional data; it is not a live football-data or publishing service.

## Features

- Draft projects from structured facts and generate scenes for stats, comparisons, rankings, quizzes, timelines, and charts.
- Edit project content and source references, add audio, and optionally generate Windows speech for scenes.
- Render vertical H.264 video and a preview still with Remotion.
- Track render, approval, and scheduling jobs in a local SQLite database.
- Export a publishing package while keeping all publishing receipts in dry-run mode.

## Technology and architecture

| Layer | Technologies |
|---|---|
| Interface and video scenes | React, TypeScript, Vite, Remotion |
| Local API | Node.js, Express, Multer |
| Project and job storage | Node's built-in SQLite support |
| Optional narration | Windows PowerShell speech |

`src/model.ts` defines and validates project data and generated scenes. `src/Video.tsx` renders those scenes. `server/index.ts` provides the local API, upload handling, render jobs, and dry-run scheduling; `server/store.ts` persists projects and jobs in SQLite.

```mermaid
flowchart LR
    User[User facts and scene choices] --> Model[Validated project model]
    Model --> Scenes[React and Remotion scenes]
    Scenes --> Render[Local H.264 render and preview]
    Model --> Store[(Local SQLite projects and jobs)]
    Render --> Review[Human review]
    Review --> DryRun[Simulated export and scheduling]
```

## Prerequisites and setup

Use a Node.js release supported by `package.json` (`20.19.x`, `22.13.x`, or `24+`). From the project directory:

```powershell
npm ci
npm run dev
```

The local studio listens on `127.0.0.1:4310` by default. `PORT` changes the port; `FOOTBALL_DATA_DIR` changes the local database directory. The server creates its database and media subdirectory there. Keep the service on loopback; it is not designed as an internet-facing server.

Other useful commands:

```powershell
npm run studio
npm run build
npm run check
npm run start
```

`npm run dev` starts the local API and Vite interface together. `npm run start` serves the production build and still binds locally. Narration uses Windows speech when available; uploaded audio is also supported.

## Current status and limitations

This is an early local prototype. Project sources, user uploads, generated videos, and the SQLite database are local application data and should not be committed. Source URLs and the `verified` flag are supplied by the user; the application does not independently fact-check claims. Publishing and scheduling are simulations only: no social account is contacted and no video is posted. There is no project-level open-source license; third-party dependencies retain their own terms.
