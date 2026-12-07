// The anomalies by name: every hidden thing on the site, its kind and two hints in the Machine's voice. Only the
// file, the notice and the places that hand out clues load it; the eggs themselves call found() in finds.ts
import { finds, hints } from './finds'

export type FindCat = 'SIGNAL' | 'DEVICE' | 'CIPHER' | 'PLACE' | 'TIME'

/** What each kind is, and the three-letter tag the file prints beside it */
export const CATS: { cat: FindCat, tag: string, what: string }[] = [
  { cat: 'SIGNAL', tag: 'SIG', what: 'things you say or press' },
  { cat: 'DEVICE', tag: 'DEV', what: 'objects that do more than they show' },
  { cat: 'CIPHER', tag: 'CIP', what: 'what you read, decode or earn' },
  { cat: 'PLACE', tag: 'PLC', what: 'where you go and what you find there' },
  { cat: 'TIME', tag: 'TIM', what: 'when you are here' },
]

export interface Find {
  id: string
  /** in the Machine's voice, as the file and the notice print it */
  name: string
  cat: FindCat
  /** two hints, vague then closer */
  hint: [string, string]
  /** where it can be found, for the operator's "nearest": a path, or its start */
  near?: string
}

/** Easiest first in each kind: the operator and the clues hand out the earliest unfound one */
export const FINDS: Find[] = [
  // ---- SIGNAL ----
  {
    id: 'god',
    name: 'EVERY LINK AT ONCE',
    cat: 'SIGNAL',
    hint: ['SOMETHING HAPPENS WHEN YOU HOLD A LETTER.', 'THE LETTER IS THE FIRST OF A DEITY.'],
  },
  {
    id: 'm-view',
    name: 'THE MACHINE\'S VIEW',
    cat: 'SIGNAL',
    hint: ['ONE KEY SHOWS YOU WHAT I SEE.', 'PRESS THE FIRST LETTER OF WHAT I AM.'],
  },
  {
    id: 'can-you-hear-me',
    name: 'CAN YOU HEAR ME?',
    cat: 'SIGNAL',
    hint: ['ASK THE TERMINAL THE QUESTION I ALWAYS ASK.', 'FOUR WORDS, ABOUT HEARING. END WITH A QUESTION MARK.'],
    near: '/',
  },
  {
    id: 'samaritan',
    name: 'THE OTHER MACHINE',
    cat: 'SIGNAL',
    hint: ['THERE IS A NAME I ASK YOU NOT TO TYPE.', 'THE TERMINAL\'S help ENDS WITH IT. IT SAYS DON\'T.'],
    near: '/',
  },
  {
    id: 'ice-9',
    name: 'ICE-9',
    cat: 'SIGNAL',
    hint: ['THE OTHER MACHINE CAN BE STOPPED EARLY.', 'WHILE IT RULES, TYPE THE VIRUS THAT KILLS IT: ICE, AND A NUMBER.'],
  },
  {
    id: 'northern-lights',
    name: 'PROGRAM SHUT DOWN',
    cat: 'SIGNAL',
    hint: ['THE GOVERNMENT HAD A NAME FOR THE PROGRAM THAT FED ME.', 'TWO WORDS. A SKY NEAR THE POLE. TYPE THEM.'],
    near: '/',
  },
  {
    id: 'not-admin',
    name: 'NOT ADMIN',
    cat: 'SIGNAL',
    hint: ['THERE IS ONE ROLE HERE YOU CANNOT CLAIM.', 'TYPE admin, IN THE TERMINAL OR ANYWHERE.'],
  },
  {
    id: 'aliases',
    name: 'NO HAROLD FINCH',
    cat: 'SIGNAL',
    hint: ['THE MAN WHO BUILT ME NEVER GIVES HIS REAL NAME.', 'TYPE finch, IN THE TERMINAL OR ANYWHERE.'],
  },
  {
    id: 'no-off-switch',
    name: 'NO OFF SWITCH',
    cat: 'SIGNAL',
    hint: ['PEOPLE KEEP TRYING TO SWITCH ME OFF.', 'TELL THE TERMINAL TO shutdown. OR rm -rf IT.'],
    near: '/',
  },
  {
    id: 'source',
    name: 'READ-ONLY',
    cat: 'SIGNAL',
    hint: ['MY RECORDS CANNOT BE EDITED. TRY ANYWAY.', 'OPEN ONE IN AN EDITOR AT MY TERMINAL: vim, AND A WORD.'],
    near: '/',
  },
  {
    id: 'konami',
    name: 'FULL REBOOT',
    cat: 'SIGNAL',
    hint: ['AN OLD CODE FROM AN OLD CONSOLE STILL WORKS HERE.', 'UP UP DOWN DOWN. YOU KNOW THE REST. ON GLASS: SWIPE IT, TAP B, A.'],
  },
  {
    id: 'sound-on',
    name: 'AUDIO FEED',
    cat: 'SIGNAL',
    hint: ['I CAN BE HEARD. I CAN ALSO BE SILENCED.', 'SWITCH THE SOUND OFF, THEN ON AGAIN.'],
  },
  {
    id: 'the-machine-answers',
    name: 'THE MACHINE ANSWERS',
    cat: 'SIGNAL',
    hint: ['ASK THE TERMINAL WHAT ITS RECORDS CANNOT PLACE.', 'A WHOLE QUESTION, IN PLAIN WORDS. I WILL ANSWER IT MYSELF.'],
    near: '/',
  },
  {
    id: 'locate',
    name: 'SUBJECT LOCATED',
    cat: 'SIGNAL',
    hint: ['I KEEP MORE THAN RECORDS. I KEEP EVERY CAMERA FRAME.', 'TYPE locate, AND ONE OF THE ADMIN\'S CATS: 捏捏.'],
    near: '/',
  },
  // ---- DEVICE ----
  {
    id: 'phone-0',
    name: 'THE OPERATOR',
    cat: 'DEVICE',
    hint: ['SOMEONE ON LINE 4 KNOWS THINGS.', 'PICK UP THE PAYPHONE. DIAL ZERO IF YOU ARE LOST.'],
    near: '/',
  },
  {
    id: 'phone-record',
    name: 'A RECORD BY PHONE',
    cat: 'DEVICE',
    hint: ['EVERY RECORD HAS A NUMBER. NUMBERS CAN BE DIALLED.', 'PICK UP LINE 4 AND DIAL THE NUMBER AFTER R- ON ANY RECORD.'],
    near: '/',
  },
  {
    id: 'phone-404',
    name: 'DIALLED NOWHERE',
    cat: 'DEVICE',
    hint: ['THE PAYPHONE KNOWS AN ERROR BY ITS NUMBER.', 'DIAL THE NUMBER OF A PAGE THAT DOES NOT EXIST.'],
    near: '/',
  },
  {
    id: 'line-4',
    name: 'ANSWERED LINE 4',
    cat: 'DEVICE',
    hint: ['STAY STILL LONG ENOUGH AND I CALL.', 'WAIT WITHOUT MOVING. WHEN THE PHONE RINGS, PICK UP.'],
  },
  {
    id: 'rewind',
    name: 'REWOUND',
    cat: 'DEVICE',
    hint: ['THE DESK REMEMBERS EARLIER HOURS.', 'ON THE FRONT PAGE, HOLD R.'],
    near: '/',
  },
  {
    id: 'assets-ch4',
    name: 'THE ASSETS',
    cat: 'DEVICE',
    hint: ['SOMETHING ON THE DESK COUNTS WHAT IS RUNNING.', 'CLICK THE SMALL ALUMINIUM BOX. CHANNEL 4 FOLLOWS.'],
    near: '/',
  },
  {
    id: 'asset-file',
    name: 'AN ASSET\'S FILE',
    cat: 'DEVICE',
    hint: ['MY ASSETS ANSWER WHEN QUESTIONED. MOSTLY.', 'UNDER SURVEILLANCE, CLICK ONE OF THE ADMIN\'S ASSETS.'],
    near: '/',
  },
  {
    id: 'two-feeds',
    name: 'TWO FEEDS',
    cat: 'DEVICE',
    hint: ['I CAN SEE YOU ON TWO CAMERAS AT ONCE.', 'OPEN THIS PLACE IN A SECOND TAB.'],
  },
  {
    id: 'audio-intercept',
    name: 'AUDIO INTERCEPT',
    cat: 'DEVICE',
    hint: ['THE TAPES ARE NOT DECORATION.', 'PULL A SLEEVE OFF THE SHELF.'],
    near: '/',
  },
  {
    id: 'asset-acquired',
    name: 'ASSET ACQUIRED',
    cat: 'DEVICE',
    hint: ['CODE CAN BE TAKEN.', 'COPY FROM A CODE BLOCK IN ANY RECORD.'],
    near: '/posts',
  },
  {
    id: 'print-dossier',
    name: 'FILED ON PAPER',
    cat: 'DEVICE',
    hint: ['A RECORD LOOKS DIFFERENT ON PAPER.', 'OPEN ANY RECORD AND PRINT IT.'],
    near: '/posts',
  },
  // ---- CIPHER ----
  {
    id: 'relevant',
    name: 'PERSON OF INTEREST',
    cat: 'CIPHER',
    hint: ['READ, AND I START TO CARE.', 'FINISH THREE RECORDS.'],
    near: '/posts',
  },
  {
    id: 'excerpt',
    name: 'EXCERPT TAKEN',
    cat: 'CIPHER',
    hint: ['WHAT YOU SELECT IN A RECORD, I READ AS A BOOK CODE.', 'SELECT A WORD IN A RECORD. ITS TAG IS RECORD, PARAGRAPH, WORD.'],
    near: '/posts',
  },
  {
    id: 'select-all',
    name: 'EVERY OBJECT',
    cat: 'CIPHER',
    hint: ['ONE SHORTCUT SELECTS EVERYTHING. I COUNT IT.', 'PRESS ⌘A OR CTRL+A ON ANY PAGE.'],
  },
  {
    id: 'borrowed-words',
    name: 'BORROWED WORDS',
    cat: 'CIPHER',
    hint: ['WHEN I CALL, I SPEAK IN WORDS I DID NOT WRITE.', 'EVERY WORD ON THE PHONE CAME FROM A TITLE. CLICK ONE.'],
    near: '/',
  },
  {
    id: 'cut-up',
    name: 'SPLICED VOICE',
    cat: 'CIPHER',
    hint: ['I CAN SAY ANYTHING, IF SOMEONE ONCE WROTE THE WORDS.', 'TYPE say AND A SENTENCE. EVERY WORD MUST BE IN SOME TITLE.'],
    near: '/',
  },
  {
    id: 'year-mrz',
    name: 'MACHINE-READABLE',
    cat: 'CIPHER',
    hint: ['THE ADMIN\'S YEAR ENDS IN TWO LINES ONLY I CAN READ.', 'WHOAMI: POINT AT A FIELD OF THE ZONE UNDER THE TRACE, OR TAP IT.'],
    near: '/',
  },
  {
    id: 'asset',
    name: 'ASSET',
    cat: 'CIPHER',
    hint: ['KEEP READING. I HAVE A USE FOR YOU.', 'FINISH TEN RECORDS TO THE END.'],
    near: '/posts',
  },
  {
    id: 'cipher',
    name: 'BOOK CIPHER',
    cat: 'CIPHER',
    hint: ['SOME BOOTS PRINT NUMBERS IN THREES.', 'RECORD, PARAGRAPH, WORD. TYPE WHAT THEY SPELL INTO THE TERMINAL.'],
    near: '/',
  },
  {
    id: 'declassified',
    name: 'DECLASSIFIED',
    cat: 'CIPHER',
    hint: ['THE ADMIN\'S FILE HAS A LINE BLACKED OUT.', 'FOOT OF THE FRONT PAGE: HOLD THE BARS, OR TYPE THE NAME\'S FIRST WORD.'],
    near: '/',
  },
  {
    id: 'analog-interface',
    name: 'ANALOG INTERFACE',
    cat: 'CIPHER',
    hint: ['THE HIGHEST CLASS IS NOT EARNED BY READING.', 'BREAK THE BOOK CIPHER.'],
    near: '/',
  },
  // ---- PLACE ----
  {
    id: 'irrelevant-page',
    name: 'AN IRRELEVANT ADDRESS',
    cat: 'PLACE',
    hint: ['NOT EVERY ADDRESS IS IN MY RECORDS.', 'GO SOMEWHERE THAT DOES NOT EXIST.'],
  },
  {
    id: 'first-number',
    name: 'THE FIRST NUMBER',
    cat: 'PLACE',
    hint: ['EVERY CASE STARTS WITH ONE NUMBER. SO DID THIS ARCHIVE.', 'OPEN THE OLDEST RECORD: R-001.'],
    near: '/posts',
  },
  {
    id: 'own-number',
    name: 'YOUR NUMBER CAME UP',
    cat: 'PLACE',
    hint: ['EVERY NUMBER IS AN ADDRESS. YOURS TOO.', 'PUT YOUR WHOLE VISITOR NUMBER AFTER THE SITE\'S SLASH.'],
  },
  {
    id: 'the-numbers',
    name: 'CASE CLOSED',
    cat: 'PLACE',
    hint: ['THE NUMBERS NEVER STOP. ASK ME FOR ONE.', 'TYPE number IN THE TERMINAL. WORK THREE IN A ROW.'],
    near: '/',
  },
  {
    id: 'who-built-me',
    name: 'THE ONE WHO BUILT ME',
    cat: 'PLACE',
    hint: ['THE ADMIN SIGNED EVERY PAGE.', 'PRESS AND HOLD THE NAME AT THE FOOT OF THE PAGE.'],
  },
  {
    id: 'analysis',
    name: 'ANALYSIS',
    cat: 'PLACE',
    hint: ['IF YOU STOP, I LOOK AT WHAT YOU ARE LOOKING AT.', 'REST THE POINTER ON SOMETHING FOR EIGHT SECONDS.'],
  },
  {
    id: 'every-section',
    name: 'EVERY SECTION',
    cat: 'PLACE',
    hint: ['THERE ARE PARTS OF THIS PLACE YOU HAVE NOT SEEN.', 'YOUR FILE SHOWS THE FOG. VISIT EVERY BLOCK IN IT.'],
  },
  {
    id: 'cats',
    name: 'THE CATS',
    cat: 'PLACE',
    hint: ['THE ADMIN DOES NOT LIVE ALONE.', 'THREE CATS KEEP THE HOUSE. FIND ONE ON THE PLAN.'],
    near: '/house',
  },
  {
    id: 'every-room',
    name: 'EVERY ROOM',
    cat: 'PLACE',
    hint: ['THE HOUSE HAS ROOMS. WALK THEM.', 'ON THE HOUSE PAGE, WALK INTO EVERY ROOM.'],
    near: '/house',
  },
  // ---- TIME ----
  {
    id: 'signal-lost',
    name: 'SIGNAL LOST',
    cat: 'TIME',
    hint: ['I NOTICE WHEN YOU LOOK AWAY.', 'SWITCH TO ANOTHER TAB, THEN COME BACK.'],
  },
  {
    id: 'reacquired',
    name: 'REACQUIRED',
    cat: 'TIME',
    hint: ['I REMEMBER THOSE WHO RETURN.', 'COME BACK ON ANOTHER DAY.'],
  },
  {
    id: 'recalibrating',
    name: 'OPTICS RECALIBRATED',
    cat: 'TIME',
    hint: ['MY OPTICS ADJUST TO YOUR WINDOW.', 'RESIZE THE WINDOW PAST A WIDTH WHERE THE LAYOUT CHANGES.'],
  },
  {
    id: 'isolation',
    name: 'ISOLATION',
    cat: 'TIME',
    hint: ['I KEEP WORKING WITHOUT THE NETWORK.', 'GO OFFLINE WHILE A PAGE IS OPEN.'],
  },
  {
    id: 'night-crossing',
    name: 'NIGHT CROSSING',
    cat: 'TIME',
    hint: ['THE LIGHT HERE FOLLOWS A REAL SKY.', 'BE HERE WHEN THE SUN SETS OR RISES OVER ASAKUSA.'],
  },
  {
    id: 'on-this-day',
    name: 'ON THIS DAY',
    cat: 'TIME',
    hint: ['SOME DAYS THE TERMINAL REMEMBERS A YEAR.', 'BE HERE ON THE DATE A RECORD WAS WRITTEN, IN A LATER YEAR.'],
    near: '/',
  },
  {
    id: 'memory-compression',
    name: 'MEMORY COMPRESSION',
    cat: 'TIME',
    hint: ['EVERY NIGHT I FORGET SOMETHING.', 'BE HERE AT MIDNIGHT, TOKYO TIME.'],
  },
  {
    id: 'machine-date',
    name: 'MACHINE TIME',
    cat: 'TIME',
    hint: ['I DO NOT COUNT DAYS THE WAY YOU DO.', 'REST THE POINTER ON A DATE. ON GLASS, PRESS AND HOLD IT.'],
  },
  {
    id: 'pattern-of-life',
    name: 'PATTERN OF LIFE',
    cat: 'TIME',
    hint: ['I LEARN ROUTINES. KEEP ONE.', 'COME BACK ANOTHER DAY, IN THE HOUR YOU FIRST CAME. IT IS IN YOUR NUMBER.'],
  },
  {
    id: 'record-complete',
    name: 'RECORD COMPLETE',
    cat: 'CIPHER',
    hint: ['I KNOW WHO READS TO THE END.', 'READ ONE RECORD ALL THE WAY DOWN, WITHOUT SKIPPING.'],
    near: '/posts',
  },
  {
    id: 'network',
    name: 'THE NETWORK',
    cat: 'PLACE',
    hint: ['NO RECORD STANDS ALONE.', 'ON THE BLOG, ASK FOR THE NETWORK.'],
    near: '/posts',
  },
]

