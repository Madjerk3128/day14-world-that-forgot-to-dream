import { SceneId } from '../types/universe';

/**
 * Synthesized cinematic Web Audio engine for Day 14.
 * Generates bespoke layered ambient drones, harmonic arpeggios, whale songs,
 * clock mechanisms, forest chimes, and emotional orchestral swells without external MP3 dependencies.
 */
class UniverseAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private currentScene: SceneId = 'opening';
  private isAwakened = false;
  private isLetterOpen = false;
  private muted = false;
  private volume = 0.72;
  private started = false;

  public initAndStart(): void {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;

    this.reverbNode = this.createCosmicReverb(this.ctx, 3.6);
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.42;

    this.ambientGain.connect(compressor);
    this.ambientGain.connect(this.reverbNode);
    this.sfxGain.connect(compressor);
    this.sfxGain.connect(this.reverbNode);
    this.reverbNode.connect(wetGain);
    wetGain.connect(compressor);

    compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyVolume();
    this.started = true;
    this.rebuildSceneSoundscape();
  }

  private createCosmicReverb(ctx: AudioContext, duration: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        data[i] = (Math.random() * 2 - 1) * decay * 0.5;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyVolume();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume * (this.isLetterOpen ? 0.58 : 0.85);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public setScene(scene: SceneId, awakened = false): void {
    const changed = this.currentScene !== scene || this.isAwakened !== awakened;
    this.currentScene = scene;
    this.isAwakened = awakened;
    if (changed && this.started) {
      this.rebuildSceneSoundscape();
    }
  }

  public setLetterMode(open: boolean): void {
    this.isLetterOpen = open;
    this.applyVolume();
    if (open && this.started) {
      this.playWarmPianoNote(523.25, 0.14, 3.0);
    }
  }

  private clearActiveAmbient(): void {
    this.activeTimers.forEach((id) => window.clearInterval(id));
    this.activeTimers = [];
    this.activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    this.activeNodes = [];
  }

  private createDroneVoice(freq: number, type: OscillatorType, gainVal: number, filterFreq: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    lfo.frequency.value = 0.08 + Math.random() * 0.08;
    lfoGain.gain.value = filterFreq * 0.22;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainVal), this.ctx.currentTime + 1.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);

    osc.start();
    lfo.start();
    this.activeNodes.push(osc, lfo, filter, gain, lfoGain);
  }

  private rebuildSceneSoundscape(): void {
    if (!this.ctx || !this.ambientGain) return;
    this.clearActiveAmbient();

    switch (this.currentScene) {
      case 'opening': {
        this.createDroneVoice(46.25, 'sine', 0.24, 160);
        this.createDroneVoice(69.3, 'triangle', 0.11, 240);
        this.createDroneVoice(138.59, 'sine', 0.05, 400);
        const timer = window.setInterval(() => {
          if (this.muted) return;
          const notes = [523.25, 659.25, 783.99, 987.77];
          const n = notes[Math.floor(Math.random() * notes.length)];
          this.playGlassChime(n, 0.045, 2.6);
        }, 3800);
        this.activeTimers.push(timer);
        break;
      }
      case 'city': {
        if (!this.isAwakened) {
          this.createDroneVoice(55, 'sawtooth', 0.06, 170);
          this.createDroneVoice(110, 'sine', 0.14, 300);
          const tickTimer = window.setInterval(() => {
            if (!this.muted) this.playClockTick(false);
          }, 1250);
          this.activeTimers.push(tickTimer);
        } else {
          this.createDroneVoice(55, 'triangle', 0.16, 480);
          this.createDroneVoice(164.81, 'sine', 0.09, 900);
          this.createDroneVoice(220, 'sine', 0.08, 1100);
          const chimeTimer = window.setInterval(() => {
            if (!this.muted) {
              const chord = [440, 554.37, 659.25, 880];
              this.playWarmPianoNote(chord[Math.floor(Math.random() * chord.length)], 0.06, 2.2);
            }
          }, 1900);
          this.activeTimers.push(chimeTimer);
        }
        break;
      }
      case 'ocean': {
        this.createDroneVoice(65.41, 'sine', 0.18, 220);
        this.createDroneVoice(196, 'sine', 0.07, 520);
        this.createNoiseWash(0.055, 340);
        const whaleTimer = window.setInterval(() => {
          if (!this.muted) this.playWhaleCall();
        }, 5200);
        this.activeTimers.push(whaleTimer);
        break;
      }
      case 'forest': {
        this.createDroneVoice(73.42, 'sine', 0.15, 320);
        this.createDroneVoice(220, 'triangle', 0.05, 650);
        this.createNoiseWash(0.035, 950);
        const birdTimer = window.setInterval(() => {
          if (!this.muted) {
            const notes = [587.33, 659.25, 880, 1046.5, 1174.66];
            const n = notes[Math.floor(Math.random() * notes.length)];
            this.playGlassChime(n, this.isAwakened ? 0.075 : 0.04, 1.8);
          }
        }, this.isAwakened ? 1300 : 2500);
        this.activeTimers.push(birdTimer);
        break;
      }
      case 'machines': {
        this.createDroneVoice(49, 'sawtooth', 0.08, 220);
        this.createDroneVoice(98, 'triangle', 0.11, 380);
        const pulseTimer = window.setInterval(() => {
          if (!this.muted) this.playClockTick(this.isAwakened);
        }, this.isAwakened ? 520 : 950);
        this.activeTimers.push(pulseTimer);
        break;
      }
      case 'star': {
        this.createDroneVoice(65.41, 'sine', 0.16, 260);
        this.createDroneVoice(130.81, 'sine', 0.09, 520);
        this.createDroneVoice(261.63, 'sine', 0.05, 820);
        const starTimer = window.setInterval(() => {
          if (!this.muted) {
            const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
            this.playWarmPianoNote(scale[Math.floor(Math.random() * scale.length)], 0.065, 3.0);
          }
        }, 2100);
        this.activeTimers.push(starTimer);
        break;
      }
      case 'finale': {
        this.createDroneVoice(65.41, 'sine', 0.18, 420);
        this.createDroneVoice(130.81, 'triangle', 0.08, 650);
        this.createDroneVoice(196.0, 'sine', 0.08, 900);
        this.createDroneVoice(246.94, 'sine', 0.05, 1100);
        const melody = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 659.25];
        let step = 0;
        const finaleTimer = window.setInterval(() => {
          if (!this.muted) {
            this.playWarmPianoNote(melody[step % melody.length], 0.075, 2.8);
            step++;
          }
        }, 1450);
        this.activeTimers.push(finaleTimer);
        break;
      }
    }
  }

  private createNoiseWash(gainVal: number, cutoff: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = gainVal;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    src.start();
    this.activeNodes.push(src, filter, gain);
  }

  public playClockTick(resonant = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = resonant ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(resonant ? 480 : 1200, now);
    osc.frequency.exponentialRampToValueAtTime(resonant ? 140 : 280, now + 0.045);

    gain.gain.setValueAtTime(resonant ? 0.09 : 0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (resonant ? 0.18 : 0.06));

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playWhaleCall(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    const base = 150 + Math.random() * 70;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.9);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 2.4);

    filter.type = 'lowpass';
    filter.frequency.value = 500;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 2.8);
  }

  public playGlassChime(freq = 660, level = 0.08, dur = 2.0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.003, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  public playWarmPianoNote(freq = 440, level = 0.1, dur = 2.4): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  public playPortalWarp(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.9);
    osc.frequency.exponentialRampToValueAtTime(160, now + 1.8);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 2.0);
  }

  public playDreamRestored(worldNumber: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 523.25],
      [293.66, 369.99, 440.0, 587.33],
      [329.63, 415.3, 493.88, 659.25],
      [349.23, 440.0, 523.25, 698.46],
      [392.0, 493.88, 587.33, 783.99, 987.77]
    ];
    const notes = chords[Math.max(0, Math.min(4, worldNumber - 1))];
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        this.playWarmPianoNote(n, 0.12, 3.2);
        this.playGlassChime(n * 2, 0.045, 2.8);
      }, idx * 140);
    });
  }
}

export const universeAudio = new UniverseAudioEngine();
