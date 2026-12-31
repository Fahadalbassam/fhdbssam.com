// The brief in words. The page shows it, and the server writes the emails from it, so both always say the same.
import AR from '../ar.js'
import { KINDS, LANGUAGES, TIMES, nameOf } from './rules.js'

// the samples someone can come from: the way back leads there, and the brief mentions it
export const SAMPLES = { 'first-line': 'Awwal Al-Satr' }

export function wording(lang) {
  const ar = lang === 'ar', t = s => (ar && AR[s]) || s, comma = ar ? '، ' : ', '
  const day = v => new Date(v).toLocaleDateString(ar ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const when = s => s.time === 'date' ? s.date && day(s.date) : t(nameOf(TIMES, s.time))
  const languages = s => LANGUAGES.filter(([id]) => s.language.includes(id)).map(([id, name]) => (id === 'other' && s.other.trim()) || t(name)).join(comma)
  // what the visitor picked and wrote in the short fields, as names and values
  const facts = (s, from) => [['What to make', t(nameOf(KINDS, s.kind))], ['Language', languages(s)], ['Budget', s.budget.trim() || t('Not given')], ['Needed', when(s)], ['Name', s.who.trim()], ['Email', s.email.trim()], ['Business name', s.name.trim()], ['Sample I liked', SAMPLES[from] && t(SAMPLES[from])]].filter(f => f[1])
  // The visitor's own copy leaves out the line addressed to me.
  const message = (s, { from, copy = false } = {}) => [
    !copy && t('Hi Fahad, here is my website brief.'),
    s.note.trim(),
    facts(s, from).map(([name, value]) => `${t(name)}: ${value}`).join('\n'),
  ].filter(Boolean).join('\n\n')
  return { t, comma, facts, message }
}
