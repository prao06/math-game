import { TOPICS, MAX_LEVEL, topicById } from './topics/index.js';
import { load, save, saveLocal, hydrate, reset, useProfile, forgetProfile, onSave, hasProgress, nextQuestion, record, topicLevel, playerLevel, xpForLevel, rank, BADGES, AVATARS, checkBadges } from './engine.js';
import { isCorrect } from './check.js';
import { beep, confetti, speak, toast } from './fx.js';
import * as ai from './ai.js';
import * as account from './account.js';

if (account.current()) useProfile(account.current().user);
let S = load();
onSave((s) => account.queue(s));
account.onConflict((p) => {
  S = hydrate(p); saveLocal(S);
  toast('☁️ Loaded newer progress from another device');
  if (!location.hash.startsWith('#/play')) route();
});
const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (hash) => { location.hash = hash; };
let aiOK = false;
const refreshAI = () => ai.available().then((ok) => { aiOK = ok && S.settings.ai; });
refreshAI();

// ---------------- Account link in the header ----------------
const SYNC = { saved: ['☁️', 'Progress saved'], pending: ['⏳', 'Saving soon…'], saving: ['⏳', 'Saving…'], offline: ['⚠️', 'Not saved yet: no connection. It will save when you are back online.'], expired: ['🔒', 'Log in again to keep saving'] };
const $acct = document.getElementById('acct');
async function renderAcct() {
  const a = account.current();
  if (a) {
    const [icon, text] = SYNC[account.getStatus()];
    $acct.hidden = false; $acct.textContent = `${icon} ${a.user}`; $acct.title = text;
  } else {
    $acct.textContent = '👤 Log in'; $acct.title = 'Log in to save your progress';
    $acct.hidden = !(await account.enabled());
  }
}
account.onStatus(() => { renderAcct(); });

const PRAISE = ['Brilliant!', 'Super!', 'You got it!', 'Amazing!', 'Math magic! ✨', 'Genius move!', 'Nailed it!', 'Fantastic!'];
const ENCOURAGE = ['Not quite — have another go!', 'So close! Try again.', 'Hmm, check that one more time.'];
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------- Router ----------------
function route() {
  if (session?.timer) clearInterval(session.timer);
  speechSynthesis?.cancel?.();
  const [, view, a, b] = location.hash.split('/');
  window.scrollTo(0, 0);
  if (!S.name && view !== 'grownups' && view !== 'login') return renderWelcome();
  switch (view) {
    case 'login': return renderLogin();
    case 'play': return startPlay(a, b);
    case 'learn': return a ? renderLesson(a) : renderLearn();
    case 'trophies': return renderTrophies();
    case 'grownups': return renderGrownups();
    default: return renderHome();
  }
}
addEventListener('hashchange', route);

// ---------------- Welcome ----------------
function renderWelcome() {
  let avatar = S.avatar;
  $app.innerHTML = `
    <div class="card center" style="max-width:620px;margin:30px auto">
      <div class="avatar">🦉</div>
      <h1>Welcome to Math Quest!</h1>
      <p>I'm <b>Professor Owl</b>. Let's go on a number adventure. The questions start easy and get harder as you get better.</p>
      <p><label>What's your name?<br><input id="name" maxlength="20" autocomplete="off" style="font:inherit;font-size:26px;padding:10px;border-radius:14px;border:3px solid var(--line);text-align:center;margin-top:8px"></label></p>
      <p>Pick your buddy:</p>
      <div class="row" style="justify-content:center" id="avatars">${AVATARS.map((a) => `<button class="btn ghost small" data-a="${a}" style="font-size:32px" aria-label="${a}">${a}</button>`).join('')}</div>
      <p style="margin-top:24px"><button class="btn" id="start">Let's go! 🚀</button></p>
      <p class="muted" id="haveLogin" hidden>Have a login? <a href="#/login">Log in</a> to keep your progress on any device.</p>
    </div>`;
  const user = account.current()?.user;
  if (user) document.getElementById('name').value = user[0].toUpperCase() + user.slice(1);
  else account.enabled().then((on) => { const p = document.getElementById('haveLogin'); if (p) p.hidden = !on; });
  const pickAv = (a) => { avatar = a; document.querySelectorAll('#avatars button').forEach((b) => (b.style.outline = b.dataset.a === a ? '4px solid var(--brand)' : '')); };
  pickAv(avatar);
  document.getElementById('avatars').onclick = (e) => { if (e.target.dataset.a) pickAv(e.target.dataset.a); };
  const start = () => {
    const name = document.getElementById('name').value.trim();
    if (!name) return toast('Type your name first!');
    S.name = name; S.avatar = avatar; save(S); route();
  };
  document.getElementById('start').onclick = start;
  // Block body on purpose: a handler that returns false cancels the keypress, which blocked typing.
  document.getElementById('name').onkeydown = (e) => { if (e.key === 'Enter') start(); };
  document.getElementById('name').focus();
}