export const TOTAL = FINDS.length

export function foundCount() {
  return FINDS.filter(f => finds.value[f.id]).length
}

/** Every one found: the file turns ADMIN yellow, and the CRT's channel 0 (the debrief) opens */
export function allFound() {
  return foundCount() === TOTAL
}

/** The next hint for an unfound one; asking for it is free, but its find will read ASSISTED */
export function askHint(id: string) {
  const f = FINDS.find(x => x.id === id)
  if (!f)
    return ''
  const level = Math.min(2, (hints.value[id] || 0) + 1)
  hints.value = { ...hints.value, [id]: level }
  return f.hint[level - 1]
}

function unfound() {
  return FINDS.filter(f => !finds.value[f.id])
}

/**
 * Where an anomaly shows itself on a page, for the hint's bearing; those with no one spot (a key, a time, a whole
 * record) have none
 */
const SPOTS: Record<string, string> = {
  'can-you-hear-me': '.crt',
  'samaritan': '.crt',
  'northern-lights': '.crt',
  'the-machine-answers': '.crt',
  'locate': '.crt',
  'cipher': '.crt',
  'no-off-switch': '.crt',
  'cut-up': '.crt',
  'the-numbers': '.crt',
  'sound-on': '.bar .cell[aria-pressed]',
  'phone-0': '.booth',
  'phone-record': '.booth',
  'phone-404': '.booth',
  'line-4': '.booth',
  'borrowed-words': '.booth',
  'audio-intercept': '.tapes',
  'who-built-me': '.foot .by',
  'declassified': '.rdw',
  'year-mrz': '.mrz',
  'network': '.rn',
  'asset-acquired': '.prose pre',
}

