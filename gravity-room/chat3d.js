// Gravity Thief · what people say when you stop them in the street (town3d.js walks them about and opens the chat).
// A chat is short: a line about the day, something to do, a hint at somewhere to explore, or something they like.
// Now and then they give you something wacky to keep in your pockets.
// Arduan's family and friends chat too (CAST_CHAT), and so do the Council, up in their building in the sky, in their
// white and aqua uniforms: they are watching Arduan, and they won't say why.

// the people out walking: what they look like, what they're called on their name tag, and what they love
export const FOLK = [
  { role: 'A jogger', look: { skin: 0xd8a882, hair: 0x2b1d14, top: 0xff7a59, pants: 0x2d3340, shoes: 0xf4f4f4, sole: 0xff7a59, cap: 0x2d3340 },
    likes: ['I love running the cliff boardwalk at sunrise. The sea goes on forever.', 'My favourite thing? Low gravity. Press G and every stride is a mile long.'] },
  { role: 'The flower seller', look: { skin: 0xeac2a0, hair: 0xb8562e, top: 0x8fbf7a, inner: 0xfff4d8, pants: 0xe9e1d2, shoes: 0x6b4a32, longHair: true },
    likes: ['I love the blossom trees along Arduan\'s drive. Pink all spring.', 'I grow my tulips on a floating plot. They grow down, but they still smell lovely.'] },
  { role: 'A girl with a kite', look: { skin: 0xc68c64, hair: 0x1a120c, top: 0xffd36b, pants: 0x3f7fb5, shoes: 0xf4f4f4, sole: 0x3f7fb5, longHair: true, size: .82 },
    likes: ['I love flying my kite over the Upside-Down City. It flies down there!', 'The best thing in town is the ice rink. You glide forever.'] },
  { role: 'A grandma with shopping', look: { skin: 0xf0c9a8, hair: 0xe6e3de, top: 0x9b7bb8, inner: 0xf3ede2, pants: 0x4a4560, shoes: 0x2a2a2a },
    likes: ['I love the cherry tarts at the café. Don\'t tell my doctor.', 'I like riding the Skybus all the way round. You see the whole town from up there.'] },
  { role: 'A skateboarder', look: { skin: 0xe2b38c, hair: 0x6b4128, top: 0x23272d, inner: 0x7ff6ff, pants: 0x5a6b7a, shoes: 0x111111, sole: 0xf2f2f2, cap: 0x7ff6ff },
    likes: ['I love the High School atrium. The floors are so smooth.', 'Best spot in town? The sky bridge in the city. Don\'t look down.'] },
  { role: 'A boy with headphones', look: { skin: 0x8a5a3c, hair: 0x120c08, top: 0x6fbf73, pants: 0x222428, shoes: 0xf4f4f4, sole: 0x222428, size: .86 },
    likes: ['I love the Skyfall machine in the arcade. My high score is on there.', 'I like it when the cars fold their wheels up and fly. So cool.'] },
  { role: 'A painter', look: { skin: 0xe4b48c, hair: 0x3a2418, top: 0xf3ede2, inner: 0x3f7fb5, pants: 0xd9c9a8, shoes: 0x6b4a32, cap: 0xc8201c },
    likes: ['I love painting the gravity cities. Every one hangs at a different angle.', 'The light in the Upside-Down City is all sea-green and peach. I could paint it forever.'] },
  { role: 'The postwoman', look: { skin: 0xd6a27a, hair: 0x26180f, top: 0x2f4f8f, inner: 0xffd36b, pants: 0x2f4f8f, shoes: 0x111111, longHair: true },
    likes: ['I love delivering to the floating towns. The views are worth it.', 'I like Mr. Walker\'s apartments. Someone always says thank you.'] },
  { role: 'A tourist with a map', look: { skin: 0xf0c9a8, hair: 0xd9b27a, top: 0x8fdcc2, pants: 0xe8e1d5, shoes: 0xc9a66b, cap: 0xf4f2ec },
    likes: ['I love how nothing here stays where you left it. My hotel floated off this morning.', 'The beach! I didn\'t know a town in the sky had a beach.'] },
  { role: 'A man with a hover-pup', look: { skin: 0xdcae88, hair: 0x3a2418, top: 0x9c958d, inner: 0xe8e2d8, pants: 0x3d4652, shoes: 0x7a7a7a },
    likes: ['I love the park. My hover-pup chases the ducks. From above.', 'I like the floating town over the park. The pup likes it more.'] },
  { role: 'A girl on her way home', look: { skin: 0xe8bf9c, hair: 0x9a6a42, top: 0xe9a3a8, pants: 0xf3ede2, shoes: 0xf4f4f4, longHair: true, size: .9 },
    likes: ['I love the café\'s new balcony. You can see the rink from up there.', 'I like Taytum\'s house. It\'s all aqua and navy, and the dome glows at night.'] },
];