// ---------------- Log in ----------------
function renderLogin() {
  const a = account.current();
  if (a) {
    $app.innerHTML = `
      <div class="card center" style="max-width:560px;margin:30px auto">
        <div class="avatar">${S.avatar}</div>
        <h1>Hi${S.name ? `, ${esc(S.name)}` : ''}!</h1>
        <p>You're logged in as <b>${esc(a.user)}</b>. Your progress is saved to your account, so you can carry on from any device.</p>
        <p class="muted" id="syncText"></p>
        <div class="row" style="justify-content:center"><a class="btn" href="#/">Keep playing ▶</a><button class="btn ghost" id="logout">Log out</button></div>
      </div>`;
    document.getElementById('syncText').textContent = SYNC[account.getStatus()][1];
    const btn = document.getElementById('logout');
    btn.onclick = async () => {
      btn.disabled = true;
      await account.flush();
      // Don't silently drop answers that haven't reached the server.
      if (account.current()?.dirty && !btn.dataset.armed) {
        btn.dataset.armed = '1'; btn.disabled = false;
        btn.textContent = 'Not saved yet! Tap again to log out anyway';
        return;
      }
      account.logout();
      forgetProfile(a.user); // don't leave this player's copy on a shared device
      useProfile(null);
      S = load();
      refreshAI(); renderAcct();
      toast('Logged out');
      go('#/');
    };
    return;
  }
  $app.innerHTML = `
    <div class="card center" style="max-width:560px;margin:30px auto">
      <div class="avatar">🔑</div>
      <h1>Log in</h1>
      <p>Log in to save your progress, so you can carry on from any device.</p>
      <form id="loginForm" class="settings" style="max-width:340px;margin:0 auto;text-align:left">
        <label style="display:block">Your login name<br><input id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required style="font:inherit;font-size:22px;padding:8px;width:100%;border-radius:12px;border:3px solid var(--line)"></label>
        <label style="display:block;margin-top:10px">Password<br><input id="lp" type="password" autocomplete="current-password" maxlength="60" required style="font:inherit;font-size:22px;padding:8px;width:100%;border-radius:12px;border:3px solid var(--line)"></label>
        <p id="loginMsg" style="color:var(--bad);min-height:1.4em" role="alert"></p>
        <button class="btn" type="submit" id="loginBtn" style="width:100%">Log in 🚀</button>
      </form>
      <p class="muted" style="margin-top:18px">Ask a grown-up for your login. No login? You can still play: your progress stays on this device.</p>
      <p><a href="#/">← Back</a></p>
    </div>`;
  const form = document.getElementById('loginForm'), btn = document.getElementById('loginBtn'), msg = document.getElementById('loginMsg');
  account.enabled().then((on) => { if (!on) { msg.textContent = 'Logins are not switched on for this site yet.'; btn.disabled = true; } });
  form.onsubmit = async (e) => {
    e.preventDefault();
    btn.disabled = true; msg.textContent = '';
    try {
      const r = await account.login(document.getElementById('lu').value, document.getElementById('lp').value);
      const guest = S;
      useProfile(r.user);
      if (r.progress) {
        S = hydrate(r.progress); saveLocal(S); // the account's saved progress wins
        toast(`Welcome back${S.name ? `, ${S.name}` : ''}! ☁️`);
      } else if (hasProgress(guest) || guest.name) {
        S = guest; forgetProfile(null); save(S); // first login on this device: bring the guest progress along
        toast('Your progress is now saved to your account ☁️');
      } else {
        S = load();
      }
      refreshAI(); renderAcct();
      go('#/');
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  };
  document.getElementById('lu').focus();
}

// ---------------- Home ----------------
function renderHome() {
  const lvl = playerLevel(S.xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  const pct = Math.round(((S.xp - lo) / (hi - lo)) * 100);
  const enabled = TOPICS.filter((t) => S.settings.enabled.includes(t.id));
  $app.innerHTML = `
    <section class="hero">
      <div class="card">
        <div class="row"><div class="avatar">${S.avatar}</div>
          <div><h1>Hi, ${esc(S.name)}!</h1><div class="muted">Level ${lvl} · <b>${rank(S.xp)}</b></div></div></div>
        <div class="xpbar" aria-label="experience"><div style="width:${pct}%"></div></div>
        <div class="row muted" style="justify-content:space-between;font-size:15px"><span>${S.xp} XP</span><span>${hi - S.xp} XP to level ${lvl + 1}</span></div>
        <div class="row" style="margin-top:12px">
          <span class="pill">🔥 Best streak: ${S.bestStreak}</span>
          <span class="pill">✅ ${S.correct} solved</span>
          <span class="pill">🏅 ${S.badges.length}/${BADGES.length} badges</span>
        </div>
      </div>
      <div class="modes">
        <button class="mode" style="background:linear-gradient(135deg,#6c4cff,#9a7bff)" onclick="location.hash='#/play/adventure'"><span class="e">🗺️</span><span>Adventure<small>A jumble of easy & hard questions from every topic. Watch out for bosses!</small></span></button>
        <button class="mode" style="background:linear-gradient(135deg,#ff7a59,#ffab00)" onclick="location.hash='#/play/lightning'"><span class="e">⚡</span><span>Lightning Round<small>How many can you get in 60 seconds?</small></span></button>
        <button class="mode" style="background:linear-gradient(135deg,#22a06b,#00b8d9)" onclick="location.hash='#/learn'"><span class="e">📚</span><span>Learn<small>Lessons, tricks and Ask Professor Owl</small></span></button>
      </div>
    </section>
    <h2 style="margin-top:28px">Topics</h2>
    <div class="grid">${enabled.map((t) => `
      <div class="topic" style="background:${t.color}">
        <span class="e">${t.emoji}</span><b>${t.name}</b>
        <span class="lvl">Level ${topicLevel(S, t.id)} / ${MAX_LEVEL}</span>
        <div class="actions"><button onclick="location.hash='#/play/practice/${t.id}'">▶ Practice</button><button onclick="location.hash='#/learn/${t.id}'">📖 Learn</button></div>
      </div>`).join('')}
    </div>`;
}

// ---------------- Play ----------------
let session = null;

function startPlay(mode, topicId) {
  if (!['adventure', 'lightning', 'practice'].includes(mode)) return go('#/');
  if (mode === 'practice' && !topicById(topicId)) return go('#/');
  session = { mode, topicId, count: 0, score: 0, q: null, attempts: 0, resolved: false, next: null };
  if (mode === 'lightning') {
    $app.innerHTML = `<div class="card center" style="max-width:560px;margin:30px auto"><div class="avatar">⚡</div><h1>Lightning Round</h1>
      <p>Answer as many as you can in <b>60 seconds</b>. No hints in this mode — just speed!</p>
      <p>Your best: <b>${S.lightningBest}</b></p><button class="btn alt" id="go">Ready… GO!</button></div>`;
    document.getElementById('go').onclick = () => { session.endAt = Date.now() + 60000; session.timer = setInterval(tickTimer, 250); nextQ(); };
    return;
  }
  nextQ();
}

function tickTimer() {
  const left = Math.max(0, Math.ceil((session.endAt - Date.now()) / 1000));
  const el = document.getElementById('timer');
  if (el) el.textContent = `⏱️ ${left}s`;
  if (left <= 0) { clearInterval(session.timer); session.timer = null; endLightning(); }
}

function endLightning() {
  const best = session.score > S.lightningBest;
  if (best) S.lightningBest = session.score;
  const nb = checkBadges(S); save(S);
  if (best) confetti(200);
  $app.innerHTML = `<div class="card center" style="max-width:560px;margin:30px auto"><div class="avatar">${best ? '🏆' : '⚡'}</div>
    <h1>${session.score} correct!</h1><p>${best ? '<b>New personal best!</b>' : `Your best is ${S.lightningBest}.`}</p>
    ${nb.map((b) => `<p>New badge: ${b.emoji} <b>${b.name}</b></p>`).join('')}
    <div class="row" style="justify-content:center"><button class="btn alt" onclick="location.hash='#/play/lightning';dispatchEvent(new HashChangeEvent('hashchange'))">Play again</button><a class="btn ghost" href="#/">Home</a></div></div>`;
}

const plainPrompt = (q) => q.prompt.replace(/<[^>]+>/g, '').replace(/,/g, '').trim();
const storyEligible = (q) => /^[\d.\s+−×÷]+=\s*\?$/.test(plainPrompt(q)) && !q.visual;

function prepare(opts = {}) {
  const q = nextQuestion(S, session.mode, { topicId: session.topicId, count: session.count, ...opts });
  if (session.mode === 'adventure' && aiOK && S.settings.story && storyEligible(q) && Math.random() < 0.3) {
    q.storyPromise = ai.story(q, S.name, S.settings.passcode).catch(() => null);
  }
  return q;
}

async function nextQ(opts) {
  const q = opts ? prepare(opts) : (session.next ?? prepare());
  session.next = null;
  if (q.storyPromise) {
    // Use the story if it's ready quickly; otherwise show the plain question.
    q.story = await Promise.race([q.storyPromise, new Promise((r) => setTimeout(() => r(null), 2500))]);
  }
  session.q = q; session.attempts = 0; session.resolved = false; session.count++;
  renderQuestion();
  // Prefetch the next question so AI story mode has time to work.
  if (session.mode !== 'lightning') session.next = prepare();
}

function renderQuestion() {
  const q = session.q, t = topicById(q.topicId);
  const lightning = session.mode === 'lightning';
  const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−', '.', '/', 'r', '⌫'];
  $app.innerHTML = `
    <div class="playbar">
      <a class="btn ghost small" href="#/">← Home</a>
      <span class="pill">${lightning ? `<span id="timer" class="timer">⏱️ 60s</span> · ✅ ${session.score}` : `Question ${session.count}`}</span>
      <span class="pill">🔥 ${S.streak}</span>
    </div>
    <div class="card qcard ${q.boss ? 'boss' : ''}" id="qcard">
      ${q.boss ? '<div class="bossbanner">👾 BOSS QUESTION — double XP!</div>' : ''}
      <span class="chip" style="background:${t.color}">${t.emoji} ${t.name} · Level ${q.level}</span>
      ${S.settings.readAloud ? '<button class="speak" id="speak" aria-label="Read the question aloud">🔊</button>' : ''}
      ${q.story ? `<div class="prompt story" id="prompt"></div><details class="muted"><summary>Show the math</summary><div class="prompt">${q.prompt}</div></details>` : `<div class="prompt" id="prompt">${q.prompt}</div>`}
      ${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
      ${q.kind === 'mc'
        ? `<div class="choices" id="choices">${q.choices.map((c) => `<button class="choice" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>`
        : `<form class="answer" id="answerForm" autocomplete="off"><input id="answer" aria-label="Your answer" inputmode="${q.answerType === 'number' ? 'decimal' : 'text'}" placeholder="?"><button class="btn good" type="submit">Check ✓</button></form>
           <div class="keypad" id="keypad">${keypadKeys.map((k) => `<button type="button" class="key" data-k="${k}">${k}</button>`).join('')}</div>`}
      <div id="feedback"></div>
      ${lightning ? '' : '<p style="margin-top:14px"><button class="btn ghost small" id="giveup">🤔 Show me how</button></p>'}
    </div>`;
  if (q.story) document.getElementById('prompt').textContent = q.story; // AI text is never injected as HTML
  document.getElementById('speak')?.addEventListener('click', () => speak(q.story ?? q.prompt));
  document.getElementById('giveup')?.addEventListener('click', () => !session.resolved && reveal(null));
  if (q.kind === 'mc') {
    document.getElementById('choices').onclick = (e) => {
      const b = e.target.closest('.choice');
      if (!b || b.disabled || session.resolved) return;
      submit(b.dataset.v, b);
    };
  } else {
    const input = document.getElementById('answer');
    document.getElementById('answerForm').onsubmit = (e) => { e.preventDefault(); if (!session.resolved && input.value.trim()) submit(input.value); };
    document.getElementById('keypad').onclick = (e) => {
      const k = e.target.dataset.k; if (!k || session.resolved) return;
      if (k === '⌫') input.value = input.value.slice(0, -1);
      else input.value += k === 'r' ? ' r ' : k;
      input.focus();
    };
    if (matchMedia('(pointer: fine)').matches) input.focus();
  }
  if (lightning) tickTimer();
}

function submit(given, btn) {
  const q = session.q;
  session.attempts++;
  const correct = isCorrect(q, given);
  const fb = document.getElementById('feedback');
  if (correct) {
    session.resolved = true;
    btn?.classList.add('right');
    const r = record(S, q, true, session.attempts, given, { mode: session.mode });
    session.score++;
    beep('good', S.settings.sound);
    if (session.mode === 'lightning') return nextQ();
    confetti(q.boss ? 220 : 90);
    fb.innerHTML = `<div class="feedback good"><h3>${pickOne(PRAISE)} ${q.boss ? '👾💥' : ''}</h3>
      <div>+${r.xpGained} XP${S.streak > 1 ? ` · 🔥 ${S.streak} in a row!` : ''}</div>
      <details style="margin-top:8px"><summary>How does it work?</summary><ol class="steps">${q.steps.map((s) => `<li>${s}</li>`).join('')}</ol></details>
      <p><button class="btn" id="next">Next question ▶</button></p></div>`;
    celebrate(r);
    document.getElementById('next').onclick = () => nextQ();
    document.getElementById('next').focus();
    lockInputs();
    return;
  }
  beep('bad', S.settings.sound);
  btn?.classList.add('wrong'); if (btn) btn.disabled = true;
  if (session.mode === 'lightning') {
    session.resolved = true;
    record(S, q, false, 1, given, { mode: 'lightning' });
    fb.innerHTML = `<div class="feedback bad">The answer was <b>${esc(q.answer)}</b></div>`;
    lockInputs();
    return setTimeout(nextQ, 1300);
  }
  const card = document.getElementById('qcard');
  card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  // A two-option question (yes/no, odd/even) gets no second guess — that would be a coin flip.
  const secondChance = session.attempts === 1 && !(q.kind === 'mc' && q.choices.length <= 2);
  if (secondChance) {
    fb.innerHTML = `<div class="feedback bad"><h3>${pickOne(ENCOURAGE)}</h3><div>💡 ${q.hint}</div></div>`;
    const input = document.getElementById('answer');
    if (input) { input.select(); }
    return;
  }
  reveal(given);
}

function lockInputs() {
  document.querySelectorAll('.choice, .key, #answerForm button, #answer').forEach((el) => (el.disabled = true));
  document.getElementById('giveup')?.remove();
}

/** The step-by-step explanation, revealed one step at a time. */
function reveal(given) {
  const q = session.q;
  session.resolved = true;
  record(S, q, false, session.attempts || 1, given, { mode: session.mode });
  lockInputs();
  const fb = document.getElementById('feedback');
  fb.innerHTML = `<div class="feedback bad">
      <h3>Let's work it out together 🦉</h3>
      <ol class="steps" id="steps"></ol>
      <div class="row"><button class="btn small" id="stepBtn">Next step ▶</button><button class="btn ghost small" id="allBtn">Show all</button></div>
      <div id="after" hidden>
        <p>The answer is <b style="font-size:1.3em">${esc(q.answer)}</b>.</p>
        <div id="aiOut"></div>
        <div class="row">
          <button class="btn alt" id="similar">🔁 Try a similar one</button>
          <button class="btn ghost" id="next">Next question ▶</button>
          ${aiOK ? '<button class="btn ghost" id="aiExplain">🦉 Explain it another way</button>' : ''}
        </div>
      </div></div>`;
  let shown = 0;
  const ol = document.getElementById('steps');
  const step = () => {
    if (shown < q.steps.length) { const li = document.createElement('li'); li.innerHTML = q.steps[shown++]; ol.appendChild(li); }
    if (shown >= q.steps.length) { document.getElementById('stepBtn').hidden = true; document.getElementById('allBtn').hidden = true; document.getElementById('after').hidden = false; }
  };
  step();
  document.getElementById('stepBtn').onclick = step;
  document.getElementById('allBtn').onclick = () => { while (shown < q.steps.length) step(); };
  document.getElementById('similar').onclick = () => nextQ({ sameAs: { topicId: q.topicId, level: q.level } });
  document.getElementById('next').onclick = () => nextQ();
  document.getElementById('aiExplain')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    const out = document.getElementById('aiOut');
    out.innerHTML = '<div class="ai-box">Professor Owl is thinking… 🦉</div>';
    try { out.firstChild.textContent = await ai.explain(q, given, S.settings.passcode); }
    catch (err) { out.firstChild.textContent = `Professor Owl is napping right now. (${err.message})`; }
  });
  document.getElementById('stepBtn').focus();
}

function celebrate(r) {
  if (r.levelUp) { beep('level', S.settings.sound); toast(`⬆️ Level up! ${topicById(session.q.topicId).name} is now level ${r.levelUp}`); confetti(200); }
  if (r.rankUp) setTimeout(() => toast(`🎖️ New rank: ${r.rankUp}!`), r.levelUp ? 2800 : 0);
  r.newBadges.forEach((b, i) => setTimeout(() => toast(`🏅 New badge: ${b.emoji} ${b.name}`), 2800 * (i + 1 + (r.levelUp ? 1 : 0))));
}

// ---------------- Learn ----------------
function renderLearn() {
  $app.innerHTML = `
    <h1>📚 Learn</h1>
    <p class="muted">Short lessons with tricks real mathematicians use. Finish a lesson, then practise it!</p>
    <div class="grid">${TOPICS.map((t) => `
      <a class="topic" style="background:${t.color};text-decoration:none" href="#/learn/${t.id}">
        <span class="e">${t.emoji}</span><b>${t.name}</b><span style="font-size:15px">${t.blurb}</span>
        ${S.lessonsDone.includes(t.id) ? '<span class="lvl">✓ Done</span>' : ''}
      </a>`).join('')}</div>
    <h2 style="margin-top:30px">🦉 Ask Professor Owl</h2>
    <div class="card" id="owl"></div>`;
  renderChat(document.getElementById('owl'));
}

function renderLesson(id) {
  const t = topicById(id);
  if (!t) return go('#/learn');
  let i = 0;
  const slides = t.lesson.slides;
  const draw = () => {
    const last = i === slides.length - 1;
    $app.innerHTML = `
      <div class="playbar"><a class="btn ghost small" href="#/learn">← Lessons</a><span class="chip" style="background:${t.color}">${t.emoji} ${t.name}</span><span></span></div>
      <div class="card slide">
        <h2>${slides[i].title}</h2>
        <div class="body">${slides[i].html}</div>
        <div class="dots">${slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="row" style="justify-content:space-between">
          <button class="btn ghost" id="prev" ${i === 0 ? 'disabled' : ''}>◀ Back</button>
          ${S.settings.readAloud ? '<button class="btn ghost small" id="read">🔊 Read to me</button>' : ''}
          ${last ? `<button class="btn good" id="practice">Practise it! ▶</button>` : '<button class="btn" id="nextS">Next ▶</button>'}
        </div>
      </div>`;
    document.getElementById('prev').onclick = () => { i--; draw(); };
    document.getElementById('nextS')?.addEventListener('click', () => { i++; draw(); });
    document.getElementById('read')?.addEventListener('click', () => speak(slides[i].title + '. ' + slides[i].html));
    document.getElementById('practice')?.addEventListener('click', () => {
      if (!S.lessonsDone.includes(t.id)) { S.lessonsDone.push(t.id); checkBadges(S); save(S); }
      go(`#/play/practice/${t.id}`);
    });
  };
  draw();
}

const chatLog = [];
function renderChat(el) {
  if (!aiOK) {
    el.innerHTML = `<p>Professor Owl can answer any math question you're curious about — like <i>"Why can't you divide by zero?"</i> or <i>"What's the biggest number?"</i></p>
      <p class="muted" id="owlOff">Ask a grown-up to switch on the AI tutor (see the Grown-ups page).</p>`;
    ai.needsLogin().then((n) => { const p = el.querySelector('#owlOff'); if (n && p) p.innerHTML = '<a href="#/login">Log in</a> to chat with Professor Owl.'; });
    ai.available().then((ok) => { aiOK = ok && S.settings.ai; if (aiOK) renderChat(el); });
    return;
  }
  el.innerHTML = `<div class="chat" id="chat"></div>
    <form class="chat-input" id="chatForm"><input id="chatIn" maxlength="300" placeholder="Ask me anything about math…" aria-label="Your question"><button class="btn" type="submit">Ask</button></form>
    <div class="row" style="margin-top:10px" id="suggest">${['Why is 1 not a prime number?', 'What is infinity?', 'Why can\'t we divide by zero?', 'What are negative numbers for?'].map((s) => `<button class="btn ghost small">${s}</button>`).join('')}</div>`;
  const chat = document.getElementById('chat');
  const add = (who, text) => { const d = document.createElement('div'); d.className = `msg ${who}`; d.textContent = text; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  if (!chatLog.length) add('owl', `Hoo-hoo! Hi ${S.name}! Ask me anything about numbers, shapes or puzzles. 🦉`);
  chatLog.forEach((m) => add(m.role === 'user' ? 'me' : 'owl', m.content));
  const send = async (text) => {
    text = text.trim(); if (!text) return;
    add('me', text);
    const pending = add('owl', '…');
    try {
      const reply = await ai.ask(text, chatLog, S.settings.passcode);
      pending.textContent = reply;
      chatLog.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
    } catch (e) { pending.textContent = `Oops, my feathers got tangled. (${e.message})`; }
  };
  document.getElementById('chatForm').onsubmit = (e) => { e.preventDefault(); const i = document.getElementById('chatIn'); send(i.value); i.value = ''; };
  document.getElementById('suggest').onclick = (e) => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); };
}

