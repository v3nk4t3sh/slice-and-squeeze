// Connects phones to the game, from browser to browser.
// The free PeerJS service only introduces them to each other. After that, everything goes straight from the phone to the computer.
'use strict';

// Two small libraries, from a public library host (or a second one if that is down).
// The long codes are their fingerprints: browsers refuse a file that has been changed.
const LIBRARIES = {
  peer: ['peerjs@1.5.5/dist/peerjs.min.js', 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'],
  qr: ['qrcode-generator@1.4.4/qrcode.js', 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k'],
};
const HOSTS = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'], loading = {};
const fetchScript = (src, integrity) => new Promise((ok, no) => {
  const script = document.createElement('script');
  Object.assign(script, { integrity, crossOrigin: 'anonymous', onload: ok, onerror: () => { script.remove(); no(new Error(`${src} didn't load`)); }, src });
  document.head.append(script);
});
function load(name) {
  const [file, integrity] = LIBRARIES[name];
  loading[name] = loading[name] || fetchScript(HOSTS[0] + file, integrity).catch(() => fetchScript(HOSTS[1] + file, integrity)).catch(e => { delete loading[name]; throw e; });
  return loading[name];
}

const PREFIX = 'slice-and-squeeze-';             // many projects share PeerJS, so our codes get a name of their own
const LETTERS = 'CDFGHJKLMNPQRTVWXY34679';       // none that look alike, and no vowels, so a code never spells a word
const SILENCE = 4000;                            // after this many milliseconds without a word, the other side is gone
const QUICK = { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 };      // for the knife's position: a lost one isn't sent again, the next is already on its way

// These two servers tell each side its own address on the internet, so phone and computer can also try to reach each other across networks.
// That often fails, and there's no relay to fall back on: PeerJS's own ones are gone. On the same Wi-Fi, none of this is needed.
const ROUTES = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };

const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');
const kept = {                                   // small things to remember; some browsers refuse to store anything
  get(name, where = 'localStorage') { try { return window[where].getItem(PREFIX + name) || ''; } catch (_) { return ''; } },
  set(name, value, where = 'localStorage') { try { window[where].setItem(PREFIX + name, value); } catch (_) {} },
};

// The computer's side: a room that phones join with its code.
// on.code(code): phones can join with this code, or '' while they can't. on.phones(phones): who is here now.
// on.stuck(): a phone found this game, but the two can't reach each other. on.message(phone, words): what a phone said. phone.way: how it's used, 'swing' or 'finger', or '' while it's still asking for permission.
class Room {
  constructor(on) {
    this.on = on; this.phones = new Map(); this.count = 0; this.state = 'ready'; this.refused = 0; this.wait = 1000;
    this.code = kept.get('code', 'sessionStorage') || newCode();      // the same one after a reload, so phones find their way back
    this.again(0);
    setInterval(() => { for (const phone of [...this.phones.values()]) if (Date.now() - phone.heard > SILENCE) this.drop(phone); }, 500);
    addEventListener('online', () => this.again(0));
  }
  async open() {
    await load('peer');
    const peer = this.peer = new Peer(PREFIX + this.code, ROUTES); let taken = false;
    peer.on('open', () => { this.refused = 0; this.wait = 1000; clearTimeout(this.closing); this.closing = null; kept.set('code', this.code, 'sessionStorage'); this.on.code(this.code); });
    peer.on('connection', conn => this.welcome(conn));
    peer.on('disconnected', () => this.again(taken ? 700 : this.wait));      // phones that are already here stay connected
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { taken = true; clearTimeout(this.closing); this.closing = null; if (++this.refused > 2) this.code = newCode(); }      // this page is still closing after a reload, or its tab was copied
      if (taken || peer.destroyed) this.again(taken ? 700 : this.wait);
    });
  }
  again(wait) {                                  // back to the matching service, waiting a little longer each time
    if (this.peer && this.peer.open) return;
    if (!this.closing) this.closing = setTimeout(() => this.on.code(''), 4000);      // a short break isn't worth mentioning
    clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      this.wait = Math.min(this.wait * 2, 30000);
      if (!this.peer || this.peer.destroyed) this.open().catch(() => this.again(this.wait));
      else if (this.peer.disconnected) this.peer.reconnect();
    }, wait);
  }
  welcome(conn) {
    const id = String((conn.metadata && conn.metadata.id) || conn.peer).slice(0, 40), phone = { id, conn, way: String((conn.metadata && conn.metadata.way) || ''), heard: Date.now() };
    const hear = text => {
      if (typeof text !== 'string' || text.length > 100 || this.phones.get(id) !== phone) return;
      phone.heard = Date.now();
      const words = text.split(' ');
      if (words[0] === 'ping') conn.send(text);
      else if (words[0] === 'way') { phone.way = words[1]; this.changed(); }
      else this.on.message(phone, words);
    };
    conn.peerConnection.createDataChannel('knife', QUICK).onmessage = e => hear(e.data);
    conn.on('data', hear);
    setTimeout(() => { if (!this.phones.has(id)) this.on.stuck(); }, 6000);
    conn.on('open', () => {
      const before = this.phones.get(id);         // the same phone again, for example after it was locked
      if (!before && this.phones.size >= 8) return conn.close();
      phone.number = before ? before.number : ++this.count; phone.heard = Date.now();
      this.phones.set(id, phone); if (before) before.conn.close();
      conn.send('game ' + this.state); this.changed(phone);
    });
    conn.on('close', () => this.drop(phone));
    conn.on('error', () => this.drop(phone));
  }
  drop(phone) {
    if (this.phones.get(phone.id) === phone) { this.phones.delete(phone.id); this.changed(); }
    phone.conn.close();
  }
  changed(arrived) { this.on.phones([...this.phones.values()], arrived); }
  tell(state) { this.state = state; for (const phone of this.phones.values()) phone.conn.send('game ' + state); }      // what the game is doing
}

