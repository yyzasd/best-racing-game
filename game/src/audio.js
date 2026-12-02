// Ember Ridge GP — synthesised sound.
// One clear job: every sound the game makes, built from WebAudio
// oscillators and filtered noise at run time. No audio files, no network.
// The context is created on the first user gesture; until then the game
// is silent and every call is a safe no-op.

export function createAudio() {
  const audio = {
    muted: false,
    context: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    engineFilter: null,
    driftGain: null,
    driftSource: null,

    ensure() {
      if (audio.context) {
        if (audio.context.state === 'suspended') void audio.context.resume();
        return;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      audio.context = ctx;
      audio.master = ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(ctx.destination);

      // Engine: two detuned saws through a lowpass, pitch follows speed.
      audio.engineFilter = ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 700;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 60;
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineOsc2.frequency.value = 90;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.4;
      audio.engineOsc.connect(audio.engineFilter);
      audio.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(audio.engineFilter);
      audio.engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.engineOsc2.start();

      // Drift scrape: looped noise through a bandpass.
      const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      audio.driftSource = ctx.createBufferSource();
      audio.driftSource.buffer = noiseBuffer;
      audio.driftSource.loop = true;
      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1400;
      driftFilter.Q.value = 0.8;
      audio.driftGain = ctx.createGain();
      audio.driftGain.gain.value = 0;
      audio.driftSource.connect(driftFilter);
      driftFilter.connect(audio.driftGain);
      audio.driftGain.connect(audio.master);
      audio.driftSource.start();
    },

    setMuted(muted) {
      audio.muted = muted;
      if (audio.master && audio.context) {
        audio.master.gain.setTargetAtTime(muted ? 0 : 0.5, audio.context.currentTime, 0.05);
      }
    },

    // Called every frame while racing: engine pitch and drift scrape
    // follow the player's speed and slide.
    engine(speedRatio, drifting, offTrack) {
      if (!audio.context) return;
      const t = audio.context.currentTime;
      const rpm = 55 + speedRatio * 165 + (drifting ? 18 : 0);
      audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
      audio.engineOsc2.frequency.setTargetAtTime(rpm * 1.5, t, 0.06);
      audio.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
      audio.engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.075, t, 0.1);
      const scrape = drifting ? 0.16 : offTrack ? 0.07 : 0;
      audio.driftGain.gain.setTargetAtTime(scrape, t, 0.05);
    },

    engineOff() {
      if (!audio.context) return;
      const t = audio.context.currentTime;
      audio.engineGain.gain.setTargetAtTime(0, t, 0.1);
      audio.driftGain.gain.setTargetAtTime(0, t, 0.1);
    },

    beep(frequency, seconds, type = 'sine', volume = 0.25) {
      if (!audio.context) return;
      const ctx = audio.context;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    },

    countdownTick(final) {
      audio.beep(final ? 880 : 440, final ? 0.5 : 0.18, final ? 'triangle' : 'sine', 0.3);
    },

    thud() {
      audio.beep(90, 0.16, 'sine', 0.35);
    },

    boost() {
      if (!audio.context) return;
      const ctx = audio.context;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    },

    fanfare() {
      // Short original jingle: C E G C up the ladder.
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => audio.beep(freq, 0.35, 'triangle', 0.28), i * 140);
      });
    },
  };
  return audio;
}
