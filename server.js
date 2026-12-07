import express from 'express';
import pg from 'pg';
import crypto from 'node:crypto';

const E = process.env, TOKEN = E.BOT_TOKEN;
if (!TOKEN) { console.error('BOT_TOKEN kerak'); process.exit(1); }
const BOT = E.BOT_USERNAME, APP = E.APP_SHORT || 'app', URL_ = (E.PUBLIC_URL || '').replace(/\/$/, '');
const ADMINS = new Set((E.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean).map(Number));
const NY = new Date(E.NY_ISO || '2027-01-01T00:00:00+05:00');
const SECRET = crypto.createHash('sha256').update(TOKEN).digest('hex').slice(0, 32);

pg.types.setTypeParser(20, Number);
const db = new pg.Pool({ connectionString: E.DATABASE_URL, ssl: E.DATABASE_URL && !/localhost|railway\.internal/.test(E.DATABASE_URL) ? { rejectUnauthorized: false } : false });
const Q = (s, p) => db.query(s, p).then(r => r.rows);
const tgApi = (m, b) => fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()).then(r => { if (!r.ok) console.warn('TG xato', m, r.description); return r; }).catch(e => ({ ok: false, description: String(e) }));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const M = {
  uz: { st: '🎄 <b>Mening Archam</b>\n\nO‘z Yangi yil archangizni yarating, savollar tuzing va do‘stlaringiz sizni qanchalik bilishini tekshiring!', btn: '🎄 Archamni yaratish', my: '🎄 Sizning archalaringiz:', no: 'Sizda hali archa yo‘q. Birinchisini yarating 👇', ta: 'ta urinish', tk: '🎄 Archangiz №{no} savollarini {u} yechdi: {s}/{n} ✅', vw: 'Archamni ko‘rish' },
  ru: { st: '🎄 <b>Моя ёлка</b>\n\nСоздайте свою новогоднюю ёлку, составьте вопросы и проверьте, как хорошо вас знают друзья!', btn: '🎄 Создать ёлку', my: '🎄 Ваши ёлки:', no: 'У вас пока нет ёлки. Создайте первую 👇', ta: 'попыток', tk: '🎄 На вопросы вашей ёлки №{no} ответил(а) {u}: {s}/{n} ✅', vw: 'Смотреть мою ёлку' },
  kg: { st: '🎄 <b>Менин арчам</b>\n\nӨз Жаңы жылдык арчаңызды жасаңыз, суроолорду түзүңүз жана достор сизди канчалык билерин текшериңиз!', btn: '🎄 Арча жасоо', my: '🎄 Сиздин арчаларыңыз:', no: 'Сизде азырынча арча жок. Биринчисин жасаңыз 👇', ta: 'аракет', tk: '🎄 №{no} арчаңыздын суроолоруна {u} жооп берди: {s}/{n} ✅', vw: 'Арчамды көрүү' }
};

const DEF = [
  ['Yangi yil kechasini qayerda o‘tkazishni yoqtirasan?', ['Uyda', 'Do‘stlar bilan', 'Sayohatda', 'Restoranda']],
  ['Sevimli Yangi yil taoming qaysi?', ['Olivye', 'Palov', 'Mandarin', 'Shirinliklar']],
  ['Yangi yildagi eng katta orzuing?', ['Sayohat', 'Yangi ish', 'Sog‘liq', 'Sevgi']],
  ['Yangi yil sovg‘asiga nimani xohlaysan?', ['Telefon', 'Kiyim', 'Kitob', 'Pul']],
  ['Archani qachon bezaysan?', ['Dekabr boshida', 'Oxirgi haftada', '31-dekabrda', 'Bezamayman']],
  ['Soat 00:00 da nima qilasan?', ['Tilak tilayman', 'Qo‘shiq aytaman', 'Tabriklayman', 'Uxlab qolaman']],
  ['Sevimli qish mashg‘uloting?', ['Chana uchish', 'Qor odam yasash', 'Ko‘rpada choy ichish', 'Kino ko‘rish']],
  ['Sevimli Yangi yil filming?', ['Yolg‘iz uyda', 'Sehrli multfilm', 'Sovet komediyasi', 'Film ko‘rmayman']],
  ['Yangi yilda nimani tashlamoqchisan?', ['Yomon odatni', 'Dangasalikni', 'Telefonga qaramlikni', 'Hech narsani']],
  ['Yangi yilda birinchi kimni tabriklaysan?', ['Oilamni', 'Do‘stlarimni', 'Sevgan insonimni', 'Hammani']]];