// The phone's side: finds the game by its code, and finds it again after a break.
// on.open(), on.lost(), on.failed(): it didn't work this time, on.missing(): nobody has that code. on.game(state): what the game is doing.
class Call {
  constructor(code, on) {
    this.code = code; this.on = on; this.isOpen = false; this.failures = 0; this.way = '';
    this.id = kept.get('phone') || newCode() + newCode(); kept.set('phone', this.id);
    this.connect();
    const back = () => { if (!document.hidden && (this.isOpen ? Date.now() - this.heard > 2500 : Date.now() - this.started > 2000)) this.connect(); };
    for (const event of ['pageshow', 'focus', 'online']) addEventListener(event, back);      // the screen was unlocked, or the app switched back
    document.addEventListener('visibilitychange', back);
  }
  async connect() {
    this.hangUp(); this.started = Date.now();
    const turn = this.turn = {}, mine = () => this.turn === turn;
    this.timer = setTimeout(() => mine() && this.again(), 12000);
    try { await load('peer'); } catch (_) { if (mine()) this.again(); return; }
    if (!mine()) return;
    const peer = this.peer = new Peer(ROUTES);
    peer.on('open', () => {
      if (!mine()) return;
      const conn = this.conn = peer.connect(PREFIX + this.code, { metadata: { id: this.id, way: this.way }, serialization: 'raw', reliable: true });
      this.knife = conn.peerConnection.createDataChannel('knife', QUICK);
      conn.on('open', () => {
        if (!mine()) return;
        clearTimeout(this.timer); this.isOpen = true; this.failures = 0; this.heard = Date.now();
        peer.disconnect();                        // the matching service has done its job
        this.pulse = setInterval(() => { if (Date.now() - this.heard > SILENCE) this.again(0); else this.send('ping'); }, 1000);
        this.on.open();
      });
      conn.on('data', text => { if (!mine()) return; this.heard = Date.now(); if (String(text).startsWith('game ')) this.on.game(text.slice(5)); });
      conn.on('close', () => mine() && this.again(300));
      conn.on('error', () => mine() && this.again());
    });
    peer.on('error', e => {
      if (!mine() || this.isOpen) return;
      if (e.type === 'peer-unavailable') this.on.missing();      // still worth trying: the game may just be reloading
      this.again();
    });
  }
  again(wait = Math.min(1500 * (this.failures + 1), 10000)) {
    const was = this.isOpen; this.hangUp(); this.failures = was ? 0 : this.failures + 1;
    if (was) this.on.lost(); else this.on.failed();
    if (!document.hidden) this.timer = setTimeout(() => this.connect(), wait);      // a hidden page waits until you come back
  }
  hangUp() {
    this.turn = null; this.isOpen = false; clearTimeout(this.timer); clearInterval(this.pulse);
    if (this.peer) this.peer.destroy(); this.peer = this.conn = this.knife = null;
  }
  setWay(way) { this.way = way; this.send('way ' + way); }
  send(text) { if (this.isOpen) this.conn.send(text); }
  sendQuick(text) { if (this.isOpen) { if (this.knife.readyState === 'open') this.knife.send(text); else this.conn.send(text); } }
}
