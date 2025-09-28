export class AudioManager {
  constructor() {
    this.context = null;
    this.musicGain = null;
    this.effectGain = null;
    this.raceLayers = [];
  }

  initialize() {
    if (typeof window === "undefined" || typeof window.AudioContext === "undefined") {
      return;
    }
    this.context = new AudioContext({ latencyHint: "interactive" });
    this.musicGain = this.context.createGain();
    this.effectGain = this.context.createGain();
    this.musicGain.gain.value = 0.18;
    this.effectGain.gain.value = 0.5;
    this.musicGain.connect(this.context.destination);
    this.effectGain.connect(this.context.destination);
  }

  _ensureContext() {
    if (!this.context) return false;
    if (this.context.state === "suspended") {
      this.context.resume();
    }
    return true;
  }

  stopRaceMusic() {
    if (!this.context) return;
    this.raceLayers.forEach((node) => {
      try {
        if (typeof node.stop === "function") {
          node.stop(this.context.currentTime + 0.05);
        }
        if (typeof node.disconnect === "function") {
          node.disconnect();
        }
      } catch (error) {
        console.warn("AudioManager stopRaceMusic", error);
      }
    });
    this.raceLayers = [];
  }

  playRaceMusic() {
    if (!this._ensureContext()) return;
    this.stopRaceMusic();

    const baseGain = this.context.createGain();
    baseGain.gain.value = 0.22;
    baseGain.connect(this.musicGain);

    // Lush pad layer
    const padOsc = this.context.createOscillator();
    padOsc.type = "sawtooth";
    padOsc.frequency.value = 98;
    const padFilter = this.context.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 1200;
    padFilter.Q.value = 0.6;
    const padLFO = this.context.createOscillator();
    padLFO.frequency.value = 0.12;
    const padLFOGain = this.context.createGain();
    padLFOGain.gain.value = 220;
    padLFO.connect(padLFOGain).connect(padOsc.frequency);
    padOsc.connect(padFilter).connect(baseGain);
    padOsc.start();
    padLFO.start();

    // Rhythmic pulse
    const pulseOsc = this.context.createOscillator();
    pulseOsc.type = "square";
    pulseOsc.frequency.value = 55;
    const pulseFilter = this.context.createBiquadFilter();
    pulseFilter.type = "bandpass";
    pulseFilter.frequency.value = 340;
    pulseFilter.Q.value = 6;
    const pulseGain = this.context.createGain();
    pulseGain.gain.value = 0.18;
    const tremolo = this.context.createOscillator();
    tremolo.frequency.value = 4.5;
    const tremoloGain = this.context.createGain();
    tremoloGain.gain.value = 0.12;
    tremolo.connect(tremoloGain).connect(pulseGain.gain);
    pulseOsc.connect(pulseFilter).connect(pulseGain).connect(baseGain);
    pulseOsc.start();
    tremolo.start();

    // Texture noise burst
    const noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.15;
    }
    const noiseSource = this.context.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    const noiseFilter = this.context.createBiquadFilter();
    noiseFilter.type = "highpass";
    noiseFilter.frequency.value = 800;
    const noiseGain = this.context.createGain();
    noiseGain.gain.value = 0.1;
    noiseSource.connect(noiseFilter).connect(noiseGain).connect(baseGain);
    noiseSource.start();

    this.raceLayers = [padOsc, padLFO, pulseOsc, tremolo, noiseSource];
  }

  playRaceComplete() {
    if (!this._ensureContext()) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(392, this.context.currentTime);
    osc.frequency.linearRampToValueAtTime(622, this.context.currentTime + 0.4);
    gain.gain.value = 0.0;
    gain.gain.setTargetAtTime(0.4, this.context.currentTime, 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + 1.4);
    osc.connect(gain).connect(this.effectGain);
    osc.start();
    osc.stop(this.context.currentTime + 1.5);
  }
}
