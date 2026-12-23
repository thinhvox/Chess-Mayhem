<div align="center">

<img src="docs/images/banner.png" alt="Chess Mayhem" width="100%">

<br>

[![CI](https://github.com/thinhvox/Chess-Mayhem/actions/workflows/ci.yml/badge.svg)](https://github.com/thinhvox/Chess-Mayhem/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Tiếng Việt](README.md) · **English**

[How it works](#how-it-works) · [Features](#features) · [Getting started](#getting-started) · [Architecture](#architecture)

</div>

---

**Chess Mayhem** is online chess where the rules change in the middle of the game. After every five rounds, both players vote for one of four special laws. The winner turns the board upside down for a few rounds, then chess goes back to normal.

<img src="docs/images/vote.png" alt="Voting for a special law during a game">

## How it works

1. **Play ordinary chess** for the first five rounds.
2. **Vote:** both players have 15 seconds to pick one of four laws. If they disagree, one of the two is drawn at random.
3. **Prepare:** the law is announced before it takes effect, so both sides can get ready.
4. **The law is in force** for a few rounds, for both sides. Then you vote again.

A few of the 50 laws:

| Law | Effect |
|---|---|
| Pawn Charge | Pawns may advance two squares from any rank |
| Wraparound | Rooks and queens travel from the h-file to the a-file and back |
| Sanctuary | Pieces on the four centre squares cannot be captured |
| King of the Hill | Bring your king to a centre square to win at once |

## Features

- **In the game:** premoves, arrows, increment clocks, automatic reconnection, move-by-move analysis, replays and rematches
- **Finding a game:** private rooms by link, random matchmaking, three levels of computer opponent, friends, chat and spectating
- **Make it yours:** five boards, three piece sets, sounds and music, Vietnamese and English, phone support and a 15-step tutorial
- **Moderation:** roles, reports, sanctions, appeals, an audit log and maintenance mode

<table>
  <tr>
    <td width="50%"><img src="docs/images/match.png" alt="A game with a law in force"></td>
    <td width="50%"><img src="docs/images/laws.png" alt="The list of 50 laws"></td>
  </tr>
</table>

## Getting started

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```sh
git clone https://github.com/thinhvox/Chess-Mayhem.git
cd Chess-Mayhem
cp .env.example .env          # then change the password and the salt in .env
docker compose up -d --build
```

Open <http://localhost:8080>. To try both sides on one computer, open a second, private window.

For development (Node.js 24 or newer):

```sh
npm install
docker compose up -d db
npm run server                # API: http://localhost:3000/api/v1
npm run web                   # web app: http://localhost:5173
npm run check                 # types, lint, format, translations and all tests
npm run e2e                   # plays the game in a real browser
```

## Architecture

The server decides everything: it checks the moves, runs the clocks and counts the votes. The browser only shows the game and sends requests.

```mermaid
flowchart LR
    B["Browser<br/>React + Vite"] -->|HTTP| C["Caddy"]
    B <-->|WebSocket| C
    C --> S["Server<br/>Fastify + Socket.IO"]
    S --> E["Chess engine<br/>50 laws + computer player"]
    S --> D[("PostgreSQL")]
```

The engine, the pieces, the law pictures, the sounds and the music were all made for this project.

Detailed documentation is in [docs/](docs/README.md), in Vietnamese.