const RES = [
  ['Yangi yil kechasi eng ko‘p nima qilasan?', ['Ovqat yeyman', 'Televizor ko‘raman', 'Telefonda o‘ynayman', 'Raqsga tushaman']],
  ['Qaysi sovg‘ani berishni yoqtirasan?', ['Shirinlik', 'Kiyim', 'Esdalik buyum', 'Pul']],
  ['Qor yog‘sa birinchi nima qilasan?', ['Qor o‘ynayman', 'Uyda qolaman', 'Rasmga olaman', 'Sayrga chiqaman']],
  ['Yangi yil kuni nechada turasan?', ['Ertalab erta', 'Tushga yaqin', 'Kechqurun', 'Ikkinchi kuni']],
  ['Yangi yilga qaysi qo‘shiq mos?', ['Sokin qo‘shiq', 'O‘zbekcha pop', 'Xorijiy qo‘shiq', 'Qo‘shiqsiz']],
  ['Yangi yilda nimani eng ko‘p kutasan?', ['Dam olish', 'Sovg‘alar', 'Yig‘ilish', 'Yangi boshlanish']],
  ['Archa tagidan nima topging kelardi?', ['Sovg‘a', 'Pul', 'Maktub', 'Hech narsa']],
  ['Yangi yil arafasida kayfiyating?', ['Xursand', 'Hayajonli', 'Xotirjam', 'Charchagan']]];

async function init() {
  await Q(`create table if not exists users(id bigint primary key, name text, username text, lang text, gs boolean default false, ge boolean default false, created timestamptz default now());
create table if not exists trees(no bigint generated always as identity (start with 10001) primary key, owner bigint not null, name text, k smallint, q jsonb, created timestamptz default now());
create index if not exists trees_owner on trees(owner);
create table if not exists attempts(no bigint, uid bigint, i int, j int, ok boolean, primary key(no,uid,i));
create table if not exists takes(no bigint, uid bigint, name text, s int, n int, created timestamptz default now(), primary key(no,uid));
create table if not exists wishes(no bigint, uid bigint, txt text, created timestamptz default now(), primary key(no,uid));
create table if not exists channels(id serial primary key, kind text, name text, url text);
create table if not exists questions(id serial primary key, pos int, reserve boolean default false, t text, o jsonb);`);
  const [{ c }] = await Q('select count(*)::int c from questions');
  if (!c) { let p = 0; for (const [rs, arr] of [[false, DEF], [true, RES]]) for (const [t, o] of arr) await Q('insert into questions(pos,reserve,t,o) values($1,$2,$3,$4)', [p++, rs, t, JSON.stringify(o)]); }
}

/* ---------- Telegram initData tekshiruvi ---------- */
async function auth(req, res, next) {
  try {
    let u;
    if (E.DEV === '1' && req.get('x-dev-user')) u = { id: +req.get('x-dev-user'), first_name: 'Dev' };
    else {
      const p = new URLSearchParams(req.get('x-init-data') || ''), h = p.get('hash'); p.delete('hash');
      if (!h) return res.status(401).json({ error: 'auth' });
      const s = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
      const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
      const c = crypto.createHmac('sha256', key).update(s).digest('hex');
      if (c.length !== h.length || !crypto.timingSafeEqual(Buffer.from(c), Buffer.from(h))) return res.status(401).json({ error: 'auth' });
      if (Date.now() / 1000 - +p.get('auth_date') > 3 * 86400) return res.status(401).json({ error: 'expired' });
      u = JSON.parse(p.get('user'));
    }
    await Q('insert into users(id,username) values($1,$2) on conflict(id) do update set username=excluded.username', [u.id, u.username || null]);
    req.u = u; next();
  } catch (e) { res.status(401).json({ error: 'auth' }); }
}
const h = f => (req, res) => f(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'server' }); });
const adm = (req, res, next) => ADMINS.has(req.u.id) ? next() : res.status(403).json({ error: 'forbidden' });

