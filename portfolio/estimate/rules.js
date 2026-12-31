// What the website form asks. No page code here, so it can be tested alone. There are no prices: I read each brief and answer with one.
export const KINDS = [['page', 'One page'], ['site', 'A full website'], ['store', 'An online store'], ['system', 'A system or dashboard'], ['redesign', 'A redesign of my site'], ['unsure', 'Not sure yet']]
export const LANGUAGES = [['ar', 'Arabic'], ['en', 'English'], ['other', 'Another language']]
export const TIMES = [['soon', 'As soon as possible'], ['month', 'Within a month'], ['any', 'No rush'], ['date', 'By a set date']]
export const ALWAYS_NOT = ['Your domain, hosting and paid tools, unless your quote says otherwise', 'Text, images and a logo. You send these, unless we agree that I make them']
export const GOOD_TO_KNOW = ['The working days start once I have your text, images and logo, and the first payment if we agreed on one.', 'Late feedback can move the delivery date.', 'A round of changes is one list, sent together, within what we agreed. Fixing my own mistakes never uses a round.', 'New pages, new features, a big redesign or a change in what we agreed may cost extra.', 'Anything outside the agreed scope gets its own price, and I start it only after you approve it.']
export const LONGEST = { who: 80, email: 254, name: 80, budget: 60, other: 60, note: 1500 }

export const empty = { kind: '', language: [], other: '', note: '', budget: '', time: '', date: '', who: '', email: '', name: '' }
export const nameOf = (list, id) => list.find(([x]) => x === id)?.[1] ?? ''
// a real day, written the way a date field gives it
export const isDate = v => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v)
