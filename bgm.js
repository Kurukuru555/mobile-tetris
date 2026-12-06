(() => {
  'use strict';

  // Note name -> Hz lookup
  const NOTE_FREQ = {
    'C2': 65.41,  'D2': 73.42,  'E2': 82.41,  'F2': 87.31,  'G2': 98.00,  'A2': 110.00, 'B2': 123.47,
    'C3': 130.81, 'D3': 146.83, 'E3': 164.81, 'F3': 174.61, 'F#3': 185.00,'G3': 196.00, 'G#3': 207.65, 'A3': 220.00, 'B3': 246.94,
    'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'F#4': 369.99,'G4': 392.00, 'G#4': 415.30, 'A4': 440.00, 'B4': 493.88,
    'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'F#5': 739.99,'G5': 783.99, 'G#5': 830.61, 'A5': 880.00, 'B5': 987.77,
    'C6': 1046.50,'D6': 1174.66,'E6': 1318.51,
  };

  // Upbeat, cheerful 8-bar (64 eighth-note steps) original chiptune loop!
  // Chord progression:
  // Bar 1: C   | Bar 2: G   | Bar 3: Am  | Bar 4: F -> G
  // Bar 5: C   | Bar 6: E7  | Bar 7: Am -> F | Bar 8: G7 -> C
  const LEAD_MELODY = [
    // Bar 1 (C)
    'E5', null, 'G5', 'C6', 'B5', 'A5', 'G5', null,
    // Bar 2 (G)
    'D5', null, 'G5', 'B5', 'A5', 'G5', 'D5', null,
    // Bar 3 (Am)
    'E5', 'C5', 'A4', 'C5', 'E5', 'A5', 'G5', 'E5',
    // Bar 4 (F -> G)
    'F5', 'A5', 'C6', 'A5', 'G5', null, 'D5', 'E5',
    // Bar 5 (C)
    'G5', null, 'E5', 'G5', 'C6', 'D6', 'E6', 'C6',
    // Bar 6 (E7)
    'B5', 'G#5', 'E5', 'G#5', 'B5', 'D6', 'B5', null,
    // Bar 7 (Am -> F)
    'C6', 'A5', 'E5', 'A5', 'F5', 'A5', 'C6', 'A5',
    // Bar 8 (G7 -> C turnaround)
    'G5', 'B5', 'D6', 'B5', 'C6', null, 'G5', null,
  ];

  // Crisp counter-harmony / chiptune arpeggio
  const HARMONY = [
    // Bar 1 (C)
    'C4', 'E4', 'G4', 'E4', 'C4', 'E4', 'G4', 'E4',
    // Bar 2 (G)
    'B3', 'D4', 'G4', 'D4', 'B3', 'D4', 'G4', 'D4',
    // Bar 3 (Am)
    'C4', 'E4', 'A4', 'E4', 'C4', 'E4', 'A4', 'E4',
    // Bar 4 (F -> G)
    'C4', 'F4', 'A4', 'F4', 'B3', 'D4', 'G4', 'D4',
    // Bar 5 (C)
    'C4', 'E4', 'G4', 'E4', 'C4', 'E4', 'G4', 'E4',
    // Bar 6 (E7)
    'B3', 'E4', 'G#4', 'E4', 'B3', 'D4', 'G#4', 'E4',
    // Bar 7 (Am -> F)
    'C4', 'E4', 'A4', 'E4', 'C4', 'F4', 'A4', 'F4',
    // Bar 8 (G7 -> C)
    'B3', 'D4', 'F4', 'G4', 'E4', 'G4', 'C5', null,
  ];

  // Bouncy octave-jumping triangle bassline
  const BASSLINE = [
    // Bar 1 (C)
    'C3', 'C4', 'G2', 'C4', 'C3', 'C4', 'G2', 'G3',
    // Bar 2 (G)
    'G2', 'G3', 'D3', 'G3', 'G2', 'G3', 'B2', 'D3',
    // Bar 3 (Am)
    'A2', 'A3', 'E3', 'A3', 'A2', 'A3', 'G2', 'G3',
    // Bar 4 (F -> G)
    'F2', 'F3', 'C3', 'F3', 'G2', 'G3', 'B2', 'D3',
    // Bar 5 (C)
    'C3', 'C4', 'G2', 'C4', 'C3', 'C4', 'E3', 'G3',
    // Bar 6 (E7)
    'E2', 'E3', 'B2', 'E3', 'E2', 'E3', 'G#2', 'B2',
    // Bar 7 (Am -> F)
    'A2', 'A3', 'E3', 'A3', 'F2', 'F3', 'C3', 'F3',
    // Bar 8 (G7 -> C)
    'G2', 'G3', 'D3', 'G3', 'C3', 'G2', 'C3', null,
  ];

  class RetroBGM {
    constructor(getAudioCtx) {
      this.getAudioCtx = getAudioCtx;
      this.enabled = true;
      this.playing = false;
      this.step = 0;
      this.bpm = 144;
      this.timerId = null;
      this.nextNoteTime = 0;
      this.noiseBuffer = null;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (!this.enabled) {
        this.stop();
      }
    }

    setTempoByLevel(level, urgent = false) {
      const base = 144 + Math.min(26, (level - 1) * 3);
      this.bpm = urgent ? Math.min(182, base + 14) : base;
    }

    start() {
      if (!this.enabled || this.playing) return;
      const ac = this.getAudioCtx();
      if (!ac) return;

      this._ensureNoiseBuffer(ac);
      this.playing = true;
      this.step = 0;
      this.nextNoteTime = ac.currentTime + 0.04;
      this._schedule();
      this.timerId = setInterval(() => this._schedule(), 40);
    }

    stop() {
      this.playing = false;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
    }

    _ensureNoiseBuffer(ac) {
      if (this.noiseBuffer) return;
      const len = Math.floor(ac.sampleRate * 0.08);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    _schedule() {
      if (!this.playing || !this.enabled) return;
      const ac = this.getAudioCtx();
      if (!ac || ac.state !== 'running') return;

      const eighthDur = 60 / this.bpm / 2;
      while (this.nextNoteTime < ac.currentTime + 0.14) {
        this._playStep(ac, this.step, this.nextNoteTime, eighthDur);
        this.nextNoteTime += eighthDur;
        this.step = (this.step + 1) % LEAD_MELODY.length;
      }
    }

    _playStep(ac, idx, time, dur) {
      // 1. Lead (Square)
      const leadNote = LEAD_MELODY[idx];
      if (leadNote && NOTE_FREQ[leadNote]) {
        this._osc(ac, 'square', NOTE_FREQ[leadNote], time, dur * 0.82, 0.045);
      }

      // 2. Harmony (Square, softer & crisp staccato)
      const harmNote = HARMONY[idx];
      if (harmNote && NOTE_FREQ[harmNote]) {
        this._osc(ac, 'square', NOTE_FREQ[harmNote], time, dur * 0.52, 0.022);
      }

      // 3. Bass (Triangle, punchy bounce)
      const bassNote = BASSLINE[idx];
      if (bassNote && NOTE_FREQ[bassNote]) {
        this._osc(ac, 'triangle', NOTE_FREQ[bassNote], time, dur * 0.78, 0.075);
      }

      // 4. Retro Drums (4-on-the-floor kick + offbeat hi-hat + snare on 2 & 4)
      const beatPos = idx % 8;
      if (beatPos === 0 || beatPos === 4) {
        this._kick(ac, time);
      }
      if (beatPos === 2 || beatPos === 6) {
        this._snare(ac, time);
      } else {
        this._hihat(ac, time);
      }
    }

    _osc(ac, type, freq, time, dur, vol) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(time);
      osc.stop(time + dur + 0.01);
    }

    _kick(ac, time) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.08);
      gain.gain.setValueAtTime(0.09, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(time);
      osc.stop(time + 0.1);
    }

    _snare(ac, time) {
      if (!this.noiseBuffer) return;
      const src = ac.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, time);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.04, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(time);
      src.stop(time + 0.075);
    }

    _hihat(ac, time) {
      if (!this.noiseBuffer) return;
      const src = ac.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5500, time);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.018, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(time);
      src.stop(time + 0.035);
    }
  }

  window.RetroBGM = RetroBGM;
})();