const DAY = [
  t => `Good ${t}! The sun came up the right way today. Mostly.`,
  t => `What a ${t}. The Upside-Down City looks extra peachy from down here.`,
  () => 'Breezy today. Hold on to your hat, it might fall up.',
  t => `Lovely ${t} for a walk. The clouds are going sideways again.`,
  () => 'Quiet day. Only three buildings have floated past so far.',
  () => 'I nearly slipped on the way here. Somebody turned the gravity down on the corner.',
];
const TODO = [
  () => 'Have you tried the machines in the Skyfall Arcade? It\'s in the park. Walk up to one and press E.',
  () => 'The Skybus stops outside the café. Hop on and ride it round. It flies right over the houses!',
  () => 'Any car can fly, you know. Climb in and press V, and the wheels fold flat.',
  () => 'The café has a balcony right along the front now. Take the stairs at the back, up to the room with the long window.',
  () => 'Buildings float here. Press B and send one anywhere, even onto the roof of another one.',
  () => 'There\'s a bus and a van parked on fourth road. Nobody minds if you take them for a spin.',
];
const HINT = [
  () => 'Have you been up to the floating town over the café? Press T and float there.',
  () => 'The ice rink is slippery. On purpose.',
  () => 'Walk all the way down the boardwalk by the cliff and you\'ll come out on the beach.',
  () => 'Look up. Those cities hanging at funny angles? You can float to every single one.',
  () => 'See that grand white building floating way up high, over the estate? That\'s the Council\'s. Press T and you can float up there.',
  () => 'The Council wear white and aqua uniforms. They watch everything from up in the sky. Mostly Arduan, people say.',
  () => 'Arduan\'s room is upstairs in his house. I hear his bed is on the wall.',
];
export const ITEMS = [
  { name: 'Bottled gravity', about: 'A little jar of it. Shake it and it pulls sideways.' },
  { name: 'An upside-down umbrella', about: 'Keeps the rain off. From underneath.' },
  { name: 'A rubber duck that floats up', about: 'It won\'t stay in the bath. Or on the floor.' },
  { name: 'A humming sock', about: 'It only knows one song.' },
  { name: 'A pocket cloud', about: 'Fluffy. Slightly damp.' },
  { name: 'A left-handed spoon', about: 'Useless if you\'re right-handed.' },
  { name: 'A Skybus ticket for yesterday', about: 'Not valid. Lovely colours, though.' },
  { name: 'A pebble that falls sideways', about: 'Glows in the dark. Rolls off tables on purpose.' },
  { name: 'A tiny pet comet', about: 'Keep it away from the curtains.' },
  { name: 'Half a map of the Upside-Down City', about: 'The half with the sea on it.' },
  { name: 'A boomerang', about: 'It comes back. Upside down.' },
  { name: 'A jar of moon jelly', about: 'Wobbles more in low gravity.' },
  { name: 'A spare pair of sunglasses', about: 'Very cool. Slightly too big.' },
  { name: 'A snow globe of the town', about: 'Shake it and the snow falls up.' },
];
const GIVE = ['Here, take this. I have no idea what it does.', 'Oh! I\'ve been meaning to give this to someone. You\'ll do.', 'You look like you need one of these.', 'Hold this for me. Forever, actually.'];

// the Council: white and aqua uniforms, a building in the sky, and nothing straight to say
const COUNCIL = [
  'Welcome to the Council. Please don\'t touch the map.',
  'We are merely observing. From up here, we see everything.',
  'Gravity has rules. Some people break them. We keep a record.',
  'Have you seen anything float that shouldn\'t? No reason. Just asking.',
  'Lovely view of the town tonight. Especially of one house in particular.',
];
const COUNCIL_ARDUAN = [
  'Ah. Arduan. What a surprise. Do come in.',
  'Don\'t mind us, Arduan. We aren\'t watching you. At all.',
  'Your house moved again, Arduan. The Council has made a note.',
  'Arduan. Off somewhere? Never mind. We\'ll know.',
];

