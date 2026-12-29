const $ = s => document.querySelector(s);
const speeds = [1, 1.25, 1.5, 2, 0.75];
let list = [], cur = -1, curId = null, player = null, swiped = false;
let warm = false, coverTimer = null, hideTimer = null, tapTimer = null, lastTap = 0;
let audioOnly = false, pipWindow = null, pipReturnParent = null, pipReturnNext = null;

// YouTube লিংক (watch / youtu.be / embed / shorts) থেকে ভিডিও আইডি বের করে
const vid = u => {
  const s = String(u || '').trim();
  const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : null);
};
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const arr = a => (Array.isArray(a) ? a : [a]).filter(x => x !== undefined && x !== null && x !== '');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// অঙ্ক: $...$ এর ভেতরের অংশ KaTeX দিয়ে সুন্দর করে দেখানো হয় (@ চিহ্ন = \ )
const math = s => esc(s).replace(/\$(.+?)\$/g, (m, e) => {
  const t = e.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/@/g, '\\');
  try { return window.katex ? katex.renderToString(t, { throwOnError: false }) : m; } catch (x) { return m; }
});

// ---------- দেখার হিসাব (প্রগ্রেস) ----------
const prog = () => { try { return JSON.parse(localStorage.getItem('prog') || '{}'); } catch (e) { return {}; } };
function saveProg(id, pct) {
  const p = prog(), n = Math.min(100, Math.round(pct));
  if (id && n > (p[id] || 0)) { p[id] = n; localStorage.setItem('prog', JSON.stringify(p)); }
}

// ---------- data.json ও ফিল্টার ----------
// বছর, ধরন, বিষয় সবসময় একটি বাছা থাকে। বোর্ড = একটি বোর্ড অথবা "সব বোর্ড"।
// অধ্যায়: ০ = সব অধ্যায়। "সব বোর্ড" বাছলে অধ্যায় বাছা বাধ্যতামূলক।
let DB = {}, sel = { year: null, type: null, board: 'all', subject: null, chapter: 0 };
const firstVisit = !localStorage.getItem('sel2');
try { sel = Object.assign(sel, JSON.parse(localStorage.getItem('sel2') || '{}')); } catch (e) {}
const subj = () => DB.subjects.find(x => x.id === sel.subject);

fetch('data.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
  DB = d;
  if (firstVisit && d.access && d.access.passwords) {
    const fl = d.access.freeBoards || [d.access.freeBoard];
    sel.year = d.access.freeYear; sel.board = fl[0] || 'all';
  }
  if (!d.years.includes(sel.year)) sel.year = d.years[0];
  if (!d.types.find(x => x.id === sel.type)) sel.type = d.types[0].id;
  if (sel.board !== 'all' && !d.boards[sel.board]) sel.board = 'all';
  if (!d.subjects.find(x => x.id === sel.subject)) sel.subject = d.subjects[0].id;
  buildMenu();
  buildAbout();
  initAuth();
  render();
});

