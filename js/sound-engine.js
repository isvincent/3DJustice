// Tone.js 天球和聲與互動音訊引擎 (Harmonices Mundi Sound Engine)
// 為三大哲學軸線（福祉、自由、美德）與 10 顆知識星球提供專屬和聲回饋與星空環境音場

(function () {
  class JusticeSoundEngine {
    constructor() {
      this.initialized = false;
      this.muted = false;
      this.ambientEnabled = true;
      this.ambientTimer = null;
      this.chordIndex = 0;
      this.lastHoverTime = 0;

      this.ambientChords = [
        ['D3', 'A3', 'E4', 'F#4'],
        ['G3', 'D4', 'A4', 'B4'],
        ['B2', 'F#3', 'C#4', 'D4'],
        ['A2', 'E3', 'B3', 'C#4']
      ];
    }

    hasTone() {
      return typeof window.Tone !== 'undefined';
    }

    async init() {
      if (this.initialized || !this.hasTone()) return this.initialized;
      try {
        await Tone.start();

        this.masterGain = new Tone.Gain(this.muted ? 0 : 0.85).toDestination();

        this.reverb = new Tone.Reverb({
          decay: 4.5,
          preDelay: 0.04,
          wet: 0.42
        });
        await this.reverb.generate();
        this.reverb.connect(this.masterGain);

        this.delay = new Tone.FeedbackDelay({
          delayTime: '8n.',
          feedback: 0.24,
          wet: 0.18
        }).connect(this.reverb);

        this.ambientFilter = new Tone.Filter({
          type: 'lowpass',
          frequency: 620,
          rolloff: -12
        }).connect(this.reverb);

        // 宇宙背景環境音墊
        this.padSynth = new Tone.PolySynth(Tone.Synth, {
          maxPolyphony: 6,
          oscillator: { type: 'sine' },
          envelope: {
            attack: 2.2,
            decay: 1.5,
            sustain: 0.7,
            release: 3.6
          },
          volume: -23
        }).connect(this.ambientFilter);

        // 星球專屬和聲鐘琴
        this.planetSynth = new Tone.PolySynth(Tone.FMSynth, {
          maxPolyphony: 8,
          harmonicity: 2,
          modulationIndex: 3.2,
          oscillator: { type: 'triangle' },
          modulation: { type: 'sine' },
          envelope: {
            attack: 0.03,
            decay: 0.8,
            sustain: 0.2,
            release: 2.2
          },
          modulationEnvelope: {
            attack: 0.08,
            decay: 0.4,
            sustain: 0.1,
            release: 1.2
          },
          volume: -11
        }).connect(this.delay);

        // 游標懸停星塵微音
        this.hoverSynth = new Tone.Synth({
          oscillator: { type: 'sine' },
          envelope: {
            attack: 0.008,
            decay: 0.18,
            sustain: 0,
            release: 0.24
          },
          volume: -19
        }).connect(this.reverb);

        this.initialized = true;
        if (!this.muted && this.ambientEnabled) {
          this.startAmbientLoop();
        }
        return true;
      } catch (err) {
        console.warn('Tone.js 音訊初始化略過:', err);
        return false;
      }
    }

    startAmbientLoop() {
      if (!this.initialized || this.ambientTimer) return;
      const triggerPad = () => {
        if (this.muted || !this.ambientEnabled || !this.initialized) return;
        const chord = this.ambientChords[this.chordIndex % this.ambientChords.length];
        this.chordIndex += 1;
        try {
          this.padSynth.triggerAttackRelease(chord, 4.8);
        } catch (_) {}
      };
      triggerPad();
      this.ambientTimer = window.setInterval(triggerPad, 6800);
    }

    stopAmbientLoop() {
      if (this.ambientTimer) {
        window.clearInterval(this.ambientTimer);
        this.ambientTimer = null;
      }
      if (this.initialized && this.padSynth) {
        try {
          this.padSynth.releaseAll();
        } catch (_) {}
      }
    }

    async toggleMute() {
      if (!this.initialized) {
        this.muted = false;
        await this.init();
        this.playOverviewChime();
        return this.muted;
      }
      this.muted = !this.muted;
      if (this.masterGain) {
        this.masterGain.gain.rampTo(this.muted ? 0 : 0.85, 0.2);
      }
      if (this.muted) {
        this.stopAmbientLoop();
      } else if (this.ambientEnabled) {
        this.startAmbientLoop();
        this.playHoverPing(2);
      }
      return this.muted;
    }

    setAmbientEnabled(flag) {
      this.ambientEnabled = Boolean(flag);
      if (!this.initialized) return;
      if (this.ambientEnabled && !this.muted) {
        this.startAmbientLoop();
      } else {
        this.stopAmbientLoop();
      }
    }

    playHoverPing(orbitIndex = 0) {
      if (!this.initialized || this.muted) return;
      const nowMs = performance.now();
      if (nowMs - this.lastHoverTime < 90) return;
      this.lastHoverTime = nowMs;
      const scale = ['A5', 'B5', 'D6', 'E6', 'F#6'];
      const note = scale[orbitIndex % scale.length];
      try {
        this.hoverSynth.triggerAttackRelease(note, 0.12);
      } catch (_) {}
    }

    async playPlanetSelect(chapter) {
      if (this.muted) return;
      if (!this.initialized) {
        await this.init();
      }
      if (!this.initialized) return;

      const harmonicityMap = {
        welfare: 2.0,
        freedom: 3.0,
        virtue: 1.5
      };
      const harm = harmonicityMap[chapter.axis] || 2.0;
      try {
        this.planetSynth.set({ harmonicity: harm });
        const notes = chapter.musicalNotes || ['D4', 'A4', 'E5'];
        const now = Tone.now();
        notes.forEach((n, idx) => {
          this.planetSynth.triggerAttackRelease(n, 1.4, now + idx * 0.09);
        });
      } catch (_) {}
    }

    async playCoreSelect() {
      if (this.muted) return;
      if (!this.initialized) {
        await this.init();
      }
      if (!this.initialized) return;
      try {
        const now = Tone.now();
        ['D4', 'F#4', 'A4', 'D5', 'A5'].forEach((n, i) => {
          this.planetSynth.triggerAttackRelease(n, 1.6, now + i * 0.07);
        });
      } catch (_) {}
    }

    async playOverviewChime() {
      if (this.muted) return;
      if (!this.initialized) {
        await this.init();
      }
      if (!this.initialized) return;
      try {
        const now = Tone.now();
        ['A5', 'E5', 'D5', 'A4'].forEach((n, i) => {
          this.planetSynth.triggerAttackRelease(n, 0.9, now + i * 0.08);
        });
      } catch (_) {}
    }

    async playChoiceCadence(weights) {
      if (this.muted) return;
      if (!this.initialized) {
        await this.init();
      }
      if (!this.initialized) return;

      let chord = ['D4', 'A4', 'F#5'];
      if (weights.freedom >= weights.welfare && weights.freedom >= weights.virtue) {
        chord = ['E4', 'B4', 'F#5'];
      } else if (weights.virtue >= weights.welfare) {
        chord = ['D4', 'F4', 'A4', 'C5'];
      }
      try {
        const now = Tone.now();
        this.planetSynth.triggerAttackRelease(chord, 1.3, now);
      } catch (_) {}
    }

    async playQuizFeedback(isCorrect) {
      if (this.muted) return;
      if (!this.initialized) {
        await this.init();
      }
      if (!this.initialized) return;
      try {
        const now = Tone.now();
        if (isCorrect) {
          this.planetSynth.triggerAttackRelease('A4', 0.35, now);
          this.planetSynth.triggerAttackRelease(['D5', 'F#5'], 0.85, now + 0.12);
        } else {
          this.planetSynth.triggerAttackRelease('E4', 0.35, now);
          this.planetSynth.triggerAttackRelease('D4', 0.65, now + 0.16);
        }
      } catch (_) {}
    }
  }

  window.JusticeSoundEngine = JusticeSoundEngine;
})();
