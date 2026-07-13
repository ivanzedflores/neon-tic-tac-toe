// Cyber synthesizer using Web Audio API for Retro-futuristic Sci-fi Sound Effects
let audioCtx: AudioContext | null = null;
let ambientOsc: OscillatorNode | null = null;
let ambientGain: GainNode | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

export function playSound(type: 'click_x' | 'click_o' | 'win' | 'lose' | 'draw' | 'click' | 'hover' | 'undo', enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') {
    // If browser auto-blocked audio, try resuming it on the first interaction
    ctx?.resume();
    if (!ctx || ctx.state === 'suspended') return;
  }

  try {
    const now = ctx.currentTime;

    switch (type) {
      case 'click_x': {
        // High, laser-like chirping sweep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
        
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }

      case 'click_o': {
        // Smooth, warm, subby resonant sine bubble
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(350, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.2);
        
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
        break;
      }

      case 'win': {
        // Cyber chord fanfare - ascending arpeggio
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4, E4, G4, C5, E5
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          
          // Slight lowpass filter for warmth
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1200, now);
          
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          osc.frequency.linearRampToValueAtTime(freq * 1.01, now + idx * 0.08 + 0.4);
          
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.08 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.08 + 0.6);
          
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.6);
        });
        break;
      }

      case 'lose': {
        // Descending glissando
        const notes = [440, 349.23, 293.66, 220]; // A4, F4, D4, A3
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          
          osc.frequency.setValueAtTime(freq, now + idx * 0.12);
          osc.frequency.linearRampToValueAtTime(freq * 0.8, now + idx * 0.12 + 0.25);
          
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(0.1, now + idx * 0.12 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.005, now + idx * 0.12 + 0.35);
          
          osc.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(now + idx * 0.12);
          osc.stop(now + idx * 0.12 + 0.4);
        });
        break;
      }

      case 'draw': {
        // Flat digital chord
        const notes = [293.66, 311.13, 349.23]; // D4, D#4, F4 (slightly dissonant)
        notes.forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          
          osc.frequency.setValueAtTime(freq, now);
          
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.005, now + 0.4);
          
          osc.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(now);
          osc.stop(now + 0.41);
        });
        break;
      }

      case 'click': {
        // Minimal digital click
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, now);
        
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }

      case 'hover': {
        // Very faint tiny beep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1800, now);
        
        gain.gain.setValueAtTime(0.015, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.03);
        break;
      }

      case 'undo': {
        // Swish reverse sweep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.25);
        
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
    }
  } catch (error) {
    console.warn("Failed to play sound: ", error);
  }
}

// Control the low-frequency ambient cyberpunk hum
export function setAmbientHum(enabled: boolean) {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (!enabled) {
    if (ambientOsc) {
      try {
        ambientOsc.stop();
        ambientOsc.disconnect();
        ambientGain?.disconnect();
      } catch (e) {}
      ambientOsc = null;
      ambientGain = null;
    }
    return;
  }

  if (ambientOsc) return; // already running

  try {
    const now = ctx.currentTime;
    
    // Create oscillator and filter
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(55, now); // A1 subnote

    // Low pass filter to keep it extremely deep
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(120, now);

    // Fade in gracefully
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 2.0); // very soft hum

    // Modulator for filter to create a sci-fi "pulsing" sweep
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.frequency.setValueAtTime(0.2, now); // 0.2 Hz slow pulse
    modGain.gain.setValueAtTime(30, now); // shift filter frequency by up to 30Hz

    mod.connect(modGain);
    modGain.connect(filter.frequency);
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    mod.start(now);
    osc.start(now);

    ambientOsc = osc;
    ambientGain = gain;
  } catch (err) {
    console.warn("Ambient hum failed to start: ", err);
  }
}