const chatOf = u => { const m = /^https?:\/\/t\.me\/([A-Za-z][A-Za-z0-9_]{3,})\/?$/.exec(u); return m ? '@' + m[1] : null; };
async function isMember(chat, uid) {
  const r = await tgApi('getChatMember', { chat_id: chat, user_id: uid });
  if (!r.ok) { console.warn('getChatMember', chat, r.description, '— bot kanalda admin bo‘lishi kerak'); return true; }
  const s = r.result.status;
  return ['creator', 'administrator', 'member'].includes(s) || (s === 'restricted' && r.result.is_member);
}

const app = express();
app.set('trust proxy', 1);
app.post('/bot/' + SECRET, express.json(), (req, res) => {
  res.sendStatus(200);
  if (req.get('x-telegram-bot-api-secret-token') !== SECRET) return;
  onUpdate(req.body).catch(console.error);
});
const r = express.Router();
app.use('/api', express.json({ limit: '200kb' }), auth, r);

r.get('/boot', h(async (req, res) => {
  const u = req.u;
  const [me] = await Q('select name,lang,gs,ge from users where id=$1', [u.id]);
  const [{ c: total }] = await Q('select count(*)::int c from trees');
  const byK = [0, 0, 0]; (await Q('select k,count(*)::int c from trees group by k')).forEach(x => byK[x.k] = x.c);
  const mine = (await Q('select no from trees where owner=$1 order by no desc', [u.id])).map(x => x.no);
  const chs = await Q('select kind,name n,url u from channels order by id');
  res.json({
    lang: me.lang || '', name: me.name || '', gs: me.gs, ge: me.ge, total, byK, mine,
    ch: { start: chs.filter(c => c.kind === 'start'), end: chs.filter(c => c.kind === 'end') },
    qs: await Q('select t,o from questions where not reserve order by pos,id'),
    reserve: await Q('select t,o from questions where reserve order by pos,id'),
    admin: ADMINS.has(u.id), bot: BOT, app: APP
  });
}));
r.post('/lang', h(async (req, res) => { if (!['uz', 'ru', 'kg'].includes(req.body.lang)) return res.sendStatus(400); await Q('update users set lang=$2 where id=$1', [req.u.id, req.body.lang]); res.json({ ok: 1 }); }));
r.post('/name', h(async (req, res) => { const n = String(req.body.name || '').trim().slice(0, 20); if (!n) return res.sendStatus(400); await Q('update users set name=$2 where id=$1', [req.u.id, n]); res.json({ ok: 1 }); }));

r.post('/gate', h(async (req, res) => {
  const kind = req.body.kind === 'end' ? 'end' : 'start', miss = [];
  for (const c of await Q('select name,url from channels where kind=$1', [kind])) {
    const chat = chatOf(c.url);
    if (chat && !(await isMember(chat, req.u.id))) miss.push(c.name);   // Instagram va boshqa havolalarni tekshirib bo‘lmaydi
  }
  if (miss.length) return res.json({ ok: false, miss });
  await Q(`update users set ${kind === 'end' ? 'ge' : 'gs'}=true where id=$1`, [req.u.id]);
  res.json({ ok: true });
}));

r.post('/tree', h(async (req, res) => {
  const { k, q } = req.body, [me] = await Q('select name from users where id=$1', [req.u.id]);
  if (![0, 1, 2].includes(k) || !Array.isArray(q) || q.length < 3 || q.length > 30 || !me.name) return res.sendStatus(400);
  const [{ c }] = await Q('select count(*)::int c from trees where owner=$1', [req.u.id]);
  if (c >= 10) return res.status(429).json({ error: 'limit' });
  const clean = [];
  for (const x of q) {
    const t = String(x.t || '').trim().slice(0, 200), o = (Array.isArray(x.o) ? x.o : []).map(s => String(s).trim().slice(0, 80));
    if (!t || o.length < 2 || o.length > 6 || o.some(s => !s) || !Number.isInteger(x.c) || x.c < 0 || x.c >= o.length) return res.sendStatus(400);
    clean.push({ t, o, c: x.c });
  }
  const [t] = await Q('insert into trees(owner,name,k,q) values($1,$2,$3,$4) returning no', [req.u.id, me.name, k, JSON.stringify(clean)]);
  res.json({ no: t.no });
}));

async function getTree(no) { if (!/^\d{1,12}$/.test(String(no))) return null; return (await Q('select * from trees where no=$1', [no]))[0]; }

