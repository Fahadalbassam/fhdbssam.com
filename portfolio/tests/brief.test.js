// The form's server: nothing is really sent here, Cloudflare and Resend are played by stand-ins.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import worker, { emails, read } from '../server/worker.js'

const good = { kind: 'store', language: ['ar', 'other'], other: 'French', note: 'A shop for my roses', budget: '2,000 riyals', time: 'date', date: '2027-02-01', who: 'Sara', email: 'sara@example.com', name: 'Rose', lang: 'en', from: 'first-line', token: 'x' }
let kept
const env = { INBOX: { add: async b => { kept.push(b); return 'abc123' } }, TURNSTILE_SECRET: 's', RESEND_API_KEY: 'k', ASSETS: { fetch: () => new Response('file') } }
let calls, check, mail
globalThis.fetch = async (url, o) => { calls.push([String(url), o]); return String(url).includes('siteverify') ? Response.json(check) : new Response('{}', { status: mail }) }
beforeEach(() => { kept = []; calls = []; mail = 200; check = { success: true, action: 'brief', hostname: 'fhdbssam.com' } })
const post = (body, headers = {}, e = env) => worker.fetch(new Request('https://fhdbssam.com/api/brief', { method: 'POST', headers: { Origin: 'https://fhdbssam.com', 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), e)

test('a brief goes to me and a copy goes to the sender, in one call', async () => {
  const r = await post({ ...good, total: 1 }); assert.equal(r.status, 200); assert.equal(calls.length, 2)
  const [mine, theirs] = JSON.parse(calls[1][1].body)
  assert.deepEqual([mine.to, mine.reply_to, theirs.to, theirs.reply_to], [['fhdbssam@gmail.com'], 'sara@example.com', ['sara@example.com'], 'fhdbssam@gmail.com'])
  for (const m of [mine, theirs]) { assert.match(m.from, /<hello@fhdbssam\.com>$/); for (const part of [m.text, m.html]) for (const said of [/A shop for my roses/, /2,000 riyals/, /1 February 2027/, /An online store/, /Arabic, French/]) assert.match(part, said) }
  assert.match(theirs.text, /usually reply within a day/); assert.doesNotMatch(theirs.text, /Hi Fahad/)
})
test('both emails follow the language of the page', () => {
  const [mine, theirs] = emails(read({ ...good, who: 'سارة', lang: 'ar' })); assert.equal(mine.subject, 'ملخص موقع جديد: سارة، متجر إلكتروني، 2,000 riyals')
  for (const m of [mine, theirs]) { assert.match(m.html, /dir="rtl"/); assert.match(m.text, /الموعد: 1 فبراير 2027/) }
  assert.equal(theirs.subject, 'وصلني ملخص موقعك')
})
test('only what is needed has to be filled in', () => {
  const { s, error } = read({ note: 'A page', who: 'Sara', email: 'sara@example.com' }); assert.equal(error, undefined)
  assert.match(emails({ s, lang: 'en', from: '' })[0].text, /Budget: Not given/); assert.doesNotMatch(emails({ s, lang: 'en', from: '' })[0].text, /Needed|Language/)
})
test('text cannot become code, and links are not passed on to a stranger', () => {
  const [mine, theirs] = emails(read({ ...good, name: '<b>x</b>', budget: 'evil.com', note: 'like evil.com but red' }))
  assert.doesNotMatch(mine.html + theirs.html, /<b>x/); assert.match(mine.text, /evil\.com/); assert.doesNotMatch(theirs.text + theirs.html, /evil\.com/); assert.match(theirs.text, /like \[…\] but red/)
})
test('wrong answers are refused before anything is asked of anyone', async () => {
  for (const [bad, error] of [[{ who: '' }, 'who'], [{ who: 'a.com' }, 'who'], [{ who: 'x'.repeat(81) }, 'brief'], [{ email: 'no' }, 'email'], [{ email: 'a@b.co, c@d.co' }, 'email'], [{ email: 'a@b.co\nBcc: c@d.co' }, 'email'], [{ email: 5 }, 'brief'], [{ kind: 'free' }, 'brief'], [{ language: 'ar' }, 'brief'], [{ language: ['fr'] }, 'brief'], [{ language: [['ar']] }, 'brief'], [{ other: 'x'.repeat(61) }, 'brief'], [{ other: '1\n2' }, 'brief'], [{ time: 'now' }, 'brief'], [{ date: '2027-02-31' }, 'brief'], [{ date: 'soon' }, 'brief'], [{ date: 5 }, 'brief'], [{ date: undefined }, 'brief'], [{ budget: 'x'.repeat(61) }, 'brief'], [{ budget: '1\n2' }, 'brief'], [{ note: 'x'.repeat(1501) }, 'brief'], [{ note: ' ' }, 'note']]) {
    const r = await post({ ...good, ...bad }); assert.equal(r.status, 400, JSON.stringify(bad)); assert.equal((await r.json()).error, error, JSON.stringify(bad))
  }
  for (const body of ['', 'null', '[]', '{', '7']) assert.equal((await post(body)).status, 400, body)
  assert.equal((await post(' '.repeat(20_001))).status, 413); assert.equal(calls.length, 0)
})
test('only this site, and only a checked person, can send', async () => {
  assert.equal((await post(good, { Origin: 'https://evil.com' })).status, 403); assert.equal((await post(good, { 'Content-Type': 'text/plain' })).status, 403); assert.equal((await post({ ...good, token: '' })).status, 403); assert.equal(calls.length, 0)
  for (const no of [{ success: false }, { action: 'other' }, { hostname: 'localhost' }]) { check = { success: true, action: 'brief', hostname: 'fhdbssam.com', ...no }; calls = []; assert.equal((await post(good)).status, 403); assert.equal(calls.length, 1) }
})
test('a failure says so, and never leaks why', async () => {
  mail = 422; const r = await post(good); assert.equal(r.status, 502); assert.deepEqual(await r.json(), { error: 'send' })
  assert.equal((await post(good, {}, { ...env, RESEND_API_KEY: undefined })).status, 503)
})
test('everything else is a file', async () => {
  assert.equal(await (await worker.fetch(new Request('https://fhdbssam.com/'), env)).text(), 'file')
  assert.equal((await worker.fetch(new Request('https://fhdbssam.com/api/brief'), env)).status, 405)
})
test('a brief is kept for the invoice page as a quote request, in both languages, with no price', async () => {
  assert.equal((await post({ ...good, total: 1 })).status, 200); const [b] = kept, [mine, theirs] = JSON.parse(calls[1][1].body)
  assert.deepEqual([b.who, b.email, b.total, b.quote, b.title, b.note], ['Sara', 'sara@example.com', 0, true, 'An online store', 'A shop for my roses'])
  assert.deepEqual(b.items, [{ name: ['متجر إلكتروني', 'An online store'], note: ['', ''], price: 0 }])
  assert.deepEqual(b.facts.filter(([n]) => ['Budget', 'Needed'].includes(n)), [['Budget', '2,000 riyals'], ['Needed', '1 February 2027']])
  assert.match(mine.text + mine.html, /invoices\.fhdbssam\.com\/#request-abc123/); assert.doesNotMatch(theirs.text + theirs.html, /invoices\./)
})
test('if the invoice page cannot be reached, the emails still go and mine says so', async () => {
  for (const INBOX of [undefined, { add: async () => { throw new Error('down') } }]) { calls = []; assert.equal((await post(good, {}, { ...env, INBOX })).status, 200); const [mine, theirs] = JSON.parse(calls[1][1].body); assert.match(mine.text, /not on your invoice page/); assert.doesNotMatch(theirs.text, /invoice page/) }
})
test('a refused brief is not kept', async () => { check = { success: false }; await post(good); await post({ ...good, who: '' }); assert.equal(kept.length, 0) })
