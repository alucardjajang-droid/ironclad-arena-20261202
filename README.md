# Ironclad Arena: World Fighter

[![bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/alucardjajang-droid/ironclad-arena-20261202/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/alucardjajang-droid/ironclad-arena-20261202/reward.svg)](https://make.fun)

A 2.5D arena fighting game for the make.fun best-arcade-game bounty: six
original fighters from six martial arts, an unlockable boss, seven parallax
arenas, and a full arcade ladder — built to run 100% offline in desktop
Chrome from plain static files.

## The game

**Ironclad Arena: World Fighter** — Tekken-style 2.5D fighting, Nusantara
soul. Pick a fighter, climb the ladder through five rivals, then face the
unlockable boss Grandmaster Asura on the Sky Temple roof.

### Fighters

| Fighter | Art | Style |
| --- | --- | --- |
| Raka | Pencak Silat | Balanced, low sweeps, elbow rush |
| Kenji | Karate | Power strikes, deep stance |
| Mei-Lin | Wushu | Fast chains, acrobatic kicks |
| Tae-Ho | Taekwondo | Long-range kicks, jump attacks |
| Tiago | Capoeira | Evasive spins, rising kicks |
| El Toro | Lucha Libre | Grappler, throws and body splashes |
| Grandmaster Asura | ??? | Boss — unlock by clearing the ladder |

### Modes

- **Arcade Ladder** — five opponents plus the boss, score, 3 credits,
  final score + grade (S/A/B/C), local leaderboard.
- **Versus CPU** — one match against the AI (Easy / Normal / Hard).
- **Versus 2P** — local two-player on one keyboard.
- **Training** — dummy with stand / crouch / auto-guard, damage meter,
  hitbox display (Enter).

### Combat

Four attack buttons (LP / RP / LK / RK), three guards (High / Mid / Low),
launcher into juggle, throws with throw-tech, parry, wall splat and wall
bounce, Rage Mode under 25% health, and Rage Art — a cinematic finisher.
Full move lists in-game (title screen → Move List, or pause menu).

### Controls

- **P1:** WASD move/guard, U LP, I RP, J LK, K RK, L parry, Space throw,
  Enter confirm.
- **P2:** arrow keys, numpad 1 LP, 2 RP, 4 LK, 5 RK, 0 parry, Enter throw.
- **Mouse:** all menus, select screens and buttons. **Gamepad:** supported.
- **Pause:** P or Esc. Language EN/ID on the title screen and in Options.

### Sound

Procedural Web Audio — a different BGM groove per arena, plus hit, block,
parry, KO and rage sounds. No audio files, no network requests.

## Play it

Serve the folder and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly — the game is static files only.

## Build (entry submission)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library.

## Tech

- Canvas 2D, fixed 1/60 s step, seeded RNG (mulberry32) — fully
  deterministic: same seed, same fight.
- Skeletal articulated fighters drawn in code — every fighter has a distinct
  silhouette and palette.
- Seven parallax arenas drawn in code: temple, night market, volcano forge,
  bamboo grove, harbour, rice terrace, sky temple.
- Source split by job: `config`, `random`, `i18n`, `storage`, `fighters`,
  `stages`, `input`, `audio`, `combat`, `ai`, `renderer`, `main`, `shots`.

## License

MIT — see [LICENSE](LICENSE).
