// Datenschicht: Firebase (gemeinsam für alle) oder Demo (nur dieses Gerät).
// Beide Varianten haben dieselben Funktionen, der Rest der App weiß nicht, wo die Daten liegen.
(() => {
'use strict';
const CFG = window.NW_CONFIG || {};
const clone = (o) => JSON.parse(JSON.stringify(o ?? {}));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function demoStore() {
  const KEY = 'naschenweng_demo_';
  const mem = {};
  const subs = [];
  const get = (c) => {
    if (!mem[c]) { try { mem[c] = JSON.parse(localStorage.getItem(KEY + c) || '{}'); } catch (e) { mem[c] = {}; } }
    return mem[c];
  };
  const save = (c) => {
    try { localStorage.setItem(KEY + c, JSON.stringify(mem[c])); }
    catch (e) { alert('Der Speicher auf diesem Gerät ist voll. Bitte einige Fotos löschen.'); }
  };
  const emit = (c) => subs.filter((s) => s.c === c).forEach((s) => s.fire());
  return {
    mode: 'demo',
    onUser(cb) { setTimeout(() => cb({ email: 'demo' }), 0); },
    async login() {},
    async logout() { alert('Im Demo-Modus gibt es keine Anmeldung.'); },
    subscribe(c, cb, where) {
      const s = { c, fire: () => {
        const all = Object.entries(get(c)).map(([id, d]) => ({ id, ...d }));
        cb(where ? all.filter((x) => x[where[0]] === where[1]) : all);
      } };
      subs.push(s); s.fire();
      return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); };
    },
    add(c, data) { const id = uid(); get(c)[id] = clone(data); save(c); emit(c); return id; },
    set(c, id, data) { get(c)[id] = clone(data); save(c); emit(c); },
    update(c, id, patch) { const d = get(c); d[id] = { ...(d[id] || {}), ...clone(patch) }; save(c); emit(c); },
    remove(c, id) { delete get(c)[id]; save(c); emit(c); }
  };
}

function firebaseStore() {
  firebase.initializeApp(CFG.firebase);
  const auth = firebase.auth();
  const db = firebase.firestore();
  // Offline-Speicher: In der Werkstatt ohne Empfang wird trotzdem gespeichert und später abgeglichen.
  db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const fail = (e) => alert('Speichern fehlgeschlagen: ' + e.message);
  return {
    mode: 'firebase',
    onUser: (cb) => auth.onAuthStateChanged(cb),
    login: (mail, pw) => auth.signInWithEmailAndPassword(mail, pw),
    logout: () => auth.signOut(),
    subscribe(c, cb, where) {
      let q = db.collection(c);
      if (where) q = q.where(where[0], '==', where[1]);
      return q.onSnapshot((snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (e) => alert('Datenbankfehler: ' + e.message));
    },
    add(c, data) { const ref = db.collection(c).doc(); ref.set(clone(data)).catch(fail); return ref.id; },
    set(c, id, data) { db.collection(c).doc(id).set(clone(data)).catch(fail); },
    update(c, id, patch) { db.collection(c).doc(id).set(clone(patch), { merge: true }).catch(fail); },
    remove(c, id) { db.collection(c).doc(id).delete().catch(fail); }
  };
}

window.Store = (CFG.firebase && window.firebase) ? firebaseStore() : demoStore();
})();
