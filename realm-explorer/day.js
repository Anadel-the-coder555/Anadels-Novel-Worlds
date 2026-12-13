// The day: a full day in the realm lasts 8 minutes (DAY_LEN seconds), morning to night, then Ember goes to bed in her
// nightgown and a new day starts. This file holds everything a writer might want to change, as plain data, plus a few
// pure helpers (so they can be tested). game.js owns the running clock and the screen.
//
// A day goes: wake up → get dressed (Lila-Bella is waiting at the mirror) → someone is waiting in the castle foyer
// (the Castle Hall) → that day's plan (hang out, travel, or a quest) → night → bed.
//
//   EmberDay.phaseAt(seconds)       'morning' | 'afternoon' | 'night'
//   EmberDay.planFor(dayNumber)     that day's EVENTS entry; different every day, never the same one two days running
//   EmberDay.goalFor(state)         the one line the box at the bottom shows, or '' when there's nothing to do
//   EmberDay.closedShop(plan, key)  the shopkeeper who has left a shop (a play key such as 'dress') shut, or null
(function (root) {
'use strict';
const DAY_LEN = 480;                       // seconds: 8 minutes
const MORNING_END = 150, NIGHT_START = 330;   // 2½ minutes of morning, 3 of afternoon, 2½ of night
const FOYER = 'Castle Hall';               // "the castle foyer": where the day's visitors wait

const phaseAt = t => t < MORNING_END ? 'morning' : t < NIGHT_START ? 'afternoon' : 'night';

// Walker numbers match WALKERS in game.js: 1 Lila-Bella, 2 Cashamir, 3 Zen, 4 Brielle. A shopkeeper is { npc, name, img, h, shop }:
// `shop` is the play key of their shop (see doors in game.js), which stays shut all day while they are visiting the castle.
const lorelei = { npc: 'lorelei', name: 'Lorelei', img: 'characters/npcs/lorelei.png', h: 228, shop: 'dress', shopName: 'the dress shop' };
const eason = { npc: 'eason', name: 'Eason', img: 'characters/npcs/eason.png', h: 228, shop: 'haberdashery', shopName: 'the haberdashery' };
const leighton = { npc: 'leighton', name: 'Leighton', img: 'characters/npcs/leighton.png', h: 228, shop: 'shoes', shopName: 'the shoe shop' };
const benton = { npc: 'benton', name: 'Benton', img: 'characters/npcs/benton.png', h: 228, shop: 'toys', shopName: 'the toy shop' };

// Each event: who is waiting (`guests`), what they say (`intro`, one line per press), and what the day holds.
//   target: a place name (as in PLACES) to travel to
//   then:   what to do once there (the box says it until a game is played);  back + thanks: shopkeepers want to hear how it went
//   goal:   the box's line while the trip is on;  arrive: what is said on getting there;  reward: Sparks for it
//   stay:   walkers who then walk with you until bedtime (a day guest); shopkeepers always stay in the foyer
const EVENTS = [
  { id: 'zen-waltz', guests: [{ who: 3 }], target: 'Royal Ballroom', stay: true, reward: 10,
    goal: 'Zen wants to practise his waltz. Take him to the Royal Ballroom, next to the Castle Hall.', arrive: 'Zen: Look at that floor! Now, I’ll count us in. One, two, three...',
    then: 'Press ↑ in the ballroom to host a royal event with Zen.',
    intro: ['Zen: Good morning, Ember! I couldn’t sleep, so I came up early to practise my waltz.', 'Zen: Would you spend the day with me? The Royal Ballroom is just through the hall, and its floor is perfect.'],
    done: 'Zen falls into step beside you. “Lead on, Ember!”' },
  { id: 'cashamir-boat', guests: [{ who: 2 }], target: 'Cashamir’s Villa · Lakeside', stay: true, reward: 15,
    goal: 'Cashamir has invited you sailing. Find the lake below his villa.', arrive: 'Cashamir: The water is perfect today. Shall we take the little sailboat out?', then: 'Press ↑ at the landing to go boating with Cashamir.',
    intro: ['Cashamir: Good morning, Ember. The lake is like glass today.', 'Cashamir: Come sailing with me. Follow the path down to my villa by the water.'],
    done: 'Cashamir smiles. “I’ll meet you at the landing.”' },
  { id: 'zen-cashamir', guests: [{ who: 3 }, { who: 2 }], target: 'Cashamir’s Villa · Ballroom', stay: true, reward: 15,
    goal: 'Zen and Cashamir want you to judge their dancing in Cashamir’s villa ballroom.', arrive: 'Cashamir: The floor is yours to judge, Ember. Zen, you start.',
    then: 'Press ↑ at the dance floor to dance with them.',
    intro: ['Cashamir: Ah, there you are, Ember. Zen and I were just arguing about who is the better dancer.', 'Zen: He is wrong. Spend the day with us and judge for yourself.'],
    done: 'Cashamir and Zen fall into step with you, still arguing quietly.' },
  { id: 'zen-library', guests: [{ who: 3 }], target: 'Castle Library', stay: true, reward: 12,
    goal: 'Zen wants to show you something in the Castle Library, upstairs in the right wing.', arrive: 'Zen: There! A whole shelf of old waltz music, and nobody has opened it in years.', then: 'Browse the shelves together. Zen will point out his favourites.',
    intro: ['Zen: Ember! I found something in the castle library, and I won’t say what.', 'Zen: Come upstairs with me. The library is in the right wing.'],
    done: 'Zen bounces on his toes. “Hurry!”' },
  { id: 'cashamir-ballroom', guests: [{ who: 2 }], target: 'Cashamir’s Villa · Ballroom', stay: true, reward: 15,
    goal: 'Cashamir is playing for you in his villa’s ballroom.', arrive: 'Cashamir: The chandelier has been polished just for today. A dance, Ember?', then: 'Press ↑ at the dance floor to dance with Cashamir.',
    intro: ['Cashamir: Ember, my ballroom has been far too quiet this week.', 'Cashamir: Come to the villa and fill it with a dance.'],
    done: 'Cashamir bows. “Take your time getting there.”' },
  { id: 'brielle-forest', guests: [{ who: 4 }], target: 'Emerald Forest', stay: true, reward: 12,
    goal: 'Brielle thinks she heard something in the Emerald Forest. Go and look.', arrive: 'Brielle: Listen... bluebells! A whole hidden meadow of them. I knew I heard something.', then: 'Press ↑ at the treehouse to play with Brielle.',
    intro: ['Brielle: Ember, I woke before dawn and heard singing from the forest.', 'Brielle: I’m sure it was a bird. Come and look with me?'],
    done: 'Brielle points at the sky. “That way, to the Emerald Forest!”' },
  { id: 'lila-picnic', guests: [{ who: 1 }, { who: 4 }], target: 'Emerald Forest', stay: true, reward: 12,
    goal: 'Lila-Bella and Brielle are planning a picnic in the Emerald Forest.', arrive: 'Lila-Bella: The perfect spot! Brielle, spread the blanket. Ember, you sit here.', then: 'Press ↑ at the treehouse to play with them.',
    intro: ['Lila-Bella: Ember! Brielle and I have been planning a picnic since breakfast.', 'Brielle: We’re bringing lemon cakes. Meet us in the Emerald Forest.'],
    done: 'Lila-Bella clutches the basket. “Don’t be long!”' },
  { id: 'lorelei-ribbons', guests: [lorelei], target: 'Azurea · Shop Street', reward: 14,
    goal: 'Lorelei needs sapphire thread for a gown. Look along Azurea’s shop street.', arrive: 'Lorelei would adore this: spools and spools of sapphire thread in the window. You tell the shopkeeper it’s for her.',
    intro: ['Lorelei: Ember, darling! Forgive me, I’ve shut the shop for the day. I’m out of sapphire thread entirely.', 'Lorelei: Be a dear and see what the shops in Azurea have. I’ll wait here in the castle.'],
    back: 'Go back to the Castle Hall and tell Lorelei how it went.', thanks: 'Lorelei: Sapphire thread! You are a darling. I’ll start the gown this afternoon.',
    done: 'Lorelei waves a pincushion. “Azurea, darling, Azurea!”' },
  { id: 'eason-hats', guests: [eason], target: 'Lilac Fields', reward: 14,
    goal: 'Eason lost a tin of buttons somewhere out in the Lilac Fields.', arrive: 'Eason’s button tin lies in the lavender, a little dusty and not one button missing. You tuck it under your arm.',
    intro: ['Eason: Good day, Ember! The haberdashery is closed. I dropped my best button tin on my walk yesterday.', 'Eason: I think it was out in the Lilac Fields. Would you look? I’ll wait here.'],
    back: 'Go back to the Castle Hall and tell Eason how it went.', thanks: 'Eason: My button tin! Not one missing. Thank you, Ember, you’ve saved my week.',
    done: 'Eason peers hopefully over his spectacles. “The Lilac Fields, Ember.”' },
  { id: 'leighton-slippers', guests: [leighton], target: 'Royal Ballroom', reward: 14,
    goal: 'Leighton wants to see how his dancing slippers look on the Royal Ballroom floor.', arrive: 'The ballroom floor gleams. You twirl once in the middle. Leighton will be thrilled to hear they were perfect.',
    intro: ['Leighton: Ember! My shop is shut today. I’ve made dancing slippers for the next royal ball and I can’t leave the castle.', 'Leighton: Would you try the Royal Ballroom floor for me? A twirl, and tell me how it feels.'],
    back: 'Go back to the Castle Hall and tell Leighton how it went.', thanks: 'Leighton: Perfect on the ballroom floor? Wonderful! I’ll polish them tonight.',
    done: 'Leighton holds a tiny silver slipper to the light. “The ballroom, please.”' },
  { id: 'benton-toys', guests: [benton], target: 'Royal Children’s Playroom', reward: 14,
    goal: 'Benton has sent a music box to the Royal Children’s Playroom. See that it works.', arrive: 'A tiny music box sits on the playroom shelf and plays a waltz. You wind it up three times, just to be sure.',
    intro: ['Benton: Ember, hello, hello! The toy shop is closed. I’ve come to deliver a music box to the castle.', 'Benton: It’s in the Royal Children’s Playroom upstairs. Would you check it plays?'],
    back: 'Go back to the Castle Hall and tell Benton how it went.', thanks: 'Benton: It plays all the way through? Marvellous! Thank you, Ember.',
    done: 'Benton hums a few notes. “Upstairs, Ember!”' },
  { id: 'friends-all', guests: [{ who: 3 }, { who: 2 }, { who: 4 }], target: 'Emerald Forest', stay: true, reward: 12,
    goal: 'Your friends want a play day in the Emerald Forest, by the treehouse.', arrive: 'Brielle: Race you to the treehouse! Zen, you’re counting.',
    then: 'Press ↑ at the treehouse to play together.',
    intro: ['Brielle: Surprise! No plans, no lessons, nothing.', 'Zen: Just a day with friends, Ember.', 'Cashamir: Go wherever you like. We’ll follow.'],
    done: 'Your friends gather round. “Where to, Ember?”' },
];

// Which event a day holds. Day 1 is always Zen's waltz; after that it's mixed up by the day number, and never the same twice running.
const mix = n => { let x = Math.imul(n | 0, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
function planFor(n) {
  let i = 0;
  for (let d = 2; d <= Math.max(1, n | 0); d++) { let k = mix(d + 7) % EVENTS.length; if (k === i) k = (k + 1) % EVENTS.length; i = k; }
  return EVENTS[i];
}

const names = list => list.length < 2 ? (list[0] || '') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
const guestNames = (plan, walkerName) => plan.guests.map(g => g.name || walkerName(g.who));

// The line in the box at the bottom. state: { stage: 'dress' | 'greet' | 'plan' | 'do' | 'return' | 'free', plan, phase, asleep }
function goalFor(s, walkerName = i => ['Ember', 'Lila-Bella', 'Cashamir', 'Zen', 'Brielle'][i]) {
  if (!s || s.asleep) return '';
  if (s.phase === 'night') return 'It’s getting late. Take Ember to her bedroom to put on her nightgown and go to bed.';
  if (s.stage === 'dress') return 'Time to get Ember dressed. Lila-Bella is waiting by the mirror.';
  if (s.stage === 'greet') {
    const who = guestNames(s.plan, walkerName);
    return `${names(who)} ${who.length > 1 ? 'are' : 'is'} waiting for you in the castle foyer. Head downstairs to the Castle Hall.`;
  }
  if (s.stage === 'plan') return s.plan.goal || '';
  if (s.stage === 'return') return s.plan.back || '';
  if (s.stage === 'do') return s.plan.then || '';
  if (s.stage === 'free' && s.plan.stay) return `Enjoy the rest of the day with ${names(guestNames(s.plan, walkerName))}. Explore, play games or visit the shops until Ember gets sleepy.`;
  return '';
}

// A shop whose keeper is visiting the castle today (so closed): { name, shopName } or null
function closedShop(plan, key) {
  const g = plan && plan.guests.find(g => g.shop === key);
  return g ? { name: g.name, shopName: g.shopName } : null;
}

const api = { DAY_LEN, MORNING_END, NIGHT_START, FOYER, EVENTS, phaseAt, planFor, goalFor, closedShop, guestNames };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (root && root.document) root.EmberDay = api;
})(typeof window !== 'undefined' ? window : this);