r.get('/tree/:no', h(async (req, res) => {
  const t = await getTree(req.params.no); if (!t) return res.sendStatus(404);
  const [a] = await Q('select count(*)::int n, coalesce(sum(ok::int),0)::int s from attempts where no=$1 and uid=$2', [t.no, req.u.id]);
  const done = (await Q('select 1 from takes where no=$1 and uid=$2', [t.no, req.u.id])).length > 0;
  res.json({ no: t.no, name: t.name, k: t.k, owner: t.owner === req.u.id, done, next: a.n, s: a.s, q: t.q.map(({ t, o }) => ({ t, o })) });
}));

r.post('/answer', h(async (req, res) => {
  const t = await getTree(req.body.no); if (!t) return res.sendStatus(404);
  const { i, j } = req.body, [a] = await Q('select count(*)::int n from attempts where no=$1 and uid=$2', [t.no, req.u.id]);
  if (t.owner === req.u.id || !Number.isInteger(i) || !Number.isInteger(j) || i !== a.n || i >= t.q.length || j < 0 || j >= t.q[i].o.length) return res.status(409).json({ error: 'order', next: a.n });
  const ok = j === t.q[i].c;
  await Q('insert into attempts(no,uid,i,j,ok) values($1,$2,$3,$4,$5)', [t.no, req.u.id, i, j, ok]);
  res.json({ ok, c: t.q[i].c });
}));

r.post('/take', h(async (req, res) => {
  const t = await getTree(req.body.no); if (!t || t.owner === req.u.id) return res.sendStatus(404);
  const [a] = await Q('select count(*)::int n, coalesce(sum(ok::int),0)::int s from attempts where no=$1 and uid=$2', [t.no, req.u.id]);
  if (a.n !== t.q.length) return res.status(409).json({ error: 'incomplete' });
  const [me] = await Q('select name,username from users where id=$1', [req.u.id]);
  const ins = await Q('insert into takes(no,uid,name,s,n) values($1,$2,$3,$4,$5) on conflict do nothing returning no', [t.no, req.u.id, me.name || req.u.first_name || '—', a.s, a.n]);
  if (!ins.length) return res.status(409).json({ error: 'done' });
  notify(t, req.u.id, me.name || req.u.first_name, me.username, a.s, a.n).catch(console.error);
  res.json({ s: a.s, n: a.n });
}));

async function notify(t, uid, name, username, s, n) {
  const [o] = await Q('select lang from users where id=$1', [t.owner]), m = M[o?.lang] || M.uz;
  const href = username ? `https://t.me/${username}` : `tg://user?id=${uid}`;
  await tgApi('sendMessage', {
    chat_id: t.owner, parse_mode: 'HTML', disable_web_page_preview: true,
    text: m.tk.replace('{no}', t.no).replace('{u}', `<a href="${href}">${esc(name)}</a>`).replace('{s}', s).replace('{n}', n),
    reply_markup: { inline_keyboard: [[{ text: m.vw, url: `https://t.me/${BOT}/${APP}?startapp=${t.no}` }]] }
  });
}

// Tilak: faqat do‘stning testini yechgan kishi yoza oladi. Egasiga xabar BORMAYDI.
r.post('/wish', h(async (req, res) => {
  const t = await getTree(req.body.no), txt = String(req.body.txt || '').trim().slice(0, 200);
  if (!t || !txt) return res.sendStatus(400);
  if (!(await Q('select 1 from takes where no=$1 and uid=$2', [t.no, req.u.id])).length) return res.sendStatus(403);
  const ins = await Q('insert into wishes(no,uid,txt) values($1,$2,$3) on conflict do nothing returning no', [t.no, req.u.id, txt]);
  ins.length ? res.json({ ok: 1 }) : res.status(409).json({ error: 'dup' });
}));

r.get('/dash/:no', h(async (req, res) => {
  const t = await getTree(req.params.no); if (!t) return res.sendStatus(404);
  if (t.owner !== req.u.id) return res.sendStatus(403);
  const takers = await Q('select name,s,n from takes where no=$1 order by created', [t.no]);
  const [{ c: wc }] = await Q('select count(*)::int c from wishes where no=$1', [t.no]);
  const left = NY - Date.now();
  const wishes = left <= 0 ? (await Q('select txt from wishes where no=$1 order by random()', [t.no])).map(x => x.txt) : null; // yuboruvchi hech qachon ko‘rsatilmaydi
  res.json({ name: t.name, k: t.k, takers, wc, left, wishes });
}));

