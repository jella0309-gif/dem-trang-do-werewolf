# Đêm Trăng Đỏ — Ma Sói 3D

Browser-based multiplayer Werewolf prototype. Node.js + Express + Socket.IO, with a procedural Three.js village scene.

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000.

## Deploy
Create a Render Web Service connected to this repository:
- Runtime: Node
- Build command: npm install
- Start command: npm start
- Health check: /healthz

## Features
- Private room codes and shareable invite URLs
- Up to 12 seats
- Human players and fill-to-size bots
- Werewolf, Seer, Witch, Guard and Villager roles
- Night actions, day voting, public day chat
- Procedural 3D gothic village with orbit/zoom camera

## Prototype notes
Bots use lightweight role-aware heuristics, not a language model. Rooms are held in server memory and are lost on server restart. Reconnect, persistent accounts, private faction chat and production-grade anti-cheat are not implemented yet.
