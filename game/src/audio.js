export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidNode = null;
  let skidGain = null;
  let muted = false;
  let currentSpeed = 0;
  let currentDrift = false;

  function init() {
    if (ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.35; // master gain, kept low so the engine never clips
    masterGain.connect(ctx.destination);

    // Engine setup
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineGain.connect(masterGain);

    engineOsc1 = ctx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.value = 60;
    engineOsc1.connect(engineGain);
    engineOsc1.start();

    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'triangle';
    engineOsc2.frequency.value = 30;
    engineOsc2.connect(engineGain);
    engineOsc2.start();

    // Skid setup (filtered noise)
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    skidNode = ctx.createBufferSource();
    skidNode.buffer = noiseBuffer;
    skidNode.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 3;

    skidGain = ctx.createGain();
    skidGain.gain.value = 0;

    skidNode.connect(filter);
    filter.connect(skidGain);
    skidGain.connect(masterGain);
    skidNode.start();
  }

  function unlock() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  function setMuted(val) {
    muted = val;
    if (masterGain) {
      masterGain.gain.value = muted ? 0 : 0.35;
    }
  }

  function setSpeed(spd) {
    currentSpeed = spd;
    if (!ctx || muted) return;
    // Pitch scales with speed
    const baseFreq = 40;
    const freq = baseFreq + (spd / 220) * 180;
    if (engineOsc1) engineOsc1.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
    if (engineOsc2) engineOsc2.frequency.setTargetAtTime(freq * 0.5, ctx.currentTime, 0.05);
    if (engineGain) {
      const vol = Math.min(0.25, 0.05 + (spd / 220) * 0.2);
      engineGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    }
  }

  function setDrift(drifting) {
    currentDrift = drifting;
    if (!ctx || muted) return;
    if (skidGain) {
      const targetVol = drifting ? 0.2 : 0;
      skidGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.05);
    }
  }

  function engine(active) {
    if (!ctx || muted) return;
    if (engineGain) {
      engineGain.gain.setTargetAtTime(active ? 0.15 : 0, ctx.currentTime, 0.1);
    }
  }

  function skid(active) {
    setDrift(active);
  }

  function scrape() {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  function beep(high) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  }

  function go() {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
    osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
    osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  }

  function lap() {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }

  function fanfare() {
    if (!ctx || muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.15);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.15);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + idx * 0.15 + 0.3);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(ctx.currentTime + idx * 0.15);
      osc.stop(ctx.currentTime + idx * 0.15 + 0.3);
    });
  }

  return {
    unlock,
    engine,
    skid,
    scrape,
    beep,
    go,
    lap,
    fanfare,
    setMuted,
    muted: () => muted,
    setSpeed,
    setDrift
  };
}
