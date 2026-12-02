import { WeatherType } from '../sim/types';

/**
 * 100% Procedural Web Audio Solarpunk Ambient Soundscape.
 * Synthesizes gentle pentatonic wind chimes, soft river/rain noise,
 * and ballot bell chimes with zero external audio files.
 */
export class ValleyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private enabled = false;
  private chimeTimer: number | null = null;
  private currentWeather: WeatherType = 'sunny';
  private isNight = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  public setEnvironment(weather: WeatherType, isNight: boolean) {
    this.currentWeather = weather;
    this.isNight = isNight;
    if (this.ctx && this.rainGain) {
      const target =
        weather === 'rain'
          ? 0.14
          : weather === 'snow'
            ? 0.04
            : weather === 'fog'
              ? 0.032
              : 0.025;
      this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.8);
    }
  }

  public playBallotChime() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.15);
    });
  }

  private start() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);

      // Filtered noise for soft river breeze / rain
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.03;

      noise.connect(filter);
      filter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      noise.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.enabled = true;
    this.setEnvironment(this.currentWeather, this.isNight);

    const pentatonicDay = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const pentatonicNight = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];

    const scheduleChime = () => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      const scale = this.isNight ? pentatonicNight : pentatonicDay;
      const freq = scale[Math.floor(Math.random() * scale.length)];
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.isNight ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.5);

      this.chimeTimer = window.setTimeout(
        scheduleChime,
        2400 + Math.random() * 3400
      );
    };

    scheduleChime();
  }

  public stop() {
    this.enabled = false;
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
