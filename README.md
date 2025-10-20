# Neon Arena — v0.2.0 (Pre-Alpha)

A minimalist top-down **arena survival shooter** built entirely with **HTML, CSS, and Vanilla JavaScript**.  
Every run gets harder as you survive longer, and your skill earns you both temporary upgrades and permanent progress.

---

## Gameplay Overview

- **Survive** waves of evolving enemies that scale with time and your level.  
- **Collect coins** for in-run upgrades like Power, Fire Rate, and Ultimate Damage.  
- **Earn XP** as persistent currency to unlock permanent stat boosts and global modifiers.  
- **Enemies** come in multiple types (circles, squares, and triangles — each with unique behavior).  
- **Dynamic scaling** keeps every minute more intense than the last.

---

 What’s New in v0.3.0 [10/19/25]
 Core Improvements

— Major code cleanup and restructuring for readability
— Simplified main loop logic and streamlined variable flow
— Reorganized comments and section headers for faster dev navigation

 Gameplay Additions

— Dash ability with i-frames and cooldown (Shift key)
— Triangle telegraph system for ranged enemies
— Elite enemies with random modifiers: Hasty, Bulky, Splitter, and Volatile
— Minute-based boss fights with scaling HP
— Updated ultimate charge: passive over time plus on-kill boosts

 Visuals & QoL

— Particle bursts and refined camera shake
— Dash HUD with live cooldown tracking
— Debug overlay toggle (` key) for in-game stats
— Elite glow outlines and telegraph visuals
— Rebalanced enemy spawn pacing to smooth early-run difficulty


## Core Features (v0.2.0)
- Core movement, shooting, and auto-fire toggle  
- Three enemy types with distinct HP and behaviors  
- Dynamic difficulty + scaling economy  
- Pause menu (Resume, Restart, Toggle Fire)  
- In-run shop for upgrades (Power, Fire Rate, Ult Dmg)  
- Persistent XP and permanent upgrades saved via `localStorage`  
- Run timer + best-time tracker

---

## Tech Stack
- **HTML5 Canvas** — rendering  
- **JavaScript (ES6)** — game logic & systems  
- **CSS3** — UI & HUD styling  
- **LocalStorage** — save system (no backend required)

---

## Planned Features (v0.3.0 and beyond)

### Combat Upgrades
- Ultimate abilities: **Nova Burst** (AoE) & **Overclock** (double fire rate)
- Dash mechanic with short invulnerability frames  
- Critical hits + status effects (Burn / Shock)

### Enemy Systems
- Elite variants with random modifiers (Fast, Bulky, Explosive)  
- Mini-boss spawns every 2 minutes  
- Smarter triangle AI with ranged attack telegraphs  

### Economy & Progression
- Killstreak and Bounty reward system (bonus coins + XP)  
- Daily challenges & achievement tracking  
- Expanded permanent upgrades for XP & coin gain multipliers  

### Meta Systems
- Persistent “Shop” tab on start menu  
- Player Stats tab (records, upgrade levels, XP totals)  
- Data export/import for save backups  

### Polish & UX
- Audio feedback (shooting, hit, pickup, UI)  
- Camera shake + particle effects  
- Color themes & accessibility settings  


```bash
git clone https://github.com/IsaiahKing2120/Neon-Arena.git
cd Neon-Arena


Design & Development: Isaiah King (@IsaiahKing2120)
Built with love, caffeine, and chaos.
“Survive the storm. Own the arena.”
