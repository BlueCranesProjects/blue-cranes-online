// 🔍 Find copies (rule: README "Descriptions – Find copies"): looks through the names, groups, makes and every item on the client inventories
// for things that are there twice. It only looks – every change is one tap in Admin. BC.findCopies(cfg, items) → [{ id, kind, ... }]
(() => { const K = d => BC.descKey(d);
  // one letter different at most (typing mistakes)
  const near = (a, b) => { if (a === b) return true; const x = a.length, y = b.length; if (Math.abs(x - y) > 1) return false; let i = 0; while (i < x && i < y && a[i] === b[i]) i++; let j = 0; while (j < x - i && j < y - i && a[x - 1 - j] === b[y - 1 - j]) j++; return Math.max(x, y) - i - j <= 1; };
  // the same words in another order, with or without C/W, CRANE, a plural s
  const sameKey = d => K(String(d).replace(/\bc\s*\/\s*w\b|\bwith\b|\band\b/gi, ' ')).replace(/CHAINHOIST/g, 'CHAIN HOIST').replace(/CHAINBLOCK/g, 'CHAIN BLOCK').replace(/LOADBEAM/g, 'LOAD BEAM').replace(/\bGANTRY\b(?! (CRANE|LOAD))/g, 'GANTRY CRANE').split(' ').map(w => w.length > 3 ? w.replace(/S$/, '') : w).sort().join(' ');
  const grpKey = g => K(g).split(' ').map(w => w.length > 3 ? w.replace(/S$/, '') : w).join(' ');
  BC.findCopies = (cfg0, items, names, groups) => { const cfg = BC.stdCfgFix(cfg0 || {}), L = BC.stdList(cfg), out = [], skip = new Set(cfg.notCopy || []), flagged = new Set();
    const add = o => { if (!skip.has(o.id) && !out.some(x => x.id === o.id)) out.push(o); };
    const byDesc = new Map(); items.forEach(x => { const d = String(x.it.desc || '').trim().toUpperCase().replace(/\s+/g, ' '); if (!d) return; if (!byDesc.has(d)) byDesc.set(d, []); byDesc.get(d).push(x); });
    const withKey = k => [].concat(...[...byDesc].filter(([d]) => K(d) === k).map(x => x[1])), inList = new Map(names.map(n => [n.name.toUpperCase(), n]));
    // 1. one wording under two names
    names.forEach(n => String(n.words || '').split(/[,\n]/).map(w => w.trim()).filter(Boolean).forEach(w => { const plain = w.replace(/\*/g, ' ').replace(/\s+/g, ' ').trim(), h = BC.stdHit(plain, L); if (!h || h.name === n.name || !plain) return;
      if (!inList.has(h.name)) return; const k = K(plain); flagged.add(k); const id = 'w:' + n.name + '|' + h.name, o = out.find(x => x.id === id), l = withKey(k); if (o){ o.words.push({ w, k, plain }); o.items = o.items.concat(l); } else add({ id, kind:'word', words:[{ w, k, plain }], a:n, b:inList.get(h.name), items:l }); }));
    // 2. a name that is remembered as something else (CHAIN HOIST → GANTRY, CHAIN HOIST)
    const std = new Set(BC.STD_NAMES.map(x => K(x[0])).concat(names.map(n => K(n.name))));
    Object.entries(cfg.learned || {}).forEach(([f, t]) => { if (!std.has(K(f)) || K(f) === K(t)) return; const o = BC.STD_NAMES.find(x => K(x[0]) === K(f)); if (o && ((cfg.std || {})[o[0]] || {}).name === t) return; flagged.add(K(f)); add({ id:'l:' + f, kind:'learned', from:f, to:t, items:withKey(K(f)) }); });
    // 3. two names for the same thing: the names on the list, and those the app writes itself (a crane with its hoist)
    const used = new Map(); byDesc.forEach((l, d) => { const t = BC.tidyDesc(d, '', L); if (t.known && K(t.desc) === K(d)) used.set(t.desc, l); });
    const all = [...new Set([...inList.keys(), ...used.keys()])], made = []; names.filter(n => BC.STD_HOISTED.includes(n.key)).forEach(n => ['CHAIN HOIST', 'CHAIN BLOCK', 'ROPE HOIST'].forEach(h => made.push(n.name + ', ' + h)));
    const cand = [...new Set(all.concat(made))]; const keys = new Map(cand.map(n => [n, sameKey(n)]));
    cand.forEach((a, i) => cand.slice(0, i).forEach(b => { if (!all.includes(a) && !all.includes(b)) return; const x = keys.get(a), y = keys.get(b), dig = s => s.replace(/\D/g, ''); if (!(x === y || (x.length > 7 && dig(x) === dig(y) && near(x, y)))) return;
      add({ id:'n:' + [a, b].sort().join('|'), kind:'name', a, b, na:(used.get(a) || []).length, nb:(used.get(b) || []).length }); }));
    // 4. the same item written differently
    byDesc.forEach((l, d) => { if (flagged.has(K(d)) || (L.keep && L.keep.has(BC.descKey(d)))) return; const t = BC.tidyDesc(d, '', L); if (!t.known || t.desc.toUpperCase() === d) return; add({ id:'i:' + d + '>' + t.desc, kind:'item', from:d, to:t.desc, items:l }); });
    // 5. groups: two with the same name, or a name alone in its own group while its family has another
    groups.forEach((a, i) => groups.slice(0, i).forEach(b => { if (grpKey(a.name) === grpKey(b.name)) add({ id:'g:' + [a.g, b.g].sort().join('|'), kind:'group', a, b, na:names.filter(n => String(n.group).toLowerCase() === a.g.toLowerCase()).length, nb:names.filter(n => String(n.group).toLowerCase() === b.g.toLowerCase()).length }); }));
    names.filter(n => n.own && String(n.group).toLowerCase() === n.name.toLowerCase()).forEach(n => { const fam = n.name.split(',')[0].trim(); if (!/,/.test(n.name) || out.some(x => x.kind === 'name' && (x.a === n.name.toUpperCase() || x.b === n.name.toUpperCase()))) return; const c = new Map(); names.forEach(x => { if (x !== n && x.name.split(',')[0].trim() === fam && groups.some(g => g.g.toLowerCase() === String(x.group).toLowerCase()) && x.group.toLowerCase() !== x.name.toLowerCase()) c.set(x.group, (c.get(x.group) || 0) + 1); });
      const best = [...c].sort((p, q) => q[1] - p[1])[0]; if (best) add({ id:'f:' + n.name + '>' + best[0], kind:'family', name:n, to:best[0] }); });
    // 6. makes
    const mk = new Map(); items.forEach(x => { const m = String(x.it.make || '').trim().toUpperCase().replace(/\s+/g, ' '); if (!BC.noMake(m)){ if (!mk.has(m)) mk.set(m, []); mk.get(m).push(x); } }); BC.makeList(cfg).forEach(m => { if (!mk.has(m.name)) mk.set(m.name, []); });
    const M = [...mk.keys()], n = m => mk.get(m).length, better = (a, b) => (BC.MAKES.includes(b) - BC.MAKES.includes(a)) || n(b) - n(a) || b.length - a.length, seen = new Set();
    const alias = (a, b) => (a === 'CM' && b === 'COLUMBUS MCKINNON') || BC.MAKE_FIX[a] === b, z = s => s.replace(/[^A-Z0-9]/g, '');
    const like = (a, b) => { if (alias(a, b) || alias(b, a) || z(a) === z(b)) return true; if (/\d/.test(a + b)) return false; const wa = a.split(/[^A-Z0-9]+/), wb = b.split(/[^A-Z0-9]+/); if (/\//.test(a + b)) return false;
      if (z(a).length > 4 && near(z(a), z(b))) return true; const [s, l] = a.length < b.length ? [a, b] : [b, a]; if (s.length > 4 && l.startsWith(s) && l.length - s.length <= 2) return true;
      if (l.startsWith(s + ' ')) return true; const [ws, wl] = wa.length < wb.length ? [wa, wb] : [wb, wa]; if (ws.length === 1 && wl.length > 1 && ws[0].length > 5 && wl.some(w => w.length > 5 && w !== 'PROTECT' && near(w, ws[0]))) return true;
      return wa.length === 2 && wb.length === 2 && wa[0].length > 3 && wa[0] === wb[0] && (BC.MAKES.includes(a) || BC.MAKES.includes(b)); };
    M.slice().sort(better).reverse().forEach(a => { if (seen.has(a)) return; const o = M.filter(b => b !== a && like(a, b) && better(a, b) > 0).sort(better).find(b => !skip.has('m:' + [a, b].sort().join('|'))); if (o){ seen.add(a); add({ id:'m:' + [a, o].sort().join('|'), kind:'make', a:o, b:a, na:n(o), nb:n(a), items:mk.get(a), itemsA:mk.get(o) }); } });
    return out; };
})();