function mk(cls, text, fn) {
  const b = document.createElement('button');
  b.className = cls; b.innerText = text; b.onclick = fn;
  return b;
}
function buildMenu() {
  ['#types', '#mtypes'].forEach(id => {
    $(id).innerHTML = '';
    DB.types.forEach(t => {
      const b = mk('tbtn', t.name, () => { sel.type = t.id; render(); });
      b.dataset.id = t.id; $(id).appendChild(b);
    });
  });
  $('#years').innerHTML = '';
  DB.years.forEach(y => {
    const b = mk('chip', bn(y), () => { sel.year = y; render(); });
    b.dataset.y = y; $('#years').appendChild(b);
  });
  $('#boards').innerHTML = '';
  const all = mk('chip', 'সব বোর্ড', () => { sel.board = 'all'; render(); });
  all.dataset.b = 'all'; $('#boards').appendChild(all);
  Object.keys(DB.boards).forEach(k => {
    const b = mk('chip', DB.boards[k], () => { sel.board = k; render(); });
    b.dataset.b = k; $('#boards').appendChild(b);
  });
  $('#msubjects').innerHTML = '';
  DB.subjects.forEach(s => {
    const b = mk('sbtn', s.name, () => {
      sel.subject = s.id; sel.chapter = 0; render();
      $('#mchapters').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    b.dataset.id = s.id; $('#msubjects').appendChild(b);
  });
}
function buildChapters() {
  const sub = subj(), box = $('#mchapters');
  box.innerHTML = '';
  const mkc = (n, text) => {
    const b = mk('cbtn', text, () => { sel.chapter = n; render(); closeMenu(); });
    b.dataset.n = n; return b;
  };
  box.appendChild(mkc(0, 'সব অধ্যায়'));
  (sub.chapters || []).forEach((name, i) => {
    const g = (sub.groups || []).find(x => x.from === i + 1);
    if (g) { const h = document.createElement('p'); h.className = 'cgroup'; h.innerText = g.title; box.appendChild(h); }
    box.appendChild(mkc(i + 1, bn(i + 1) + '. ' + name));
  });
}
const openMenu = () => { $('#msheet').classList.add('on'); $('#mback').classList.add('on'); };
const closeMenu = () => { $('#msheet').classList.remove('on'); $('#mback').classList.remove('on'); };
$('#menuBtn').onclick = openMenu;
$('#chbtn').onclick = () => { openMenu(); setTimeout(() => $('#mchapters').scrollIntoView({ block: 'start' }), 60); };
$('#mclose').onclick = closeMenu;
$('#mback').onclick = closeMenu;

function render() {
  localStorage.setItem('sel2', JSON.stringify(sel));
  const sub = subj();
  const typ = DB.types.find(x => x.id === sel.type);
  const chName = sel.chapter ? sub.chapters[sel.chapter - 1] : null;
  $('#sel').innerText = sub.name + ' • ' + typ.name + ' • ' + bn(sel.year);
  $('#lockBtn').style.display = gated() ? '' : 'none';
  $('#lockBtn').innerText = unlocked() ? '👑 PRO' : '👑';
  $('#lockBtn').classList.toggle('pro-on', unlocked());
  const fbar = $('#freebar');
  if (gated() && !unlocked() && freeList().length) {
    fbar.style.display = '';
    fbar.innerHTML = '<span class="fl">🎁 ফ্রি দেখুন:</span>';
    freeList().forEach(k => {
      const b = mk('fchip', bn(acc().freeYear) + ' • ' + (DB.boards[k] || k), () => { sel.year = acc().freeYear; sel.board = k; sel.chapter = 0; render(); });
      if (sel.year === acc().freeYear && sel.board === k) b.classList.add('active');
      fbar.appendChild(b);
    });
  } else fbar.style.display = 'none';
  $('#chbtn').innerText = '📖 অধ্যায়: ' + (chName ? bn(sel.chapter) + '. ' + chName : 'সব অধ্যায়') + '  ▾';
  buildChapters();
  document.querySelectorAll('.tbtn').forEach(c => c.classList.toggle('active', c.dataset.id === sel.type));
  document.querySelectorAll('#years .chip').forEach(c => c.classList.toggle('active', +c.dataset.y === sel.year));
  document.querySelectorAll('#boards .chip').forEach(c => c.classList.toggle('active', c.dataset.b === sel.board));
  document.querySelectorAll('#msubjects .sbtn').forEach(c => c.classList.toggle('active', c.dataset.id === sel.subject));
  document.querySelectorAll('#mchapters .cbtn').forEach(c => c.classList.toggle('active', +c.dataset.n === sel.chapter));

  const box = $('#cards');
  box.innerHTML = '';
  list = [];

  // "সব বোর্ড" + অধ্যায় বাছা নেই: আগে অধ্যায় বাছতে বলা হয়
  if (sel.board === 'all' && !sel.chapter) {
    box.innerHTML = '<div class="empty">সব বোর্ডের ভিডিও দেখতে একটি অধ্যায় বাছুন (অথবা ওপর থেকে একটি বোর্ড বাছুন)।</div>';
    (sub.chapters || []).forEach((name, i) => {
      const b = document.createElement('button');
      b.className = 'pick';
      b.innerHTML = `<b>${bn(i + 1)}</b><span>${esc(name)}</span>`;
      b.onclick = () => { sel.chapter = i + 1; render(); };
      box.appendChild(b);
    });
    return;
  }

  const bo = Object.keys(DB.boards);
  list = DB.videos
    .filter(v => v.year === sel.year && v.type === sel.type && v.subject === sel.subject &&
      (sel.board === 'all' || v.board === sel.board) && (!sel.chapter || v.chapter === sel.chapter))
    .sort((a, b) => a.chapter - b.chapter || bo.indexOf(a.board) - bo.indexOf(b.board))
    .map(v => ({ title: DB.boards[v.board] || v.board, link: v.link, e: v }));

  if (!list.length) { box.innerHTML = '<div class="empty">এই বছর, বোর্ড ও অধ্যায়ে এখনো ভিডিও যোগ হয়নি।</div>'; return; }
  const pr = prog();
  list.forEach((item, i) => {
    const v = item.e, p = pr[vid(item.link)] || 0;
    const chn = sub.chapters[v.chapter - 1] || '';
    const c = document.createElement('div');
    const locked = !canWatch(v), free = gated() && isFree(v);
    c.className = 'card' + (locked ? ' locked' : '');
    c.innerHTML = `<div class="top"><div class="tags"><span class="tag sb">${esc(sub.name)}</span><span class="tag yr">${bn(v.year)}</span>${locked ? '<span class="tag pro">👑 PRO</span>' : (free ? '<span class="tag fr">✨ ফ্রি</span>' : '')}</div>
      <button class="corner">📝 সমাধান</button></div>
      <h2>${esc(item.title)}</h2>
      <p class="subt">অধ্যায় ${bn(v.chapter)}: ${esc(chn)}${v.title ? ' • ' + esc(v.title) : ''}</p>
      <div class="prog"><i style="width:${p}%"></i></div>
      <div class="pl"><span>দেখা হয়েছে</span><span>${bn(p)}%</span></div>
      <button class="btn">${locked ? '👑 প্রিমিয়ামে আনলক করুন' : '▶ ক্লাস চালু করুন'}</button>`;
    c.onclick = () => guard(item, () => openVideo(i));
    c.querySelector('.corner').onclick = ev => { ev.stopPropagation(); guard(item, () => openSolution(item)); };
    box.appendChild(c);
  });
}

// ---------- সাবস্ক্রিপশন (ফ্রি অংশ ছাড়া বাকিটা পাসওয়ার্ড দিয়ে খোলে) ----------
function sha256(msg) {
  const rr = (v, a) => (v >>> a) | (v << (32 - a));
  const K = [], H = [];
  for (let p = 2, n = 0; n < 64; p++) {
    let ok = true;
    for (let i = 2; i * i <= p; i++) if (p % i === 0) { ok = false; break; }
    if (ok) { if (n < 8) H[n] = ((Math.sqrt(p) % 1) * 4294967296) | 0; K[n] = ((Math.cbrt(p) % 1) * 4294967296) | 0; n++; }
  }
  const b = Array.from(new TextEncoder().encode(msg)), l = b.length * 8;
  b.push(0x80);
  while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
  let h = H.slice();
  const w = new Array(64);
  for (let o = 0; o < b.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, bb, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + mj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h = [h[0] + a | 0, h[1] + bb | 0, h[2] + c | 0, h[3] + d | 0, h[4] + e | 0, h[5] + f | 0, h[6] + g | 0, h[7] + hh | 0];
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const acc = () => DB.access || {};
const hashOf = p => sha256((acc().salt || '') + ':' + String(p).trim());
// ক্রেতার পাসওয়ার্ড তালিকা থেকে মুছে দিলে পরের বার সাইট খুললেই সে আবার লক হয়ে যায়
// প্রতিটি পাসওয়ার্ডের সাথে "expires": "২০২৭-১২-১১" (YYYY-MM-DD) দিলে ওই তারিখের পর সেটা আর কাজ করে না; না দিলে মেয়াদ চিরকাল
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const entryOf = h => (acc().passwords || []).find(x => x.hash === h);
const expired = e => !!(e && e.expires && todayKey() > e.expires);
const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const dateBn = k => { const [y, m, d] = k.split('-').map(Number); return bn(d) + ' ' + MONTHS[m - 1] + ' ' + bn(y); };
const daysLeft = k => Math.ceil((new Date(k + 'T23:59:59') - new Date()) / 864e5);
// লগইন-মোড চালু থাকে শুধু যদি data.json-এ আসল Firebase তথ্য বসানো থাকে
const authMode = () => !!(DB.firebase && DB.firebase.apiKey && !/^YOUR/i.test(DB.firebase.apiKey) && window.firebase);
const gated = () => authMode() || !!acc().passwords;
let authUser = null, udoc = null, udocUnsub = null, videoUnsub = null, pendingProfile = null, udocKey = '', lastBeat = 0;
const premiumDate = () => (udoc && udoc.premiumUntil && udoc.premiumUntil.toDate) ? udoc.premiumUntil.toDate() : null;
const keyOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const unlocked = () => {
  if (authMode()) { const d = premiumDate(); return !!(authUser && d && d > new Date()); }
  const e = entryOf(localStorage.getItem('unlock')); return !!e && !expired(e);
};
const freeList = () => acc().freeBoards || (acc().freeBoard ? [acc().freeBoard] : []);
const isFree = v => v.year === acc().freeYear && freeList().includes(v.board);
const canWatch = v => !gated() || isFree(v) || unlocked();
let pending = null;
function guard(item, fn) {
  if (canWatch(item.e)) fn(); else { pending = fn; openPay(); }
}
function waLink(num, text) {
  let d = String(num || '').replace(/\D/g, '');
  if (d.length < 10) return '';
  if (d.startsWith('0')) d = '88' + d;
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text || 'আসসালামু আলাইকুম, আমি বোর্ড ভিডিও ক্লাসের সাবস্ক্রিপশন নিতে চাই।');
}
function openPay() {
  if (authMode()) return openPayAuth();
  const c = acc().contact || {}, body = $('#payBody');
  if (unlocked()) {
    const me = entryOf(localStorage.getItem('unlock')), dl = me && me.expires ? daysLeft(me.expires) : null;
    body.innerHTML = '<p class="okmsg">✅ আপনার প্রিমিয়াম চালু আছে। সব বোর্ড ও বিষয় দেখতে পারবেন।' +
      (me && me.expires ? '<br>📅 মেয়াদ: <b>' + dateBn(me.expires) + '</b> পর্যন্ত (আর ' + bn(dl) + ' দিন)' : '') + '</p>' +
      (dl !== null && dl <= 7 ? '<p class="pwarn">⏳ মেয়াদ শেষ হতে আর ' + bn(dl) + ' দিন বাকি। নবায়নের জন্য যোগাযোগ করুন।</p>' : '') +
      '<button id="relock" class="pbtn gray">লগআউট</button>';
    $('#relock').onclick = () => { localStorage.removeItem('unlock'); closePay(); render(); };
  } else {
    const fb = freeList().map(k => DB.boards[k] || k).join(' ও ');
    const nums = [['বিকাশ (সেন্ড মানি)', c.bkash], ['নগদ (সেন্ড মানি)', c.nagad]].filter(x => x[1]);
    const wa = waLink(c.whatsapp);
    const expNote = expired(entryOf(localStorage.getItem('unlock'))) ? '<p class="pexp">⌛ আপনার প্রিমিয়ামের মেয়াদ শেষ হয়ে গেছে। নবায়ন করতে নিচের নম্বরে যোগাযোগ করুন।</p>' : '';
    body.innerHTML = `${expNote}<p class="plead">${pending ? 'এই ভিডিওটি প্রিমিয়াম সদস্যদের জন্য।' : 'সব বোর্ড ও বিষয় দেখতে প্রিমিয়াম নিন।'}</p>
      <p class="pfree">🎁 ফ্রি: ${bn(acc().freeYear)} সালের ${esc(fb)} — সব বিষয় ও সব ধরন</p>
      ${c.price ? `<div class="pprice">${esc(c.price)}</div>` : ''}
      ${wa ? `<a class="pbtn wa" href="${wa}" target="_blank" rel="noopener">💬 WhatsApp-এ যোগাযোগ করুন</a>` : ''}
      ${nums.map(n => `<div class="numrow"><span>${n[0]}</span><b>${esc(n[1])}</b><button data-copy="${esc(n[1])}">কপি</button></div>`).join('')}
      ${c.note ? `<p class="pnote">${esc(c.note)}</p>` : ''}
      <p class="mlabel">পাসওয়ার্ড পেয়ে থাকলে এখানে দিন</p>
      <input id="pw" type="password" placeholder="পাসওয়ার্ড" autocomplete="off">
      <button id="unl" class="pbtn">👑 প্রিমিয়াম আনলক করুন</button>
      <p id="pmsg"></p>`;
    body.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy);
      b.innerText = 'কপি হয়েছে ✔'; setTimeout(() => { b.innerText = 'কপি'; }, 1500);
    });
    const tryUnlock = () => {
      const h = hashOf($('#pw').value), e = $('#pw').value.trim() ? entryOf(h) : null;
      if (!e) $('#pmsg').innerText = '❌ ভুল পাসওয়ার্ড। আবার চেষ্টা করুন।';
      else if (expired(e)) $('#pmsg').innerText = '⌛ এই পাসওয়ার্ডের মেয়াদ শেষ হয়ে গেছে। নবায়নের জন্য যোগাযোগ করুন।';
      else {
        localStorage.setItem('unlock', h);
        const f = pending; pending = null;
        closePay(); render();
        if (f) f();
      }
    };
    $('#unl').onclick = tryUnlock;
    $('#pw').onkeydown = e => { if (e.key === 'Enter') tryUnlock(); };
  }
  $('#pay').classList.add('on'); $('#pback').classList.add('on');
}
function closePay() { pending = null; $('#pay').classList.remove('on'); $('#pback').classList.remove('on'); }
$('#pclose').onclick = closePay;
$('#pback').onclick = closePay;
$('#lockBtn').onclick = () => { pending = null; openPay(); };

