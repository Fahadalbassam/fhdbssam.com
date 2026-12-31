// A website brief, as my private invoice page keeps it: a quote request with no price, in both languages for the documents. I set the price there.
import { KINDS, nameOf } from '../estimate/rules.js'
import { wording } from '../estimate/brief.js'

export function request({ s, lang, from }) {
  const title = s.kind && s.kind !== 'unsure' ? nameOf(KINDS, s.kind) : 'Website'
  return {
    lang, who: s.who, email: s.email, name: s.name, note: s.note, title, quote: true, total: 0, days: 0, rounds: 1,
    facts: wording('en').facts(s, from).filter(([name]) => name !== 'Name'),
    items: [{ name: ['ar', 'en'].map(l => wording(l).t(title)), note: ['', ''], price: 0 }], not: [],
  }
}
