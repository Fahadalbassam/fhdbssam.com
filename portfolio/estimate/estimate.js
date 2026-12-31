// The website form. It writes a brief from the answers and sends it when asked. Nothing is saved.
import { html, render } from '../html.js'
import { t, rtl, onLanguage, languageButton, inThisLanguage } from '../i18n.js'
import { PHONE } from '../addresses.js'
import { SAMPLES, wording } from './brief.js'
import { KINDS, LANGUAGES, TIMES, LONGEST, ALWAYS_NOT, GOOD_TO_KNOW, empty } from './rules.js'

const $ = id => document.getElementById(id), form = $('form'), brief = $('brief')
const from = new URLSearchParams(location.search).get('from'), sample = Object.hasOwn(SAMPLES, from ?? '') ? SAMPLES[from] : ''
let s = empty

const words = { ar: wording('ar'), en: wording('en') }, say = () => words[rtl() ? 'ar' : 'en']
// one answer, or several when the answer is a list
const chips = (name, title, list) => html`<fieldset><legend>${t(title)}</legend><div class="chips">${list.map(([id, label]) => html`<label class="chip"><input type="${Array.isArray(s[name]) ? 'checkbox' : 'radio'}" name="${name}" value="${id}" ${[s[name]].flat().includes(id) ? html`checked` : ''}><span>${id === 'other' && html`<i aria-hidden="true">+</i>`}${t(label)}</span></label>`)}</div></fieldset>`
const label = (title, optional) => html`<b>${t(title)}${optional && html` <small>${t('optional')}</small>`}</b>`

const message = () => say().message(s, { from })
const wa = () => `https://wa.me/${PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(message())}`
function drawBrief() {
  const known = say().facts({ ...s, budget: s.budget.trim() }, from).filter(([name]) => name !== 'Budget' || s.budget.trim()), note = s.note.trim()
  render(brief.querySelector('.sum'), known.length || note ? html`${note && html`<p class="wrote" dir="auto">${note}</p>`}${known.length > 0 && html`<dl>${known.map(([name, value]) => html`<div><dt>${t(name)}</dt><dd><bdi>${value}</bdi></dd></div>`)}</dl>`}` : html`<p class="soft">${t('What you write shows up here.')}</p>`)
  $('date').hidden = s.time !== 'date'; $('other').hidden = !s.language.includes('other')
  brief.querySelector('[data-wa]').href = wa(); if (sent && message() !== sent) tell('') // after a change it can be sent again
}

// Sending: the visitor's own fields are checked here, then Cloudflare checks it is a person, then the server emails the brief.
const KEY = '0x4AAAAAAHCV_m_MwKP8KhYJ' // public by design; its secret half is on the server
const WRONG = { who: 'Write your name, without links.', email: 'Write an email address I can reply to.', note: 'Tell me what you need.', check: 'I could not check that you are a person. Try again, or send it by WhatsApp.', send: 'It was not sent. Try again, or send it by WhatsApp.' }
let sent = '', busy = false, said = '', failed = '' // said and failed are kept in English, so they follow the page's language
function tell(text, field = '') {
  said = text; failed = field; if (text !== 'Sent') sent = ''
  const button = brief.querySelector('[data-send]'); button.disabled = busy || !!sent; button.textContent = t(busy ? 'Sending…' : sent ? 'Sent' : 'Send my brief')
  brief.querySelector('.said').textContent = sent ? `${t('Thanks for your brief. I usually reply within a day.')} ${t('A copy is on its way to your email.')}` : t(text)
  for (const input of form.querySelectorAll('.field :is(input, textarea)')) {
    const wrong = input.name === field; input.toggleAttribute('aria-invalid', wrong); input.parentElement.querySelector('.wrong')?.remove()
    if (wrong) { const p = document.createElement('span'); p.className = 'wrong'; p.id = 'wrong'; p.textContent = t(text); input.after(p); input.setAttribute('aria-describedby', 'wrong') } else input.removeAttribute('aria-describedby')
  }
}
let script // loaded once someone starts on the form, so a person only reading never asks for it
const guard = () => script ??= new Promise((ready, no) => { const el = document.createElement('script'); el.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; el.onload = () => ready(window.turnstile); el.onerror = () => { script = undefined; el.remove(); no(new Error('check')) }; document.head.append(el) })
// a token works once, so each try makes its own check and removes it after
async function person() {
  const turnstile = await guard(), box = brief.querySelector('.check'); let id
  try { return await new Promise((ok, no) => { const stop = () => no(new Error('check')); id = turnstile.render(box, { sitekey: KEY, action: 'brief', appearance: 'interaction-only', language: rtl() ? 'ar' : 'en', callback: ok, 'error-callback': stop, 'expired-callback': stop, 'timeout-callback': stop, 'unsupported-callback': stop }) }) } finally { if (id) turnstile.remove(id) }
}
async function send() {
  if (busy || sent) return
  const field = name => form.elements[name], wrong = !s.note.trim() ? 'note' : !s.who.trim() ? 'who' : !s.email.trim() || !field('email').checkValidity() ? 'email' : ''
  if (wrong) { tell(WRONG[wrong], wrong); field(wrong).focus(); return }
  const text = message(), body = { ...s, lang: rtl() ? 'ar' : 'en', from }
  busy = true; tell('')
  try {
    const token = await person(), r = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, token }) })
    const answer = await r.json(); busy = false
    if (r.ok && answer.sent) { sent = text; tell('Sent') } else { const at = ['who', 'email', 'note'].includes(answer.error) ? answer.error : ''; tell(WRONG[answer.error] ?? WRONG.send, at); if (at) field(at).focus() }
  } catch (e) { busy = false; tell(WRONG[e.message] ?? WRONG.send) }
}

