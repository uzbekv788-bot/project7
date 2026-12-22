/** Sound is synthesised here, apart from the files below and the visitor's own tracks. */
export type Sfx = "select" | "correct" | "wrong" | "open" | "tick" | "finish";

/** Recorded effects. The synthesised version plays if a file has not loaded. */
const FILES: Partial<Record<Sfx, string>> = { wrong: "/sounds/wrong.mp3" };

class AudioEngine {
  private samples: Partial<Record<Sfx, AudioBuffer>> = {};
  private tracks: string[] = [];
  private track = 0;
  private failures = 0;
  private player?: HTMLAudioElement;
  private playing = false;
  private cancelAuto?: () => void;
  private ctx?: AudioContext;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private timer?: ReturnType<typeof setInterval>;
  private drones: AudioScheduledSourceNode[] = [];
  private levels = { music: 0.5, sfx: 0.7, muted: false };
  private step = 0;

  private boot(): AudioContext {
    if (this.ctx) return this.ctx;
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    const limiter = ctx.createDynamicsCompressor();
    this.master.connect(limiter).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.setLevels(this.levels);
    for (const [name, url] of Object.entries(FILES) as [Sfx, string][]) {
      fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { this.samples[name] = b; }).catch(() => {});
    }
    document.addEventListener("visibilitychange", () => {
      if (!this.playing) return;
      if (document.hidden) { this.player?.pause(); void ctx.suspend(); }
      else { void ctx.resume(); if (this.tracks.length) void this.player?.play().catch(() => {}); }
    });
    return ctx;
  }

  setLevels(l: { music: number; sfx: number; muted: boolean }) {
    this.levels = l;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(l.muted ? 0 : 1, t, 0.05);
    this.music.gain.setTargetAtTime(l.music * 0.6, t, 0.1);
    this.sfx.gain.setTargetAtTime(l.sfx * 0.8, t, 0.05);
  }

  private tone(freq: number, at: number, len: number, vol: number, type: OscillatorType, out: AudioNode, glide?: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.02, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + len + 0.05);
  }

  private hit(at: number, len: number, vol: number, freq: number, out: AudioNode) {
    const ctx = this.ctx!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.setValueAtTime(freq, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq / 8), at + len);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random());
    s.stop(at + len);
  }

  play(name: Sfx) {
    if (this.levels.muted || this.levels.sfx === 0) return;
    const ctx = this.boot();
    void ctx.resume();
    const t = ctx.currentTime + 0.01, o = this.sfx;
    const sample = this.samples[name];
    if (sample) {
      const s = ctx.createBufferSource();
      s.buffer = sample;
      s.connect(o);
      s.start();
      return;
    }
    switch (name) {
      case "select": this.tone(190, t, 0.12, 0.3, "triangle", o, 120); this.hit(t, 0.05, 0.15, 3000, o); break;
      case "open": this.hit(t, 0.5, 0.18, 900, o); this.tone(98, t, 0.6, 0.25, "sine", o, 73); break;
      case "correct": [392, 587.3, 784].forEach((f, i) => { this.tone(f, t + i * 0.08, 0.9, 0.22, "sine", o); this.tone(f * 2.76, t + i * 0.08, 0.3, 0.04, "sine", o); }); break;
      case "wrong": this.tone(110, t, 0.7, 0.5, "sine", o, 41); this.tone(116.5, t, 0.5, 0.12, "sawtooth", o, 58); this.hit(t, 0.35, 0.35, 500, o); break;
      case "tick": this.tone(880, t, 0.05, 0.08, "square", o); break;
      case "finish": [146.8, 220, 293.7, 440].forEach((f, i) => this.tone(f, t + i * 0.16, 2.2, 0.16, "triangle", o)); this.tone(55, t, 1.6, 0.5, "sine", o, 36); break;
    }
  }

  /** Own tracks, played in turn. With none, the built-in music plays. */
  setTracks(files: Blob[]) {
    this.tracks.forEach((u) => URL.revokeObjectURL(u));
    this.tracks = files.map((f) => URL.createObjectURL(f));
    this.track = 0;
    this.failures = 0;
    if (!this.playing) return;
    this.stopMusic();
    this.startMusic();
  }

  /** Begins at once where the browser allows it, otherwise on the first click or key press. */
  autostart(begin: () => void) {
    const ctx = this.boot();
    const go = () => { this.cancelAuto?.(); begin(); };
    const gesture = (e: Event) => {
      // The music button handles its own click.
      if (e.target instanceof Element && e.target.closest("[data-music]")) return;
      if (navigator.userActivation?.isActive === false) return;
      // Sound has to start inside the gesture. The re-render waits, or it would undo this very click.
      this.startMusic();
      setTimeout(begin);
    };
    const events = ["click", "keydown"] as const;
    let waiting = true;
    this.cancelAuto = () => { waiting = false; this.cancelAuto = undefined; events.forEach((n) => document.removeEventListener(n, gesture, true)); };
    events.forEach((n) => document.addEventListener(n, gesture, true));
    void ctx.resume().then(() => { if (waiting && ctx.state === "running") go(); });
  }

  startMusic() {
    this.cancelAuto?.();
    const ctx = this.boot();
    void ctx.resume();
    if (this.playing) return;
    this.playing = true;
    if (this.tracks.length) this.playTrack();
    else this.startSynth(ctx);
  }

  private playTrack() {
    if (!this.player) {
      const el = (this.player = new Audio());
      this.ctx!.createMediaElementSource(el).connect(this.music);
      const next = () => { this.track = (this.track + 1) % this.tracks.length; this.playTrack(); };
      el.onplaying = () => { this.failures = 0; };
      el.onended = () => { if (this.playing && this.tracks.length) next(); };
      el.onerror = () => {
        if (!this.playing || !this.tracks.length) return;
        if (++this.failures < this.tracks.length) next();
        else this.startSynth(this.ctx!);
      };
    }
    this.player.src = this.tracks[this.track];
    void this.player.play().catch(() => {});
  }

  private startSynth(ctx: AudioContext) {
    if (this.timer) return;
    const t = ctx.currentTime;
    // Low fifth with slow beating, under filtered wind.
    for (const [f, v] of [[55, 0.16], [55.3, 0.12], [82.4, 0.07], [110.2, 0.04]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = f; lp.type = "lowpass"; lp.frequency.value = 240;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 4);
      o.connect(lp).connect(g).connect(this.music); o.start(); this.drones.push(o);
    }
    const wind = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), wg = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    wind.buffer = this.noise; wind.loop = true; bp.type = "bandpass"; bp.frequency.value = 420; bp.Q.value = 1.4; wg.gain.value = 0.05;
    lfo.frequency.value = 0.07; depth.gain.value = 240; lfo.connect(depth).connect(bp.frequency);
    wind.connect(bp).connect(wg).connect(this.music); wind.start(); lfo.start(); this.drones.push(wind, lfo);

    const scale = [220, 246.9, 261.6, 329.6, 349.2, 440];
    this.step = 0;
    const beat = () => {
      if (ctx.state !== "running") return;
      const now = ctx.currentTime + 0.05, s = this.step++;
      if (s % 4 === 0) { this.tone(62, now, 0.9, 0.42, "sine", this.music, 38); this.hit(now, 0.16, 0.08, 400, this.music); }
      if (s % 8 === 3) this.tone(70, now, 0.5, 0.2, "sine", this.music, 45);
      if (s % 3 === 1 && Math.random() < 0.7) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        this.tone(f, now, 3.2, 0.055, "triangle", this.music);
        this.tone(f * 1.5, now + 0.02, 2.4, 0.02, "sine", this.music);
      }
    };
    beat();
    this.timer = setInterval(beat, 950);
  }

  stopMusic() {
    this.cancelAuto?.();
    this.playing = false;
    this.player?.pause();
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.drones.forEach((d) => d.stop());
    this.drones = [];
  }
}

export const audio = new AudioEngine();
