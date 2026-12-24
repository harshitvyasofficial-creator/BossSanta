::: {align="center"}
`<img src="https://capsule-render.vercel.app/api?type=waving&color=0:10213F,45:17365F,100:8E192A&height=220&section=header&text=BOSSSANTA&fontSize=64&fontColor=FFD83D&fontAlignY=38&desc=BY%204PLAY%20%E2%80%A2%20VOICE-CONTROLLED%20CHRISTMAS%20ADVENTURE&descSize=16&descAlignY=58&animation=fadeIn" width="100%" alt="BossSanta by 4play banner"/>`{=html}

`<a href="https://git.io/typing-svg">`{=html}
`<img src="https://readme-typing-svg.demolab.com?font=Fredoka&weight=700&size=22&pause=1100&color=FFD83D&center=true&vCenter=true&width=650&lines=YOUR+VOICE.+YOUR+ADVENTURE.;JUMP%2C+COLLECT%2C+FLY%2C+REPEAT!;THREE+FILES.+ZERO+LIBRARIES.+PURE+FUN." alt="Animated BossSanta tagline"/>`{=html}
`</a>`{=html}

`<br/>`{=html}

[![HTML5](https://img.shields.io/badge/HTML5-Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-Responsive-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111827)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![No
dependencies](https://img.shields.io/badge/Dependencies-0-1B7A43?style=for-the-badge)](#-built-with)
[![Game](https://img.shields.io/badge/Genre-Christmas%20Endless%20Runner-D62828?style=for-the-badge)](#-gameplay)

**A festive browser adventure where your voice brings Santa's journey to
life.**

[🎮 Play the Game](#-run-locally) · [✨ Features](#-gameplay) · [🎙️
Voice Controls](#-voice-control) · [🛠️ Tech Stack](#-built-with)
:::

------------------------------------------------------------------------

## 🎅 The Christmas run starts here

**BossSanta by 4play** is a voice-controlled Christmas endless runner
built with just **three files** and browser-native technology. Guide
Santa through snowy worlds, collect treats, dodge obstacles, and enter
magical portals that transform the adventure into a flying sleigh
challenge.

No game engine. No framework. No external game libraries. Just the web
platform and a little Christmas magic.

> **The idea:** Speak to jump, use your keyboard or touch controls when
> you prefer, and see how far you can take Santa.

## 🕹️ Gameplay

  -----------------------------------------------------------------------
  🏃 Endless Runner                   🦌 Flappy Sleigh
  ----------------------------------- -----------------------------------
  Run through festive landscapes,     Enter a Magic Portal and guide
  collect treats and dodge procedural Rudolph's sleigh through airborne
  obstacle patterns.                  pine-tree gates.

  Gifts, spikes, candy towers, moving A different rhythm, new challenge
  hazards and ground gaps.            and a portal-exit bonus.
  -----------------------------------------------------------------------

### ❄️ Explore three festive worlds

-   **Snowy North Pole** --- moonlit mountains, snowy pines and candy
    canes.
-   **Candy Cane Village** --- glowing windows, chimney smoke and
    festive lights.
-   **Northern Lights Forest** --- aurora ribbons, snowy trees and
    glowing lampposts.

### 🎁 Power-ups & combos

-   🛡️ **Shield** --- absorb one collision.
-   🧲 **Treat Magnet** --- pull nearby treats toward Santa for a
    limited time.
-   🚀 **Turbo** --- smash through obstacles while the boost is active.
-   ⭐ **Combo multiplier** --- build your multiplier and boost your
    score.

::: {align="center"}
```{=html}
<!-- Add a gameplay recording or GIF at assets/bosssanta-demo.gif to show an animated preview here. -->
```
`<img src="assets/bosssanta-demo.gif" width="92%" alt="BossSanta gameplay preview — add your gameplay GIF at assets/bosssanta-demo.gif" />`{=html}

`<sub>`{=html}✨ Add your gameplay capture as
`<code>`{=html}assets/bosssanta-demo.gif`</code>`{=html} to display an
animated demo here.`</sub>`{=html}
:::

## 🎙️ Voice control

BossSanta is designed to let you play with your voice, while keeping
keyboard and touch controls available.

### Voice input

-   **Pitch & volume engine:** uses the Web Audio API, microphone input
    and audio analysis to detect vocal activity and pitch.
-   **Speech commands:** where supported, the Web Speech API can
    recognize commands such as `jump`, `up`, `go`, `flap` and `fly`.
-   **Sensitivity:** choose LOW, MED or HIGH to tune the voice trigger.
-   **Visual feedback:** use the microphone indicator and meter to check
    the listening state.

### Controls

  -----------------------------------------------------------------------
  Action                  Desktop                 Mobile
  ----------------------- ----------------------- -----------------------
  Jump / flap             `Space` · `Arrow Up` ·  On-screen **JUMP**
                          `W`                     button or tap

  Fast drop               `Arrow Down` · `S`      Use the in-game control
                                                  if available

  Voice action            Say a supported command Enable microphone and
                          or use the pitch/volume speak
                          trigger                 

  Pause                   In-game pause control   In-game pause control
  -----------------------------------------------------------------------

**Microphone note:** Voice features require permission and a supported
browser. Microphone access generally requires `localhost` or an HTTPS
origin. Speech recognition support varies by browser; keyboard and touch
controls remain the fallback.

## ✨ Highlights

-   🎨 Procedurally rendered, cartoon-style Christmas visuals.
-   🌨️ Layered snowfall, parallax scenery, particles and screen effects.
-   🌀 Two gameplay modes connected by Magic Portals.
-   🌲 Three distinct festive environments.
-   🎙️ Browser-native voice interaction.
-   🔊 Synthesized sound effects using the Web Audio API.
-   📱 Responsive layout and touch-friendly controls.
-   🏆 Persistent best score using `localStorage`.
-   ⏸️ Menu, instructions, playing, paused and game-over states.

## 🛠️ Built with

  -----------------------------------------------------------------------
  Technology                          What it does
  ----------------------------------- -----------------------------------
  **HTML5**                           Page structure and game interface

  **Canvas 2D API**                   Real-time game rendering and
                                      procedural visuals

  **CSS3**                            Theme, responsive layout, HUD and
                                      interface effects

  **Vanilla JavaScript**              Game loop, physics, collisions,
                                      spawning and state management

  **Web Audio API**                   Microphone analysis and synthesized
                                      sound effects

  **Web Speech API**                  Optional spoken-command recognition

  **localStorage**                    Best score and saved preferences
  -----------------------------------------------------------------------

### The three-file build

``` text
BossSanta/
├── index.html    # Game structure, HUD and overlays
├── style.css     # Winter theme, responsive UI and animations
├── script.js     # Rendering, physics, controls, audio and game logic
└── assets/       # Optional project screenshots / README demo GIF
```

The game itself is designed to run without external libraries,
frameworks, game engines or external game assets.

## 🚀 Run locally

You only need a modern browser.

### Option 1 --- VS Code Live Server

1.  Clone or download this repository.
2.  Open the project folder in VS Code.
3.  Open `index.html`.
4.  Start it with the **Live Server** extension.
5.  Visit the local URL shown by Live Server, usually
    `http://127.0.0.1:5500`.

### Option 2 --- Python local server

From the project directory, run:

``` bash
python3 -m http.server 8000
```

Then open:

``` text
http://localhost:8000
```

Stop the server with `Ctrl + C`.

> **Why localhost?** Browsers generally allow microphone access on
> secure origins such as `localhost` and HTTPS, but not on an ordinary
> `file://` page.

## 🎤 Microphone setup & troubleshooting

1.  Open the game through `localhost` or HTTPS.
2.  Click **Enable Microphone** in the game.
3.  Allow microphone access when the browser asks.
4.  Check that the correct input microphone is selected in your
    operating system.
5.  Keep the game tab active while testing voice input.

If the mic indicator stays off, check browser site permissions and your
system microphone privacy settings. If spoken commands are unavailable
in your browser, use the keyboard or on-screen jump button.

## 📱 Responsive experience

BossSanta is intended for desktop, laptop, tablet and mobile browsers.
The game interface adapts to different screen sizes, with touch-friendly
controls for phones.

For the best experience: - Use landscape orientation when the game
layout recommends it. - Keep the browser tab active during play. - Use
headphones if you want to hear the synthesized effects clearly.

## 🧠 Under the hood

The game is organized around a simple state-driven loop:

``` text
MENU
  ↓
INSTRUCTIONS / MIC SETUP
  ↓
PLAYING
  ↔  RUNNER MODE ↔ MAGIC PORTAL ↔ SLEIGH MODE
  ↓
PAUSED / GAME OVER
  ↓
SAVE BEST SCORE
```

The JavaScript handles the animation loop, time-based movement,
collision checks, procedural spawning, voice input, audio feedback and
score tracking. Rendering and gameplay are kept separate from the
HTML/CSS interface as much as practical within the three-file
constraint.

## 🏁 Project principles

-   **Browser-native:** use built-in web APIs instead of adding a
    framework.
-   **Accessible controls:** voice is an option, not a requirement.
-   **Responsive first:** make the experience usable across screen
    sizes.
-   **Performance-aware:** cull off-screen objects and keep per-frame
    work controlled.
-   **Readable code:** keep the project understandable and easy to
    modify.

*Performance depends on the device and browser; 60 FPS is a target, not
a guarantee on every system.*

## 🤝 Contributing

Ideas, bug reports and improvements are welcome!

1.  Fork the repository.
2.  Create a feature branch: `git checkout -b feature/your-idea`
3.  Make your changes.
4.  Test the game in a browser, including keyboard and touch controls.
5.  Open a pull request describing what changed.

Please keep the core project aligned with its three-file, vanilla-web
approach.

## 📜 License

Add your chosen license here before publishing (for example, MIT if you
want to allow broad reuse). If you use third-party artwork, fonts or
other assets in the future, make sure their licenses are compatible and
credit them where required.

------------------------------------------------------------------------

::: {align="center"}
`<img src="https://capsule-render.vercel.app/api?type=waving&color=0:8E192A,50:17365F,100:10213F&height=130&section=footer" width="100%" alt="Winter footer"/>`{=html}

### 🎄 READY TO PLAY BOSSSANTA?

**Your Voice. Your Adventure. Your Christmas.**

Made with ❤️, code and Christmas spirit by **4play**.

`<sub>`{=html}Three files · Zero libraries · One festive
adventure`</sub>`{=html}
:::
