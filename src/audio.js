import { assetUrl } from "./asset-url.js";
// Recorded piano background with locally synthesized interaction effects.
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

export function createAudio({ root, document = root.ownerDocument }) {
  const view = document.defaultView;
  const recording = document.createElement("audio");
  recording.src = assetUrl("audio/angels-we-have-heard-piano.mp3");
  recording.preload = "none";
  recording.loop = true;
  const credit = document.createElement("a");
  credit.className = "christmas-audio-credit";
  credit.href = assetUrl("audio/credits.html");
  credit.target = "_blank";
  credit.rel = "noopener";
  credit.lang = "vi";
  credit.textContent = "Nhạc: Kevin MacLeod";
  root.append(credit);
  const button = document.createElement("button");
  button.className = "christmas-audio";
  button.type = "button";
  button.lang = "vi";
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path class="sound-waves" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="sound-muted" d="m16 9 5 6m0-6-5 6"/></svg>';
  root.append(button);
  let enabled = true;
  try {
    enabled = view.localStorage.getItem("christmas-audio") !== "off";
  } catch {}
  let context;
  let master;
  let music;
  let effects;
  let musicSource;
  let playbackRequest = 0;
  let disposed = false;
  let started = false;
  const listeners = new AbortController();
  const signal = listeners.signal;
  const AudioContext = view.AudioContext || view.webkitAudioContext;

  function updateButton() {
    const audible = enabled && started;
    button.setAttribute(
      "aria-label",
      audible ? "Tắt âm thanh" : "Bật âm thanh",
    );
    button.setAttribute("aria-pressed", String(audible));
    button.title = audible ? "Tắt nhạc và âm thanh" : "Bật nhạc và âm thanh";
    button.dataset.enabled = String(audible);
  }

  function note(midi, at, length, volume, destination, type = "sine") {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    envelope.connect(destination);
    const tone = context.createOscillator();
    tone.type = type;
    tone.frequency.value = hz(midi);
    tone.connect(envelope);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
    tone.start(at);
    tone.stop(at + length + 0.03);
  }

  async function start() {
    if (disposed || !enabled || !AudioContext || document.hidden) return;
    const request = ++playbackRequest;
    button.setAttribute("aria-busy", "true");
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        music = context.createGain();
        effects = context.createGain();
        music.gain.value = 0.24;
        effects.gain.value = 0.55;
        master.gain.value = 0;
        music.connect(master);
        effects.connect(master);
        master.connect(context.destination);
        musicSource = context.createMediaElementSource(recording);
        musicSource.connect(music);
      }
      // Invoke play inside the input handler, before yielding, for mobile autoplay rules.
      await Promise.all([context.resume(), recording.play()]);
      if (
        disposed ||
        !enabled ||
        document.hidden ||
        request !== playbackRequest
      )
        return;
      started = true;
      master.gain.setTargetAtTime(0.65, context.currentTime, 0.2);
      updateButton();
    } catch {
      if (disposed || request !== playbackRequest) return;
      started = false;
      updateButton();
    } finally {
      if (request === playbackRequest) button.removeAttribute("aria-busy");
    }
  }

  function play(kind) {
    if (disposed || !enabled || context?.state !== "running") return;
    const at = context.currentTime + 0.01;
    const patterns = {
      enter: [72, 76, 79],
      tap: [79, 76],
      correct: [72, 76, 79, 84],
      paper: [60, 67],
      close: [67, 60],
      sparkle: [72, 79, 84, 88, 91],
    };
    (patterns[kind] || patterns.tap).forEach((key, index) =>
      note(
        key,
        at + index * 0.065,
        kind === "sparkle" ? 1.4 : 0.38,
        kind === "paper" || kind === "close" ? 0.07 : 0.12,
        effects,
      ),
    );
  }

  function activate(event) {
    if (button.contains(event.target) || started || !enabled) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    void start();
  }
  document.addEventListener("pointerdown", activate, { signal, capture: true });
  document.addEventListener("keydown", activate, { signal, capture: true });
  button.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();
      enabled = !started || !enabled;
      try {
        view.localStorage.setItem("christmas-audio", enabled ? "on" : "off");
      } catch {}
      if (enabled) void start();
      else {
        playbackRequest++;
        recording.pause();
        button.removeAttribute("aria-busy");
        master?.gain.setTargetAtTime(0, context.currentTime, 0.06);
        updateButton();
      }
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        playbackRequest++;
        recording.pause();
        void context?.suspend().catch(() => {});
      } else if (context && enabled) void start();
    },
    { signal },
  );
  if (!AudioContext) {
    button.hidden = true;
    credit.hidden = true;
  }
  updateButton();
  return {
    play,
    dispose() {
      disposed = true;
      listeners.abort();
      playbackRequest++;
      recording.pause();
      recording.removeAttribute("src");
      recording.load();
      musicSource?.disconnect();
      if (context) void context.close().catch(() => {});
      button.remove();
      credit.remove();
    },
  };
}