const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];
export function partOfDay(d = new Date()) { const h = d.getHours(); return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; }
// one chat with a walker. seen: how many times you've chatted with them; gift: whether they give you something now
export function folkChat(f, { r = Math.random, seen = 0, gift = false, have = [] } = {}) {
  const tod = partOfDay(), kinds = ['day', 'todo', 'hint', 'like'];
  const kind = seen === 0 ? 'day' : kinds[Math.floor(r() * kinds.length) % kinds.length];
  const second = { day: pick(TODO, r)(), todo: pick(HINT, r)(), hint: pick(f.likes, r), like: pick(DAY, r)(tod) }[kind];
  const first = { day: pick(DAY, r)(tod), todo: pick(TODO, r)(), hint: pick(HINT, r)(), like: pick(f.likes, r) }[kind];
  const lines = [first, second];
  let item = null;
  if (gift) { const left = ITEMS.filter(i => !have.includes(i.name)); if (left.length) { item = pick(left, r); lines.push(pick(GIVE, r)); } }
  return { lines, item };
}
// Arduan's family and friends. Their lines stay with what the town shows about them: where they live, their rooms,
// the places they go. day/todo/hint/like as for the walkers; {t} is the part of the day.
export const CAST_CHAT = {
  arduan: {
    day: [t => `Hey! Good ${t}. Want to see my room? It\'s upstairs in our house. The bed\'s on the wall.`, () => 'Hey. Everything in my room floats. You get used to it.'],
    todo: ['Come up to my room and press G. Any wall you look at can be your floor.', 'Take my house for a float: press B and put it anywhere. Even on top of someone else\'s.'],
    hint: ['See the white building floating way up high? The Council. They keep watching me. Let them watch.', 'The Council think I\'m trouble. I just like it when things float.'],
    like: ['My room. Everything in it floats, and I put it where I like.', 'The view from the ceiling of my room. Try it.'],
  },
  lucio: {
    day: [t => `Hey, good ${t}! Arduan and Day are my brothers. Our house is the sage-green one.`, () => 'Hey! You heading to the café? It\'s right here.'],
    todo: ['The Skybus stops outside the café. You can ride it right over our house.', 'Have you been in Arduan\'s room? He put his bed on the wall. Go and see.'],
    hint: ['The Council\'s building floats over the estate. They watch Arduan all day. Weird, right?', 'There\'s a whole city hanging upside down up there. Press T and float to it.'],
    like: ['My room at home. Come round some time.', 'Hanging out here by the café. It\'s the best spot on the top street.'],
  },
  day: {
    day: [t => `Good ${t}! I\'m Day. Arduan and Lucio are my brothers.`, () => 'Hey! Nice out today. Nothing\'s floated off yet.'],
    todo: ['Our house is just up there, the sage-green one. The front door\'s open.', 'Try the Skyfall Arcade in the park. Walk up to a machine and press E.'],
    hint: ['Did you know the cars fly? Get in and press V.', 'People in white uniforms, up in the sky, watching my brother. Somebody should tell them to stop.'],
    like: ['My room at home. It\'s mine and nobody moves it. Usually.', 'Being outside on our street. The whole town floats by.'],
  },
  lilith: {
    day: [t => `Good ${t}! Welcome to our mansion. The front doors are open.`, () => 'Hi! Come in, come in.'],
    todo: ['My room\'s at the top of the stairs, on the right. Brayden\'s is on the left.', 'Go right up to the glass pavilion on our roof. You can see the whole town from there.'],
    hint: ['The Council\'s building floats right over us. Sometimes I see them at the windows, watching.', 'There\'s a roof terrace all round the pavilion. Walk right round it.'],
    like: ['The glass pavilion on our roof. Best view in town.', 'Our balcony. It goes all the way round the house.'],
  },
  brayden: {
    day: [t => `Hey, good ${t}. This is our mansion.`, () => 'Hey! You found us.'],
    todo: ['My room\'s at the top of the stairs, on the left. Lilith\'s is on the right.', 'There\'s a telescope up in the pavilion. Point it at the gravity cities.'],
    hint: ['That white building up in the sky? The Council. They\'re always watching Arduan.', 'Walk out to the end of the boardwalk and you\'ll get to the beach.'],
    like: ['Our front court, with the pools. It looks great at night.', 'The pavilion up top. Glass all round.'],
  },
  cat: {
    day: [() => 'Mrrp.', () => 'The cat blinks at you, very slowly.'],
    todo: [() => 'The cat floats up a little, turns round once, and lands.', () => 'Mrrow?'],
    hint: [() => 'The cat stares up at the sky, at something white and far away.', () => 'Prrrr.'],
    like: [() => 'The cat rubs against your leg.', () => 'Mrrp! (It likes you.)'],
  },
};
const say = (l, t) => typeof l === 'function' ? l(t) : l;
// a chat with one of the cast: first time, hello and something to do; after that, any two of their kinds of line
export function castChat(k, { r = Math.random, seen = 0, gift = false, have = [] } = {}) {
  const C = CAST_CHAT[k]; if (!C) return null;
  const tod = partOfDay(), kinds = ['day', 'todo', 'hint', 'like'];
  const a = seen === 0 ? 'day' : kinds[Math.floor(r() * 4) % 4], b = seen === 0 ? 'todo' : kinds[(kinds.indexOf(a) + 1 + Math.floor(r() * 3)) % 4];
  const lines = [say(pick(C[a], r), tod), say(pick(C[b], r), tod)];
  let item = null;
  if (gift) { const left = ITEMS.filter(i => !have.includes(i.name)); if (left.length) { item = pick(left, r); lines.push(k === 'cat' ? 'The cat drops something at your feet, and looks very pleased.' : pick(GIVE, r)); } }
  return { lines, item };
}
export function councilChat(isArduan, r = Math.random) {
  return { lines: [pick(isArduan ? COUNCIL_ARDUAN : COUNCIL, r)], item: null };
}