// ---------------- Trophies ----------------
function renderTrophies() {
  $app.innerHTML = `
    <h1>🏆 Trophy Room</h1>
    <div class="grid">${BADGES.map((b) => {
      const has = S.badges.includes(b.id);
      return `<div class="card badge ${has ? '' : 'locked'}"><div class="e">${b.emoji}</div><b>${b.name}</b><div class="muted" style="font-size:15px">${b.desc}</div></div>`;
    }).join('')}</div>
    <h2 style="margin-top:28px">Your levels</h2>
    <div class="card"><table>${TOPICS.map((t) => `<tr><td>${t.emoji} ${t.name}</td><td>${'⭐'.repeat(topicLevel(S, t.id))}<span class="muted">${'☆'.repeat(MAX_LEVEL - topicLevel(S, t.id))}</span></td></tr>`).join('')}</table></div>`;
}

// ---------------- Grown-ups ----------------
function renderGrownups() {
  const mistakes = S.history.filter((h) => !h.correct).slice(0, 15);
  const acc = (t) => (t.seen ? Math.round((t.correct / t.seen) * 100) + '%' : '—');
  $app.innerHTML = `
    <h1>Grown-ups</h1>
    <div class="card">
      <h2>Progress</h2>
      <p class="muted">Each topic has a skill level from 1 to 10. Right answers on the first try move it up (quickly at first, so a strong child isn't bored). Wrong answers move it down a little. Adventure mode mixes questions from 2 levels below to 2 levels above, and every 7th question is a "boss" 2 levels up.</p>
      <table><tr><th>Topic</th><th>Level</th><th>Answered</th><th>Accuracy</th></tr>
      ${TOPICS.map((t) => `<tr><td>${t.emoji} ${t.name}</td><td>${topicLevel(S, t.id)}</td><td>${S.topics[t.id].seen}</td><td>${acc(S.topics[t.id])}</td></tr>`).join('')}</table>
    </div>
    <div class="card" style="margin-top:16px">
      <h2>Recent mistakes</h2>
      ${mistakes.length ? `<table><tr><th>Question</th><th>Answered</th><th>Correct</th></tr>${mistakes.map((m) => `<tr><td>${m.prompt}</td><td>${esc(m.given) || '<i>asked for help</i>'}</td><td>${esc(m.answer)}</td></tr>`).join('')}</table>` : '<p class="muted">None yet!</p>'}
    </div>
    <div class="card settings" style="margin-top:16px">
      <h2>Settings</h2>
      <label><input type="text" id="setName" value="${esc(S.name)}" maxlength="20"> Child's name</label>
      <label><input type="checkbox" id="setSound" ${S.settings.sound ? 'checked' : ''}> Sound effects</label>
      <label><input type="checkbox" id="setRead" ${S.settings.readAloud ? 'checked' : ''}> Read-aloud button</label>
      <label><input type="checkbox" id="setAi" ${S.settings.ai ? 'checked' : ''}> AI tutor (Professor Owl explanations and chat)</label>
      <label><input type="checkbox" id="setStory" ${S.settings.story ? 'checked' : ''}> AI story problems (turns some sums into short stories; the numbers never change)</label>
      <label><input type="password" id="setPass" value="${esc(S.settings.passcode)}" autocomplete="off"> AI passcode (only if your server sets TUTOR_PASSCODE)</label>
      <p id="aiStatus" class="muted">Checking AI tutor…</p>
      <h3>Topics in Adventure mode</h3>
      ${TOPICS.map((t) => `<label><input type="checkbox" data-topic="${t.id}" ${S.settings.enabled.includes(t.id) ? 'checked' : ''}> ${t.emoji} ${t.name}</label>`).join('')}
      <h3>Set a starting level</h3>
      <p class="muted">Already know your child is ahead in a topic? Set it here.</p>
      ${TOPICS.map((t) => `<label>${t.emoji} ${t.name} <input type="number" min="1" max="10" value="${topicLevel(S, t.id)}" data-level="${t.id}" style="width:70px;font:inherit;padding:4px;border-radius:8px;border:2px solid var(--line)"></label>`).join('')}
      <div class="row" style="margin-top:16px"><button class="btn good" id="saveSet">Save</button><button class="btn ghost" id="export">Download progress</button><button class="btn ghost" id="wipe" style="color:var(--bad)">Reset all progress${account.current() ? ` for ${esc(account.current().user)}` : ''}</button></div>
    </div>`;
  Promise.all([ai.available(), ai.needsLogin()]).then(([ok, login]) => {
    document.getElementById('aiStatus').textContent = ok ? '✅ AI tutor server is reachable.' : login ? '🔒 The AI tutor is on for logged-in players. Log in to use it.' : '⚪ No AI tutor server found. The game works fully without it. See README to enable.';
  });
  document.getElementById('saveSet').onclick = () => {
    S.name = document.getElementById('setName').value.trim() || S.name;
    S.settings.sound = document.getElementById('setSound').checked;
    S.settings.readAloud = document.getElementById('setRead').checked;
    S.settings.ai = document.getElementById('setAi').checked;
    S.settings.story = document.getElementById('setStory').checked;
    S.settings.passcode = document.getElementById('setPass').value;
    S.settings.enabled = [...document.querySelectorAll('[data-topic]')].filter((c) => c.checked).map((c) => c.dataset.topic);
    document.querySelectorAll('[data-level]').forEach((inp) => {
      const v = Math.max(1, Math.min(10, Number(inp.value) || 1));
      if (v !== topicLevel(S, inp.dataset.level)) S.topics[inp.dataset.level].rating = v;
    });
    save(S);
    refreshAI();
    toast('Saved ✓');
  };
  document.getElementById('export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = 'math-quest-progress.json'; a.click();
  };
  // Two-step confirm inside the page (browser confirm() dialogs are blocked in some embeds).
  const wipe = document.getElementById('wipe');
  wipe.onclick = () => {
    if (!wipe.dataset.armed) { const label = wipe.textContent; wipe.dataset.armed = '1'; wipe.textContent = 'Tap again to erase everything'; setTimeout(() => { delete wipe.dataset.armed; wipe.textContent = label; }, 4000); return; }
    S = reset(); save(S); go('#/'); route();
  };
}

// Test hook: only exposed with ?debug in the URL.
if (new URLSearchParams(location.search).has('debug')) window.__mq = { get q() { return session?.q; }, get state() { return S; }, account };

route();
renderAcct();
// Signed in? Pick up anything saved on another device since this one last synced.
account.refresh(S).then((p) => {
  if (!p) return;
  S = hydrate(p); saveLocal(S);
  if (!location.hash.startsWith('#/play')) route();
});
