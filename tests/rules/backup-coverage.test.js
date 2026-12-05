// Nothing can be missed later (Stage 1 spec, section 1): every collection the Firebase rules allow must be in the
// complete data backup. A new collection added to firestore.rules without adding it to the backup makes this fail.
// Run: node tests/rules/backup-coverage.test.js
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? 'PASS' : 'FAIL') + ' – ' + n + (x ? ' → ' + x : '')); };
// collection paths in the rules, e.g. "users", "users/{}/items"
function rulePaths(text) {
  const body = text.replace(/\/\/.*$/gm, ''), out = [], stack = []; let depth = 0, m;
  const re = /match\s+(\/\S+)\s*\{|\{|\}/g;
  while ((m = re.exec(body))) {
    if (m[1]) { stack.push({ depth, segs: m[1].split('/').filter(Boolean) }); depth++;
      let all = [].concat(...stack.map(x => x.segs)); if (all[0] === 'databases') all = all.slice(3);
      if (all.length && all.length % 2 === 0) out.push(all.slice(0, -1).map(x => /^\{.*\}$/.test(x) ? '{}' : x).join('/')); }
    else if (m[0] === '{') depth++;
    else { depth--; while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop(); } }
  return [...new Set(out)];
}
function backupPaths() { const src = fs.readFileSync(path.join(ROOT, 'shared/backup-export.js'), 'utf8');
  const top = JSON.parse(src.match(/const TOP = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const per = /'users\/' \+ p\.uid \+ '\/items'/.test(src) ? ['users/{}/items'] : []; return top.concat(per); }
const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8'), rp = rulePaths(rules), bp = backupPaths();
console.log('rules:  ' + rp.join(', ')); console.log('backup: ' + bp.join(', '));
check('the rules list collections', rp.length >= 6, rp.join(', '));
const missing = rp.filter(p => !bp.includes(p));
check('every collection in firestore.rules is in the complete data backup', !missing.length, 'missing: ' + missing.join(', '));
// the check really fails when a collection is added to the rules only
const extra = rules.replace(/match \/jobs\/\{jobId\} \{/, 'match /newthings/{id} { allow read: if isAdmin(); }\n    match /jobs/{jobId} {');
const missing2 = rulePaths(extra).filter(p => !bp.includes(p));
check('a test collection added to the rules only makes the check fail', missing2.length === 1 && missing2[0] === 'newthings', missing2.join(', '));
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
