// Confetti, sounds and read-aloud. All optional niceties.
let ctx;
export function beep(kind, enabled = true) {
  if (!enabled) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const notes = { good: [523, 659, 784], bad: [220, 196], level: [523, 659, 784, 1047], tick: [880] }[kind] || [440];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kind === 'bad' ? 'triangle' : 'sine';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.2);
    });
  } catch { /* audio not available */ }
}

export function confetti(amount = 120) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.getElementById('confetti');
  const g = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const colors = ['#6c4cff', '#ff7a59', '#ffb020', '#22a06b', '#00b8d9', '#e83e8c'];
  const ps = Array.from({ length: amount }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight / 3,
    vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
    s: 6 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  let frame = 0;
  (function tick() {
    g.clearRect(0, 0, c.width, c.height);
    for (const p of ps) {
      p.vy += 0.4; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
    }
    if (frame++ < 110) requestAnimationFrame(tick); else g.clearRect(0, 0, c.width, c.height);
  })();
}

export function speak(html) {
  if (!('speechSynthesis' in window)) return;
  const text = html.replace(/<sup>(\d+)<\/sup>/g, ' to the power of $1 ')
    .replace(/<[^>]+>/g, ' ').replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
    .replace(/=\s*\?/g, ' equals what?').replace(/\?/g, '?').replace(/√/g, 'square root of ').replace(/°/g, ' degrees');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.92; u.pitch = 1.1;
  speechSynthesis.speak(u);
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
