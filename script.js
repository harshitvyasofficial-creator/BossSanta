/* ============================================================
   BOSS SANTA BY 4PLAY — Pure Vanilla JS Christmas Voice Runner
   Zero external libraries · HTML5 Canvas · Web Audio API · Web Speech API
   ============================================================ */

(function () {
  'use strict';

  /* ----------------------------------------------------------
     1. CONSTANTS & GAME CONFIGURATION
     ---------------------------------------------------------- */
  const STATES = {
    MENU: 'MENU',
    INSTRUCTIONS: 'INSTRUCTIONS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER'
  };

  const STORAGE_KEYS = {
    HIGH_SCORE: 'bossSanta4play_highScore_v1',
    SOUND: 'bossSanta4play_soundOn_v1',
    MIC_SENS: 'bossSanta4play_micSens_v1'
  };

  // Powerup types & durations
  const POWERUP_TYPES = [
    { id: 'shield', label: 'SHIELD', color: '#38BDF8', icon: '🛡', duration: 0 },
    { id: 'magnet', label: 'MAGNET', color: '#F472B6', icon: '🧲', duration: 8.5 },
    { id: 'turbo',  label: 'TURBO',  color: '#FFD83D', icon: '⚡', duration: 5.2 }
  ];

  // Flappy Sleigh Mode Constants — calm, floaty & voice-friendly!
  const FLAPPY_GRAVITY = 720;
  const FLAPPY_FLAP_MIN = -225;
  const FLAPPY_FLAP_MAX = -315;
  const FLAPPY_FLAP_NORMAL = -275;
  const FLAPPY_SPEED = 265;
  const FLAPPY_GATES_PER_PORTAL = 7;
  const FLAPPY_VOICE_COOLDOWN_MS = 320;
  const PORTAL_INTERVAL_M = 480;   // generous Runner stretch between portals!

  // Virtual world height stays constant so physics & reaction feel identical across devices
  const WORLD_H = 540;
  const GROUND_Y = 434;
  const PLAYER_START_X_RATIO = 0.2;
  const PLAYER_W = 48;
  const PLAYER_H = 62;

  // Tuned jump physics — calm low/medium voice control, high pitch rewards soaring!
  // Low voice (<=170 Hz, -530): peak ~89px, air 0.671s, reach ~205px @ 305px/s
  // Normal key/mid (-625):       peak ~124px, air 0.791s, reach ~241px @ 305px/s, ~403px @ 510px/s
  // High pitch (720+ Hz, -765):  peak ~185px, air 0.968s, reach ~295px @ 305px/s, ~494px @ 510px/s
  const GRAVITY = 1580;
  const JUMP_VEL_MIN = -530;
  const JUMP_VEL_NORMAL = -625;
  const JUMP_VEL_MAX = -765;
  const APEX_GRAVITY_MULT = 0.82; // slight hang-time near jump peak for great game feel
  const COYOTE_TIME = 0.14;       // seconds after leaving edge where jump is still allowed
  const JUMP_BUFFER_TIME = 0.18;  // seconds before landing where queued jump triggers immediately

  // Sound frequency (Hz) to jump height mapping — tuned between LOW & MEDIUM!
  const PITCH_LOW_HZ = 170;       // low voices stay gentle hops
  const PITCH_HIGH_HZ = 720;      // truly high singing/whistling reaches max soar
  const MIC_BOOST_WINDOW = 0.11;  // brief rising-pitch lift without runaway height

  // Speed & difficulty scaling — smooth, festive & voice-friendly pace
  const BASE_SPEED = 305;
  const MAX_SPEED = 510;
  const SPEED_RAMP_PER_SEC = 3.0;
  const BIOME_DISTANCE = 420;     // meters per Christmas world before smooth transition

  // Object caps tuned automatically for mobile vs desktop for locked 60 FPS!
  const IS_TOUCH_MOBILE = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 720;
  const MAX_PARTICLES = IS_TOUCH_MOBILE ? 96 : 165;
  const MAX_FLOATING_TEXTS = 18;
  const BUBBLE_COUNT = IS_TOUCH_MOBILE ? 26 : 40;
  const SPEED_LINE_COUNT = IS_TOUCH_MOBILE ? 8 : 12;
  const MAX_SNACKS = 42;
  const MAX_OBSTACLES = 16;
  const MAX_RINGS = 14;
  const OFFSCREEN_CULL_X = -24; // delete immediately once past left edge of screen

  const VOICE_COMMANDS = new Set(['jump', 'up', 'go', 'flap', 'fly']);
  const MIC_JUMP_COOLDOWN_MS = 250;

  const MIC_SENS_PRESETS = [
    { id: 'LOW',  rmsThresh: 0.052, label: 'LOW' },
    { id: 'MED',  rmsThresh: 0.032, label: 'MED' },
    { id: 'HIGH', rmsThresh: 0.018, label: 'HIGH' }
  ];

  // Collectibles: juicy fruits + festive Christmas treats!
  const SNACK_TYPES = [
    { id: 'candy',      label: 'Candy',      points: 10, weight: 16, r: 17, color: '#D62828' },
    { id: 'chips',      label: 'Cookie',     points: 15, weight: 15, r: 20, color: '#C68B59' },
    { id: 'orange',     label: 'Orange',     points: 20, weight: 14, r: 19, color: '#FF9500' },
    { id: 'watermelon', label: 'Melon',      points: 20, weight: 13, r: 20, color: '#FF4D6D' },
    { id: 'donut',      label: 'Ornament',   points: 20, weight: 10, r: 19, color: '#2D9CDB' },
    { id: 'strawberry', label: 'Berry',      points: 25, weight: 11, r: 19, color: '#E52B50' },
    { id: 'burger',     label: 'Cocoa',      points: 25, weight: 8,  r: 20, color: '#8D5524' },
    { id: 'mango',      label: 'Mango',      points: 30, weight: 7,  r: 20, color: '#FFC400' },
    { id: 'fanta',      label: 'Boss Star',  points: 50, weight: 6,  r: 22, color: '#FFD83D', rare: true }
  ];
  const RARE_FANTA = SNACK_TYPES[SNACK_TYPES.length - 1];
  const FRUIT_ONLY_TYPES = SNACK_TYPES.filter((s) =>
    s.id === 'orange' || s.id === 'watermelon' || s.id === 'strawberry' || s.id === 'mango'
  );

  const GAME_OVER_QUIPS = [
    'Ho ho oh no! One more run?',
    'Frosty wipeout! BossSanta rises again!',
    'So close to the chimney top!',
    'Merry try! Beat that high score!'
  ];

  /* ----------------------------------------------------------
     2. THREE DISTINCT CHRISTMAS ENVIRONMENTS
     ---------------------------------------------------------- */
  const BIOMES = [
    {
      id: 'northpole',
      name: 'SNOWY NORTH POLE',
      skyTop: [18, 42, 82],
      skyMid: [38, 92, 152],
      skyBottom: [216, 240, 255],
      hillFar: [140, 192, 232],
      hillMid: [27, 110, 68],
      groundTop: [248, 252, 255],
      groundRim: [198, 234, 255],
      groundBody: [148, 28, 38],
      groundStripe: [110, 18, 28],
      cloudColor: [240, 249, 255],
      sunColor: [255, 244, 184],
      accent: [214, 40, 40]
    },
    {
      id: 'village',
      name: 'CANDY CANE VILLAGE',
      skyTop: [62, 18, 52],
      skyMid: [155, 25, 42],
      skyBottom: [255, 198, 122],
      hillFar: [108, 28, 48],
      hillMid: [68, 22, 42],
      groundTop: [255, 248, 242],
      groundRim: [255, 214, 184],
      groundBody: [30, 108, 62],
      groundStripe: [20, 82, 45],
      cloudColor: [255, 228, 214],
      sunColor: [255, 220, 108],
      accent: [255, 216, 61]
    },
    {
      id: 'aurora',
      name: 'NORTHERN LIGHTS FOREST',
      skyTop: [10, 22, 48],
      skyMid: [20, 92, 88],
      skyBottom: [120, 236, 196],
      hillFar: [18, 58, 74],
      hillMid: [16, 78, 56],
      groundTop: [242, 255, 250],
      groundRim: [162, 245, 218],
      groundBody: [28, 44, 78],
      groundStripe: [42, 68, 114],
      cloudColor: [200, 248, 236],
      sunColor: [255, 236, 148],
      accent: [52, 211, 153]
    }
  ];

  /* ----------------------------------------------------------
     3. MATH & COLOR UTILITIES
     ---------------------------------------------------------- */
  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function rgbCss(a, b, t, alpha) {
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return alpha !== undefined ? `rgba(${r},${g},${bl},${alpha})` : `rgb(${r},${g},${bl})`;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function safeReadStorage(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore storage quota or private browsing errors
    }
  }

  /* ----------------------------------------------------------
     4. WEB AUDIO API SOUND MANAGER (Original Synth SFX)
     ---------------------------------------------------------- */
  class AudioManager {
    constructor() {
      this.ctx = null;
      this.enabled = safeReadStorage(STORAGE_KEYS.SOUND, '1') !== '0';
      this.noiseBuffer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        try {
          this.ctx = new AudioCtx();
          this._createNoiseBuffer();
        } catch (_) {
          return;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _createNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      safeWriteStorage(STORAGE_KEYS.SOUND, this.enabled ? '1' : '0');
    }

    toggle() {
      this.setEnabled(!this.enabled);
      if (this.enabled) {
        this.unlock();
        this.playButton();
      }
      return this.enabled;
    }

    _ready() {
      return this.enabled && this.ctx && this.ctx.state === 'running';
    }

    _tone(type, freqStart, freqEnd, duration, gainPeak, startDelay = 0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + startDelay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(duration, filterFreq, gainPeak, startDelay = 0) {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + startDelay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(1.8, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playButton() {
      this._tone('triangle', 460, 690, 0.08, 0.14);
    }

    playJump() {
      this._tone('triangle', 220, 580, 0.17, 0.18);
      this._tone('sine', 340, 740, 0.13, 0.08, 0.02);
      this._noise(0.06, 2100, 0.045);
    }

    playLand() {
      this._tone('sine', 120, 52, 0.09, 0.12);
    }

    playCollect(isRare, combo = 1) {
      const boost = Math.min(combo - 1, 6) * 28;
      if (isRare) {
        this._tone('triangle', 523.25 + boost, 659.25 + boost, 0.11, 0.16, 0);
        this._tone('triangle', 659.25 + boost, 783.99 + boost, 0.12, 0.16, 0.06);
        this._tone('sine', 1046.5 + boost, 1318.5 + boost, 0.22, 0.15, 0.12);
        this._noise(0.08, 3600, 0.04, 0.04);
      } else {
        this._tone('sine', 540 + boost, 880 + boost, 0.11, 0.14, 0);
        this._tone('triangle', 760 + boost, 1120 + boost, 0.09, 0.08, 0.04);
      }
    }

    playHit() {
      this._noise(0.18, 700, 0.22, 0);
      this._tone('sawtooth', 210, 64, 0.24, 0.16, 0);
    }

    playGameOver() {
      this._tone('triangle', 350, 260, 0.18, 0.16, 0.08);
      this._tone('triangle', 260, 196, 0.2, 0.15, 0.23);
      this._tone('sawtooth', 180, 92, 0.36, 0.12, 0.4);
    }

    playNewRecord() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone('triangle', n, n * 1.01, 0.22, 0.16, idx * 0.095);
      });
    }

    playBiome() {
      this._tone('sine', 392, 784, 0.28, 0.09, 0);
      this._tone('sine', 587, 1174, 0.3, 0.07, 0.08);
    }

    playPowerup() {
      this._tone('triangle', 440, 660, 0.1, 0.13, 0);
      this._tone('triangle', 660, 880, 0.11, 0.13, 0.06);
      this._tone('sine', 880, 1320, 0.2, 0.12, 0.12);
    }

    playShieldBreak() {
      this._noise(0.16, 2600, 0.18, 0);
      this._tone('sawtooth', 520, 140, 0.22, 0.12, 0);
    }

    playPortal() {
      this._tone('sine', 260, 920, 0.35, 0.14, 0);
      this._tone('triangle', 520, 1240, 0.38, 0.1, 0.06);
      this._noise(0.2, 1600, 0.08, 0);
    }

    playFlap() {
      this._tone('triangle', 260, 480, 0.11, 0.12, 0);
      this._noise(0.05, 1900, 0.04, 0);
    }

    playSmash() {
      this._noise(0.14, 900, 0.18, 0);
      this._tone('triangle', 320, 120, 0.14, 0.14, 0);
    }
  }

  /* ----------------------------------------------------------
     5. DUAL-MODE MICROPHONE ENGINE
        - Primary: Web Audio API getUserMedia + AnalyserNode
          (works offline, ultra-low latency, real-time Hz pitch -> jump height!)
        - Companion: Web Speech API (optional word flash: "JUMP"/"UP"/"GO")
     ---------------------------------------------------------- */
  class VoiceController {
    constructor({ onJumpTrigger, onPitchSustain, onWordHeard, onStatusChange, onMeterUpdate }) {
      this.onJumpTrigger = onJumpTrigger;
      this.onPitchSustain = onPitchSustain;
      this.onWordHeard = onWordHeard;
      this.onStatusChange = onStatusChange;
      this.onMeterUpdate = onMeterUpdate;

      this.mediaSupported = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.speechSupported = Boolean(SpeechRec);
      this.SpeechRec = SpeechRec || null;

      // Sensitivity preset persisted in localStorage
      const savedSens = parseInt(safeReadStorage(STORAGE_KEYS.MIC_SENS, '1'), 10);
      this.sensIndex = Number.isFinite(savedSens) ? clamp(savedSens, 0, MIC_SENS_PRESETS.length - 1) : 1;

      // Web Audio live stream state
      this.audioCtx = null;
      this.stream = null;
      this.sourceNode = null;
      this.analyser = null;
      this.timeBuf = null;
      this.freqBuf = null;
      this.pollTimer = null;

      // Live detection state
      this.active = false;
      this.permissionDenied = false;
      this.status = this.mediaSupported || this.speechSupported ? 'idle' : 'unsupported';
      this.noiseFloor = 0.008;
      this.prevRms = 0;
      this.smoothedFreq = 0;
      this._bars = [0, 0, 0, 0, 0];
      this.soundActive = false;
      this.lastJumpAt = 0;
      this.lastWordAt = 0;
      this.heardResetTimer = null;

      // Optional SpeechRecognition companion
      this.recognition = null;
      this.speechRunning = false;
      this.speechRestartTimer = null;
      this.speechDisabledByError = false;
      this.handledWordCounts = new Map();

      this._bindVisibility();
      this._emitStatus();
    }

    getSensitivity() {
      return MIC_SENS_PRESETS[this.sensIndex];
    }

    getThreshold() {
      const preset = this.getSensitivity();
      // Gently adapt above quiet room floor without ever forcing the player to shout!
      const adapted = Math.min(preset.rmsThresh + 0.018, this.noiseFloor * 1.4 + 0.006);
      return Math.min(0.11, Math.max(preset.rmsThresh, adapted));
    }

    cycleSensitivity() {
      this.sensIndex = (this.sensIndex + 1) % MIC_SENS_PRESETS.length;
      safeWriteStorage(STORAGE_KEYS.MIC_SENS, this.sensIndex);
      return this.getSensitivity();
    }

    _bindVisibility() {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.recognition && this.speechRunning) {
          this._clearSpeechTimer();
          try { this.recognition.stop(); } catch (_) {}
        } else if (!document.hidden && this.active && this.speechSupported && !this.speechDisabledByError) {
          this._scheduleSpeechRestart(350);
        }
      });
    }

    async toggle() {
      if (this.active) {
        this.stop();
        return false;
      }
      await this.start();
      return this.active;
    }

    async start() {
      if (!this.mediaSupported && !this.speechSupported) {
        this.status = 'unsupported';
        this._emitStatus('MIC UNAVAILABLE', 'Use Space, ↑ or Tap button');
        return;
      }

      // Check secure context when getUserMedia isn't allowed on file:// or remote HTTP
      const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '::1';
      if (!this.mediaSupported && location.protocol === 'file:') {
        this.status = 'error';
        this._emitStatus('NEEDS LOCALHOST', 'Open via http://localhost for mic');
        return;
      }

      this.permissionDenied = false;
      this.status = 'listening';
      this._emitStatus('REQUESTING MIC…', 'Click Allow in browser prompt');

      // 1) Start Web Audio real-time microphone analyzer (PRIMARY!)
      if (this.mediaSupported) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
          this.stream = stream;

          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!this.audioCtx) {
            this.audioCtx = new AudioCtx();
          }
          if (this.audioCtx.state === 'suspended') {
            await this.audioCtx.resume();
          }

          this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 2048;
          this.analyser.smoothingTimeConstant = 0.62;
          this.sourceNode.connect(this.analyser);

          this.timeBuf = new Float32Array(this.analyser.fftSize);
          this.freqBuf = new Uint8Array(this.analyser.frequencyBinCount);

          this.active = true;
          this.noiseFloor = 0.008;
          this.prevRms = 0;
          this.smoothedFreq = 0;
          this.soundActive = false;
          this.status = 'listening';
          this._emitStatus();

          this._startPollLoop();
        } catch (err) {
          const name = err && err.name ? err.name : '';
          this.active = false;

          if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
            this.permissionDenied = true;
            this.status = 'denied';
            if (location.protocol === 'file:' && !isLocal) {
              this._emitStatus('MIC BLOCKED (file://)', 'Serve via http://localhost or HTTPS');
            } else {
              this._emitStatus('MIC BLOCKED', 'Allow microphone in browser bar');
            }
            return;
          }
          if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            this.status = 'error';
            this._emitStatus('NO MIC FOUND', 'Plug in mic or use Space/Tap');
            return;
          }
          if (name === 'NotReadableError' || name === 'TrackStartError') {
            this.status = 'error';
            this._emitStatus('MIC IN USE', 'Close other mic apps & retry');
            return;
          }
          this.status = 'error';
          this._emitStatus('MIC ERROR', 'Tap to retry · Keys still work');
          return;
        }
      }

      // 2) Start optional Web Speech API word detector in parallel (best-effort only!)
      if (this.speechSupported && !this.speechDisabledByError) {
        this._startSpeechCompanion();
      }
    }

    stop() {
      this.active = false;
      this.soundActive = false;
      this.smoothedFreq = 0;

      if (this.pollTimer !== null) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      if (this.heardResetTimer !== null) {
        clearTimeout(this.heardResetTimer);
        this.heardResetTimer = null;
      }
      this._clearSpeechTimer();

      if (this.recognition && this.speechRunning) {
        try { this.recognition.stop(); } catch (_) {}
      }
      this.speechRunning = false;

      if (this.sourceNode) {
        try { this.sourceNode.disconnect(); } catch (_) {}
        this.sourceNode = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
      }
      this.analyser = null;

      this.onMeterUpdate({ active: false, rms: 0, threshold: 0.25, freqHz: 0, bars: [0, 0, 0, 0, 0] });

      if (!this.permissionDenied) {
        this.status = this.mediaSupported || this.speechSupported ? 'idle' : 'unsupported';
        this._emitStatus();
      }
    }

    _startPollLoop() {
      if (this.pollTimer !== null) clearInterval(this.pollTimer);
      this.pollTimer = setInterval(() => this._analyzeFrame(), 32); // ~31 Hz low-overhead polling
    }

    _analyzeFrame() {
      if (!this.active || !this.analyser || !this.audioCtx) return;
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      this.analyser.getFloatTimeDomainData(this.timeBuf);
      this.analyser.getByteFrequencyData(this.freqBuf);

      // Compute RMS loudness
      let sumSq = 0;
      for (let i = 0; i < this.timeBuf.length; i++) {
        const s = this.timeBuf[i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / this.timeBuf.length);

      // Slowly adapt noise floor ONLY during genuine quiet moments (capped low!)
      const basePresetThresh = this.getSensitivity().rmsThresh;
      if (!this.soundActive && rms < basePresetThresh * 0.85) {
        this.noiseFloor = lerp(this.noiseFloor, Math.min(rms, 0.018), 0.035);
      }

      const baseThreshold = this.getThreshold();
      // Keep threshold effortless in both modes; Flappy stays calm via physics instead of forcing shouts!
      const threshold = gameMode === 'FLAPPY' ? baseThreshold * 1.08 : baseThreshold;
      let freqHz = 0;

      // Detect pitch whenever voice energy is notable
      if (rms > baseThreshold * 0.5) {
        const detected = this._detectPitchHz(this.timeBuf, this.freqBuf, this.audioCtx.sampleRate);
        if (detected > 0) {
          this.smoothedFreq = this.smoothedFreq > 0 ? lerp(this.smoothedFreq, detected, 0.45) : detected;
          freqHz = this.smoothedFreq;
        }
      } else {
        this.smoothedFreq = lerp(this.smoothedFreq, 0, 0.25);
        freqHz = this.smoothedFreq > 55 ? this.smoothedFreq : 0;
      }

      // Compute 5 live spectrum bars (low-mid-high human voice range ~80Hz-2400Hz)
      const bars = this._computeSpectrumBars(this.freqBuf, this.audioCtx.sampleRate);

      // Push live meter visuals to UI
      this.onMeterUpdate({
        active: true,
        rms,
        threshold,
        freqHz: Math.round(freqHz),
        bars
      });

      const now = performance.now();
      const cooldown = gameMode === 'FLAPPY' ? FLAPPY_VOICE_COOLDOWN_MS : MIC_JUMP_COOLDOWN_MS;
      const aboveStart = rms >= threshold;
      const belowRelease = rms < threshold * 0.8;
      // Detect fresh syllable / new word even while speaking continuously!
      const freshOnset = this.soundActive && rms > this.prevRms * 1.38 && now - this.lastJumpAt >= cooldown;

      if (aboveStart) {
        const effectiveHz = freqHz > 65 ? freqHz : 185;
        const pitchPower = this._freqToJumpPower(effectiveHz);

        if ((!this.soundActive || freshOnset) && now - this.lastJumpAt >= cooldown) {
          this.soundActive = true;
          this.lastJumpAt = now;
          this._flashSound(Math.round(effectiveHz));
          this.onJumpTrigger(Math.round(effectiveHz), pitchPower);
        } else if (gameMode !== 'FLAPPY' || rms >= threshold * 1.15) {
          this.onPitchSustain(Math.round(effectiveHz), pitchPower);
        }
      } else if (belowRelease) {
        this.soundActive = false;
      }

      this.prevRms = rms;
    }

    _detectPitchHz(buf, freqBuf, sampleRate) {
      // Normalized autocorrelation across human voice / whistle lags (75 Hz - 950 Hz)
      const size = buf.length;
      const minLag = Math.floor(sampleRate / 950);
      const maxLag = Math.min(Math.floor(size * 0.48), Math.floor(sampleRate / 75));

      let bestLag = -1;
      let bestCorr = 0;

      // Subsample slightly (step = 2) for fast CPU efficiency
      const sampleLen = Math.floor(size / 2);
      for (let lag = minLag; lag <= maxLag; lag++) {
        let sumProd = 0;
        let sumA = 0;
        let sumB = 0;
        for (let i = 0; i < sampleLen; i += 2) {
          const a = buf[i];
          const b = buf[i + lag];
          sumProd += a * b;
          sumA += a * a;
          sumB += b * b;
        }
        const denom = Math.sqrt(sumA * sumB);
        if (denom > 0.0001) {
          const corr = sumProd / denom;
          if (corr > bestCorr) {
            bestCorr = corr;
            bestLag = lag;
          }
        }
      }

      if (bestCorr >= 0.54 && bestLag > 0) {
        return sampleRate / bestLag;
      }

      // Anti-harmonic FFT fallback: prefer lowest strong fundamental peak (85–520 Hz)
      // so a low voice's loud upper harmonics don't trigger an accidental high jump!
      const binHz = sampleRate / (freqBuf.length * 2);
      const minBin = Math.max(1, Math.floor(85 / binHz));
      const maxBin = Math.min(freqBuf.length - 2, Math.floor(520 / binHz));
      let maxVal = 40;
      for (let b = minBin; b <= maxBin; b++) {
        if (freqBuf[b] > maxVal) maxVal = freqBuf[b];
      }
      if (maxVal <= 40) return 0;

      const fundThresh = maxVal * 0.65;
      for (let b = minBin; b <= maxBin; b++) {
        const v = freqBuf[b];
        if (v >= fundThresh && v >= freqBuf[b - 1] && v >= freqBuf[b + 1]) {
          return b * binHz;
        }
      }
      return 0;
    }

    _freqToJumpPower(hz) {
      // Conservative ease-in curve: keeps low & normal voices between LOW and MEDIUM!
      // 170Hz -> 0.00 | 250Hz -> 0.07 | 350Hz -> 0.22 | 460Hz -> 0.42 | 600Hz -> 0.72 | 720Hz -> 1.00
      const norm = clamp((hz - PITCH_LOW_HZ) / (PITCH_HIGH_HZ - PITCH_LOW_HZ), 0, 1);
      return Math.pow(norm, 1.35);
    }

    _computeSpectrumBars(freqBuf, sampleRate) {
      const binHz = sampleRate / (freqBuf.length * 2);
      const bands = [
        [80, 190],
        [190, 340],
        [340, 560],
        [560, 920],
        [920, 1800]
      ];
      for (let i = 0; i < 5; i++) {
        const bStart = Math.max(1, Math.floor(bands[i][0] / binHz));
        const bEnd = Math.min(freqBuf.length - 1, Math.ceil(bands[i][1] / binHz));
        let maxV = 0;
        for (let b = bStart; b <= bEnd; b++) {
          if (freqBuf[b] > maxV) maxV = freqBuf[b];
        }
        this._bars[i] = clamp(maxV / 220, 0, 1);
      }
      return this._bars;
    }

    _flashSound(hz) {
      this.status = 'heard';
      const power = this._freqToJumpPower(hz);
      const isFlappy = gameMode === 'FLAPPY';
      const label = isFlappy
        ? (power >= 0.55 ? 'HIGH FLAP!' : 'FLAP!')
        : (power >= 0.65 ? 'SOAR!' : power >= 0.25 ? 'JUMP!' : 'HOP!');
      this._emitStatus(`${label} · ${hz} Hz`, isFlappy ? 'Hum or tap to fly through trees!' : 'Low voice = hop · High pitch = soar!');
      if (this.heardResetTimer !== null) clearTimeout(this.heardResetTimer);
      this.heardResetTimer = setTimeout(() => {
        this.heardResetTimer = null;
        if (this.active) {
          this.status = 'listening';
          this._emitStatus();
        }
      }, 360);
    }

    /* Optional SpeechRecognition companion (never blocks the Web Audio mic!) */
    _startSpeechCompanion() {
      if (!this.SpeechRec || this.speechDisabledByError) return;
      if (!this.recognition) {
        const rec = new this.SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.maxAlternatives = 3;

        rec.onstart = () => {
          this.speechRunning = true;
          this.handledWordCounts.clear();
        };

        rec.onresult = (event) => {
          const now = performance.now();
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const prevCount = this.handledWordCounts.get(i) || 0;
            let maxWords = prevCount;
            let matched = null;

            for (let a = 0; a < result.length; a++) {
              const raw = (result[a].transcript || '').toLowerCase().trim();
              if (!raw) continue;
              const words = raw.split(/[^a-z]+/).filter(Boolean);
              if (words.length > maxWords) maxWords = words.length;
              for (let w = prevCount; w < words.length; w++) {
                if (VOICE_COMMANDS.has(words[w])) {
                  matched = words[w];
                  break;
                }
              }
              if (matched) break;
            }

            if (matched) {
              this.handledWordCounts.set(i, maxWords);
              if (now - this.lastWordAt >= 320) {
                this.lastWordAt = now;
                const hz = Math.round(this.smoothedFreq > 65 ? this.smoothedFreq : 210);
                this.onWordHeard(matched, hz, this._freqToJumpPower(hz));
              }
            } else if (result.isFinal) {
              this.handledWordCounts.delete(i);
            } else if (maxWords > prevCount) {
              this.handledWordCounts.set(i, maxWords);
            }
          }
        };

        rec.onerror = (event) => {
          const err = event && event.error ? event.error : '';
          if (err === 'network' || err === 'not-allowed' || err === 'service-not-allowed') {
            // Silently disable speech companion; real-time Web Audio mic keeps running!
            this.speechDisabledByError = true;
            this._clearSpeechTimer();
          }
        };

        rec.onend = () => {
          this.speechRunning = false;
          this.handledWordCounts.clear();
          if (this.active && !this.speechDisabledByError && !document.hidden) {
            this._scheduleSpeechRestart(450);
          }
        };

        this.recognition = rec;
      }

      try {
        this.recognition.start();
      } catch (_) {
        // Ignore if already started
      }
    }

    _clearSpeechTimer() {
      if (this.speechRestartTimer !== null) {
        clearTimeout(this.speechRestartTimer);
        this.speechRestartTimer = null;
      }
    }

    _scheduleSpeechRestart(delayMs) {
      this._clearSpeechTimer();
      this.speechRestartTimer = setTimeout(() => {
        this.speechRestartTimer = null;
        if (this.active && !this.speechRunning && !this.speechDisabledByError) {
          this._startSpeechCompanion();
        }
      }, delayMs);
    }

    _emitStatus(customTitle, customSub) {
      let title = customTitle;
      let sub = customSub;

      if (!title) {
        switch (this.status) {
          case 'listening':
            title = 'MIC LIVE';
            sub = 'Speak, hum or whistle to jump!';
            break;
          case 'heard':
            title = 'SOUND DETECTED!';
            sub = 'Higher pitch jumps higher!';
            break;
          case 'denied':
            title = 'MIC BLOCKED';
            sub = 'Allow microphone in browser bar';
            break;
          case 'unsupported':
            title = 'MIC UNAVAILABLE';
            sub = 'Use Space, ↑ or Tap button';
            break;
          case 'error':
            title = 'MIC ERROR';
            sub = 'Tap to retry · Keys still work';
            break;
          default:
            title = 'MIC OFF';
            sub = 'Tap to enable sound jump';
            break;
        }
      }

      this.onStatusChange(this.status, title, sub);
    }
  }

  /* ----------------------------------------------------------
     6. DOM REFERENCES
     ---------------------------------------------------------- */
  const appEl = document.getElementById('app');
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const previewCanvas = document.getElementById('preview-canvas');
  const previewCtx = previewCanvas.getContext('2d');

  // Cached static gradients keyed per 2D context (avoids per-frame gradient allocations)
  const staticGradCache = new WeakMap();
  function getSantaGrads(c) {
    let entry = staticGradCache.get(c);
    if (!entry) {
      const coat = c.createLinearGradient(-18, -42, 18, -14);
      coat.addColorStop(0, '#F03E3E');
      coat.addColorStop(0.55, '#D62828');
      coat.addColorStop(1, '#9B111E');

      const head = c.createRadialGradient(-2, -55, 3, 2, -50, 19);
      head.addColorStop(0, '#FFE7D4');
      head.addColorStop(1, '#FFC8A2');

      const hat = c.createLinearGradient(-16, -78, 16, -56);
      hat.addColorStop(0, '#F03E3E');
      hat.addColorStop(0.6, '#D62828');
      hat.addColorStop(1, '#9B111E');

      const sleigh = c.createLinearGradient(-42, -4, 18, 18);
      sleigh.addColorStop(0, '#D62828');
      sleigh.addColorStop(1, '#8A0F1A');

      entry = { coat, head, hat, sleigh };
      staticGradCache.set(c, entry);
    }
    return entry;
  }

  const ui = {
    hud: document.getElementById('hud'),
    hudScore: document.getElementById('hud-score'),
    hudSnacks: document.getElementById('hud-snacks'),
    hudBest: document.getElementById('hud-best'),
    hudCombo: document.getElementById('hud-combo'),
    hudZoneBadge: document.getElementById('hud-zone-badge'),
    hudModeBadge: document.getElementById('hud-mode-badge'),
    puShield: document.getElementById('pu-shield'),
    puMagnet: document.getElementById('pu-magnet'),
    puMagnetFill: document.getElementById('pu-magnet-fill'),
    puTurbo: document.getElementById('pu-turbo'),
    puTurboFill: document.getElementById('pu-turbo-fill'),
    desktopHint: document.getElementById('desktop-hint'),
    hudMicBtn: document.getElementById('hud-mic-btn'),
    hudMicTitle: document.getElementById('hud-mic-title'),
    hudMicSub: document.getElementById('hud-mic-sub'),
    hudWaveBars: document.getElementById('hud-wave-bars'),
    hudWaveBarItems: Array.from(document.querySelectorAll('#hud-wave-bars i')),
    micMeter: document.getElementById('mic-meter'),
    micLevelFill: document.getElementById('mic-level-fill'),
    micThresholdMark: document.getElementById('mic-threshold-mark'),
    micPitchFill: document.getElementById('mic-pitch-fill'),
    micFreqReadout: document.getElementById('mic-freq-readout'),
    hudSensBtn: document.getElementById('hud-sens-btn'),
    hudSoundBtn: document.getElementById('hud-sound-btn'),
    hudPauseBtn: document.getElementById('hud-pause-btn'),
    hudFullscreenBtn: document.getElementById('hud-fullscreen-btn'),
    touchJumpBtn: document.getElementById('touch-jump-btn'),
    touchJumpLabel: document.getElementById('touch-jump-label'),

    menuScreen: document.getElementById('screen-menu'),
    menuHighScore: document.getElementById('menu-highscore'),
    menuSoundBtn: document.getElementById('menu-sound-btn'),
    menuSoundLabel: document.getElementById('menu-sound-label'),
    menuFullscreenBtn: document.getElementById('menu-fullscreen-btn'),
    menuMicBtn: document.getElementById('menu-mic-btn'),
    menuMicTitle: document.getElementById('menu-mic-title'),
    menuMicSub: document.getElementById('menu-mic-sub'),
    btnPlay: document.getElementById('btn-play'),
    btnHow: document.getElementById('btn-how'),

    instructionsScreen: document.getElementById('screen-instructions'),
    btnCloseHow: document.getElementById('btn-close-how'),
    btnHowBack: document.getElementById('btn-how-back'),
    btnHowPlay: document.getElementById('btn-how-play'),

    pauseScreen: document.getElementById('screen-pause'),
    pauseScore: document.getElementById('pause-score'),
    pauseSnacks: document.getElementById('pause-snacks'),
    pauseBest: document.getElementById('pause-best'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseMenu: document.getElementById('btn-pause-menu'),

    gameOverScreen: document.getElementById('screen-gameover'),
    newRecordBanner: document.getElementById('new-record-banner'),
    gameOverReason: document.getElementById('gameover-reason'),
    goScore: document.getElementById('go-score'),
    goBest: document.getElementById('go-best'),
    goSnacks: document.getElementById('go-snacks'),
    goDistance: document.getElementById('go-distance'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnGoMenu: document.getElementById('btn-go-menu'),

    biomeToast: document.getElementById('biome-toast'),
    biomeToastTitle: document.getElementById('biome-toast-title'),
    voiceFlash: document.getElementById('voice-flash'),
    portalFlash: document.getElementById('portal-flash')
  };

  /* ----------------------------------------------------------
     7. GAME STATE & WORLD VARIABLES
     ---------------------------------------------------------- */
  let gameState = STATES.MENU;
  let gameMode = 'RUNNER'; // 'RUNNER' | 'FLAPPY' (Reindeer Sleigh!)
  let highScore = parseInt(safeReadStorage(STORAGE_KEYS.HIGH_SCORE, '0'), 10) || 0;

  // Responsive viewport state
  let cssW = window.innerWidth;
  let cssH = window.innerHeight;
  let viewScale = 1;
  let worldW = 960;
  let offsetY = 0;

  // Score & run tracking
  let distance = 0;
  let bonusScore = 0;
  let displayScore = 0;
  let snacksCollected = 0;
  let comboCount = 0;
  let comboTimer = 0;
  let speed = BASE_SPEED;
  let elapsedTime = 0;
  let runTime = 0;
  let scrollDist = 0;
  let isNewHighScore = false;
  let beatRecordThisRun = false;

  // Portal & Flappy Sleigh progression
  let nextPortalDistance = 360;
  let portalSpawned = false;
  let flappyGatesPassed = 0;
  let flappyGatesSpawned = 0;
  let nextPipeX = 680;
  let flappyExitPortal = null;
  let portalFlashTimeout = null;

  // Powerups state
  const powerups = {
    shield: false,
    magnetTimer: 0,
    turboTimer: 0,
    invulnTimer: 0
  };

  // Biome transition state
  let currentBiomeIndex = 0;
  let prevBiomeIndex = 0;
  let biomeTransition = 1;
  let toastTimeout = null;
  let voiceFlashTimeout = null;

  // Screen shake, directional punch & micro hit-stop juice
  let shakeTime = 0;
  let shakeStrength = 0;
  let hitStopTimer = 0;

  // Player physics object
  const player = {
    x: 150,
    y: GROUND_Y - PLAYER_H,
    w: PLAYER_W,
    h: PLAYER_H,
    vy: 0,
    grounded: true,
    alive: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    bufferedPower: null,
    bufferedSource: 'key',
    micBoostTimer: 0,
    fastFalling: false,
    runPhase: 0,
    squashX: 1,
    squashY: 1,
    tilt: 0,
    stepParticleTimer: 0,
    dizzyTimer: 0
  };

  // World entities (driven by unified non-overlapping chunk generator!)
  let obstacles = [];
  let snacks = [];
  let powerupItems = [];
  let portals = [];
  let treePipes = [];
  let gaps = [];
  let platforms = [];
  let nextChunkX = 780;
  let lastChunkId = '';
  let lastHudCache = {
    score: -1,
    snacks: -1,
    best: -1,
    combo: -1,
    biome: '',
    mode: '',
    shield: null,
    magPct: -1,
    turboPct: -1
  };

  // Cached sky/mist/moon gradients (rebuilt ONLY on resize or biome fade — zero per-frame allocations!)
  let skyGradCache = { key: '', sky: null, mist: null, moon: null, sunX: 0, sunY: 0 };

  // Pooled / capped visual effects
  let particles = [];
  let rings = [];
  let floatingTexts = [];
  let bubbles = [];
  let clouds = [];
  let speedLines = [];

  /* ----------------------------------------------------------
     8. AUDIO & VOICE CONTROLLERS
     ---------------------------------------------------------- */
  const audio = new AudioManager();

  const voice = new VoiceController({
    onJumpTrigger(hz, pitchPower) {
      if (gameState !== STATES.PLAYING || !player.alive) return;
      if (gameMode === 'FLAPPY') {
        showVoiceFlash(pitchPower >= 0.55 ? `HIGH FLAP! ${hz}Hz` : `FLAP! ${hz}Hz`);
        requestFlap('mic', pitchPower);
        return;
      }
      const tier = pitchPower >= 0.65 ? 'SOAR' : pitchPower >= 0.25 ? 'JUMP' : 'HOP';
      showVoiceFlash(`${tier}! ${hz}Hz`);
      requestJump('mic', pitchPower, hz);
    },
    onPitchSustain(hz, pitchPower) {
      if (gameState !== STATES.PLAYING || !player.alive) return;
      if (gameMode === 'FLAPPY') {
        // Gentle capped anti-gravity glide when steadily humming (never rockets into the ceiling!)
        if (player.vy > -120) {
          const glide = lerp(180, 420, pitchPower);
          player.vy = Math.max(-170, player.vy - glide * 0.032);
        }
        return;
      }
      // Gentle pitch lift only right after takeoff so low voices stay calm!
      if (!player.grounded && player.micBoostTimer > 0 && player.vy < -180) {
        const targetVel = lerp(JUMP_VEL_MIN, JUMP_VEL_MAX, pitchPower);
        if (targetVel < player.vy - 24) {
          player.vy = lerp(player.vy, targetVel, 0.22);
          if (Math.random() < 0.35) {
            spawnParticles(player.x + player.w * 0.5, player.y + player.h, 1, {
              colors: ['#FFD83D', '#F8FAFF', '#D62828'],
              speedMin: 20,
              speedMax: 70,
              sizeMin: 3,
              sizeMax: 5.5,
              gravity: 140,
              lifeMin: 0.16,
              lifeMax: 0.28,
              shape: 'star'
            });
          }
        }
      }
    },
    onWordHeard(word, hz, pitchPower) {
      if (gameState !== STATES.PLAYING || !player.alive) return;
      showVoiceFlash(`"${word.toUpperCase()}!"`);
      if (gameMode === 'FLAPPY') {
        requestFlap('voice', pitchPower);
      } else if (player.grounded || player.coyoteTimer > 0) {
        requestJump('voice', pitchPower, hz);
      }
    },
    onStatusChange(status, title, sub) {
      const menuTitle = status === 'idle' ? 'ENABLE MICROPHONE' : title;
      const menuSub = status === 'idle' ? 'Pitch = jump height! Optional' : sub;

      ui.hudMicBtn.dataset.status = status;
      ui.hudMicTitle.textContent = title;
      ui.hudMicSub.textContent = sub;

      ui.menuMicBtn.dataset.status = status;
      ui.menuMicTitle.textContent = menuTitle;
      ui.menuMicSub.textContent = menuSub;

      if (status === 'idle' || status === 'denied' || status === 'unsupported' || status === 'error') {
        ui.micMeter.hidden = true;
        ui.hudWaveBars.classList.remove('wave-bars--live');
      }
    },
    onMeterUpdate({ active, rms, threshold, freqHz, bars }) {
      ui.micMeter.hidden = !active;
      if (!active) {
        ui.hudWaveBars.classList.remove('wave-bars--live');
        return;
      }
      ui.hudWaveBars.classList.add('wave-bars--live');
      // Map RMS cleanly across the level bar; pitch bar directly shows jump power curve!
      const lvlPct = clamp((rms / 0.20) * 100, 0, 100);
      const thrPct = clamp((threshold / 0.20) * 100, 6, 92);
      const pitchPct = freqHz > 65 ? clamp(voice._freqToJumpPower(freqHz) * 100, 4, 100) : 0;

      ui.micLevelFill.style.width = `${lvlPct.toFixed(1)}%`;
      ui.micThresholdMark.style.left = `${thrPct.toFixed(1)}%`;
      ui.micPitchFill.style.width = `${pitchPct.toFixed(1)}%`;
      ui.micFreqReadout.textContent = freqHz > 65 ? `${freqHz} Hz` : '— Hz';

      for (let i = 0; i < ui.hudWaveBarItems.length; i++) {
        const h = Math.round(4 + (bars[i] || 0) * 18);
        ui.hudWaveBarItems[i].style.height = `${h}px`;
      }
    }
  });
  ui.hudSensBtn.textContent = voice.getSensitivity().label;

  function showVoiceFlash(text) {
    ui.voiceFlash.textContent = text;
    ui.voiceFlash.hidden = false;
    // Restart animation reliably
    ui.voiceFlash.style.animation = 'none';
    void ui.voiceFlash.offsetWidth;
    ui.voiceFlash.style.animation = '';
    if (voiceFlashTimeout) clearTimeout(voiceFlashTimeout);
    voiceFlashTimeout = setTimeout(() => {
      ui.voiceFlash.hidden = true;
    }, 560);
  }

  function showBiomeToast(name) {
    ui.biomeToastTitle.textContent = name;
    ui.biomeToast.hidden = false;
    ui.biomeToast.style.animation = 'none';
    void ui.biomeToast.offsetWidth;
    ui.biomeToast.style.animation = '';
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      ui.biomeToast.hidden = true;
    }, 2600);
  }

  /* ----------------------------------------------------------
     9. RESPONSIVE CANVAS SIZING
     ---------------------------------------------------------- */
  function resizeCanvas() {
    const vv = window.visualViewport;
    cssW = Math.max(320, vv ? vv.width : window.innerWidth);
    cssH = Math.max(320, vv ? vv.height : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, IS_TOUCH_MOBILE ? 1.5 : 1.75);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep Santa & obstacles chunky and readable on phones while preserving reaction look-ahead
    const scaleByH = cssH / WORLD_H;
    const isPortrait = cssW < cssH;
    const minWorldW = isPortrait ? 465 : 740;
    const maxScaleForLookahead = cssW / minWorldW;

    viewScale = Math.min(scaleByH, maxScaleForLookahead);
    worldW = cssW / viewScale;
    const visibleWorldH = cssH / viewScale;

    // On portrait phones, place ground ~68% down the screen so bottom controls rest over snow strip
    if (isPortrait) {
      const targetGroundScreenY = cssH * 0.68;
      offsetY = Math.max(0, targetGroundScreenY / viewScale - GROUND_Y);
    } else {
      const extraH = visibleWorldH - WORLD_H;
      offsetY = extraH > 0 ? extraH * 0.56 : 0;
    }

    player.x = clamp(worldW * PLAYER_START_X_RATIO, isPortrait ? 66 : 74, 210);
    skyGradCache.key = ''; // invalidate cached gradients for new viewport size
  }

  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
  }
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));

  /* ----------------------------------------------------------
     10. AMBIENT POOL INITIALIZATION
     ---------------------------------------------------------- */
  function initAmbientPools() {
    bubbles = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      bubbles.push({
        x: Math.random() * 1400,
        y: Math.random() * WORLD_H,
        r: randRange(4, 15),
        speedY: randRange(18, 52),
        wobble: Math.random() * Math.PI * 2,
        alpha: randRange(0.14, 0.36)
      });
    }

    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({
        x: i * 260 + randRange(-30, 40),
        y: randRange(58, 178),
        scale: randRange(0.68, 1.25),
        speed: randRange(14, 34)
      });
    }

    speedLines = [];
    for (let i = 0; i < SPEED_LINE_COUNT; i++) {
      speedLines.push({
        x: Math.random() * 1400,
        y: randRange(70, GROUND_Y - 30),
        len: randRange(55, 130),
        alpha: randRange(0.08, 0.24)
      });
    }
  }

  /* ----------------------------------------------------------
     11. PARTICLES & FLOATING POPUPS (CAPPED)
     ---------------------------------------------------------- */
  function spawnParticles(x, y, count, opts = {}) {
    const colors = opts.colors || ['#FFD83D', '#D62828', '#F8FAFF'];
    const speedMin = opts.speedMin ?? 80;
    const speedMax = opts.speedMax ?? 260;
    const angleMin = opts.angleMin ?? 0;
    const angleMax = opts.angleMax ?? Math.PI * 2;
    const sizeMin = opts.sizeMin ?? 3.5;
    const sizeMax = opts.sizeMax ?? 8;
    const gravity = opts.gravity ?? 680;
    const lifeMin = opts.lifeMin ?? 0.32;
    const lifeMax = opts.lifeMax ?? 0.65;
    const shape = opts.shape || 'circle';

    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const angle = randRange(angleMin, angleMax);
      const spd = randRange(speedMin, speedMax);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: randRange(sizeMin, sizeMax),
        color: pickRandom(colors),
        gravity,
        life: 0,
        maxLife: randRange(lifeMin, lifeMax),
        shape,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: randRange(-8, 8)
      });
    }
  }

  function spawnFloatingText(x, y, text, color = '#FFD83D', scale = 1) {
    if (floatingTexts.length >= MAX_FLOATING_TEXTS) {
      floatingTexts.shift();
    }
    floatingTexts.push({
      x,
      y,
      text,
      color,
      scale,
      life: 0,
      maxLife: 0.78
    });
  }

  function triggerShake(strength, duration) {
    shakeStrength = Math.max(shakeStrength, strength);
    shakeTime = Math.max(shakeTime, duration);
  }

  function spawnRing(x, y, color = '#FFD83D', maxRadius = 46, duration = 0.34, lineWidth = 4) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({ x, y, color, maxRadius, life: 0, maxLife: duration, lineWidth });
  }

  function triggerPortalFlash() {
    ui.portalFlash.hidden = false;
    ui.portalFlash.style.animation = 'none';
    void ui.portalFlash.offsetWidth;
    ui.portalFlash.style.animation = '';
    if (portalFlashTimeout) clearTimeout(portalFlashTimeout);
    portalFlashTimeout = setTimeout(() => {
      ui.portalFlash.hidden = true;
    }, 660);
  }

  function spawnPowerup(x, y, typeOverride = null) {
    const pType = typeOverride || pickRandom(POWERUP_TYPES);
    powerupItems.push({
      x,
      y,
      baseY: y,
      type: pType,
      phase: Math.random() * Math.PI * 2,
      collected: false
    });
  }

  function collectPowerup(p) {
    audio.playPowerup();
    spawnRing(p.x, p.y, p.type.color, 64, 0.42, 5);
    spawnParticles(p.x, p.y, 18, {
      colors: [p.type.color, '#F8FAFF', '#FFD83D'],
      speedMin: 80,
      speedMax: 260,
      sizeMin: 4,
      sizeMax: 9,
      gravity: 200,
      shape: 'star'
    });
    triggerShake(4, 0.14);
    spawnFloatingText(p.x, p.y - 16, `${p.type.icon} ${p.type.label}!`, p.type.color, 1.25);

    if (p.type.id === 'shield') {
      powerups.shield = true;
    } else if (p.type.id === 'magnet') {
      powerups.magnetTimer = Math.max(powerups.magnetTimer, p.type.duration);
    } else if (p.type.id === 'turbo') {
      powerups.turboTimer = Math.max(powerups.turboTimer, p.type.duration);
    }
  }

  function handlePlayerHit(reasonText, hitX, hitY) {
    if (powerups.invulnTimer > 0) return false;

    if (powerups.turboTimer > 0) {
      // Smash right through obstacles with golden fireworks!
      bonusScore += 35;
      hitStopTimer = 0.032;
      triggerShake(7.5, 0.18);
      audio.playSmash();
      spawnRing(hitX, hitY, '#FFD83D', 72, 0.36, 5);
      spawnParticles(hitX, hitY, 22, {
        colors: ['#FFD83D', '#FB923C', '#F8FAFF', '#D62828'],
        speedMin: 120,
        speedMax: 340,
        sizeMin: 4,
        sizeMax: 10,
        shape: 'star'
      });
      spawnFloatingText(hitX, hitY - 20, 'SMASH! +35', '#FFD83D', 1.28);
      return false;
    }

    if (powerups.shield) {
      powerups.shield = false;
      powerups.invulnTimer = 1.4;
      hitStopTimer = 0.045;
      triggerShake(9, 0.24);
      audio.playShieldBreak();
      spawnRing(player.x + player.w * 0.5, player.y + player.h * 0.5, '#38BDF8', 86, 0.45, 6);
      spawnParticles(player.x + player.w * 0.5, player.y + player.h * 0.5, 24, {
        colors: ['#38BDF8', '#E0F2FE', '#FFD83D'],
        speedMin: 110,
        speedMax: 320,
        sizeMin: 4,
        sizeMax: 9,
        shape: 'star'
      });
      spawnFloatingText(player.x + 24, player.y - 16, 'SHIELD SAVED!', '#7DF9FF', 1.25);
      if (gameMode === 'FLAPPY') {
        player.vy = -260;
      }
      return false;
    }

    triggerGameOver(reasonText);
    return true;
  }

  /* ----------------------------------------------------------
     MAGIC PORTAL <-> FLAPPY REINDEER SLEIGH TRANSITIONS
     ---------------------------------------------------------- */
  function enterFlappyMode() {
    gameMode = 'FLAPPY';
    portalSpawned = false;
    flappyGatesPassed = 0;
    flappyGatesSpawned = 0;
    flappyExitPortal = null;
    obstacles = [];
    gaps = [];
    platforms = [];
    portals = [];
    snacks = [];
    treePipes = [];

    player.y = WORLD_H * 0.42;
    player.vy = -200;
    player.grounded = false;
    player.fastFalling = false;
    player.tilt = 0;
    powerups.invulnTimer = 1.2;

    hitStopTimer = 0.045;
    triggerShake(10, 0.34);
    triggerPortalFlash();
    audio.playPortal();
    spawnRing(player.x + 30, player.y + 20, '#38BDF8', 110, 0.55, 7);
    spawnParticles(player.x + 30, player.y + 20, 32, {
      colors: ['#38BDF8', '#A855F7', '#FFD83D', '#F8FAFF'],
      speedMin: 90,
      speedMax: 340,
      sizeMin: 4,
      sizeMax: 9,
      gravity: 140,
      shape: 'star'
    });
    showBiomeToast('REINDEER SLEIGH FLIGHT!');
    nextPipeX = worldW + 220;
    updateHudDom(true);
  }

  function exitFlappyMode() {
    gameMode = 'RUNNER';
    treePipes = [];
    flappyExitPortal = null;
    obstacles = [];
    gaps = [];
    platforms = [];
    portals = [];
    nextChunkX = worldW + 280;
    nextPortalDistance = distance + PORTAL_INTERVAL_M;

    player.y = GROUND_Y - player.h - 40;
    player.vy = -120;
    player.grounded = false;
    player.tilt = 0;
    powerups.invulnTimer = 1.8;

    // Celebratory portal exit bonus!
    bonusScore += 150;

    hitStopTimer = 0.04;
    triggerShake(9, 0.3);
    triggerPortalFlash();
    audio.playPortal();
    spawnRing(player.x + 30, player.y + 30, '#FFD83D', 110, 0.55, 7);
    spawnParticles(player.x + 30, player.y + 30, 34, {
      colors: ['#FFD83D', '#38BDF8', '#34D399', '#F8FAFF'],
      speedMin: 100,
      speedMax: 360,
      sizeMin: 4,
      sizeMax: 10,
      gravity: 180,
      shape: 'star'
    });
    spawnFloatingText(player.x + 35, player.y - 18, 'PORTAL BONUS +150!', '#FFD83D', 1.35);
    showBiomeToast(BIOMES[currentBiomeIndex].name);
    updateHudDom(true);
  }

  function spawnNextTreePipe() {
    if (flappyGatesSpawned >= FLAPPY_GATES_PER_PORTAL) {
      if (!flappyExitPortal) {
        flappyExitPortal = { x: nextPipeX + 90, y: WORLD_H * 0.42, r: 78, phase: 0 };
      }
      return;
    }

    const diff = clamp(distance / 900, 0, 1);
    const gapSize = Math.round(lerp(248, 206, diff)); // Wide, fair doorway for sleigh & voice!
    const minTop = 64;
    const maxTop = GROUND_Y - gapSize - 64;
    const gapTop = Math.round(randRange(minTop, maxTop));
    const pipeW = 74;

    treePipes.push({
      x: nextPipeX,
      w: pipeW,
      gapTop,
      gapSize,
      passed: false
    });

    // Place a line of festive fruits/treats right through the sweet spot!
    const gapMid = gapTop + gapSize * 0.5;
    spawnCollectibleArc(nextPipeX + 12, 3, gapMid, 0, 28, {
      fruitBias: true,
      rareCenter: flappyGatesSpawned === 3 || flappyGatesSpawned === 6
    });
    if (flappyGatesSpawned === 3 && Math.random() < 0.72) {
      spawnPowerup(nextPipeX + pipeW + 135, clamp(gapMid + randRange(-36, 36), 95, GROUND_Y - 95));
    }

    flappyGatesSpawned++;
    nextPipeX += randRange(430, 500);
  }

  function requestFlap(source = 'key', pitchPower = null) {
    if (gameState !== STATES.PLAYING || !player.alive || gameMode !== 'FLAPPY') return;
    audio.unlock();
    const vel = pitchPower !== null
      ? lerp(FLAPPY_FLAP_MIN, FLAPPY_FLAP_MAX, clamp(pitchPower, 0, 1))
      : FLAPPY_FLAP_NORMAL;
    player.vy = vel;
    player.tilt = -0.32;
    audio.playFlap();
    spawnRing(player.x + 12, player.y + 32, '#F8FAFF', 28, 0.26, 3);
    spawnParticles(player.x - 10, player.y + 36, 5, {
      colors: ['#F8FAFF', '#FFD83D', '#BAE6FD'],
      angleMin: Math.PI * 0.65,
      angleMax: Math.PI * 1.35,
      speedMin: 40,
      speedMax: 120,
      sizeMin: 2.5,
      sizeMax: 5,
      gravity: 90,
      lifeMin: 0.2,
      lifeMax: 0.36
    });
  }

  /* ----------------------------------------------------------
     12. UNIFIED NON-OVERLAPPING FRUIT, SNACK & OBSTACLE SPAWNER
     ---------------------------------------------------------- */
  function pickSnackType(fruitBias = false) {
    const list = fruitBias ? FRUIT_ONLY_TYPES : SNACK_TYPES;
    const total = list.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * total;
    for (const s of list) {
      r -= s.weight;
      if (r <= 0) return s;
    }
    return list[0];
  }

  function getNormalJumpReach(curSpeed) {
    // Full normal jump air time with gentle apex hang-time (~0.92s)
    const airTime = ((2 * Math.abs(JUMP_VEL_NORMAL)) / GRAVITY) * 1.04;
    return curSpeed * airTime;
  }

  function addCollectible(x, y, typeOverride = null, fruitBias = false, phaseOffset = 0) {
    if (snacks.length >= MAX_SNACKS) return;
    // Prevent placing collectibles inside any existing solid obstacle or too close to another collectible
    const overlapsObstacle = obstacles.some(
      (o) => x > o.x - 24 && x < o.x + o.w + 24 && y > o.y - 26 && y < o.y + o.h + 18
    );
    const overlapsCollectible = snacks.some(
      (s) => Math.hypot(s.x - x, s.baseY - y) < 34
    );
    if (overlapsObstacle || overlapsCollectible) return;

    const type = typeOverride || pickSnackType(fruitBias);
    snacks.push({
      x,
      y,
      baseY: y,
      type,
      phase: phaseOffset + Math.random() * 0.4,
      collected: false
    });
  }

  function spawnCollectibleArc(startX, count, baseY, peakLift, spacing, opts = {}) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const lift = Math.sin(t * Math.PI) * peakLift;
      const isCenter = i === Math.floor(count / 2);
      const typeOverride = opts.rareCenter && isCenter ? RARE_FANTA : null;
      addCollectible(startX + i * spacing, baseY - lift, typeOverride, Boolean(opts.fruitBias), i * 0.45);
    }
  }

  // Every chunk reserves an exact [startX, endX] span — ZERO overlaps ever!
  function spawnNextChunk() {
    const startX = nextChunkX;
    const diff = clamp(distance / 750, 0, 1);
    const reach = getNormalJumpReach(speed);

    // Build distance-appropriate chunk pool
    const pool = ['fruit_run', 'crate_arc', 'crate_arc'];
    if (distance > 25) pool.push('spikes_hop', 'spikes_hop');
    if (distance > 65) pool.push('gap_arc', 'sky_platform');
    if (distance > 120) pool.push('tower_high', 'drone_pass');
    if (distance > 220) pool.push('double_hop', 'gap_arc', 'tower_high', 'drone_pass');

    let chunkId = pickRandom(pool);
    if (chunkId === lastChunkId) {
      chunkId = pool[(pool.indexOf(chunkId) + 1) % pool.length];
    }
    lastChunkId = chunkId;

    let chunkWidth = 220;
    // Generous breathing room between EVERY chunk so players have plenty of time to land & jump again!
    let recovery = Math.max(380, speed * (1.16 - diff * 0.16)) + randRange(95, 195);

    if (chunkId === 'fruit_run') {
      // Safe rewarding holiday fruit & treat parade
      const highRow = Math.random() < 0.45;
      if (highRow) {
        spawnCollectibleArc(startX + 10, 4, GROUND_Y - 40, 0, 58, { fruitBias: true });
        spawnCollectibleArc(startX + 46, 3, GROUND_Y - 118, 28, 64, { fruitBias: true, rareCenter: true });
        chunkWidth = 250;
      } else {
        spawnCollectibleArc(startX + 10, 5, GROUND_Y - 42, 56, 54, { fruitBias: true, rareCenter: Math.random() < 0.35 });
        chunkWidth = 260;
      }
    } else if (chunkId === 'crate_arc') {
      const w = Math.round(randRange(46, 54));
      const h = Math.round(randRange(42, 50)); // Comfortably cleared by even a low voice hop (89px!)
      if (Math.random() < 0.65) {
        addCollectible(startX, GROUND_Y - 40, null, true, 0);
      }
      const ox = startX + 75;
      obstacles.push({ type: 'box', x: ox, y: GROUND_Y - h, w, h, passed: false });
      spawnCollectibleArc(ox - 40, 3, GROUND_Y - h - 38, 28, (w + 80) / 2, { rareCenter: Math.random() < 0.2 });
      chunkWidth = 75 + w + 75;
    } else if (chunkId === 'spikes_hop') {
      const count = distance > 220 && Math.random() < 0.4 ? 3 : 2;
      const w = count * 24;
      const h = 32;
      const ox = startX + 65;
      obstacles.push({ type: 'spikes', x: ox, y: GROUND_Y - h, w, h, count, passed: false });
      spawnCollectibleArc(ox - 32, 3, GROUND_Y - 72, 28, (w + 64) / 2, { fruitBias: true });
      chunkWidth = 65 + w + 65;
    } else if (chunkId === 'gap_arc') {
      // Generous runway BEFORE and AFTER every frozen lake gap!
      const runway = 140;
      const gapW = Math.round(clamp(randRange(88, 108 + diff * 34), 86, reach * 0.42));
      const gx = startX + runway;
      gaps.push({ x: gx, w: gapW });
      spawnCollectibleArc(gx - 10, 4, GROUND_Y - 58, 56, (gapW + 20) / 3, {
        fruitBias: true,
        rareCenter: Math.random() < 0.35
      });
      chunkWidth = runway + gapW + runway;
    } else if (chunkId === 'tower_high') {
      const w = 50;
      const h = Math.round(randRange(64, 74)); // Easily cleared by low-medium voice (~100-124px)
      const ox = startX + 85;
      obstacles.push({ type: 'tower', x: ox, y: GROUND_Y - h, w, h, tiers: 3, passed: false });
      spawnCollectibleArc(ox - 34, 3, GROUND_Y - h - 34, 24, (w + 68) / 2, { fruitBias: true });
      addCollectible(ox + w * 0.5, GROUND_Y - h - 82, RARE_FANTA, true, 1.1);
      chunkWidth = 85 + w + 85;
    } else if (chunkId === 'drone_pass') {
      const w = 44;
      const h = 32;
      const baseY = GROUND_Y - 54;
      const ox = startX + 80;
      obstacles.push({
        type: 'moving',
        x: ox,
        y: baseY,
        baseY,
        w,
        h,
        amp: randRange(9, 14),
        freq: randRange(2.0, 2.8),
        phase: Math.random() * Math.PI * 2,
        passed: false
      });
      spawnCollectibleArc(ox - 34, 3, GROUND_Y - 106, 26, (w + 68) / 2, { fruitBias: true });
      chunkWidth = 80 + w + 80;
    } else if (chunkId === 'sky_platform') {
      const platW = Math.round(randRange(148, 196));
      const platY = GROUND_Y - Math.round(randRange(80, 92));
      const px = startX + 60;
      platforms.push({ x: px, y: platY, w: platW, h: 18 });
      spawnCollectibleArc(px + 24, 4, platY - 34, 12, (platW - 48) / 3, {
        fruitBias: true,
        rareCenter: true
      });
      spawnCollectibleArc(px + 30, 3, GROUND_Y - 36, 0, (platW - 60) / 2, { fruitBias: false });
      chunkWidth = 60 + platW + 60;
    } else if (chunkId === 'double_hop') {
      // Wide, fair double-hop rhythm with generous landing & takeoff runway!
      const w1 = 46;
      const h1 = 44;
      const ox1 = startX + 55;
      const between = Math.round(Math.max(345, speed * 0.96));
      const ox2 = ox1 + w1 + between;
      const w2 = 48;
      const h2 = 32;

      obstacles.push({ type: 'box', x: ox1, y: GROUND_Y - h1, w: w1, h: h1, passed: false });
      spawnCollectibleArc(ox1 - 28, 3, GROUND_Y - h1 - 36, 24, (w1 + 56) / 2, { fruitBias: true });

      // Tasty fruit trail between the two jumps
      spawnCollectibleArc(ox1 + w1 + between * 0.34, 2, GROUND_Y - 40, 0, between * 0.32, { fruitBias: true });

      obstacles.push({ type: 'spikes', x: ox2, y: GROUND_Y - h2, w: w2, h: h2, count: 2, passed: false });
      spawnCollectibleArc(ox2 - 28, 3, GROUND_Y - 72, 26, (w2 + 56) / 2, { rareCenter: Math.random() < 0.35 });

      chunkWidth = 55 + w1 + between + w2 + 75;
    }

    // Place a cheerful fruit & treat parade in the calm runway between chunks!
    if (recovery > 410 && Math.random() < 0.78) {
      const midX = startX + chunkWidth + recovery * 0.34;
      spawnCollectibleArc(midX, 3, GROUND_Y - 40, 20, 48, { fruitBias: true });
    }

    // Occasionally spawn a glowing Powerup orb (Shield / Magnet / Turbo)
    if (distance > 30 && Math.random() < 0.24 && !powerupItems.some((p) => p.x > worldW - 80)) {
      spawnPowerup(startX + chunkWidth + recovery * 0.62, GROUND_Y - 92);
    }

    // Spawn the Magic Portal -> Flappy Reindeer Sleigh Mode!
    if (!portalSpawned && distance >= nextPortalDistance) {
      portalSpawned = true;
      portals.push({
        x: startX + chunkWidth + recovery * 0.5,
        y: GROUND_Y - 112,
        r: 72,
        phase: 0
      });
    }

    nextChunkX = startX + chunkWidth + recovery;
  }

  /* ----------------------------------------------------------
     13. GAME LIFECYCLE & STATE MACHINE
     ---------------------------------------------------------- */
  function syncSoundUI() {
    const on = audio.enabled ? 'true' : 'false';
    ui.hudSoundBtn.setAttribute('aria-pressed', on);
    ui.menuSoundBtn.setAttribute('aria-pressed', on);
    ui.menuSoundLabel.textContent = audio.enabled ? 'SOUND ON' : 'SOUND OFF';
  }

  function syncHighScoreUI() {
    ui.menuHighScore.textContent = highScore.toLocaleString();
    ui.hudBest.textContent = highScore.toLocaleString();
  }

  function setState(newState) {
    gameState = newState;

    ui.menuScreen.hidden = newState !== STATES.MENU;
    ui.instructionsScreen.hidden = newState !== STATES.INSTRUCTIONS;
    ui.hud.hidden = !(newState === STATES.PLAYING || newState === STATES.PAUSED);
    ui.pauseScreen.hidden = newState !== STATES.PAUSED;
    ui.gameOverScreen.hidden = newState !== STATES.GAME_OVER;

    if (newState === STATES.PAUSED) {
      ui.pauseScore.textContent = displayScore.toLocaleString();
      ui.pauseSnacks.textContent = snacksCollected.toLocaleString();
      ui.pauseBest.textContent = highScore.toLocaleString();
    }
  }

  function resetRun() {
    gameMode = 'RUNNER';
    distance = 0;
    bonusScore = 0;
    displayScore = 0;
    snacksCollected = 0;
    comboCount = 0;
    comboTimer = 0;
    speed = BASE_SPEED;
    runTime = 0;
    isNewHighScore = false;
    beatRecordThisRun = false;
    shakeTime = 0;
    shakeStrength = 0;
    hitStopTimer = 0;

    nextPortalDistance = 360;
    portalSpawned = false;
    flappyGatesPassed = 0;
    flappyGatesSpawned = 0;
    nextPipeX = 680;
    flappyExitPortal = null;

    powerups.shield = false;
    powerups.magnetTimer = 0;
    powerups.turboTimer = 0;
    powerups.invulnTimer = 0;

    currentBiomeIndex = 0;
    prevBiomeIndex = 0;
    biomeTransition = 1;
    ui.biomeToast.hidden = true;
    ui.voiceFlash.hidden = true;
    ui.portalFlash.hidden = true;

    player.x = clamp(worldW * PLAYER_START_X_RATIO, 74, 210);
    player.y = GROUND_Y - player.h;
    player.vy = 0;
    player.grounded = true;
    player.alive = true;
    player.coyoteTimer = COYOTE_TIME;
    player.jumpBuffer = 0;
    player.bufferedPower = null;
    player.bufferedSource = 'key';
    player.micBoostTimer = 0;
    player.fastFalling = false;
    player.runPhase = 0;
    player.squashX = 1;
    player.squashY = 1;
    player.tilt = 0;
    player.dizzyTimer = 0;

    obstacles = [];
    snacks = [];
    powerupItems = [];
    portals = [];
    treePipes = [];
    gaps = [];
    platforms = [];
    particles = [];
    rings = [];
    floatingTexts = [];
    lastChunkId = '';

    // Welcoming opening holiday fruit & treat runway right away!
    spawnCollectibleArc(Math.max(worldW * 0.42, 300), 4, GROUND_Y - 42, 26, 56, {
      fruitBias: true,
      rareCenter: true
    });
    nextChunkX = Math.max(worldW * 0.92, 760);

    lastHudCache = {
      score: -1,
      snacks: -1,
      best: -1,
      combo: -1,
      biome: '',
      mode: '',
      shield: null,
      magPct: -1,
      turboPct: -1
    };
    updateHudDom(true);
  }

  function startGame() {
    audio.unlock();
    audio.playButton();
    resetRun();
    setState(STATES.PLAYING);
    showBiomeToast(BIOMES[0].name);
  }

  function pauseGame() {
    if (gameState !== STATES.PLAYING) return;
    audio.playButton();
    setState(STATES.PAUSED);
  }

  function resumeGame() {
    if (gameState !== STATES.PAUSED) return;
    audio.unlock();
    audio.playButton();
    setState(STATES.PLAYING);
  }

  function returnToMenu() {
    audio.playButton();
    resetRun();
    syncHighScoreUI();
    setState(STATES.MENU);
  }

  function triggerGameOver(reasonText) {
    if (!player.alive) return;
    player.alive = false;
    player.vy = -420;
    player.dizzyTimer = 0.01;
    triggerShake(11, 0.34);

    spawnParticles(player.x + player.w * 0.5, player.y + player.h * 0.5, 28, {
      colors: ['#D62828', '#FFD83D', '#F8FAFF', '#1B7A43'],
      speedMin: 110,
      speedMax: 360,
      sizeMin: 4,
      sizeMax: 10
    });

    const finalScore = Math.floor(distance * 1.5 + bonusScore);
    displayScore = finalScore;

    if (finalScore > highScore) {
      highScore = finalScore;
      safeWriteStorage(STORAGE_KEYS.HIGH_SCORE, highScore);
      isNewHighScore = true;
      audio.playNewRecord();
      // Celebratory confetti burst!
      spawnParticles(worldW * 0.5, 110, 48, {
        colors: ['#FFD83D', '#D62828', '#F8FAFF', '#1B7A43', '#34D399'],
        speedMin: 120,
        speedMax: 410,
        sizeMin: 5,
        sizeMax: 11,
        gravity: 340,
        lifeMin: 0.9,
        lifeMax: 1.6,
        shape: 'rect'
      });
    } else {
      isNewHighScore = false;
      audio.playHit();
      audio.playGameOver();
    }

    ui.newRecordBanner.hidden = !isNewHighScore;
    ui.gameOverReason.textContent = reasonText || pickRandom(GAME_OVER_QUIPS);
    ui.goScore.textContent = finalScore.toLocaleString();
    ui.goBest.textContent = highScore.toLocaleString();
    ui.goSnacks.textContent = snacksCollected.toLocaleString();
    ui.goDistance.textContent = `${Math.floor(distance)}m`;

    syncHighScoreUI();
    setState(STATES.GAME_OVER);
  }

  /* ----------------------------------------------------------
     14. JUMP / FLAP ACTION (PITCH-SCALED + COYOTE TIME + BUFFERING)
     ---------------------------------------------------------- */
  function requestJump(source = 'key', pitchPower = null, freqHz = 0) {
    if (gameState !== STATES.PLAYING || !player.alive) return;
    if (gameMode === 'FLAPPY') {
      requestFlap(source, pitchPower);
      return;
    }
    audio.unlock();

    if (player.grounded || player.coyoteTimer > 0) {
      executeJump(source, pitchPower, freqHz);
    } else {
      // Queue jump slightly before landing so voice & fast taps always register!
      player.jumpBuffer = JUMP_BUFFER_TIME;
      player.bufferedPower = pitchPower;
      player.bufferedSource = source;
    }
  }

  function releaseJumpHold() {
    // Variable jump height for keyboard / touch: releasing early gives a crisp short hop!
    if (player.alive && !player.grounded && player.micBoostTimer <= 0 && player.vy < -280) {
      player.vy *= 0.62;
    }
  }

  function executeJump(source, pitchPower = null, freqHz = 0) {
    // Pitch-driven velocity when triggered by mic/voice; full smooth jump for keys/touch
    const jumpVel = pitchPower !== null
      ? lerp(JUMP_VEL_MIN, JUMP_VEL_MAX, clamp(pitchPower, 0, 1))
      : JUMP_VEL_NORMAL;

    player.vy = jumpVel;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBuffer = 0;
    player.bufferedPower = null;
    player.micBoostTimer = (source === 'mic' || source === 'voice') ? MIC_BOOST_WINDOW : 0;

    const powerVisual = clamp((Math.abs(jumpVel) - Math.abs(JUMP_VEL_MIN)) / (Math.abs(JUMP_VEL_MAX) - Math.abs(JUMP_VEL_MIN)), 0, 1);
    player.squashX = lerp(0.84, 0.72, powerVisual);
    player.squashY = lerp(1.16, 1.3, powerVisual);
    player.tilt = lerp(-0.12, -0.24, powerVisual);

    audio.playJump();

    // Launch juice ring & splash particles scaled by jump power
    spawnRing(player.x + player.w * 0.5, player.y + player.h, powerVisual > 0.65 ? '#FFD83D' : '#F8FAFF', 34 + powerVisual * 18, 0.28, 3.5);
    const isVoice = source === 'mic' || source === 'voice';
    spawnParticles(player.x + player.w * 0.5, player.y + player.h, isVoice ? Math.round(10 + powerVisual * 10) : 9, {
      colors: isVoice
        ? (powerVisual > 0.65 ? ['#FFD83D', '#D62828', '#F8FAFF'] : ['#34D399', '#FFD83D', '#F8FAFF'])
        : ['#F8FAFF', '#FFD83D', '#D62828'],
      angleMin: -Math.PI + 0.35,
      angleMax: -0.35,
      speedMin: 60,
      speedMax: 165 + powerVisual * 110,
      sizeMin: 3,
      sizeMax: 6.5 + powerVisual * 2,
      lifeMin: 0.22,
      lifeMax: 0.45
    });

    if (source === 'mic' && freqHz > 0) {
      const label = powerVisual > 0.68 ? `SUPER! ${freqHz}Hz` : powerVisual > 0.3 ? `JUMP! ${freqHz}Hz` : `HOP! ${freqHz}Hz`;
      const color = powerVisual > 0.68 ? '#FFD83D' : powerVisual > 0.3 ? '#FFF5DF' : '#7CFFAB';
      spawnFloatingText(player.x + player.w * 0.5, player.y - 10, label, color, 0.85 + powerVisual * 0.28);
    }
  }

  /* ----------------------------------------------------------
     15. UPDATE SIMULATION
     ---------------------------------------------------------- */
  function isOverGap(left, right) {
    const center = (left + right) * 0.5;
    for (const g of gaps) {
      // Player must have center solidly over the gap (forgiving edge feel!)
      if (center > g.x + 10 && center < g.x + g.w - 10) {
        return true;
      }
    }
    return false;
  }

  function updateAmbient(dt, scrollSpd) {
    // Gentle falling snow drifting across the winter sky
    for (const b of bubbles) {
      b.y += b.speedY * dt;
      b.x -= scrollSpd * 0.16 * dt;
      b.wobble += dt * 1.8;
      if (b.y > WORLD_H + 20 || b.x < -30) {
        b.x = Math.random() * (worldW + 240);
        b.y = -randRange(8, 55);
      }
    }

    for (const c of clouds) {
      c.x -= (c.speed + scrollSpd * 0.06) * dt;
      if (c.x < -170) {
        c.x = worldW + randRange(90, 220);
        c.y = randRange(52, 178);
        c.scale = randRange(0.68, 1.25);
      }
    }

    for (const sl of speedLines) {
      sl.x -= scrollSpd * 1.35 * dt;
      if (sl.x + sl.len < -40) {
        sl.x = worldW + randRange(40, 320);
        sl.y = randRange(65, GROUND_Y - 35);
      }
    }
  }

  function updateEffects(dt) {
    // In-place compaction: ZERO splice shifting + immediate offscreen culling!
    let pw = 0;
    const minX = -50;
    const maxX = worldW + 70;
    const maxY = WORLD_H + 140;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < minX || p.x > maxX || p.y > maxY) continue;
      p.rot += p.rotSpeed * dt;
      particles[pw++] = p;
    }
    particles.length = pw;

    let rw = 0;
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      r.life += dt;
      if (r.life < r.maxLife && r.x > -120) {
        rings[rw++] = r;
      }
    }
    rings.length = rw;

    let fw = 0;
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) continue;
      ft.y -= 58 * dt;
      if (ft.y < -offsetY - 60) continue;
      floatingTexts[fw++] = ft;
    }
    floatingTexts.length = fw;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }
  }

  function updateBiomeProgression(dt) {
    const targetBiome = Math.floor(distance / BIOME_DISTANCE) % BIOMES.length;
    if (targetBiome !== currentBiomeIndex) {
      prevBiomeIndex = currentBiomeIndex;
      currentBiomeIndex = targetBiome;
      biomeTransition = 0;
      audio.playBiome();
      showBiomeToast(BIOMES[currentBiomeIndex].name);
    }
    if (biomeTransition < 1) {
      biomeTransition = Math.min(1, biomeTransition + dt * 0.45);
    }
  }

  function updateHudDom(force = false) {
    const biomeName = BIOMES[currentBiomeIndex].name;
    if (force || displayScore !== lastHudCache.score) {
      ui.hudScore.textContent = displayScore.toLocaleString();
      lastHudCache.score = displayScore;
    }
    if (force || snacksCollected !== lastHudCache.snacks) {
      ui.hudSnacks.textContent = snacksCollected.toLocaleString();
      lastHudCache.snacks = snacksCollected;
    }
    const shownBest = Math.max(highScore, displayScore);
    if (force || shownBest !== lastHudCache.best) {
      ui.hudBest.textContent = shownBest.toLocaleString();
      lastHudCache.best = shownBest;
    }
    const comboMultiplier = comboCount >= 3 ? Math.min(Math.floor((comboCount - 1) / 3) + 1, 5) : 1;
    if (force || comboCount !== lastHudCache.combo) {
      if (comboMultiplier >= 2) {
        ui.hudCombo.hidden = false;
        ui.hudCombo.textContent = `×${comboMultiplier}`;
      } else {
        ui.hudCombo.hidden = true;
      }
      lastHudCache.combo = comboCount;
    }
    if (force || biomeName !== lastHudCache.biome) {
      ui.hudZoneBadge.textContent = biomeName;
      lastHudCache.biome = biomeName;
    }
    const modeKey = `${gameMode}:${flappyGatesPassed}`;
    if (force || modeKey !== lastHudCache.mode) {
      if (gameMode === 'FLAPPY') {
        ui.hudModeBadge.hidden = false;
        ui.hudModeBadge.textContent = `SLEIGH FLIGHT · ${flappyGatesPassed}/${FLAPPY_GATES_PER_PORTAL}`;
        ui.touchJumpLabel.textContent = 'FLAP';
        ui.desktopHint.innerHTML = 'Hum or tap <kbd>SPACE</kbd> / <kbd>↑</kbd> to fly through pine trees!';
      } else {
        ui.hudModeBadge.hidden = true;
        ui.touchJumpLabel.textContent = 'JUMP';
        ui.desktopHint.innerHTML = 'Hold <kbd>SPACE</kbd> / <kbd>↑</kbd> · <kbd>↓</kbd> Fast Drop · Higher pitch = higher!';
      }
      lastHudCache.mode = modeKey;
    }

    // Active powerup pills (cached so DOM styles only write when values actually change!)
    const shieldOn = Boolean(powerups.shield);
    if (force || shieldOn !== lastHudCache.shield) {
      ui.puShield.hidden = !shieldOn;
      lastHudCache.shield = shieldOn;
    }

    const magPct = powerups.magnetTimer > 0 ? Math.round(clamp((powerups.magnetTimer / 8.5) * 100, 0, 100)) : 0;
    if (force || magPct !== lastHudCache.magPct) {
      if (magPct > 0) {
        ui.puMagnet.hidden = false;
        ui.puMagnetFill.style.width = `${magPct}%`;
      } else {
        ui.puMagnet.hidden = true;
      }
      lastHudCache.magPct = magPct;
    }

    const turboPct = powerups.turboTimer > 0 ? Math.round(clamp((powerups.turboTimer / 5.2) * 100, 0, 100)) : 0;
    if (force || turboPct !== lastHudCache.turboPct) {
      if (turboPct > 0) {
        ui.puTurbo.hidden = false;
        ui.puTurboFill.style.width = `${turboPct}%`;
      } else {
        ui.puTurbo.hidden = true;
      }
      lastHudCache.turboPct = turboPct;
    }
  }

  // Hoisted pickup updaters — ZERO per-frame closure allocations & instant offscreen deletion!
  function updatePowerupPickups(dx, dt, pCenterX, pCenterY) {
    let w = 0;
    for (let i = 0; i < powerupItems.length; i++) {
      const pu = powerupItems[i];
      pu.x -= dx;
      pu.phase += dt * 3.8;
      pu.y = pu.baseY + Math.sin(pu.phase) * 8;
      if (pu.x < OFFSCREEN_CULL_X - 24) continue; // delete immediately behind left edge
      if (Math.hypot(pCenterX - pu.x, pCenterY - pu.y) <= 46) {
        collectPowerup(pu);
        continue; // delete collected orb immediately!
      }
      powerupItems[w++] = pu;
    }
    powerupItems.length = w;
  }

  function updateSnacksAndFruits(dx, dt, pCenterX, pCenterY, magnetOn) {
    let w = 0;
    for (let i = 0; i < snacks.length; i++) {
      const s = snacks[i];
      s.x -= dx;
      s.phase += dt * 4.1;
      if (magnetOn) {
        const mx = pCenterX - s.x;
        const my = pCenterY - s.y;
        const md = Math.hypot(mx, my);
        if (md < 260 && md > 1) {
          s.x += (mx / md) * 520 * dt;
          s.y += (my / md) * 520 * dt;
          s.baseY = s.y;
        } else {
          s.y = s.baseY + Math.sin(s.phase) * 7;
        }
      } else {
        s.y = s.baseY + Math.sin(s.phase) * 7;
      }

      if (s.x < OFFSCREEN_CULL_X - 24) continue; // delete immediately behind left edge

      const ddx = pCenterX - s.x;
      const ddy = pCenterY - s.y;
      const pickRadius = s.type.r + 30;
      if (ddx * ddx + ddy * ddy <= pickRadius * pickRadius) {
        snacksCollected++;
        comboCount++;
        comboTimer = 2.4;

        const multiplier = Math.min(Math.floor((comboCount - 1) / 3) + 1, 5);
        const earned = s.type.points * multiplier;
        bonusScore += earned;

        audio.playCollect(Boolean(s.type.rare), comboCount);
        spawnRing(s.x, s.y, s.type.rare ? '#FFD83D' : s.type.color, s.type.rare ? 52 : 32, 0.28, 3.5);
        spawnParticles(s.x, s.y, s.type.rare ? 16 : 9, {
          colors: s.type.rare
            ? ['#FFD83D', '#D62828', '#F8FAFF', '#34D399']
            : [s.type.color, '#FFD83D', '#F8FAFF'],
          speedMin: 70,
          speedMax: s.type.rare ? 280 : 195,
          sizeMin: 3,
          sizeMax: s.type.rare ? 8 : 6.2,
          gravity: 280,
          lifeMin: 0.26,
          lifeMax: 0.56,
          shape: s.type.rare ? 'star' : 'circle'
        });
        spawnFloatingText(
          s.x,
          s.y - 12,
          multiplier > 1 ? `+${earned} ×${multiplier}` : `+${earned}`,
          s.type.rare ? '#FFD83D' : '#F8FAFF',
          s.type.rare ? 1.28 : 1
        );
        continue; // remove collected treat immediately!
      }
      snacks[w++] = s;
    }
    snacks.length = w;
  }

  function updateGame(dt) {
    elapsedTime += dt;

    // Live animated menu background preview
    if (gameState === STATES.MENU || gameState === STATES.INSTRUCTIONS) {
      const demoSpeed = 165;
      scrollDist += demoSpeed * dt;
      player.runPhase += dt * 10.5;
      updateAmbient(dt, demoSpeed);
      updateEffects(dt);
      return;
    }

    if (gameState === STATES.PAUSED) {
      return;
    }

    if (gameState === STATES.GAME_OVER) {
      // Gentle tumble & confetti motion behind game-over modal
      updateAmbient(dt, 40);
      updateEffects(dt);
      if (player.y < WORLD_H + 120) {
        player.vy += GRAVITY * 0.72 * dt;
        player.y += player.vy * dt;
        player.tilt += dt * 5.2;
      }
      player.dizzyTimer += dt;
      return;
    }

    // ---- PLAYING ----
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
      updateEffects(dt * 0.35);
      return;
    }

    runTime += dt;
    if (powerups.magnetTimer > 0) powerups.magnetTimer = Math.max(0, powerups.magnetTimer - dt);
    if (powerups.turboTimer > 0) powerups.turboTimer = Math.max(0, powerups.turboTimer - dt);
    if (powerups.invulnTimer > 0) powerups.invulnTimer = Math.max(0, powerups.invulnTimer - dt);

    const turboBoost = powerups.turboTimer > 0 ? 1.38 : 1;
    speed = (gameMode === 'FLAPPY' ? FLAPPY_SPEED : Math.min(MAX_SPEED, BASE_SPEED + runTime * SPEED_RAMP_PER_SEC)) * turboBoost;
    const dx = speed * dt;
    scrollDist += dx;
    distance += (dx / 13.5) * (powerups.turboTimer > 0 ? 1.35 : 1);

    // Turbo star trail!
    if (powerups.turboTimer > 0 && Math.random() < 0.7) {
      spawnParticles(player.x + 8, player.y + player.h * 0.5 + randRange(-14, 14), 1, {
        colors: ['#FFD83D', '#FB923C', '#F8FAFF'],
        angleMin: Math.PI - 0.3,
        angleMax: Math.PI + 0.3,
        speedMin: 80,
        speedMax: 180,
        sizeMin: 4,
        sizeMax: 8,
        gravity: 0,
        lifeMin: 0.22,
        lifeMax: 0.4,
        shape: 'star'
      });
    }

    // Shared pickup coordinates
    const pCenterX = player.x + (gameMode === 'FLAPPY' ? 38 : player.w * 0.5);
    const pCenterY = player.y + (gameMode === 'FLAPPY' ? 24 : player.h * 0.5);
    const magnetOn = powerups.magnetTimer > 0;

    // Combo decay timer
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) comboCount = 0;
    }

    // Spring squash & stretch back to (1, 1)
    player.squashX = lerp(player.squashX, 1, clamp(dt * 12, 0, 1));
    player.squashY = lerp(player.squashY, 1, clamp(dt * 12, 0, 1));

    // ========================================================
    // FLAPPY REINDEER SLEIGH MODE UPDATE
    // ========================================================
    if (gameMode === 'FLAPPY') {
      player.vy += FLAPPY_GRAVITY * dt;
      player.vy = clamp(player.vy, -340, 320);
      player.y += player.vy * dt;
      player.runPhase += dt * 11;
      player.tilt = lerp(player.tilt, clamp(player.vy / 860, -0.28, 0.30), clamp(dt * 10, 0, 1));

      // Gentle ceiling & ground bounce/save
      if (player.y < 14) {
        player.y = 14;
        if (player.vy < 0) player.vy = 20;
      }
      if (player.y + 46 >= GROUND_Y) {
        player.y = GROUND_Y - 46;
        player.vy = -180;
        if (powerups.invulnTimer <= 0 && powerups.turboTimer <= 0) {
          const dead = handlePlayerHit('Snow-skidded the sleigh!', player.x + 30, GROUND_Y);
          if (dead) return;
        }
      }

      // Sleigh sparkle dust trail
      player.stepParticleTimer -= dt;
      if (player.stepParticleTimer <= 0) {
        player.stepParticleTimer = 0.08;
        spawnParticles(player.x - 16, player.y + 34, 1, {
          colors: ['#FFD83D', '#F8FAFF', '#38BDF8'],
          angleMin: Math.PI - 0.3,
          angleMax: Math.PI + 0.3,
          speedMin: 30,
          speedMax: 75,
          sizeMin: 2.5,
          sizeMax: 5,
          gravity: 50,
          lifeMin: 0.25,
          lifeMax: 0.45,
          shape: 'star'
        });
      }

      // Spawn pine-tree pipes & exit portal
      nextPipeX -= dx;
      if (nextPipeX < worldW + 220) {
        spawnNextTreePipe();
      }

      const sx1 = player.x + 4;
      const sx2 = player.x + 68;
      const sy1 = player.y + 10;
      const sy2 = player.y + 44;

      // Immediate in-place culling for tree pipes once past left edge
      let tpw = 0;
      for (let i = 0; i < treePipes.length; i++) {
        const tp = treePipes[i];
        tp.x -= dx;
        if (tp.x + tp.w < OFFSCREEN_CULL_X) continue; // deleted immediately!
        if (!tp.passed && tp.x + tp.w < player.x) {
          tp.passed = true;
          flappyGatesPassed++;
          bonusScore += 30;
          audio.playCollect(false, 2);
          spawnFloatingText(player.x + 32, player.y - 10, '+30', '#7DF9FF', 1.08);
        }

        const hitX = sx2 > tp.x + 12 && sx1 < tp.x + tp.w - 12;
        const hitTop = sy1 < tp.gapTop - 4;
        const hitBot = sy2 > tp.gapTop + tp.gapSize + 4;
        if (hitX && (hitTop || hitBot)) {
          const dead = handlePlayerHit('Bumped a Christmas tree pipe!', tp.x + tp.w * 0.5, player.y + 24);
          if (dead) return;
          if (powerups.turboTimer > 0) {
            tp.passed = true;
          }
        }
        treePipes[tpw++] = tp;
      }
      treePipes.length = tpw;

      // Check exit portal back to Runner mode!
      if (flappyExitPortal) {
        flappyExitPortal.x -= dx;
        flappyExitPortal.phase += dt * 5;
        // Full-height crossing trigger so you can never slip past the exit portal!
        if (player.x + 56 >= flappyExitPortal.x - 40) {
          exitFlappyMode();
          return;
        }
      }

      updatePowerupPickups(dx, dt, pCenterX, pCenterY);
      updateSnacksAndFruits(dx, dt, pCenterX, pCenterY, magnetOn);

      displayScore = Math.floor(distance * 1.5 + bonusScore);
      updateBiomeProgression(dt);
      updateAmbient(dt, speed);
      updateEffects(dt);
      updateHudDom();
      return;
    }

    // Player timers
    if (player.grounded) {
      player.coyoteTimer = COYOTE_TIME;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (player.micBoostTimer > 0) {
      player.micBoostTimer = Math.max(0, player.micBoostTimer - dt);
    }

    if (player.jumpBuffer > 0) {
      player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
      if (player.grounded || player.coyoteTimer > 0) {
        executeJump(player.bufferedSource || 'buffer', player.bufferedPower, 0);
      }
    }

    // Vertical physics with smooth apex hang-time & snappy fast-fall!
    const prevBottom = player.y + player.h;
    if (!player.grounded) {
      let grav = Math.abs(player.vy) < 115 ? GRAVITY * APEX_GRAVITY_MULT : GRAVITY;
      if (player.fastFalling) grav *= 2.55;
      player.vy += grav * dt;
      player.y += player.vy * dt;
    }
    const nextBottom = player.y + player.h;

    // Check bonus elevated platforms (one-way from above)
    let landedOnSurface = false;
    let surfaceY = GROUND_Y;
    const pLeft = player.x + 8;
    const pRight = player.x + player.w - 8;

    for (const plat of platforms) {
      plat.x -= dx;
      if (
        player.vy >= 0 &&
        pRight > plat.x + 4 &&
        pLeft < plat.x + plat.w - 4 &&
        prevBottom <= plat.y + 14 &&
        nextBottom >= plat.y
      ) {
        landedOnSurface = true;
        surfaceY = plat.y;
      }
    }

    // Check main ground (skip gaps)
    if (!landedOnSurface) {
      const overGap = isOverGap(pLeft, pRight);
      if (!overGap && nextBottom >= GROUND_Y) {
        // Forgiving ledge-save if feet just clipped top lip
        if (prevBottom <= GROUND_Y + 18) {
          landedOnSurface = true;
          surfaceY = GROUND_Y;
        }
      } else if (overGap && player.grounded) {
        // Walked off edge of a gap!
        player.grounded = false;
        player.vy = 20;
      }
    }

    if (landedOnSurface) {
      if (!player.grounded && player.vy > 140) {
        // Crisp landing juice + tiny punch shake on hard drop!
        const hardDrop = player.fastFalling;
        player.squashX = hardDrop ? 1.32 : 1.24;
        player.squashY = hardDrop ? 0.68 : 0.76;
        if (hardDrop) triggerShake(3.8, 0.12);
        audio.playLand();
        spawnParticles(player.x + player.w * 0.5, surfaceY, hardDrop ? 13 : 8, {
          colors: ['#F8FAFF', '#BBE9FF', '#FFD83D'],
          angleMin: -Math.PI + 0.25,
          angleMax: -0.25,
          speedMin: 45,
          speedMax: hardDrop ? 200 : 150,
          sizeMin: 3,
          sizeMax: 6.5,
          lifeMin: 0.2,
          lifeMax: 0.42
        });
      }
      player.y = surfaceY - player.h;
      player.vy = 0;
      player.grounded = true;
      player.fastFalling = false;
      player.tilt = lerp(player.tilt, 0, clamp(dt * 15, 0, 1));
    } else {
      player.grounded = false;
      const targetTilt = clamp(player.vy / 1500, -0.26, 0.28);
      player.tilt = lerp(player.tilt, targetTilt, clamp(dt * 10, 0, 1));
    }

    // Running animation & footstep fizz dust
    if (player.grounded) {
      player.runPhase += dt * (speed / 26.5);
      player.stepParticleTimer -= dt;
      if (player.stepParticleTimer <= 0) {
        player.stepParticleTimer = 0.14;
        spawnParticles(player.x + 12, player.y + player.h - 2, 1, {
          colors: ['#FFF5DF', '#FFD83D'],
          angleMin: -Math.PI + 0.15,
          angleMax: -Math.PI + 0.85,
          speedMin: 25,
          speedMax: 65,
          sizeMin: 2.5,
          sizeMax: 4.5,
          gravity: 160,
          lifeMin: 0.18,
          lifeMax: 0.32
        });
      }
    } else {
      player.runPhase += dt * 4.2;
    }

    // Falling into a gap check
    if (player.y > WORLD_H + 55) {
      triggerGameOver('Splash! Fell into the icy pond!');
      return;
    }

    // Move gaps & platforms — immediate in-place culling behind left edge!
    let gw = 0;
    for (let i = 0; i < gaps.length; i++) {
      const g = gaps[i];
      g.x -= dx;
      if (g.x + g.w < OFFSCREEN_CULL_X) continue;
      gaps[gw++] = g;
    }
    gaps.length = gw;

    let plw = 0;
    for (let i = 0; i < platforms.length; i++) {
      const pl = platforms[i];
      if (pl.x + pl.w < OFFSCREEN_CULL_X) continue;
      platforms[plw++] = pl;
    }
    platforms.length = plw;

    // Spawn upcoming deterministic non-overlapping chunks (hard-capped for guaranteed 60 FPS!)
    nextChunkX -= dx;
    while (nextChunkX < worldW + 260 && obstacles.length < MAX_OBSTACLES) {
      spawnNextChunk();
    }

    // Forgiving player collision hitbox
    const hitX = player.x + 9;
    const hitY = player.y + 8;
    const hitW = player.w - 18;
    const hitH = player.h - 12;

    // Update, collide & immediately delete offscreen/smashed obstacles
    let owWrite = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      o.x -= dx;
      if (o.type === 'moving') {
        o.phase += dt * o.freq;
        o.y = o.baseY + Math.sin(o.phase) * o.amp;
      }

      if (o.x + o.w < OFFSCREEN_CULL_X) continue; // deleted immediately behind screen!

      // Clean obstacle clear bonus!
      if (!o.passed && o.x + o.w < player.x) {
        o.passed = true;
        bonusScore += 5;
      }

      // Slightly inset obstacle hitbox for super fair near-misses
      const inset = o.type === 'spikes' ? 7 : 6;
      const ox = o.x + inset;
      const oy = o.y + inset;
      const ow = o.w - inset * 2;
      const oh = o.h - inset * 1.4;

      if (
        hitX < ox + ow &&
        hitX + hitW > ox &&
        hitY < oy + oh &&
        hitY + hitH > oy
      ) {
        const msg =
          o.type === 'spikes' ? 'Yikes! Watch those icicles!' :
          o.type === 'tower' ? 'Tumbled into a gift tower!' :
          o.type === 'moving' ? 'Bonked by a flying ornament!' :
          'Tripped on a Christmas gift!';
        const dead = handlePlayerHit(msg, o.x + o.w * 0.5, o.y + o.h * 0.5);
        if (dead) return;
        continue; // remove smashed/shielded obstacle immediately!
      }
      obstacles[owWrite++] = o;
    }
    obstacles.length = owWrite;

    // Update & enter Magic Portals (immediate culling)
    let ptw = 0;
    for (let i = 0; i < portals.length; i++) {
      const pt = portals[i];
      pt.x -= dx;
      pt.phase += dt * 5;
      if (pt.x < OFFSCREEN_CULL_X - 80) {
        portalSpawned = false;
        nextPortalDistance = distance + 240;
        continue;
      }
      // Full-height crossing trigger so jumping high or running low always enters the portal!
      if (player.x + player.w * 0.5 >= pt.x - 38 && player.x <= pt.x + 52) {
        enterFlappyMode();
        return;
      }
      portals[ptw++] = pt;
    }
    portals.length = ptw;

    // Update powerups & fruits/treats (with magnet pull!)
    updatePowerupPickups(dx, dt, pCenterX, pCenterY);
    updateSnacksAndFruits(dx, dt, pCenterX, pCenterY, magnetOn);

    // Score & live high score check
    displayScore = Math.floor(distance * 1.5 + bonusScore);
    if (!beatRecordThisRun && highScore > 0 && displayScore > highScore) {
      beatRecordThisRun = true;
      audio.playNewRecord();
      spawnFloatingText(player.x + 24, player.y - 24, 'NEW RECORD!', '#FFD83D', 1.3);
    }

    updateBiomeProgression(dt);
    updateAmbient(dt, speed);
    updateEffects(dt);
    updateHudDom();
  }

  /* ----------------------------------------------------------
     16. PROCEDURAL CARTOON RENDERING
     ---------------------------------------------------------- */
  function drawSkyAndDecor(bPrev, bCurr, t) {
    const topY = -offsetY - 40;
    const totalH = cssH / viewScale + 80;

    // Cached sky, mist & moon gradients (rebuilt ONLY on resize or biome fade!)
    const gradKey = `${prevBiomeIndex}:${currentBiomeIndex}:${t.toFixed(2)}:${Math.round(worldW)}:${Math.round(topY)}`;
    if (skyGradCache.key !== gradKey) {
      const sg = ctx.createLinearGradient(0, topY, 0, GROUND_Y);
      sg.addColorStop(0, rgbCss(bPrev.skyTop, bCurr.skyTop, t));
      sg.addColorStop(0.55, rgbCss(bPrev.skyMid, bCurr.skyMid, t));
      sg.addColorStop(1, rgbCss(bPrev.skyBottom, bCurr.skyBottom, t));

      const mg = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y + 8);
      mg.addColorStop(0, 'rgba(240, 249, 255, 0)');
      mg.addColorStop(1, rgbCss(bPrev.skyBottom, bCurr.skyBottom, t, 0.34));

      const sx = worldW * 0.78;
      const sy = Math.max(topY + 115, (GROUND_Y + topY) * 0.34);
      const hg = ctx.createRadialGradient(sx, sy, 20, sx, sy, 118);
      hg.addColorStop(0, rgbCss(bPrev.sunColor, bCurr.sunColor, t, 0.38));
      hg.addColorStop(1, 'rgba(255,255,255,0)');

      skyGradCache = { key: gradKey, sky: sg, mist: mg, moon: hg, sunX: sx, sunY: sy };
    }

    ctx.fillStyle = skyGradCache.sky;
    ctx.fillRect(0, topY, worldW, totalH);

    // Winter moon / warm dusk orb / Northern lights glow positioned gracefully in visible sky
    const sunX = skyGradCache.sunX;
    const sunY = skyGradCache.sunY;
    const activeId = BIOMES[currentBiomeIndex].id;

    // Animated Aurora ribbons in Northern Lights Forest!
    if (activeId === 'aurora') {
      ctx.save();
      for (let band = 0; band < 2; band++) {
        ctx.beginPath();
        const baseY = Math.max(topY + 90, 92) + band * 48;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= worldW; x += 60) {
          const wave = Math.sin(x * 0.008 + elapsedTime * (0.9 + band * 0.35) + band) * 28;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(worldW, baseY + 62);
        ctx.lineTo(0, baseY + 62);
        ctx.closePath();
        ctx.fillStyle = band === 0 ? 'rgba(52, 211, 153, 0.24)' : 'rgba(96, 197, 255, 0.20)';
        ctx.fill();
      }
      ctx.restore();
    }

    // Twinkling winter stars filling the full sky on both phones & desktops (batched into 1 draw call)
    const starSpan = Math.max(180, GROUND_Y - topY - 140);
    ctx.fillStyle = 'rgba(248, 250, 255, 0.78)';
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 157) % worldW);
      const sy = topY + 46 + ((i * 67) % starSpan);
      const sr = Math.max(0.7, 1.4 + Math.sin(elapsedTime * 2.6 + i * 1.1) * 0.9);
      ctx.moveTo(sx + sr, sy);
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    }
    ctx.fill();

    // Soft glowing winter moon halo (cached gradient!)
    ctx.save();
    ctx.fillStyle = skyGradCache.moon;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fillStyle = rgbCss(bPrev.sunColor, bCurr.sunColor, t);
    ctx.fill();
    // Subtle moon craters
    ctx.fillStyle = 'rgba(18, 30, 58, 0.08)';
    ctx.beginPath();
    ctx.arc(sunX - 12, sunY - 10, 9, 0, Math.PI * 2);
    ctx.arc(sunX + 14, sunY + 8, 7, 0, Math.PI * 2);
    ctx.arc(sunX - 2, sunY + 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Fluffy stylized winter clouds
    ctx.fillStyle = rgbCss(bPrev.cloudColor, bCurr.cloudColor, t, 0.58);
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.arc(24, -10, 28, 0, Math.PI * 2);
      ctx.arc(54, -2, 22, 0, Math.PI * 2);
      ctx.arc(72, 6, 16, 0, Math.PI * 2);
      ctx.arc(-20, 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Far parallax layer (cross-fades smoothly between previous and current Christmas world)
    if (biomeTransition < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - biomeTransition;
      drawBiomeParallax(BIOMES[prevBiomeIndex], 0.16, 0.34);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = biomeTransition;
    drawBiomeParallax(BIOMES[currentBiomeIndex], 0.16, 0.34);
    ctx.restore();

    // Soft atmospheric horizon mist separating distant scenery from foreground action (cached!)
    ctx.fillStyle = skyGradCache.mist;
    ctx.fillRect(0, GROUND_Y - 120, worldW, 128);

    // 3-layer depth snowfall batched into 4 draw calls (bokeh halo + 3 depth layers)
    ctx.fillStyle = 'rgba(220, 244, 255, 0.16)';
    ctx.beginPath();
    for (let i = 2; i < bubbles.length; i += 3) {
      const b = bubbles[i];
      const bx = b.x + Math.sin(b.wobble) * 20;
      const hr = Math.max(3.6, b.r * 0.56) * 2.1;
      ctx.moveTo(bx + hr, b.y);
      ctx.arc(bx, b.y, hr, 0, Math.PI * 2);
    }
    ctx.fill();

    const snowAlphas = [
      'rgba(248, 252, 255, 0.38)',
      'rgba(248, 252, 255, 0.62)',
      'rgba(248, 252, 255, 0.88)'
    ];
    for (let depth = 0; depth < 3; depth++) {
      ctx.fillStyle = snowAlphas[depth];
      ctx.beginPath();
      const wobbleAmp = depth === 2 ? 20 : depth === 1 ? 13 : 7;
      for (let i = depth; i < bubbles.length; i += 3) {
        const b = bubbles[i];
        const bx = b.x + Math.sin(b.wobble) * wobbleAmp;
        const fr = depth === 2 ? Math.max(3.6, b.r * 0.56) : depth === 1 ? Math.max(2.4, b.r * 0.38) : Math.max(1.3, b.r * 0.24);
        ctx.moveTo(bx + fr, b.y);
        ctx.arc(bx, b.y, fr, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // High-speed snowy wind streaks (batched into 1 stroke call)
    if (gameState === STATES.PLAYING && speed > 395) {
      const intensity = clamp((speed - 395) / 140, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(248, 252, 255, ${intensity * 0.32})`;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const sl of speedLines) {
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x + sl.len, sl.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPineTree(sx, baseY, h, color, snowCap) {
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(sx - 5, baseY - 22, 10, 22);
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const w = (h * 0.56) * (1 - i * 0.22);
      const topY = baseY - h + i * (h * 0.22) - 8;
      const botY = topY + h * 0.44;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx - w, botY);
      ctx.lineTo(sx + w, botY);
      ctx.closePath();
      ctx.fill();
      if (snowCap) {
        ctx.fillStyle = '#F8FAFF';
        ctx.beginPath();
        ctx.moveTo(sx, topY);
        ctx.lineTo(sx - w * 0.46, topY + (botY - topY) * 0.42);
        ctx.quadraticCurveTo(sx, topY + (botY - topY) * 0.54, sx + w * 0.46, topY + (botY - topY) * 0.42);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawBiomeParallax(biome, farFactor, midFactor) {
    const farOff = scrollDist * farFactor;
    const midOff = scrollDist * midFactor;

    if (biome.id === 'northpole') {
      // Snow-capped arctic peaks
      const step = 220;
      const start = Math.floor(farOff / step) * step - step;
      for (let x = start; x <= farOff + worldW + step * 2; x += step) {
        const sx = x - farOff;
        const idx = Math.abs(Math.round(x / step));
        const h = 115 + ((idx * 41) % 75);
        ctx.fillStyle = rgbCss(biome.hillFar, biome.hillFar, 0, 0.72);
        ctx.beginPath();
        ctx.moveTo(sx - 120, GROUND_Y);
        ctx.lineTo(sx, GROUND_Y - h);
        ctx.lineTo(sx + 120, GROUND_Y);
        ctx.closePath();
        ctx.fill();
        // Snowy peak cap
        ctx.fillStyle = 'rgba(248, 252, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(sx, GROUND_Y - h);
        ctx.lineTo(sx - 38, GROUND_Y - h + 42);
        ctx.lineTo(sx - 10, GROUND_Y - h + 32);
        ctx.lineTo(sx + 10, GROUND_Y - h + 44);
        ctx.lineTo(sx + 38, GROUND_Y - h + 42);
        ctx.closePath();
        ctx.fill();
      }

      // Mid frosted pines & giant candy canes
      const mStep = 185;
      const mStart = Math.floor(midOff / mStep) * mStep - mStep;
      for (let x = mStart; x <= midOff + worldW + mStep; x += mStep) {
        const sx = x - midOff;
        const variant = Math.abs(Math.round(x / mStep)) % 3;
        if (variant === 0) {
          drawPineTree(sx, GROUND_Y, 108, '#1B7A43', true);
        } else if (variant === 1) {
          // Giant striped candy cane pole
          ctx.strokeStyle = '#F8FAFF';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, GROUND_Y);
          ctx.lineTo(sx, GROUND_Y - 96);
          ctx.arc(sx + 16, GROUND_Y - 96, 16, Math.PI, 0, false);
          ctx.stroke();

          ctx.save();
          ctx.setLineDash([10, 12]);
          ctx.strokeStyle = '#D62828';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(sx, GROUND_Y - 4);
          ctx.lineTo(sx, GROUND_Y - 96);
          ctx.arc(sx + 16, GROUND_Y - 96, 16, Math.PI, 0, false);
          ctx.stroke();
          ctx.restore();
        } else {
          drawPineTree(sx, GROUND_Y, 84, '#145D34', true);
        }
      }
    } else if (biome.id === 'village') {
      // Cozy gingerbread & Christmas cottages
      const step = 120;
      const start = Math.floor(farOff / step) * step - step;
      for (let x = start; x <= farOff + worldW + step; x += step) {
        const sx = x - farOff;
        const idx = Math.abs(Math.round(x / step));
        const bh = 72 + ((idx * 37) % 44);
        ctx.fillStyle = idx % 2 === 0 ? '#7A2438' : '#5E1E3A';
        ctx.fillRect(sx, GROUND_Y - bh, 86, bh);
        // Snowy pitched roof
        ctx.fillStyle = '#F8FAFF';
        ctx.beginPath();
        ctx.moveTo(sx - 10, GROUND_Y - bh);
        ctx.lineTo(sx + 43, GROUND_Y - bh - 34);
        ctx.lineTo(sx + 96, GROUND_Y - bh);
        ctx.closePath();
        ctx.fill();
        // Warm glowing golden windows + soft light halo
        ctx.fillStyle = 'rgba(255, 216, 61, 0.22)';
        ctx.beginPath();
        ctx.arc(sx + 25, GROUND_Y - bh + 30, 20, 0, Math.PI * 2);
        ctx.arc(sx + 61, GROUND_Y - bh + 30, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD83D';
        ctx.fillRect(sx + 16, GROUND_Y - bh + 20, 18, 20);
        ctx.fillRect(sx + 52, GROUND_Y - bh + 20, 18, 20);
        // Window pane cross
        ctx.strokeStyle = '#7A2438';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 25, GROUND_Y - bh + 20); ctx.lineTo(sx + 25, GROUND_Y - bh + 40);
        ctx.moveTo(sx + 16, GROUND_Y - bh + 30); ctx.lineTo(sx + 34, GROUND_Y - bh + 30);
        ctx.moveTo(sx + 61, GROUND_Y - bh + 20); ctx.lineTo(sx + 61, GROUND_Y - bh + 40);
        ctx.moveTo(sx + 52, GROUND_Y - bh + 30); ctx.lineTo(sx + 70, GROUND_Y - bh + 30);
        ctx.stroke();

        // Cozy chimney & drifting smoke puffs
        if (idx % 2 === 0) {
          ctx.fillStyle = '#5C3A21';
          ctx.fillRect(sx + 60, GROUND_Y - bh - 34, 14, 24);
          for (let p = 0; p < 3; p++) {
            const drift = (elapsedTime * 18 + p * 22 + idx * 9) % 62;
            ctx.fillStyle = `rgba(248, 250, 255, ${(1 - drift / 62) * 0.4})`;
            ctx.beginPath();
            ctx.arc(sx + 67 - drift * 0.35, GROUND_Y - bh - 40 - drift * 0.75, 5 + drift * 0.14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Twinkling overhead fairy string lights draped across Candy Cane Village!
      const swStep = 190;
      const swStart = Math.floor(midOff / swStep) * swStep - swStep;
      const lightColors = ['#FFD83D', '#FF5C5C', '#38BDF8', '#34D399'];
      ctx.save();
      for (let x = swStart; x <= midOff + worldW + swStep; x += swStep) {
        const sx = x - midOff;
        ctx.strokeStyle = 'rgba(18, 30, 58, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, 24);
        ctx.quadraticCurveTo(sx + swStep * 0.5, 62, sx + swStep, 24);
        ctx.stroke();
        for (let b = 1; b <= 4; b++) {
          const t = b / 5;
          const bx = sx + swStep * t;
          const by = 24 + 4 * 38 * t * (1 - t);
          const col = lightColors[(Math.abs(Math.round(x / swStep)) + b) % lightColors.length];
          const tw = 0.65 + 0.35 * Math.sin(elapsedTime * 5 + b * 1.4 + x * 0.02);
          ctx.fillStyle = col;
          ctx.globalAlpha = tw * 0.32;
          ctx.beginPath();
          ctx.arc(bx, by + 3, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = tw;
          ctx.beginPath();
          ctx.arc(bx, by + 3, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Mid festive evergreen trees with glowing red & gold baubles
      const mStep = 170;
      const mStart = Math.floor(midOff / mStep) * mStep - mStep;
      for (let x = mStart; x <= midOff + worldW + mStep; x += mStep) {
        const sx = x - midOff;
        drawPineTree(sx, GROUND_Y, 102, '#1B7A43', true);
        ctx.fillStyle = '#FFD83D';
        ctx.beginPath();
        ctx.arc(sx, GROUND_Y - 112, 6, 0, Math.PI * 2);
        ctx.arc(sx - 16, GROUND_Y - 52, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D62828';
        ctx.beginPath();
        ctx.arc(sx + 14, GROUND_Y - 62, 4.5, 0, Math.PI * 2);
        ctx.arc(sx - 8, GROUND_Y - 78, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Northern Lights Forest: rolling snowy ridges & glowing lantern pines
      const step = 220;
      const start = Math.floor(farOff / step) * step - step;
      ctx.fillStyle = rgbCss(biome.hillFar, biome.hillFar, 0, 0.72);
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      for (let x = start; x <= farOff + worldW + step * 2; x += step) {
        const sx = x - farOff;
        const h = 95 + Math.sin(x * 0.015) * 34;
        ctx.quadraticCurveTo(sx + step * 0.5, GROUND_Y - h * 1.4, sx + step, GROUND_Y - 10);
      }
      ctx.lineTo(worldW, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      const mStep = 175;
      const mStart = Math.floor(midOff / mStep) * mStep - mStep;
      for (let x = mStart; x <= midOff + worldW + mStep; x += mStep) {
        const sx = x - midOff;
        if (Math.abs(Math.round(x / mStep)) % 2 === 0) {
          drawPineTree(sx, GROUND_Y, 118, '#0E4D3B', true);
        } else {
          // Warm glowing holiday lamppost
          ctx.fillStyle = '#121E3A';
          ctx.fillRect(sx - 3, GROUND_Y - 82, 6, 82);
          ctx.fillStyle = 'rgba(255, 216, 61, 0.34)';
          ctx.beginPath();
          ctx.arc(sx, GROUND_Y - 84, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFD83D';
          ctx.beginPath();
          ctx.arc(sx, GROUND_Y - 84, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawGround(bPrev, bCurr, t) {
    // Build solid ground segments between gaps
    const sortedGaps = gaps.slice().sort((a, b) => a.x - b.x);
    const segments = [];
    let cursor = -40;
    for (const g of sortedGaps) {
      if (g.x > cursor) {
        segments.push([cursor, g.x]);
      }
      cursor = Math.max(cursor, g.x + g.w);
    }
    if (cursor < worldW + 80) {
      segments.push([cursor, worldW + 80]);
    }

    const groundH = cssH / viewScale - GROUND_Y + 60;
    const stripeOff = scrollDist % 64;

    for (const [x1, x2] of segments) {
      const segW = x2 - x1;
      // Main ground body
      ctx.fillStyle = rgbCss(bPrev.groundBody, bCurr.groundBody, t);
      ctx.fillRect(x1, GROUND_Y, segW, groundH);

      // Diagonal playful stripes clipped cleanly to segment
      ctx.save();
      ctx.beginPath();
      ctx.rect(x1, GROUND_Y + 18, segW, Math.min(groundH, 120));
      ctx.clip();
      ctx.fillStyle = rgbCss(bPrev.groundStripe, bCurr.groundStripe, t, 0.55);
      for (let sx = -stripeOff - 64; sx < worldW + 128; sx += 64) {
        ctx.beginPath();
        ctx.moveTo(sx, GROUND_Y + 18);
        ctx.lineTo(sx + 24, GROUND_Y + 18);
        ctx.lineTo(sx - 10, GROUND_Y + 120);
        ctx.lineTo(sx - 34, GROUND_Y + 120);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Top highlight turf & crisp cream rim
      ctx.fillStyle = rgbCss(bPrev.groundTop, bCurr.groundTop, t);
      ctx.fillRect(x1, GROUND_Y, segW, 18);
      ctx.fillStyle = rgbCss(bPrev.groundRim, bCurr.groundRim, t);
      ctx.fillRect(x1, GROUND_Y, segW, 5);

      // Dark cartoon outline along top edge & gap cliffs
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (x1 > -20) {
        ctx.moveTo(x1, GROUND_Y + groundH);
        ctx.lineTo(x1, GROUND_Y);
      } else {
        ctx.moveTo(x1, GROUND_Y);
      }
      ctx.lineTo(x2, GROUND_Y);
      if (x2 < worldW + 60) {
        ctx.lineTo(x2, GROUND_Y + groundH);
      }
      ctx.stroke();
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      if (p.x > worldW + 40 || p.x + p.w < -20) continue;
      // Soft drop shadow
      ctx.fillStyle = 'rgba(18, 30, 58, 0.28)';
      drawRoundedRect(ctx, p.x + 3, p.y + 6, p.w, p.h, 9);
      ctx.fill();

      // Platform body (festive candy-striped ice ledge)
      ctx.fillStyle = '#FFD83D';
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 9);
      ctx.fill();
      ctx.fillStyle = '#F8FAFF';
      drawRoundedRect(ctx, p.x + 6, p.y + 3, p.w - 12, 5, 3);
      ctx.fill();
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 9);
      ctx.stroke();
    }
  }

  function drawObstacle(o) {
    const biomeId = BIOMES[currentBiomeIndex].id;

    // Grounded shadow beneath obstacle
    if (o.type === 'moving') {
      ctx.fillStyle = 'rgba(18, 30, 58, 0.22)';
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.5, GROUND_Y - 2, o.w * 0.42, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (o.type === 'box') {
      // Wrapped Christmas Gift Box with glossy specular highlight!
      const baseColor = biomeId === 'village' ? '#1B7A43' : biomeId === 'aurora' ? '#2563EB' : '#D62828';
      const boxGrad = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);
      boxGrad.addColorStop(0, '#FFFFFF33');
      boxGrad.addColorStop(0.28, baseColor);
      boxGrad.addColorStop(1, '#0F172A55');
      ctx.fillStyle = baseColor;
      drawRoundedRect(ctx, o.x, o.y, o.w, o.h, 8);
      ctx.fill();
      ctx.fillStyle = boxGrad;
      drawRoundedRect(ctx, o.x, o.y, o.w, o.h, 8);
      ctx.fill();
      // Golden cross ribbon
      ctx.fillStyle = '#FFD83D';
      ctx.fillRect(o.x + o.w * 0.5 - 5, o.y, 10, o.h);
      ctx.fillRect(o.x, o.y + o.h * 0.5 - 5, o.w, 10);
      // Crisp top rim highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(o.x + 5, o.y + 3, o.w - 10, 4);
      // Bow loops on top
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.5 - 8, o.y - 3, 7, 4.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.5 + 8, o.y - 3, 7, 4.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3.8;
      drawRoundedRect(ctx, o.x, o.y, o.w, o.h, 8);
      ctx.stroke();
    } else if (o.type === 'spikes') {
      // Sharp icy icicle spikes
      const spikeW = o.w / o.count;
      for (let i = 0; i < o.count; i++) {
        const sx = o.x + i * spikeW;
        ctx.beginPath();
        ctx.moveTo(sx + 2, o.y + o.h);
        ctx.lineTo(sx + spikeW * 0.5, o.y);
        ctx.lineTo(sx + spikeW - 2, o.y + o.h);
        ctx.closePath();
        ctx.fillStyle = '#D8F3FF';
        ctx.fill();
        // Icy blue sheen
        ctx.beginPath();
        ctx.moveTo(sx + spikeW * 0.5, o.y + 4);
        ctx.lineTo(sx + spikeW * 0.5, o.y + o.h - 4);
        ctx.strokeStyle = '#4CC9F0';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(sx + 2, o.y + o.h);
        ctx.lineTo(sx + spikeW * 0.5, o.y);
        ctx.lineTo(sx + spikeW - 2, o.y + o.h);
        ctx.closePath();
        ctx.strokeStyle = '#121E3A';
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    } else if (o.type === 'tower') {
      // Stacked Festive Christmas Gift Tower!
      const tierH = o.h / 3;
      const tierColors = ['#D62828', '#1B7A43', '#FFD83D'];
      for (let t = 0; t < 3; t++) {
        const ty = o.y + t * tierH;
        const inset = t === 0 ? 3 : 0;
        ctx.fillStyle = tierColors[t];
        drawRoundedRect(ctx, o.x + inset, ty + 1, o.w - inset * 2, tierH - 2, 6);
        ctx.fill();
        // Ribbon stripe
        ctx.fillStyle = t === 2 ? '#D62828' : '#FFD83D';
        ctx.fillRect(o.x + o.w * 0.5 - 4, ty + 1, 8, tierH - 2);
        ctx.strokeStyle = '#121E3A';
        ctx.lineWidth = 3.4;
        drawRoundedRect(ctx, o.x + inset, ty + 1, o.w - inset * 2, tierH - 2, 6);
        ctx.stroke();
      }
    } else if (o.type === 'moving') {
      // Swooping Christmas Ornament Drone with jingle wings!
      const cx = o.x + o.w * 0.5;
      const cy = o.y + o.h * 0.5;
      const wingFlap = Math.sin(elapsedTime * 22) * 7;
      ctx.fillStyle = '#F8FAFF';
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy - 8 + wingFlap * 0.5, 11, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx + 18, cy - 8 - wingFlap * 0.5, 11, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Ornament cap
      ctx.fillStyle = '#FFD83D';
      ctx.fillRect(cx - 6, cy - 20, 12, 6);
      ctx.strokeRect(cx - 6, cy - 20, 12, 6);

      // Red glossy bauble body
      ctx.fillStyle = biomeId === 'aurora' ? '#2563EB' : '#D62828';
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.w * 0.48, o.h * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3.4;
      ctx.stroke();

      // Cheeky glowing eyes
      ctx.fillStyle = '#FFD83D';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 1, 5, 0, Math.PI * 2);
      ctx.arc(cx + 7, cy - 1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#121E3A';
      ctx.beginPath();
      ctx.arc(cx - 8, cy, 2.2, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSnack(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    const tilt = Math.sin(s.phase * 0.85) * 0.16;
    ctx.rotate(tilt);

    // Radiant halo for rare Golden Boss Star
    if (s.type.rare) {
      const pulse = 1 + Math.sin(elapsedTime * 7) * 0.14;
      ctx.fillStyle = 'rgba(255, 216, 61, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, 29 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(248, 250, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 3;

    if (s.type.id === 'candy') {
      // Peppermint swirl candy
      ctx.fillStyle = '#F8FAFF';
      ctx.beginPath();
      ctx.moveTo(-20, -8);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-20, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(20, -8);
      ctx.lineTo(9, 0);
      ctx.lineTo(20, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#D62828';
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F8FAFF';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0.2, Math.PI * 1.15);
      ctx.stroke();
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3;
    } else if (s.type.id === 'chips') {
      // Festive Gingerbread Cookie
      ctx.fillStyle = '#C68B59';
      ctx.beginPath();
      ctx.arc(0, -1, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Icing zig-zag
      ctx.strokeStyle = '#F8FAFF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.lineTo(-4, 4);
      ctx.lineTo(2, -2);
      ctx.lineTo(8, 4);
      ctx.stroke();
      // Red & green candy buttons
      ctx.fillStyle = '#D62828';
      ctx.beginPath();
      ctx.arc(-5, -7, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1B7A43';
      ctx.beginPath();
      ctx.arc(5, -7, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3;
    } else if (s.type.id === 'donut') {
      // Shiny blue Christmas Ornament bauble
      ctx.fillStyle = '#FFD83D';
      ctx.fillRect(-5, -20, 10, 6);
      ctx.strokeRect(-5, -20, 10, 6);
      ctx.fillStyle = '#2D9CDB';
      ctx.beginPath();
      ctx.arc(0, 1, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFD83D';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-14, 1);
      ctx.lineTo(14, 1);
      ctx.stroke();
      ctx.fillStyle = 'rgba(248, 250, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-5, -6, 4.2, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3;
    } else if (s.type.id === 'burger') {
      // Cozy Hot Cocoa Mug with marshmallow
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(13, 3, 6, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#D62828';
      drawRoundedRect(ctx, -13, -6, 26, 20, 5);
      ctx.fill();
      ctx.stroke();
      // Cocoa top & marshmallow
      ctx.fillStyle = '#6D351A';
      ctx.beginPath();
      ctx.ellipse(0, -6, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFF';
      ctx.fillRect(-5, -13, 6, 6);
      ctx.fillRect(2, -11, 5, 5);
      // Warm stripe
      ctx.fillStyle = '#FFD83D';
      ctx.fillRect(-13, 3, 26, 4);
    } else if (s.type.id === 'orange') {
      // Fresh juicy orange slice
      ctx.fillStyle = '#FF9500';
      ctx.beginPath();
      ctx.arc(0, -2, 17, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFF5DF';
      ctx.beginPath();
      ctx.arc(0, -2, 13.5, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FF7900';
      for (let seg = -2; seg <= 2; seg++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a1 = Math.PI * 0.5 + seg * 0.52 - 0.19;
        const a2 = Math.PI * 0.5 + seg * 0.52 + 0.19;
        ctx.arc(0, 0, 11.5, a1, a2);
        ctx.closePath();
        ctx.fill();
      }
    } else if (s.type.id === 'watermelon') {
      // Crisp watermelon slice
      ctx.fillStyle = '#2DD36F';
      ctx.beginPath();
      ctx.arc(0, -4, 18, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFF5DF';
      ctx.beginPath();
      ctx.arc(0, -4, 14.5, 0.18, Math.PI - 0.18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FF4D6D';
      ctx.beginPath();
      ctx.arc(0, -4, 12.2, 0.2, Math.PI - 0.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#121E3A';
      ctx.beginPath();
      ctx.arc(-5, 3, 1.5, 0, Math.PI * 2);
      ctx.arc(0, 5, 1.5, 0, Math.PI * 2);
      ctx.arc(5, 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.type.id === 'strawberry') {
      // Glossy red strawberry
      ctx.fillStyle = '#E52B50';
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.bezierCurveTo(15, 7, 17, -10, 0, -10);
      ctx.bezierCurveTo(-17, -10, -15, 7, 0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Seeds
      ctx.fillStyle = '#FFD83D';
      ctx.beginPath();
      ctx.arc(-5, -2, 1.4, 0, Math.PI * 2);
      ctx.arc(4, -2, 1.4, 0, Math.PI * 2);
      ctx.arc(0, 5, 1.4, 0, Math.PI * 2);
      ctx.arc(-4, 7, 1.2, 0, Math.PI * 2);
      ctx.arc(4, 7, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Green crown
      ctx.fillStyle = '#2DD36F';
      ctx.beginPath();
      ctx.moveTo(-11, -10);
      ctx.lineTo(-4, -15);
      ctx.lineTo(0, -11);
      ctx.lineTo(4, -15);
      ctx.lineTo(11, -10);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (s.type.id === 'mango') {
      // Golden tropical mango
      ctx.fillStyle = '#FFC400';
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 17, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rosy blush
      ctx.fillStyle = 'rgba(244, 81, 30, 0.48)';
      ctx.beginPath();
      ctx.ellipse(-4, -3, 7, 9, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Shiny highlight
      ctx.fillStyle = 'rgba(255, 245, 223, 0.72)';
      ctx.beginPath();
      ctx.ellipse(5, -5, 3, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Leaf
      ctx.fillStyle = '#2DD36F';
      ctx.beginPath();
      ctx.moveTo(4, -13);
      ctx.quadraticCurveTo(14, -22, 16, -12);
      ctx.quadraticCurveTo(9, -10, 4, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Rare Golden Christmas Boss Star (+50)!
      ctx.fillStyle = '#FFD83D';
      ctx.beginPath();
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? 19 : 9;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFF9D6';
      ctx.beginPath();
      ctx.arc(0, -1, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* ============================================================
     ULTRA-CUTE, DETAILED BOSS SANTA RENDERER
     (Strictly scoped to passed canvas context `c`!)
     ============================================================ */
  function drawCharacter(c, cx, bottomY, scale, animPhase, opts = {}) {
    const squashX = opts.squashX ?? 1;
    const squashY = opts.squashY ?? 1;
    const tilt = opts.tilt ?? 0;
    const grounded = opts.grounded ?? true;
    const dizzy = opts.dizzy ?? false;
    const comboGlow = opts.comboGlow ?? false;
    const inSleigh = opts.inSleigh ?? false;

    const bob = grounded && !inSleigh ? Math.abs(Math.sin(animPhase)) * 5.2 : 0;
    const stride = grounded && !inSleigh ? Math.sin(animPhase) : 0.68;
    const blink = !dizzy && Math.sin(elapsedTime * 1.15) > 0.985;

    c.save();
    c.translate(cx, bottomY - bob * scale);
    c.scale(scale * squashX, scale * squashY);
    c.rotate(tilt);

    // Golden festive halo when streaking treats or Turbo active
    if (comboGlow) {
      c.save();
      c.fillStyle = 'rgba(255, 216, 61, 0.30)';
      c.beginPath();
      c.ellipse(0, -32, 35, 44, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.lineCap = 'round';
    c.lineJoin = 'round';

    // Back leg & cozy winter boot
    if (!inSleigh) {
      drawLeg(c, -4, -19, -stride * 0.78, '#9B111E', '#2B1F2E');
    }
    // Back arm with plush fur cuff & mitten
    drawArm(c, -7, -34, stride * 0.72, '#A31621', '#D62828');

    // Chubby Plush Velvet Santa Coat Torso (cached gradient)
    const grads = getSantaGrads(c);
    c.fillStyle = grads.coat;
    c.beginPath();
    c.ellipse(1, -28, 18.5, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#121E3A';
    c.lineWidth = 3.2;
    c.stroke();

    // Fluffy scalloped white coat trim (bottom + vertical placket)
    c.fillStyle = '#FFFFFF';
    c.fillRect(-3.2, -41, 6.4, 24);
    c.beginPath();
    for (let i = -3; i <= 3; i++) {
      c.arc(i * 5.2 + 1, -15, 4.6, 0, Math.PI * 2);
    }
    c.fill();
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-16, -15);
    c.quadraticCurveTo(1, -10, 18, -15);
    c.stroke();

    // Shiny golden coat button above belt
    c.fillStyle = '#FFD83D';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, -33.5, 2.6, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Stitched leather belt & gleaming gold buckle
    c.fillStyle = '#1B2336';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2;
    drawRoundedRect(c, -17, -28, 36, 6.5, 3);
    c.fill();
    c.stroke();

    c.fillStyle = '#FFD83D';
    drawRoundedRect(c, -3.5, -29.5, 12, 9.5, 2.5);
    c.fill();
    c.stroke();
    c.fillStyle = '#1B2336';
    drawRoundedRect(c, -0.2, -26.8, 5.4, 4, 1);
    c.fill();

    // Front leg & cute winter boot
    if (!inSleigh) {
      drawLeg(c, 5, -19, stride * 0.85, '#D62828', '#121E3A');
    }

    // Little adorable ear peeking out behind cheek
    c.fillStyle = '#FFCAA6';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(-13.5, -49, 4.4, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Round Cozy Santa Head (cached warm soft skin gradient)
    c.fillStyle = grads.head;
    c.strokeStyle = '#121E3A';
    c.lineWidth = 3.2;
    c.beginPath();
    c.ellipse(2, -50, 17, 15.8, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Big Fluffy Cloud-Scalloped Santa Beard!
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(-12.5, -46);
    c.quadraticCurveTo(-15, -35, -7, -33.5);
    c.quadraticCurveTo(-3, -27, 4, -30.5);
    c.quadraticCurveTo(10, -26.5, 14.5, -32.5);
    c.quadraticCurveTo(21, -34, 17.5, -45.5);
    c.quadraticCurveTo(6, -39, -12.5, -46);
    c.closePath();
    c.fill();
    c.stroke();
    // Soft pale-blue shading inside beard
    c.fillStyle = 'rgba(186, 230, 253, 0.45)';
    c.beginPath();
    c.ellipse(4, -34, 9.5, 4.2, 0, 0, Math.PI * 2);
    c.fill();

    // Cute wavy fluffy mustache
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(7.5, -45.5);
    c.quadraticCurveTo(1.5, -47, -2, -42.5);
    c.quadraticCurveTo(3.5, -39.5, 7.5, -42.8);
    c.quadraticCurveTo(12, -39.5, 17.2, -42.2);
    c.quadraticCurveTo(14.5, -47, 7.5, -45.5);
    c.closePath();
    c.fill();
    c.stroke();

    // Cozy Plush Waving Santa Hat with Knit Shading (cached gradient)
    const wave = Math.sin(animPhase * 1.45) * 6.5;
    c.fillStyle = grads.hat;
    c.strokeStyle = '#121E3A';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-14, -57);
    c.quadraticCurveTo(-5, -84, 15.5, -60);
    c.lineTo(16, -56);
    c.closePath();
    c.fill();
    c.stroke();

    // Hat flopping tail
    c.beginPath();
    c.moveTo(-9, -66);
    c.quadraticCurveTo(-24, -74 + wave * 0.5, -31, -58 + wave);
    c.quadraticCurveTo(-20, -52 + wave * 0.4, -12, -58);
    c.closePath();
    c.fill();
    c.stroke();

    // Cute holly sprig & berry on hat!
    c.fillStyle = '#22C55E';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(10, -61, 4.5, 2.3, -0.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(13, -59, 4.5, 2.3, 0.4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#FF3B5C';
    c.beginPath();
    c.arc(10.5, -59, 2.2, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Giant fluffy cloud pom-pom
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(-31, -57 + wave, 6.8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Soft highlight inside pom-pom
    c.fillStyle = 'rgba(224, 242, 254, 0.7)';
    c.beginPath();
    c.arc(-29.5, -55.5 + wave, 3.2, 0, Math.PI * 2);
    c.fill();

    // Thick fluffy scalloped hat brim
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.8;
    drawRoundedRect(c, -16, -63, 35, 9, 4.8);
    c.fill();
    c.stroke();
    c.fillStyle = '#FFFFFF';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(-10 + i * 7.8, -58.5, 4.5, 0, Math.PI * 2);
      c.fill();
    }

    // Super Cute Expressive Santa Face!
    if (dizzy) {
      c.strokeStyle = '#121E3A';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(-2, -53.5); c.lineTo(4, -47.5);
      c.moveTo(4, -53.5); c.lineTo(-2, -47.5);
      c.moveTo(9, -53.5); c.lineTo(15, -47.5);
      c.moveTo(15, -53.5); c.lineTo(9, -47.5);
      c.stroke();
      c.fillStyle = '#121E3A';
      c.beginPath();
      c.arc(7.5, -40.5, 3.2, 0, Math.PI * 2);
      c.fill();
    } else {
      // Cute fluffy white eyebrows
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(1.5, -52.5, 4.8, Math.PI * 1.15, Math.PI * 1.82);
      c.stroke();
      c.beginPath();
      c.arc(12, -52.5, 4.5, Math.PI * 1.18, Math.PI * 1.85);
      c.stroke();

      // Big glossy sparkling eyes (with adorable blink!)
      if (blink) {
        c.strokeStyle = '#121E3A';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(1.5, -50, 3.8, 0.2, Math.PI - 0.2);
        c.stroke();
        c.beginPath();
        c.arc(12, -50, 3.6, 0.2, Math.PI - 0.2);
        c.stroke();
      } else {
        // Left eye
        c.fillStyle = '#121E3A';
        c.beginPath();
        c.ellipse(2, -50.2, 3.6, 4.1, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#FFFFFF';
        c.beginPath();
        c.arc(0.9, -51.7, 1.5, 0, Math.PI * 2);
        c.arc(3.2, -49.1, 0.75, 0, Math.PI * 2);
        c.fill();

        // Right eye
        c.fillStyle = '#121E3A';
        c.beginPath();
        c.ellipse(12.2, -50.2, 3.3, 3.9, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#FFFFFF';
        c.beginPath();
        c.arc(11.1, -51.6, 1.4, 0, Math.PI * 2);
        c.arc(13.3, -49.1, 0.7, 0, Math.PI * 2);
        c.fill();
      }

      // Rosy flushed cheeks
      c.fillStyle = 'rgba(255, 105, 120, 0.45)';
      c.beginPath();
      c.ellipse(-3.5, -45.5, 4.2, 2.5, 0, 0, Math.PI * 2);
      c.ellipse(15.5, -45.5, 3.6, 2.3, 0, 0, Math.PI * 2);
      c.fill();

      // Little glossy button nose
      c.fillStyle = '#F25C69';
      c.strokeStyle = '#121E3A';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(7.5, -46.8, 3.4, 2.8, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(255, 255, 255, 0.75)';
      c.beginPath();
      c.arc(6.5, -47.7, 1.1, 0, Math.PI * 2);
      c.fill();

      // Joyful open "Ho Ho!" smile while jumping / happy smile running
      if (!grounded) {
        c.fillStyle = '#9B111E';
        c.strokeStyle = '#121E3A';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(7.5, -41.5, 3.8, 0, Math.PI);
        c.closePath();
        c.fill();
        c.stroke();
      }
    }

    // Front arm with cozy fur cuff & red mitten
    drawArm(c, 5, -34, -stride * 0.82, '#D62828', '#D62828');

    c.restore();
  }

  function drawLeg(c, hipX, hipY, angle, pantColor, shoeColor) {
    c.save();
    c.translate(hipX, hipY);
    c.rotate(angle);
    c.strokeStyle = '#121E3A';
    c.lineWidth = 12.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 12.5);
    c.stroke();
    c.strokeStyle = pantColor;
    c.lineWidth = 7.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 12.5);
    c.stroke();

    // Cute white fur boot cuff
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 1.8;
    drawRoundedRect(c, -6, 10, 12, 4.5, 2.2);
    c.fill();
    c.stroke();

    // Cozy rounded winter boot
    c.fillStyle = shoeColor;
    c.strokeStyle = '#121E3A';
    c.lineWidth = 2.6;
    c.beginPath();
    c.ellipse(4, 16.5, 8.8, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Little gold boot buckle
    c.fillStyle = '#FFD83D';
    c.fillRect(3, 13.5, 3.5, 2.6);
    c.restore();
  }

  function drawArm(c, shoulderX, shoulderY, angle, sleeveColor, mittenColor = '#D62828') {
    c.save();
    c.translate(shoulderX, shoulderY);
    c.rotate(angle);
    c.strokeStyle = '#121E3A';
    c.lineWidth = 10.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 11.5);
    c.stroke();
    c.strokeStyle = sleeveColor;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 11.5);
    c.stroke();

    // Fluffy white wrist cuff
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#121E3A';
    c.lineWidth = 1.8;
    drawRoundedRect(c, -5, 9.5, 10, 4.5, 2.2);
    c.fill();
    c.stroke();

    // Cute mitten with thumb
    c.fillStyle = mittenColor;
    c.beginPath();
    c.arc(0, 15.2, 4.4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(3.8, 14, 2.1, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();
  }

  /* ---- Powerups, Magic Portals, Pine Tree Pipes & Cute Reindeer Sleigh ---- */

  function drawPowerupOrb(pu) {
    ctx.save();
    ctx.translate(pu.x, pu.y);
    const pulse = 1 + Math.sin(pu.phase * 1.4) * 0.14;
    // Outer glow ring
    ctx.fillStyle = pu.type.color + '44';
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#121E3A';
    ctx.strokeStyle = pu.type.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pu.type.icon, 0, 1);
    ctx.restore();
  }

  function drawPortal(pt, label = 'SLEIGH!') {
    ctx.save();

    // Tall vertical glowing portal beam spanning sky-to-ground so it's impossible to miss!
    const beamGrad = ctx.createLinearGradient(pt.x - pt.r * 0.65, 0, pt.x + pt.r * 0.65, 0);
    beamGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
    beamGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
    beamGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(pt.x - pt.r * 0.65, -offsetY - 30, pt.r * 1.3, GROUND_Y + offsetY + 50);

    ctx.translate(pt.x, pt.y);
    const pulse = 1 + Math.sin(pt.phase) * 0.08;
    ctx.scale(pulse, pulse);

    // Glowing swirling aura
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, pt.r + 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.88)');
    grad.addColorStop(0.68, 'rgba(168, 85, 247, 0.72)');
    grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.r * 0.82, pt.r * 1.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating vortex arcs
    ctx.save();
    ctx.rotate(pt.phase * 1.5);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.strokeStyle = i % 2 === 0 ? '#FFD83D' : '#F8FAFF';
      ctx.lineWidth = 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, pt.r * 0.66, 0, 1.55);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#F8FAFF';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.r * 0.58, pt.r * 1.32, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp label above portal
    ctx.font = '900 16px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#121E3A';
    ctx.strokeText(label, 0, -pt.r * 1.36 - 10);
    ctx.fillStyle = '#FFD83D';
    ctx.fillText(label, 0, -pt.r * 1.36 - 10);
    ctx.restore();
  }

  function drawTreePipe(tp) {
    const cx = tp.x + tp.w * 0.5;
    const drawPipeColumn = (yStart, yEnd, inverted) => {
      const h = yEnd - yStart;
      if (h <= 0) return;

      // Evergreen pine body with snowy tiered zig-zag edges!
      const tierH = 38;
      const tiers = Math.max(2, Math.ceil(h / tierH));
      for (let i = 0; i < tiers; i++) {
        const ty = inverted ? yEnd - i * tierH : yStart + i * tierH;
        const nextY = inverted ? Math.max(yStart, ty - tierH - 10) : Math.min(yEnd, ty + tierH + 10);
        const halfW = tp.w * 0.5 + (i === 0 ? 6 : 2);

        ctx.fillStyle = i % 2 === 0 ? '#1B7A43' : '#145D34';
        ctx.strokeStyle = '#121E3A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (inverted) {
          ctx.moveTo(cx, ty);
          ctx.lineTo(cx - halfW, nextY);
          ctx.lineTo(cx + halfW, nextY);
        } else {
          ctx.moveTo(cx, ty);
          ctx.lineTo(cx - halfW, nextY);
          ctx.lineTo(cx + halfW, nextY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Snow trim + glowing ornament dot!
        if (!inverted && i % 2 === 0) {
          ctx.fillStyle = i % 4 === 0 ? '#FFD83D' : '#D62828';
          ctx.beginPath();
          ctx.arc(cx + (i % 4 === 0 ? -14 : 14), (ty + nextY) * 0.5 + 8, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Golden star right on the pipe tip!
      const tipY = inverted ? yEnd : yStart;
      ctx.fillStyle = '#FFD83D';
      ctx.strokeStyle = '#121E3A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, tipY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    // Top inverted pine pipe stretches all the way to the top edge on tall portrait phones!
    const topEdgeY = Math.min(-40, -offsetY - 40);
    drawPipeColumn(topEdgeY, tp.gapTop, true);
    // Bottom pine pipe
    drawPipeColumn(tp.gapTop + tp.gapSize, GROUND_Y + 20, false);
  }

  function drawReindeerSleigh(x, y, tilt, phase) {
    ctx.save();
    ctx.translate(x + 28, y + 26);
    ctx.rotate(tilt);

    // Connecting golden harness rein with little jingle bell
    ctx.strokeStyle = '#FFD83D';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(6, -1);
    ctx.quadraticCurveTo(25, 4, 42, -5);
    ctx.stroke();

    // Cute gift sack peeking out behind Santa
    ctx.fillStyle = '#1B7A43';
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-34, -6, 10, 12, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD83D';
    ctx.fillRect(-38, -14, 9, 4);

    // Cute detailed Santa sitting snugly inside the sleigh!
    drawCharacter(ctx, -16, 10, 0.72, phase * 0.35, {
      grounded: true,
      inSleigh: true,
      dizzy: !player.alive,
      comboGlow: powerups.turboTimer > 0
    });

    // Cozy Red & Gold Sleigh body with curved scroll trim (cached gradient)
    ctx.fillStyle = getSantaGrads(ctx).sleigh;
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, -4);
    ctx.quadraticCurveTo(-45, 16, -24, 16);
    ctx.lineTo(7, 16);
    ctx.quadraticCurveTo(20, 12, 17, -4);
    ctx.lineTo(2, -4);
    ctx.lineTo(-4, 5);
    ctx.lineTo(-30, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold decorative stripe
    ctx.strokeStyle = '#FFD83D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-36, 10);
    ctx.lineTo(9, 10);
    ctx.stroke();

    // Curved golden runner ski
    ctx.strokeStyle = '#FFD83D';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-41, 21);
    ctx.lineTo(14, 21);
    ctx.quadraticCurveTo(24, 21, 23, 9);
    ctx.stroke();

    // Galloping Cute Rudolph Reindeer pulling the sleigh!
    const gallop = Math.sin(phase) * 7;
    ctx.save();
    ctx.translate(49, 0 + Math.sin(phase * 0.8) * 3);

    // Legs
    ctx.strokeStyle = '#6D3E1C';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-8, 6); ctx.lineTo(-14 - gallop * 0.5, 20);
    ctx.moveTo(8, 6);  ctx.lineTo(14 + gallop * 0.5, 20);
    ctx.stroke();
    // Cute little hooves
    ctx.fillStyle = '#121E3A';
    ctx.beginPath();
    ctx.arc(-14 - gallop * 0.5, 20, 2.8, 0, Math.PI * 2);
    ctx.arc(14 + gallop * 0.5, 20, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Little fluffy tail
    ctx.fillStyle = '#FFE7D4';
    ctx.beginPath();
    ctx.arc(-17, -2, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Plump warm brown body with cream belly
    ctx.fillStyle = '#A46434';
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE0C2';
    ctx.beginPath();
    ctx.ellipse(1, 5, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy red scarf fluttering around Rudolph's neck
    ctx.fillStyle = '#D62828';
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, 5, -9, 13, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD83D';
    ctx.beginPath();
    ctx.arc(13, -3, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute floppy ear
    ctx.fillStyle = '#8C5025';
    ctx.beginPath();
    ctx.ellipse(8, -16, 4.5, 2.6, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Adorable rounded head
    ctx.fillStyle = '#B06E3B';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(16, -12, 10, 7.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Antlers
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(13, -18); ctx.lineTo(9, -30);
    ctx.moveTo(10, -24); ctx.lineTo(4, -27);
    ctx.moveTo(16, -18); ctx.lineTo(22, -29);
    ctx.stroke();

    // Sparkling cute eye
    ctx.fillStyle = '#121E3A';
    ctx.beginPath();
    ctx.arc(17.5, -14, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(16.9, -14.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Red Rudolph Nose!
    ctx.fillStyle = 'rgba(255, 59, 92, 0.45)';
    ctx.beginPath();
    ctx.arc(26, -11.5, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF2A4B';
    ctx.strokeStyle = '#121E3A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(25.5, -11.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.arc(24.3, -12.8, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawStarShape(c, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
  }

  function drawParticlesAndText() {
    // Expanding shockwave rings
    for (const r of rings) {
      const t = r.life / r.maxLife;
      const rad = lerp(8, r.maxRadius, 1 - Math.pow(1 - t, 3));
      ctx.save();
      ctx.globalAlpha = clamp(1 - t, 0, 1);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of particles) {
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else if (p.shape === 'star') {
        drawStarShape(ctx, p.size * (0.45 + alpha * 0.65));
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ft of floatingTexts) {
      const prog = ft.life / ft.maxLife;
      const alpha = clamp(1 - prog * prog, 0, 1);
      const scale = ft.scale * (prog < 0.2 ? lerp(0.65, 1.15, prog / 0.2) : 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.font = '900 20px "Fredoka", "Arial Rounded MT Bold", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#121E3A';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  function renderMainScene() {
    const bPrev = BIOMES[prevBiomeIndex];
    const bCurr = BIOMES[currentBiomeIndex];
    const t = biomeTransition;

    ctx.save();
    ctx.scale(viewScale, viewScale);

    // Subtle screen shake on impact
    let sx = 0;
    let sy = 0;
    if (shakeTime > 0) {
      const mag = shakeStrength * (shakeTime / 0.34);
      sx = randRange(-mag, mag);
      sy = randRange(-mag, mag);
    }
    ctx.translate(sx, offsetY + sy);

    drawSkyAndDecor(bPrev, bCurr, t);
    drawGround(bPrev, bCurr, t);

    if (gameState !== STATES.MENU && gameState !== STATES.INSTRUCTIONS) {
      // Frustum bounds: never waste GPU draw calls on offscreen objects!
      const viewRight = worldW + 80;
      if (gameMode === 'FLAPPY') {
        for (let i = 0; i < treePipes.length; i++) {
          const tp = treePipes[i];
          if (tp.x < viewRight && tp.x + tp.w > -20) drawTreePipe(tp);
        }
        if (flappyExitPortal && flappyExitPortal.x < viewRight + 80) drawPortal(flappyExitPortal, 'RETURN!');
        for (let i = 0; i < powerupItems.length; i++) {
          const pu = powerupItems[i];
          if (pu.x < viewRight && pu.x > -40) drawPowerupOrb(pu);
        }
        for (let i = 0; i < snacks.length; i++) {
          const s = snacks[i];
          if (s.x < viewRight && s.x > -40) drawSnack(s);
        }

        drawReindeerSleigh(player.x, player.y, player.tilt, player.runPhase);
      } else {
        drawPlatforms();
        for (let i = 0; i < obstacles.length; i++) {
          const o = obstacles[i];
          if (o.x < viewRight && o.x + o.w > -20) drawObstacle(o);
        }
        for (let i = 0; i < portals.length; i++) {
          const pt = portals[i];
          if (pt.x < viewRight + 80 && pt.x > -100) drawPortal(pt, 'SLEIGH!');
        }
        for (let i = 0; i < powerupItems.length; i++) {
          const pu = powerupItems[i];
          if (pu.x < viewRight && pu.x > -40) drawPowerupOrb(pu);
        }
        for (let i = 0; i < snacks.length; i++) {
          const s = snacks[i];
          if (s.x < viewRight && s.x > -40) drawSnack(s);
        }

        // Ground contact shadow under player (scales down as player jumps higher!)
        const pCenter = player.x + player.w * 0.5;
        if (!isOverGap(player.x + 8, player.x + player.w - 8) && player.y + player.h <= GROUND_Y + 6) {
          const heightAbove = clamp((GROUND_Y - (player.y + player.h)) / 140, 0, 1);
          ctx.fillStyle = `rgba(18, 30, 58, ${0.32 * (1 - heightAbove * 0.65)})`;
          ctx.beginPath();
          ctx.ellipse(pCenter, GROUND_Y + 3, 22 * (1 - heightAbove * 0.45), 6.5 * (1 - heightAbove * 0.4), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        drawCharacter(ctx, pCenter, player.y + player.h, 1, player.runPhase, {
          squashX: player.squashX,
          squashY: player.squashY,
          tilt: player.tilt,
          grounded: player.grounded,
          dizzy: !player.alive,
          comboGlow: comboCount >= 3 || powerups.turboTimer > 0
        });
      }

      // Draw Shield Bubble or Magnet Ring around player
      const auraX = player.x + (gameMode === 'FLAPPY' ? 30 : player.w * 0.5);
      const auraY = player.y + (gameMode === 'FLAPPY' ? 24 : player.h * 0.5);
      if (powerups.shield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(auraX, auraY, 44 + Math.sin(elapsedTime * 8) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (powerups.magnetTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(auraX, auraY, 52 + Math.sin(elapsedTime * 10) * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // Friendly background hero jogging happily across the live menu scene
      const demoX = worldW * 0.14;
      const demoJump = Math.max(0, Math.sin(elapsedTime * 1.9)) * 46;
      const isGrounded = demoJump < 4;
      ctx.fillStyle = 'rgba(18, 30, 58, 0.25)';
      ctx.beginPath();
      ctx.ellipse(demoX, GROUND_Y + 3, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCharacter(ctx, demoX, GROUND_Y - demoJump, 0.92, player.runPhase, {
        grounded: isGrounded,
        tilt: isGrounded ? 0 : -0.1
      });
    }

    drawParticlesAndText();
    ctx.restore();
  }

  function renderPreviewCharacter() {
    if (gameState !== STATES.MENU) return;
    const pw = previewCanvas.width;
    const ph = previewCanvas.height;
    previewCtx.clearRect(0, 0, pw, ph);

    // Subtle soft ground disk
    previewCtx.fillStyle = 'rgba(18, 30, 58, 0.22)';
    previewCtx.beginPath();
    previewCtx.ellipse(pw * 0.5, ph * 0.84, 34, 9, 0, 0, Math.PI * 2);
    previewCtx.fill();

    const hop = Math.max(0, Math.sin(elapsedTime * 3.1) * 10);
    drawCharacter(previewCtx, pw * 0.5, ph * 0.84 - hop, 1.32, elapsedTime * 10, {
      grounded: hop < 2,
      tilt: hop > 2 ? -0.08 : 0
    });
  }

  /* ----------------------------------------------------------
     17. MAIN REQUESTANIMATIONFRAME LOOP
     ---------------------------------------------------------- */
  let lastFrameTime = performance.now();

  document.addEventListener('visibilitychange', () => {
    // Reset frame clock when returning from background tab so no giant dt jump occurs
    if (!document.hidden) {
      lastFrameTime = performance.now();
    }
  });

  function frame(now) {
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = clamp(rawDt, 0.001, 0.05);

    updateGame(dt);
    renderMainScene();
    renderPreviewCharacter();

    requestAnimationFrame(frame);
  }

  /* ----------------------------------------------------------
     18. CONTROLS, FULLSCREEN & UI EVENTS
     ---------------------------------------------------------- */
  function toggleFullscreen() {
    audio.playButton();
    const doc = document;
    const el = doc.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {});
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) {
        Promise.resolve(exit.call(doc)).catch(() => {});
      }
    }
  }

  function syncFullscreenState() {
    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    appEl.classList.toggle('is-fullscreen', active);
  }

  document.addEventListener('fullscreenchange', syncFullscreenState);
  document.addEventListener('webkitfullscreenchange', syncFullscreenState);

  // Menu & modal buttons
  ui.btnPlay.addEventListener('click', startGame);

  ui.btnHow.addEventListener('click', () => {
    audio.unlock();
    audio.playButton();
    setState(STATES.INSTRUCTIONS);
  });
  ui.btnCloseHow.addEventListener('click', () => {
    audio.playButton();
    setState(STATES.MENU);
  });
  ui.btnHowBack.addEventListener('click', () => {
    audio.playButton();
    setState(STATES.MENU);
  });
  ui.btnHowPlay.addEventListener('click', startGame);

  ui.hudPauseBtn.addEventListener('click', pauseGame);
  ui.btnResume.addEventListener('click', resumeGame);
  ui.btnPauseRestart.addEventListener('click', startGame);
  ui.btnPauseMenu.addEventListener('click', returnToMenu);

  ui.btnPlayAgain.addEventListener('click', startGame);
  ui.btnGoMenu.addEventListener('click', returnToMenu);

  ui.hudSoundBtn.addEventListener('click', () => {
    audio.toggle();
    syncSoundUI();
  });
  ui.menuSoundBtn.addEventListener('click', () => {
    audio.toggle();
    syncSoundUI();
  });

  ui.hudFullscreenBtn.addEventListener('click', toggleFullscreen);
  ui.menuFullscreenBtn.addEventListener('click', toggleFullscreen);

  ui.hudMicBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playButton();
    voice.toggle();
  });
  ui.menuMicBtn.addEventListener('click', () => {
    audio.unlock();
    audio.playButton();
    voice.toggle();
  });

  ui.hudSensBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    audio.playButton();
    const preset = voice.cycleSensitivity();
    ui.hudSensBtn.textContent = preset.label;
    showVoiceFlash(`MIC: ${preset.label}`);
  });

  // Mobile thumb jump button (pointerdown for zero-latency tap, hold for higher jump!)
  ui.touchJumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ui.touchJumpBtn.classList.add('is-pressed');
    requestJump('touch');
  });
  const releaseJumpBtn = () => {
    ui.touchJumpBtn.classList.remove('is-pressed');
    releaseJumpHold();
  };
  ui.touchJumpBtn.addEventListener('pointerup', releaseJumpBtn);
  ui.touchJumpBtn.addEventListener('pointercancel', releaseJumpBtn);
  ui.touchJumpBtn.addEventListener('pointerleave', releaseJumpBtn);

  // Tapping anywhere on the canvas jumps during gameplay
  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== STATES.PLAYING) return;
    e.preventDefault();
    requestJump('tap');
  });
  canvas.addEventListener('pointerup', () => {
    if (gameState === STATES.PLAYING) releaseJumpHold();
  });

  // Keyboard controls (hold Space/Up/W for full jump, tap for quick hop!)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (gameState === STATES.PLAYING) {
        e.preventDefault();
        if (!e.repeat) requestJump('key');
      } else if (e.code === 'Space' && !e.repeat && (gameState === STATES.GAME_OVER)) {
        e.preventDefault();
        startGame();
      }
    } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && gameState === STATES.PLAYING && gameMode === 'RUNNER' && !player.grounded) {
      e.preventDefault();
      player.fastFalling = true;
      player.vy = Math.max(player.vy, 380);
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (gameState === STATES.PLAYING) {
        pauseGame();
      } else if (gameState === STATES.PAUSED) {
        resumeGame();
      } else if (gameState === STATES.INSTRUCTIONS) {
        setState(STATES.MENU);
      }
    } else if (e.code === 'KeyM' && !e.repeat) {
      audio.toggle();
      syncSoundUI();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (gameState === STATES.PLAYING && gameMode === 'RUNNER') releaseJumpHold();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      player.fastFalling = false;
    }
  });

  /* ----------------------------------------------------------
     19. INITIAL BOOT
     ---------------------------------------------------------- */
  resizeCanvas();
  initAmbientPools();
  syncSoundUI();
  syncHighScoreUI();
  setState(STATES.MENU);
  requestAnimationFrame(frame);
})();
