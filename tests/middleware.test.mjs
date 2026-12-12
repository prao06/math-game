// Checks the site password gate in middleware.js.
import assert from 'node:assert/strict';
import middleware from '../middleware.js';

const req = (auth) => new Request('https://x.test/', { headers: auth ? { authorization: auth } : {} });
const basic = (user, pass) => 'Basic ' + Buffer.from(`${user}:${pass}`, 'utf8').toString('base64');
const passes = (r) => r.headers.get('x-middleware-next') === '1';

let n = 0;
const check = (name, fn) => { fn(); n++; };

delete process.env.SITE_PASSWORD;
check('no password set → open', () => assert.ok(passes(middleware(req()))));

process.env.SITE_PASSWORD = 'pïe:3.14';
check('missing auth → 401', () => {
  const r = middleware(req());
  assert.equal(r.status, 401);
  assert.match(r.headers.get('www-authenticate'), /^Basic /);
});
check('right password, any user', () => assert.ok(passes(middleware(req(basic('anyone', 'pïe:3.14'))))));
check('empty username ok', () => assert.ok(passes(middleware(req(basic('', 'pïe:3.14'))))));
check('wrong password → 401', () => assert.equal(middleware(req(basic('a', 'pie:3.14'))).status, 401));
check('prefix of password → 401', () => assert.equal(middleware(req(basic('a', 'pïe'))).status, 401));
check('longer password → 401', () => assert.equal(middleware(req(basic('a', 'pïe:3.145'))).status, 401));
check('garbage base64 → 401', () => assert.equal(middleware(req('Basic %%%')).status, 401));
check('bearer scheme → 401', () => assert.equal(middleware(req('Bearer pïe:3.14')).status, 401));
check('lowercase scheme ok', () => assert.ok(passes(middleware(req(basic('a', 'pïe:3.14').replace('Basic', 'basic'))))));

console.log(`middleware: ${n} checks passed`);