// ---------- লগইন ও প্রিমিয়াম কোড (Firebase) ----------
let fbAuth = null, fbDb = null, authTab = 'in';
const showAuthMsg = t => { $('#auMsg').innerText = t; };
const AUTH_ERR = {
  'auth/invalid-credential': '❌ ফোন/জিমেইল বা পাসওয়ার্ড ভুল।',
  'auth/wrong-password': '❌ পাসওয়ার্ড ভুল।',
  'auth/user-not-found': '❌ এই নম্বর/জিমেইলে অ্যাকাউন্ট নেই। "নতুন অ্যাকাউন্ট" খুলুন।',
  'auth/email-already-in-use': '⚠️ এই নম্বর/জিমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।',
  'auth/weak-password': '⚠️ পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।',
  'auth/invalid-email': '⚠️ জিমেইল বা ফোন নম্বর ঠিক নয়।',
  'auth/network-request-failed': '📶 ইন্টারনেট সংযোগ চেক করুন।',
  'auth/too-many-requests': '⏳ অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পরে আবার চেষ্টা করুন।',
  'auth/operation-not-allowed': '⚠️ এই লগইন পদ্ধতি Firebase-এ চালু করা নেই।',
  'auth/popup-closed-by-user': 'Google লগইন বন্ধ করা হয়েছে।',
  'auth/unauthorized-domain': '⚠️ এই ডোমেইন Firebase-এ যোগ করা নেই (Authorized domains)।'
};
// লগইন হয় ইমেইল (জিমেইল) দিয়ে। ফোন নম্বর শুধু যোগাযোগের জন্য জমা থাকে
function parseId(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return /^\S+@\S+\.\S+$/.test(s) ? { email: s, type: 'email', ident: s } : null;
}
function normPhone(raw) {
  let d = String(raw || '').trim().replace(/[০-৯]/g, ch => '০১২৩৪৫৬৭৮৯'.indexOf(ch)).replace(/\D/g, '');
  if (d.startsWith('880')) d = '0' + d.slice(3);
  return /^01\d{9}$/.test(d) ? d : '';
}
const fbCfgOk = () => !!(DB.firebase && DB.firebase.apiKey && !/^YOUR/i.test(DB.firebase.apiKey));
// Firebase-এর কোড না এলে নিজে আবার আনার চেষ্টা করে
async function ensureSdk() {
  const ok = () => !!(window.firebase && firebase.auth && firebase.firestore);
  if (ok()) return true;
  for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) {
    await new Promise(res => {
      const t = document.createElement('script');
      t.src = 'https://www.gstatic.com/firebasejs/10.12.2/' + f + '?r=' + Date.now();
      t.onload = res; t.onerror = res; document.head.appendChild(t);
    });
  }
  return ok();
}
async function initAuth() {
  document.querySelectorAll('[data-info=me]').forEach(b => { b.style.display = fbCfgOk() ? '' : 'none'; });
  if (!fbCfgOk()) { $('#auth').style.display = 'none'; return; }
  $('#auth').classList.add('on');   // আগে লক রাখা হয়, লগইন সিস্টেম লোড না হলেও সাইট খোলা পড়ে থাকে না
  if (!(await ensureSdk())) { showAuthMsg('⚠️ লগইন সিস্টেম লোড হয়নি। ইন্টারনেট চেক করুন, অ্যাডব্লকার/ডেটা সেভার বন্ধ করুন, তারপর পেজ রিলোড দিন।'); return; }
  firebase.initializeApp(DB.firebase);
  fbAuth = firebase.auth(); fbDb = firebase.firestore();
  // ভিডিও এখন Firestore থেকে লাইভ লোড হবে; data.json-এ পুরোনো ভিডিও রাখা হবে না।
  if (videoUnsub) videoUnsub();
  videoUnsub = fbDb.collection('videos').onSnapshot(snap => {
    DB.videos = snap.docs.map(doc => Object.assign({ id: doc.id }, doc.data()));
    render();
  }, err => console.error('ভিডিও লোড হয়নি:', err));
  $('#auth').classList.add('on');
  fbAuth.onAuthStateChanged(u => {
    authUser = u; udoc = null; udocKey = '';
    if (udocUnsub) { udocUnsub(); udocUnsub = null; }
    if (!u) { $('#auth').classList.add('on'); render(); updateProfile(); return; }
    const ref = fbDb.collection('users').doc(u.uid);
    udocUnsub = ref.onSnapshot(snap => {
      if (!snap.exists) {   // প্রথমবার ঢুকলে প্রোফাইল তৈরি
        const em = (u.email || '').toLowerCase(), isPhone = em.endsWith('@phone.boardvideo.app');
        const g = u.providerData && u.providerData[0] && u.providerData[0].providerId === 'google.com';
        ref.set({ name: (pendingProfile && pendingProfile.name) || u.displayName || '', ident: isPhone ? em.split('@')[0] : em,
                  type: isPhone ? 'phone' : (g ? 'google' : 'email'), createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                  ...(pendingProfile && pendingProfile.phone ? { phone: pendingProfile.phone } : {}) })
          .catch(e => showAuthMsg('প্রোফাইল তৈরি হয়নি: ' + (e.code || e.message)));
        pendingProfile = null;
        return;
      }
      udoc = snap.data();
      if (udoc.blocked) { showAuthMsg('⛔ আপনার অ্যাকাউন্টটি বন্ধ করা হয়েছে। যোগাযোগ করুন।'); fbAuth.signOut(); return; }
      // অ্যাডমিন "লগআউট করাও" চাপলে এই ডিভাইসের আগের লগইন বাতিল হয়ে যায়
      const lo = udoc.logoutAfter && udoc.logoutAfter.toMillis ? udoc.logoutAfter.toMillis() : 0, sk = 'seenLogout_' + u.uid, seen = localStorage.getItem(sk);
      if (seen === null) localStorage.setItem(sk, lo);
      else if (lo > +seen) { localStorage.setItem(sk, lo); showAuthMsg('🔒 আপনাকে লগআউট করা হয়েছে। আবার লগইন করুন।'); fbAuth.signOut(); return; }
      $('#auth').classList.remove('on');
      const key = [udoc.name, udoc.phone, udoc.premiumUntil && udoc.premiumUntil.seconds].join('|');
      if (key !== udocKey) { udocKey = key; render(); updateProfile(); }
      beat();
      if (!udoc.phone && !sessionStorage.getItem('phPrompt')) { sessionStorage.setItem('phPrompt', '1'); setTimeout(() => openInfo('me'), 500); }
    }, err => showAuthMsg('ডাটা পড়া যায়নি: ' + (err.code || err.message)));
  });
}
// কে এখন অনলাইনে আছে তা অ্যাডমিন যেন দেখতে পারে: খোলা থাকলে প্রতি ৫ মিনিটে একবার "শেষ দেখা" লেখা হয়
function beat() {
  if (!authUser || !fbDb || Date.now() - lastBeat < 240000) return;
  lastBeat = Date.now();
  fbDb.collection('users').doc(authUser.uid).update({ lastSeen: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
}
setInterval(() => { if (document.visibilityState === 'visible') beat(); }, 60000);
function setTab(t) {
  authTab = t;
  $('#tabIn').classList.toggle('on', t === 'in'); $('#tabUp').classList.toggle('on', t === 'up');
  $('#auName').style.display = t === 'up' ? '' : 'none';
  $('#auPhone').style.display = t === 'up' ? '' : 'none';
  $('#auGo').innerText = t === 'up' ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন';
  $('#auPw').autocomplete = t === 'up' ? 'new-password' : 'current-password';
  showAuthMsg('');
}
$('#tabIn').onclick = () => setTab('in');
$('#tabUp').onclick = () => setTab('up');
const authGo = async () => {
  const id = parseId($('#auId').value), pw = $('#auPw').value, name = $('#auName').value.trim();
  const ph = normPhone($('#auPhone').value);
  if (!id) return showAuthMsg('⚠️ সঠিক জিমেইল / ইমেইল ঠিকানা দিন।');
  if (pw.length < 6) return showAuthMsg('⚠️ পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
  if (authTab === 'up' && !name) return showAuthMsg('⚠️ আপনার নাম লিখুন।');
  if (authTab === 'up' && !ph) return showAuthMsg('⚠️ সঠিক ফোন নম্বর (০১XXXXXXXXX) দিন।');
  showAuthMsg('অপেক্ষা করুন...');
  localStorage.setItem('loginAt', Date.now());
  try {
    if (authTab === 'up') { pendingProfile = { name, phone: ph }; await fbAuth.createUserWithEmailAndPassword(id.email, pw); }
    else await fbAuth.signInWithEmailAndPassword(id.email, pw);
    showAuthMsg('');
  } catch (e) { showAuthMsg(AUTH_ERR[e.code] || ('সমস্যা হয়েছে: ' + (e.code || e.message))); }
};
$('#auGo').onclick = authGo;
$('#auPw').onkeydown = e => { if (e.key === 'Enter') authGo(); };
$('#auG').onclick = async () => {
  pendingProfile = null;
  localStorage.setItem('loginAt', Date.now());
  try { await fbAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
  catch (e) { showAuthMsg(AUTH_ERR[e.code] || ('সমস্যা হয়েছে: ' + (e.code || e.message))); }
};
$('#auForgot').onclick = async () => {
  const id = parseId($('#auId').value);
  if (!id) return showAuthMsg('⚠️ আগে ওপরের ঘরে আপনার জিমেইল / ইমেইল লিখুন।');
  try { await fbAuth.sendPasswordResetEmail(id.email); showAuthMsg('✅ পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে (ইনবক্স ও স্প্যাম দেখুন)।'); }
  catch (e) { showAuthMsg(AUTH_ERR[e.code] || ('সমস্যা হয়েছে: ' + (e.code || e.message))); }
};
function updateProfile() {
  if (!authMode()) return;
  $('#meN').innerText = udoc ? (udoc.name || 'নাম দেননি') : '';
  $('#meI').innerText = udoc ? '✉️ ' + udoc.ident + (udoc.phone ? '  •  📞 ' + udoc.phone : '') : '';
  $('#mePh').style.display = udoc && !udoc.phone ? '' : 'none';
  const d = premiumDate();
  $('#meS').innerHTML = d && d > new Date() ? '👑 প্রিমিয়াম চালু — মেয়াদ <b>' + dateBn(keyOf(d)) + '</b> পর্যন্ত'
    : d ? '⌛ প্রিমিয়ামের মেয়াদ শেষ হয়েছে' : '🎁 ফ্রি অ্যাকাউন্ট';
}
$('#meCode').onclick = () => { closeInfo(); pending = null; openPay(); };
$('#meOut').onclick = () => { closeInfo(); if (fbAuth) fbAuth.signOut(); };
$('#mePhSave').onclick = async () => {
  const ph = normPhone($('#mePhIn').value);
  if (!ph) { $('#mePhMsg').innerText = '⚠️ সঠিক ফোন নম্বর (০১XXXXXXXXX) দিন।'; return; }
  try { await fbDb.collection('users').doc(authUser.uid).update({ phone: ph }); $('#mePhMsg').innerText = '✅ সেভ হয়েছে।'; }
  catch (e) { $('#mePhMsg').innerText = 'সমস্যা হয়েছে: ' + (e.code || e.message); }
};

// পেমেন্টের পর অ্যাডমিনের দেওয়া কোড দিলে মেয়াদ যোগ হয় (প্রতিটি কোড একবারই চলে)
async function redeemCode(raw) {
  const code = String(raw || '').trim().toUpperCase().replace(/\s/g, '');
  if (!code) return '⚠️ কোডটি লিখুন।';
  const cref = fbDb.collection('codes').doc(code), uref = fbDb.collection('users').doc(authUser.uid);
  try {
    await fbDb.runTransaction(async tx => {
      const c = await tx.get(cref);
      if (!c.exists) throw new Error('NOCODE');
      if (c.data().used) throw new Error('USED');
      const u = await tx.get(uref);
      const cur = u.exists && u.data().premiumUntil ? u.data().premiumUntil.toDate() : null;
      const start = cur && cur > new Date() ? cur : new Date();
      const until = new Date(start.getTime() + (+c.data().days || 365) * 864e5);
      tx.update(cref, { used: true, usedBy: authUser.uid, usedAt: firebase.firestore.FieldValue.serverTimestamp() });
      tx.update(uref, { premiumUntil: until, lastCode: code });
    });
    return '';
  } catch (e) {
    if (e.message === 'NOCODE') return '❌ কোডটি সঠিক নয়। আবার দেখে লিখুন।';
    if (e.message === 'USED') return '⚠️ এই কোডটি আগেই ব্যবহার করা হয়েছে।';
    return 'সমস্যা হয়েছে: ' + (e.code || e.message);
  }
}
function openPayAuth() {
  const c = acc().contact || {}, body = $('#payBody');
  const d = premiumDate(), on = unlocked(), dl = d ? Math.ceil((d - new Date()) / 864e5) : 0;
  const fb = freeList().map(k => DB.boards[k] || k).join(' ও ');
  const nums = [['বিকাশ (সেন্ড মানি)', c.bkash], ['নগদ (সেন্ড মানি)', c.nagad]].filter(x => x[1]);
  const wa = waLink(c.whatsapp, 'আসসালামু আলাইকুম, আমি প্রিমিয়াম সাবস্ক্রিপশন নিতে চাই।' + (udoc ? '\nনাম: ' + (udoc.name || '') + '\nআইডি: ' + udoc.ident : ''));
  let h = '';
  if (on) {
    h += `<p class="okmsg">✅ আপনার প্রিমিয়াম চালু আছে।<br>📅 মেয়াদ: <b>${dateBn(keyOf(d))}</b> পর্যন্ত (আর ${bn(dl)} দিন)</p>`;
    if (dl <= 7) h += `<p class="pwarn">⏳ মেয়াদ শেষ হতে আর ${bn(dl)} দিন বাকি। নবায়নের জন্য যোগাযোগ করুন।</p>`;
  } else {
    if (d) h += '<p class="pexp">⌛ আপনার প্রিমিয়ামের মেয়াদ শেষ হয়ে গেছে। নবায়ন করতে নিচে যোগাযোগ করুন।</p>';
    h += `<p class="plead">${pending ? 'এই ভিডিওটি প্রিমিয়াম সদস্যদের জন্য।' : 'সব বোর্ড ও বিষয় দেখতে প্রিমিয়াম নিন।'}</p>
      <p class="pfree">🎁 ফ্রি: ${bn(acc().freeYear)} সালের ${esc(fb)} — সব বিষয়, সব ধরন</p>`;
  }
  if (!on || dl <= 7) {
    h += `${c.price ? `<div class="pprice">${esc(c.price)}</div>` : ''}
      ${wa ? `<a class="pbtn wa" href="${wa}" target="_blank" rel="noopener">💬 WhatsApp-এ যোগাযোগ করুন</a>` : ''}
      ${nums.map(n => `<div class="numrow"><span>${n[0]}</span><b>${esc(n[1])}</b><button data-copy="${esc(n[1])}">কপি</button></div>`).join('')}
      ${c.note ? `<p class="pnote">${esc(c.note)}</p>` : ''}`;
  }
  h += `<p class="mlabel">${on ? 'নবায়নের কোড' : 'পেমেন্টের পর পাওয়া কোড'} এখানে দিন</p>
    <input id="pw" type="text" placeholder="যেমন: K7M2X9QA" autocomplete="off" autocapitalize="characters">
    <button id="unl" class="pbtn">👑 কোড দিয়ে আনলক করুন</button><p id="pmsg"></p>`;
  body.innerHTML = h;
  body.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy);
    b.innerText = 'কপি হয়েছে ✔'; setTimeout(() => { b.innerText = 'কপি'; }, 1500);
  });
  const go = async () => {
    $('#pmsg').innerText = 'অপেক্ষা করুন...';
    const err = await redeemCode($('#pw').value);
    if (err) { $('#pmsg').innerText = err; return; }
    const f = pending; pending = null;
    closePay(); render(); updateProfile();
    if (f) f();
  };
  $('#unl').onclick = go;
  $('#pw').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#pay').classList.add('on'); $('#pback').classList.add('on');
}

// ---------- ডেভেলপারের পরিচয়, ছাত্রদের তালিকা, সমস্যা জানানো ----------
function buildAbout() {
  const a = DB.about;
  if (!a) { document.querySelectorAll('[data-info]:not([data-info=pay]):not([data-info=me])').forEach(x => { x.style.display = 'none'; }); return; }
  $('#aname').innerText = a.name;
  $('#arole').innerText = a.role || '';
  const wa = waLink(a.whatsapp, 'আসসালামু আলাইকুম স্যার, আমি একটি বিষয়ে যোগাযোগ করতে চাই।');
  $('#abtns').innerHTML =
    (a.phone ? `<a class="abtn" href="tel:${esc(a.phone)}">📞 ${esc(a.phone)}</a>` : '') +
    (wa ? `<a class="abtn wa" href="${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : '') +
    (a.email ? `<a class="abtn" href="mailto:${esc(a.email)}">✉️ ${esc(a.email)}</a>` : '');
  const st = DB.students;
  if (st && st.list) {
    $('#stitle').innerText = st.title || '';
    $('#slabel').innerText = st.label || '';
    $('#slist').innerHTML = st.list.map(x => `<div class="srow"><span class="sn">${esc(x.name)}</span>
      <div class="sbar"><i style="width:${clamp(+x.percent || 0, 0, 100)}%"></i></div><b>${bn(x.percent)}%</b></div>`).join('');
  } else $('#slist').closest('.acard').style.display = 'none';
}
function problemText() {
  const n = $('#pname').value.trim(), t = $('#ptext').value.trim();
  if (!t) { $('#pstat').innerText = 'আগে সমস্যাটা লিখুন।'; return null; }
  $('#pstat').innerText = '';
  return `আসসালামু আলাইকুম স্যার,\nনাম: ${n || '(নাম দেননি)'}\nসমস্যা: ${t}`;
}
$('#sendWa').onclick = () => {
  const m = problemText(); if (!m) return;
  const l = waLink(DB.about.whatsapp, m);
  if (l) window.open(l, '_blank');
};
$('#sendMail').onclick = () => {
  const m = problemText(); if (!m) return;
  location.href = 'mailto:' + DB.about.email + '?subject=' + encodeURIComponent('ছাত্রের সমস্যা - বোর্ড ভিডিও ক্লাস') + '&body=' + encodeURIComponent(m);
};

// ---------- ☰ মেনু থেকে ডেভেলপার / তালিকা / সমস্যা / সাবস্ক্রিপশন ----------
const INFO = { dev: ['👨‍💻 ডেভেলপার ও যোগাযোগ', 's-dev'], stu: ['👥 ছাত্র-ছাত্রীর তালিকা', 's-stu'], prob: ['💬 আপনার সমস্যা জানান', 's-prob'], me: ['👤 আমার প্রোফাইল', 's-me'] };
function openInfo(k) {
  Object.keys(INFO).forEach(x => { $('#' + INFO[x][1]).style.display = x === k ? '' : 'none'; });
  $('#ititle').innerText = INFO[k][0];
  $('#info').classList.add('on'); $('#iback').classList.add('on');
}
const closeInfo = () => { $('#info').classList.remove('on'); $('#iback').classList.remove('on'); };
$('#iclose').onclick = closeInfo;
$('#iback').onclick = closeInfo;
document.querySelectorAll('[data-info]').forEach(b => b.onclick = () => {
  closeMenu();
  if (b.dataset.info === 'pay') { pending = null; openPay(); } else openInfo(b.dataset.info);
});

// ---------- লিখিত সমাধান শিট ----------
let fsize = 18;
function solHTML(e) {
  let h = '';
  if (e.stem) h += '<div class="stem">' + arr(e.stem).map(l => `<p>${math(l)}</p>`).join('') + '</div>';
  if (e.image) h += `<img class="fig" src="${esc(e.image)}" alt="চিত্র" onerror="this.style.display='none'">`;
  (e.parts || []).forEach(p => {
    const sol = arr(p.solution);
    h += `<div class="part"><button class="qhead"><b>${esc(p.label || '')}.</b><span>${arr(p.question).map(l => `<p>${math(l)}</p>`).join('')}</span><i>⌄</i></button>
      <div class="ans"><div class="alabel">উত্তর</div>${sol.length ? sol.map(l => `<p>${math(l)}</p>`).join('') : '<div class="none">এখনো যোগ করা হয়নি।</div>'}</div></div>`;
  });
  if (e.text) h += arr(e.text).map(l => `<p>${math(l)}</p>`).join('');
  return h || '<div class="none">এখনো যোগ করা হয়নি।</div>';
}
function openSolution(item) {
  $('#st').innerText = item.title + ' • ' + subj().name;
  $('#sbody').innerHTML = solHTML(item.e);
  $('#sbody').style.fontSize = fsize + 'px';
  $('#sbody').scrollTop = 0;
  $('#sbody').querySelectorAll('.part').forEach(p => p.querySelector('.qhead').onclick = () => {
    const was = p.classList.contains('open');
    $('#sbody').querySelectorAll('.part').forEach(x => x.classList.remove('open'));
    if (!was) p.classList.add('open');
  });
  $('#sheet').classList.add('on'); $('#sback').classList.add('on');
}
const closeSolution = () => { $('#sheet').classList.remove('on'); $('#sback').classList.remove('on'); };
$('#sx').onclick = closeSolution;
$('#sback').onclick = closeSolution;
$('#sp').onclick = () => { fsize = Math.min(30, fsize + 2); $('#sbody').style.fontSize = fsize + 'px'; };
$('#sm').onclick = () => { fsize = Math.max(14, fsize - 2); $('#sbody').style.fontSize = fsize + 'px'; };
$('#sol').onclick = () => { if (player) player.pauseVideo(); if (cur >= 0) openSolution(list[cur]); };

window.onYouTubeIframeAPIReady = () => {};

// ---------- প্লেয়ার চালু/বন্ধ ----------
const waitApi = async () => {
  for (let k = 0; k < 40; k++) {
    if (window.YT && YT.Player) return true;
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
};
const loadApi = () => {
  const t = document.createElement('script');
  t.src = 'https://www.youtube.com/iframe_api?r=' + Date.now();
  document.head.appendChild(t);
};

async function openVideo(i) {
  const id = vid(list[i].link);
  if (!id) { alert('এই কার্ডে এখনো সঠিক ভিডিও লিংক দেওয়া হয়নি।'); return; }
  cur = i; curId = id;
  $('#modal').classList.add('open');
  $('#vTitle').innerText = list[i].title;
  warm = true;
  setCover(true, '⏳', 'লোড হচ্ছে...');
  showUI();
  // প্লেয়ার কোড না আসা পর্যন্ত ১০ সেকেন্ড অপেক্ষা করে, না এলে আবার চেষ্টা করে
  if (!(window.YT && YT.Player)) {
    loadApi();
    if (!(await waitApi())) {
      setCover(true, '⚠️', 'প্লেয়ার লোড হয়নি। YouTube-এর সাথে সংযোগ হচ্ছে না — ইন্টারনেট, ডেটা সেভার বা অ্যাডব্লকার চেক করুন।');
      return;
    }
  }
  if (!player) {
    player = new YT.Player('yt', {
      videoId: id,
      playerVars: { controls: 0, rel: 0, modestbranding: 1, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, cc_load_policy: 0, autoplay: 1 },
      events: { onReady: e => { enableIframePipPermission(); e.target.playVideo(); }, onStateChange: onState }
    });
  } else { player.loadVideoById(id); enableIframePipPermission(); }
  audioOnly = false; syncAudioMode();
}
$('#closeBtn').onclick = () => {
  closePictureInPicture();
  if (player) player.pauseVideo();
  if (document.fullscreenElement) document.exitFullscreen();
  $('#stage').classList.remove('rot', 'full');
  $('#modal').classList.remove('open');
  render();
};

function setCover(on, icon, text) {
  $('#cover').classList.toggle('on', on);
  if (icon) $('#coverIcon').innerText = icon;
  $('#coverText').innerText = text || '';
}
function onState(e) {
  const s = e.data;
  $('#play').innerText = s === 1 ? '⏸' : '▶';
  if (s === 1) {
    clearTimeout(coverTimer);
    // শুরুতে YouTube-এর টাইটেল/চ্যানেল ঝলক দেখায়, তাই ২.৫ সেকেন্ড ঢেকে রাখা হয়
    if (warm) coverTimer = setTimeout(() => { warm = false; setCover(false); }, 2500);
    else setCover(false);
    scheduleHide();
  } else if (s === 2) {
    // Pause অবস্থায় ভিডিওর আসল ফ্রেম/বোর্ড দৃশ্যমান থাকবে;
    // কোনো কভার বা মাঝের প্লে-কার্ড ভিডিও ঢেকে রাখবে না।
    warm = false;
    clearTimeout(coverTimer);
    setCover(false);
    showUI();
  } else if (s === 0) {
    saveProg(curId, 100);
    setCover(true, '↻', 'ক্লাস শেষ — আবার দেখতে ট্যাপ করুন'); showUI();
  }
}
const toggle = () => {
  if (!player) return;
  const s = player.getPlayerState();
  if (s === 1) player.pauseVideo();
  else { if (s === 0) player.seekTo(0); player.playVideo(); }
};

// ---------- বাটন দেখানো/লুকানো ----------
function showUI() { $('#ui').classList.remove('hide'); scheduleHide(); }
function scheduleHide() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (player && player.getPlayerState() === 1) $('#ui').classList.add('hide'); }, 3500);
}
function toggleUI() {
  const ui = $('#ui');
  if (ui.classList.contains('hide')) showUI();
  else { ui.classList.add('hide'); clearTimeout(hideTimer); }
}

// ---------- স্ক্রিনে ট্যাপ: একবার = কন্ট্রোল দেখাও/লুকাও;
// মাঝখানে ডাবল ট্যাপ = Pause/Play, দুই পাশে ডাবল ট্যাপ = ১০ সেকেন্ড Skip ----------
function ripple(el) { el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 600); }
function skip(sec) {
  player.seekTo(Math.max(0, player.getCurrentTime() + sec), true);
  ripple(sec < 0 ? $('#ripL') : $('#ripR'));
}
$('#shield').onclick = e => {
  if (swiped) { swiped = false; return; }
  const x = e.offsetX / $('#shield').offsetWidth;   // রোটেট করা থাকলেও ঠিক কাজ করে
  const now = Date.now();
  if (now - lastTap < 300) {
    clearTimeout(tapTimer); lastTap = 0;
    if (x < 0.4) skip(-10); else if (x > 0.6) skip(10); else toggle();
  } else {
    lastTap = now;
    tapTimer = setTimeout(toggleUI, 300);
  }
};
$('#shield').oncontextmenu = e => e.preventDefault();
$('#cover').onclick = toggle;

// ---------- শুধু অডিও ও ছোট উইন্ডো ----------
function syncAudioMode() {
  $('#video-box').classList.toggle('audio-mode', audioOnly);
  $('#audioOnly').classList.toggle('active', audioOnly);
  $('#audioOnly').setAttribute('aria-pressed', String(audioOnly));
  $('#audioOnly').title = audioOnly ? 'ভিডিও দেখান' : 'শুধু অডিও';
}
$('#audioOnly').onclick = () => {
  audioOnly = !audioOnly;
  syncAudioMode();
  hud(audioOnly ? '♫ শুধু অডিও' : '▶ ভিডিও দেখানো হচ্ছে');
  showUI();
};
function enableIframePipPermission() {
  try {
    const frame = player && player.getIframe && player.getIframe();
    if (frame) {
      const allow = frame.getAttribute('allow') || '';
      if (!/picture-in-picture/i.test(allow)) frame.setAttribute('allow', (allow ? allow + '; ' : '') + 'picture-in-picture');
    }
  } catch (e) {}
}
async function openPictureInPicture() {
  // Document Picture-in-Picture is supported in some desktop Chromium browsers,
  // but is not broadly available on Android browsers.
  if (!('documentPictureInPicture' in window) || !window.documentPictureInPicture.requestWindow) {
    alert('এই ব্রাউজারে ওয়েবসাইটের ছোট ভাসমান উইন্ডো সুবিধা নেই। Android-এ Chrome/ফোনের Picture-in-Picture সুবিধা ও অনুমতি থাকলে YouTube প্লেয়ারের নিজস্ব PiP ব্যবহার করতে হবে।');
    return;
  }
  if (pipWindow) { pipWindow.focus(); return; }
  const frame = player && player.getIframe && player.getIframe();
  if (!frame) { alert('আগে একটি ভিডিও চালু করুন।'); return; }
  try {
    pipReturnParent = frame.parentNode;
    pipReturnNext = frame.nextSibling;
    pipWindow = await window.documentPictureInPicture.requestWindow({ width: 480, height: 270 });
    const doc = pipWindow.document;
    doc.body.style.cssText = 'margin:0;background:#000;overflow:hidden;';
    const style = doc.createElement('style');
    style.textContent = 'html,body{width:100%;height:100%;}iframe{position:absolute;inset:0;width:100%;height:100%;border:0;}';
    doc.head.appendChild(style);
    doc.body.appendChild(frame);
    pipWindow.addEventListener('pagehide', restorePictureInPicture, { once: true });
    showUI();
  } catch (err) {
    pipWindow = null;
    alert('ছোট উইন্ডো চালু করা যায়নি। ব্রাউজারের অনুমতি বা সমর্থন পরীক্ষা করুন।');
  }
}
function restorePictureInPicture() {
  const frame = player && player.getIframe && player.getIframe();
  if (frame && pipReturnParent) {
    try {
      if (pipReturnNext && pipReturnNext.parentNode === pipReturnParent) pipReturnParent.insertBefore(frame, pipReturnNext);
      else pipReturnParent.appendChild(frame);
    } catch (e) {}
  }
  pipWindow = null; pipReturnParent = null; pipReturnNext = null;
}
function closePictureInPicture() {
  if (pipWindow && !pipWindow.closed) {
    try { pipWindow.close(); } catch (e) {}
  }
  restorePictureInPicture();
}
$('#pipBtn').onclick = openPictureInPicture;

// ---------- বাটনগুলো ----------
$('#play').onclick = () => { toggle(); showUI(); };
$('#back').onclick = () => { skip(-10); showUI(); };
$('#fwd').onclick = () => { skip(10); showUI(); };
$('#speed').onclick = () => {
  const n = speeds[(speeds.indexOf(player.getPlaybackRate()) + 1) % speeds.length];
  player.setPlaybackRate(n); $('#speed').innerText = n + 'x'; showUI();
};
$('#rotate').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  $('#stage').classList.toggle('rot'); showUI();
};
$('#full').onclick = async () => {
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  $('#stage').classList.remove('rot');
  try { await $('#modal').requestFullscreen(); } catch (e) {}
  try { await screen.orientation.lock('landscape'); } catch (e) {}
};
document.addEventListener('fullscreenchange', () => {
  const f = !!document.fullscreenElement;
  $('#stage').classList.toggle('full', f);
  if (!f) { try { screen.orientation.unlock(); } catch (e) {} }
});
$('#seek').oninput = e => { player.seekTo(player.getDuration() * e.target.value / 1000, true); showUI(); };

// সিক বার ও সময়
const fmt = t => { t = Math.floor(t || 0); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
setInterval(() => {
  if (!player || !player.getDuration || !$('#modal').classList.contains('open')) return;
  const d = player.getDuration(), t = player.getCurrentTime();
  if (d) {
    saveProg(curId, t / d * 100);
    if (document.activeElement !== $('#seek')) $('#seek').value = t / d * 1000;
    $('#time').innerText = fmt(t) + ' / ' + fmt(d);
  }
}, 500);


// ---------- সোয়াইপ: ডান পাশে ওপর-নিচ = আলো, বাঁ পাশে ওপর-নিচ = ভলিউম ----------
// (ওয়েবসাইট ফোনের আসল ব্রাইটনেস বদলাতে পারে না, তাই ভিডিওর আলো ও প্লেয়ারের ভলিউম বদলায়)
let bright = 1, vol = 100, hudTimer = null, g = null;
function hud(text) {
  const h = $('#hud'); h.innerText = text; h.classList.add('show');
  clearTimeout(hudTimer); hudTimer = setTimeout(() => h.classList.remove('show'), 900);
}
const sh = $('#shield');
sh.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { g = null; return; }
  const t = e.touches[0], r = sh.getBoundingClientRect(), rot = $('#stage').classList.contains('rot');
  g = { x: t.clientX, y: t.clientY, r, rot, on: false, b: bright, v: vol,
        lx: rot ? (t.clientY - r.top) / r.height : (t.clientX - r.left) / r.width };
}, { passive: true });
sh.addEventListener('touchmove', e => {
  if (!g) return;
  const t = e.touches[0], dxs = t.clientX - g.x, dys = t.clientY - g.y;
  const ldx = g.rot ? dys : dxs, ldy = g.rot ? -dxs : dys;   // রোটেট অবস্থাতেও সঠিক দিক
  if (!g.on) {
    if (Math.abs(ldy) > 14 && Math.abs(ldy) > Math.abs(ldx) * 1.2) g.on = true; else return;
  }
  e.preventDefault();
  swiped = true;
  const d = -ldy / (g.rot ? g.r.width : g.r.height) * 1.4;
  if (g.lx > 0.5) {
    bright = clamp(g.b + d, 0.2, 1.6);
    $('#video-box').style.setProperty('--b', bright);
    hud('🔆 আলো ' + bn(Math.round(bright * 100)) + '%');
  } else {
    vol = clamp(g.v + d * 100, 0, 100);
    if (player && player.setVolume) {
      player.setVolume(Math.round(vol));
      if (vol > 0 && player.isMuted && player.isMuted()) player.unMute();
    }
    hud((vol === 0 ? '🔇' : '🔊') + ' ভলিউম ' + bn(Math.round(vol)) + '%');
  }
}, { passive: false });
const endG = () => { g = null; setTimeout(() => { swiped = false; }, 350); };
sh.addEventListener('touchend', endG);
sh.addEventListener('touchcancel', endG);