function draw() {
  document.title = `${t('Request a website')} | ${t('Fahad Al-Bassam')}`
  const home = inThisLanguage('/'), back = sample ? [t(sample), `${home}#files/designs/${from}`] : [t('Freelancing'), `${home}#about/freelancing`]
  $('crumbs').setAttribute('aria-label', t('Fahad Al-Bassam'))
  render($('crumbs'), html`<ol><li><a class="me" href="${home}">${t('Fahad Al-Bassam')}</a></li><li><a class="back" href="${back[1]}">${back[0]}</a></li><li aria-current="page">${t('Request a website')}</li></ol>`)
  render(form, html`<h1>${t('What does your website need?')}</h1><p class="lead">${t('Tell me what you want and what you can spend. I will look at it myself and email you a price.')}</p>
    ${chips('kind', 'What are we making?', KINDS)}
    <fieldset><legend>${t('Tell me about it')}</legend>
      <label class="field">${label('What do you need?')}<textarea name="note" rows="5" maxlength="${LONGEST.note}" required placeholder="${t('What you do, the pages or features you want, and any site you like')}">${s.note}</textarea></label></fieldset>
    ${chips('language', 'Which languages?', LANGUAGES)}
    <label class="field" id="other" hidden>${label('Which other language?')}<input name="other" maxlength="${LONGEST.other}" autocomplete="off" placeholder="${t('For example, French')}" value="${s.other}"></label>
    <fieldset><legend>${t('Your budget')}</legend>
      <label class="field"><small>${t('A rough number is enough. If you are not sure, leave it empty.')}</small><input name="budget" maxlength="${LONGEST.budget}" autocomplete="off" aria-label="${t('Your budget')}" placeholder="${t('For example, 1,000 riyals / $250')}" value="${s.budget}"></label></fieldset>
    ${chips('time', 'When do you need it?', TIMES)}
    <label class="field" id="date" hidden>${label('The date')}<input name="date" type="date" min="${new Date().toLocaleDateString('en-CA')}" value="${s.date}"></label>
    <fieldset><legend>${t('About you')}</legend>
      <label class="field">${label('Your name')}<input name="who" maxlength="${LONGEST.who}" autocomplete="name" required value="${s.who}"></label>
      <label class="field">${label('Your email')}<input name="email" type="email" dir="ltr" maxlength="${LONGEST.email}" autocomplete="email" required value="${s.email}"></label>
      <label class="field">${label('Business name', true)}<input name="name" maxlength="${LONGEST.name}" autocomplete="organization" value="${s.name}"></label></fieldset>`)
  render(brief, html`<h2>${t('Your brief')}</h2><div class="sum"></div>
    <div class="send"><p>${t('I will look at it myself and email you a price. You pay nothing until you agree.')}</p><div class="check"></div><button type="button" class="main" data-send></button><p class="said" role="status"></p><div><a class="see" data-wa target="_blank" rel="noopener">${t('Send by WhatsApp')}</a><button type="button" class="see" data-copy>${t('Copy brief')}</button></div>
    <p class="soft">${t('Your brief comes to me, and you get a copy by email.')}</p></div>
    <details class="note"><summary>${t('Good to know')}</summary><h3>${t('Not included')}</h3><ul>${ALWAYS_NOT.map(i => html`<li>${t(i)}</li>`)}</ul><h3>${t('How we work')}</h3><ul>${GOOD_TO_KNOW.map(i => html`<li>${t(i)}</li>`)}</ul></details>`)
  if (sent) sent = message(); drawBrief(); tell(said, failed)
}

form.addEventListener('submit', e => e.preventDefault())
form.addEventListener('input', e => {
  const { name, value } = e.target; if (!Object.hasOwn(s, name)) return
  s = { ...s, [name]: Array.isArray(s[name]) ? s[name].filter(x => x !== value).concat(e.target.checked ? value : []) : value }; guard().catch(() => {}); if (failed === name) tell(''); drawBrief(); if (value === 'other' && e.target.checked) form.elements.other.focus()
})
brief.addEventListener('click', async e => {
  if (e.target.closest('[data-send]')) return send()
  const b = e.target.closest('[data-copy]')
  if (!b) return
  try { await navigator.clipboard.writeText(message()) } catch { prompt(t('Copy brief'), message()); return } // the clipboard can be blocked
  b.textContent = t('Copied'); b.setAttribute('aria-live', 'polite'); setTimeout(() => { b.textContent = t('Copy brief') }, 2000)
})
// The brief stays in view beside the form, without a scroll bar of its own. When it is taller than the window it moves with the page until its end shows, and stays there.
const settle = () => brief.style.setProperty('--top', `${Math.min(24, innerHeight - brief.offsetHeight - 24)}px`)
new ResizeObserver(settle).observe(brief); addEventListener('resize', settle)
languageButton($('lang')); onLanguage(draw); draw()