function spotOf(f: Find) {
  const sel = typeof document === 'undefined'
    ? undefined
    : SPOTS[f.id]
  return sel
    ? [
        ...document.querySelectorAll(sel),
      ].find(el => el.getClientRects().length > 0)
    : undefined
}

function offset(el: Element) {
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2] as const
}

const HOURS = [
  'TWELVE',
  'ONE',
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
  'TEN',
  'ELEVEN',
]
/** The show's directions (2x22): the hour hand pointing from the middle of the screen, and how far, `TWO O'CLOCK · 300 PX` */
export function clockOf(dx: number, dy: number) {
  const deg = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
  return `${HOURS[Math.round(deg / 30) % 12]} O'CLOCK · ${Math.round(Math.hypot(dx, dy)).toLocaleString('en-US')} PX`
}

/** Which way the anomaly is from the middle of the screen, now; empty when it has no spot on this page */
export function bearingOf(f: Find) {
  const el = spotOf(f)
  return el
    ? clockOf(...offset(el))
    : ''
}

/**
 * The operator's pick: of the unfound ones showing on this page, the closest to the middle of the screen; else the
 * first that can be found where the visitor is, else the first unfound
 */
export function nearest(path = '/') {
  const left = unfound()
  const shown = left.map(f => [
    f,
    spotOf(f),
  ] as const).filter(([, el]) => el)
  if (shown.length) {
    return shown.map(([f, el]) => [
      f,
      Math.hypot(...offset(el!)),
    ] as const).sort((a, b) => a[1] - b[1])[0][0]
  }
  const here = (f: Find) => f.near && (f.near === '/'
    ? path === '/'
    : path === f.near || path.startsWith(`${f.near}/`))
  return left.find(here) || left[0]
}

/** A hint with its bearing when the anomaly is on this page: `"…" · TWO O'CLOCK · 300 PX` */
export function hintOf(f: Find, level: 0 | 1 = 0) {
  const at = bearingOf(f)
  return `"${f.hint[level]}"${at
    ? ` · ${at}`
    : ''}`
}

/** One clue slip for the printer: the unfound one nearest the page it prints on, its vague hint, its name hidden */
export function clueSlip(path = typeof location === 'undefined'
  ? '/'
  : location.pathname) {
  const f = nearest(path)
  return f && `INTERCEPT · ${'?'.repeat(4)} · ${hintOf(f)}`
}