r.get('/top', h(async (req, res) => res.json(await Q('select t.no,t.name,count(k.uid)::int c from trees t left join takes k on k.no=t.no group by t.no order by c desc,t.no limit 100'))));

/* ---------- Admin ---------- */
r.get('/admin', adm, h(async (req, res) => {
  const chs = await Q('select kind,name n,url u from channels order by id');
  const [s] = await Q('select (select count(*)::int from users) users,(select count(*)::int from trees) trees,(select count(*)::int from takes) takes,(select count(*)::int from wishes) wishes,(select coalesce(round(avg(s),1),0)::float from takes) avg');
  res.json({
    ch: { start: chs.filter(c => c.kind === 'start').map(({ n, u }) => ({ n, u })), end: chs.filter(c => c.kind === 'end').map(({ n, u }) => ({ n, u })) },
    qs: await Q('select t,o from questions where not reserve order by pos,id'), reserve: await Q('select t,o from questions where reserve order by pos,id'), stats: s
  });
}));
r.post('/admin/save', adm, h(async (req, res) => {
  const b = req.body, c = await db.connect();
  try {
    await c.query('begin'); await c.query('delete from channels');
    for (const k of ['start', 'end']) for (const x of (b.ch?.[k] || [])) {
      if (!/^https?:\/\//.test(x.u)) throw new Error('url');
      await c.query('insert into channels(kind,name,url) values($1,$2,$3)', [k, String(x.n).slice(0, 60), String(x.u).slice(0, 200)]);
    }
    await c.query('delete from questions'); let p = 0;
    for (const [rs, arr] of [[false, b.qs], [true, b.reserve]]) for (const x of (arr || []))
      await c.query('insert into questions(pos,reserve,t,o) values($1,$2,$3,$4)', [p++, rs, String(x.t).slice(0, 200), JSON.stringify((x.o || []).slice(0, 6).map(s => String(s).slice(0, 80)))]);
    await c.query('commit'); res.json({ ok: 1 });
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}));

/* ---------- Bot: /start va /archam ---------- */
async function onUpdate(u) {
  const m = u.message; if (!m?.text) return;
  const id = m.from.id, cmd = m.text.split(/[\s@]/)[0];
  const [row] = await Q('select lang from users where id=$1', [id]);
  const x = M[row?.lang] || M.uz, web = [[{ text: x.btn, web_app: { url: URL_ } }]];
  if (cmd === '/start') return tgApi('sendMessage', { chat_id: id, parse_mode: 'HTML', text: x.st, reply_markup: { inline_keyboard: web } });
  if (cmd === '/archam') {
    const rows = await Q('select t.no,(select count(*)::int from takes k where k.no=t.no) c from trees t where owner=$1 order by no desc limit 30', [id]);
    if (!rows.length) return tgApi('sendMessage', { chat_id: id, text: x.no, reply_markup: { inline_keyboard: web } });
    return tgApi('sendMessage', { chat_id: id, text: x.my, reply_markup: { inline_keyboard: rows.map(t => [{ text: `🎄 №${t.no} · ${t.c} ${x.ta}`, url: `https://t.me/${BOT}/${APP}?startapp=${t.no}` }]) } });
  }
}

app.use(express.static(new URL('./public', import.meta.url).pathname));
await init();
app.listen(E.PORT || 3000, async () => {
  console.log('Server ishga tushdi');
  if (!URL_ || !BOT) return console.warn('PUBLIC_URL va BOT_USERNAME o‘rnatilmagan — bot sozlanmadi');
  const w = await tgApi('setWebhook', { url: `${URL_}/bot/${SECRET}`, secret_token: SECRET, allowed_updates: ['message'] });
console.log('webhook', w.ok, w.description || '');
  await tgApi('setMyCommands', { commands: [{ command: 'start', description: 'Boshlash' }, { command: 'archam', description: 'Mening archalarim' }] });
  await tgApi('setChatMenuButton', { menu_button: { type: 'web_app', text: '🎄 Archam', web_app: { url: URL_ } } });
});
