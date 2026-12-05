// Friends who talk to each other while they walk. Everything a writer might change is in the EXCHANGES table.
// Walker numbers match WALKERS in game.js: 0 Ember, 1 Lila-Bella, 2 Cashamir, 3 Zen, 4 Brielle.
//
// The family and the couples (so the banter rings true):
//   Zen is Ember's brother and Lila-Bella is Ember's sister. Zen and Brielle are a couple who tease each other
//   gently, and Zen is always doing something nervous with his hands. Ember and Cashamir are a couple too.
//
// An exchange is { need, at?, lines }.
//   need   walker numbers who must all be in the party for it to be told
//   at     optional text that the place's name must contain (a place's own chatter is preferred when there is some)
//   lines  what is said, one speech bubble each. "Name: words" is speech; anything else is told about a friend
//          (Zen fiddling with his cuff), and shows in italics.
(() => {
'use strict';
const NAMES = ['Ember', 'Lila-Bella', 'Cashamir', 'Zen', 'Brielle'];

const EXCHANGES = [
  // ---- Zen and Brielle: gentle teasing, and Zen's nerves ----
  { need: [3, 4], lines: ['Zen straightens his collar. Then straightens it again.', 'Brielle: It was straight the first time, you know.', 'Zen: I was just making sure. It’s a very important collar.'] },
  { need: [3, 4], lines: ['Brielle: You’re humming again.', 'Zen: Am I? I do that when I’m… thinking.', 'Brielle: You do it when you’re nervous. It’s adorable. Don’t stop.'] },
  { need: [3, 4], lines: ['Zen: Do I look all right? Is my hair doing something strange?', 'Brielle: It’s doing the same strange thing it always does.', 'Zen: That is not the comfort I was hoping for.'] },
  { need: [3, 4], lines: ['Zen taps his fingers against his sleeve, one two three, one two three.', 'Brielle: Are you waltzing with your arm?', 'Zen: Practising. Only a little. Mostly with my arm.'] },
  { need: [3, 4], lines: ['Brielle: I think you’ve checked your pocket watch five times since the last corner.', 'Zen: Four. And it’s a very reliable watch, I just like to… check it.', 'Brielle: It says exactly what it said a minute ago, Zen.'] },
  { need: [3, 4], lines: ['Zen: Brielle, what if I say the wrong thing today?', 'Brielle: Then I’ll laugh, and you’ll turn pink, and we’ll carry on.', 'Zen: …I do turn pink, don’t I.', 'Brielle: Like a rose. I like it.'] },
  { need: [3, 4], lines: ['Zen twirls his ring around his finger, round and round.', 'Brielle: If you spin that any faster, it will take off.', 'Zen: It’s keeping me calm! Mostly.'] },
  { need: [3, 4], lines: ['Brielle: Race you to the end of the path?', 'Zen: In these shoes? I would trip over my own cape.', 'Brielle: That’s what makes it a fair race.'] },
  { need: [3, 4], lines: ['Zen: You’re quiet. Is something wrong?', 'Brielle: I’m just enjoying watching you not notice you’re holding my hand.', 'Zen: Oh! I… I was going to mention that.'] },
  { need: [3, 4], lines: ['Zen bounces on his heels, waiting for no one in particular.', 'Brielle: Whatever you’re about to ask me, the answer is probably yes.', 'Zen: How did you… I wasn’t going to… all right, would you like to walk the long way round?'] },
  { need: [3, 4], lines: ['Brielle: Do you remember what you said when we first met?', 'Zen: I said something clever, I’m sure.', 'Brielle: You said “Pleasure, I mean hello,” and then bowed to a lamp.', 'Zen: It was a very tall lamp.'] },
  { need: [3, 4], lines: ['Zen tugs at his cuff until it sits just so.', 'Brielle: You know I’d like you in a potato sack, don’t you?', 'Zen: A potato sack would be much more comfortable, to be honest.'] },
  { need: [3, 4], lines: ['Zen: I made you something. It isn’t finished. It may never be finished. Please don’t look.', 'Brielle: I’m looking at the sky. Very hard. Completely not looking.', 'Zen: Your eyes are going to your left pocket. I can see them doing it.'] },

  // ---- Zen with his sisters ----
  { need: [3, 0], lines: ['Ember: Zen, you’re doing the thing with your sleeve again.', 'Zen: I’m not doing anything with my sleeve.', 'Ember: You did it at the Midsummer ball too. Half the room noticed.', 'Zen: Half the room notices everything. It’s terrifying.'] },
  { need: [3, 1], lines: ['Lila-Bella: Zen, hold still, you’ve got a leaf in your hair.', 'Zen: Where? Is it a big leaf? Is it a dignified leaf?', 'Lila-Bella: It’s a small, silly leaf. Like its owner.'] },
  { need: [3, 0], lines: ['Zen: Ember, do you remember when we hid in the castle pantry and ate a whole cake?', 'Ember: You ate most of it. I ate the cherry on top and the blame.', 'Zen: …I never did say thank you for that.'] },
  { need: [3, 1], lines: ['Zen cracks his knuckles, one at a time.', 'Lila-Bella: Don’t do that, you sound like a squirrel in the walls.', 'Zen: A very nervous squirrel, I’ll grant you.'] },
  { need: [3, 0, 1], lines: ['Lila-Bella: Ember, quick, what’s the funniest thing Zen ever did at breakfast?', 'Ember: The time he buttered his napkin and tried to eat his spoon.', 'Zen: I was concentrating on something else! I was… thinking about the ball!', 'Lila-Bella: You were thinking about Brielle.', 'Zen: …I was thinking about the ball.'] },
  { need: [3, 0], lines: ['Zen: You’ll tell me if I’m ever being silly, won’t you?', 'Ember: Always. Loudly. With witnesses.', 'Zen: That’s exactly what I was afraid of.'] },

  // ---- Ember and Cashamir ----
  { need: [0, 2], lines: ['Cashamir: Ember, you’ve got a smudge of lavender on your nose.', 'Ember: Have I? Where?', 'Cashamir: There. No, a little to the… may I?', 'Ember: You’re blushing, Cashamir.'] },
  { need: [0, 2], lines: ['Ember: Do you know you hum when you’re happy?', 'Cashamir: I do not.', 'Ember: You’re doing it right now.', 'Cashamir: Then I must be very happy.'] },
  { need: [0, 2], lines: ['Cashamir: I was thinking about a song I’d like to play for you.', 'Ember: What kind of song?', 'Cashamir: The kind that takes all evening. And ends with you laughing at my wrong notes.'] },
  { need: [0, 2], lines: ['Ember: The lake is the first thing I think of when I think of you.', 'Cashamir: And what’s the second?', 'Ember: The way you take the long path so we can talk for longer.', 'Cashamir: You noticed. I’d hoped you wouldn’t.'] },
  { need: [0, 2], lines: ['Cashamir: Would you like to dance later? Or sail? Or simply sit very still and watch the water?', 'Ember: All three, in that order.', 'Cashamir: A woman with a plan. I’m in love with you more every day.'] },
  { need: [0, 2], lines: ['Ember: Is it strange that I’m not tired at all?', 'Cashamir: Not at all. Good company has a way of doing that.', 'Ember: Then you must be the least tiring company in the realm.'] },
  { need: [0, 2, 1], lines: ['Lila-Bella: Cashamir, you’re looking at my sister again.', 'Cashamir: I’m looking at the horizon.', 'Lila-Bella: The horizon has very nice hair, apparently.', 'Ember: Lila-Bella!'] },
  { need: [2, 1], lines: ['Lila-Bella: If you ever make Ember cry, I know where the villa kitchen keeps all the pepper.', 'Cashamir: Noted. Should I be frightened?', 'Lila-Bella: A little. It’s sisterly.'] },
  { need: [2, 3], lines: ['Cashamir: Zen, will you be dancing tonight?', 'Zen: Me? Oh, I might. If Brielle asks. Or if I’m asked. Or not at all, and then I’ll stand near the cake.', 'Cashamir: A noble plan. I’ll stand there with you.'] },

  // ---- Lila-Bella and Ember, as sisters ----
  { need: [1, 0], lines: ['Lila-Bella: Ember, I think I’m going to be famous for my cakes.', 'Ember: You burnt the last one.', 'Lila-Bella: It was a famous burn. People will talk about it.'] },
  { need: [1, 0], lines: ['Ember: Lila-Bella, you’ve got flour on your cheek.', 'Lila-Bella: I know. I’m saving it for later.', 'Ember: For what?', 'Lila-Bella: For whoever laughs first.'] },
  { need: [1, 0], lines: ['Lila-Bella: Tell me something nobody knows.', 'Ember: I once tried to teach a squirrel to bow.', 'Lila-Bella: Did it work?', 'Ember: It bowed. Then it stole my hat.'] },
  { need: [1, 0], lines: ['Lila-Bella: Do you ever think about how big the realm is?', 'Ember: Every time I turn a corner and find a new door.', 'Lila-Bella: Good. I’d like to open all of them with you.'] },
  { need: [1, 4], lines: ['Brielle: Lila-Bella, how do you keep your braid so neat?', 'Lila-Bella: Patience, a little honey and a very firm ribbon.', 'Brielle: Honey in the hair?', 'Lila-Bella: Sit still and I’ll show you.'] },
  { need: [1, 4], lines: ['Lila-Bella: Brielle, what’s he like when it’s only the two of you?', 'Brielle: Zen? He’s the funniest, calmest man in the world.', 'Lila-Bella: Zen?! Calm?', 'Brielle: He’s only nervous when the room is full of people. Or when he’s thinking about me.'] },
  { need: [4, 0], lines: ['Brielle: Ember, I have a confession.', 'Ember: Go on.', 'Brielle: I like your brother very much, and I’m terrified he’ll notice.', 'Ember: He knows. He just can’t say it without checking his watch.'] },
  { need: [4, 0], lines: ['Ember: Are you enjoying the walk, Brielle?', 'Brielle: Very much. The air smells of rain and honey.', 'Ember: That’s Lila-Bella’s pocket.', 'Brielle: Then I take it back. The air smells of cake.'] },
  { need: [4, 2], lines: ['Cashamir: Brielle, how long will it take Zen to ask you to waltz?', 'Brielle: With luck, by the end of the year.', 'Cashamir: I’ll wager a week.', 'Brielle: I’ll wager he faints.'] },

  // ---- everyone together ----
  { need: [0, 1, 2], lines: ['Lila-Bella: I vote we find a picnic spot soon.', 'Cashamir: Seconded. I brought lemonade.', 'Ember: You brought lemonade and didn’t tell us?', 'Cashamir: I wanted to be a surprise.', 'Lila-Bella: You’re always a surprise. Mostly a nice one.'] },
  { need: [3, 4, 0], lines: ['Zen: I’ve been thinking we should have a plan.', 'Ember: We’re walking. That’s a plan.', 'Brielle: A very good one. It has legs.', 'Zen fiddles with the buttons on his coat, counting them under his breath.'] },
  { need: [0, 1, 3], lines: ['Lila-Bella: Race to the next corner! Loser carries the picnic basket.', 'Zen: I’m not racing in my good boots!', 'Ember: Then you’ll be carrying it.', 'Zen: That’s… that’s unfair. And clever. I’ll race.'] },
  { need: [0, 4, 2], lines: ['Brielle: What does everyone want most today?', 'Ember: A quiet picnic.', 'Cashamir: A good song.', 'Brielle: A walk where Zen doesn’t straighten his collar.', 'Cashamir: Ask for something possible, Brielle.'] },
  { need: [3, 1, 4], lines: ['Lila-Bella: Zen, you should be braver around Brielle.', 'Zen: I am brave! I’m extremely brave, I’m just practising quietly.', 'Brielle: He practises on the lamp posts.', 'Zen: They never judge me. That’s why.'] },

  // ---- in particular places ----
  { need: [0, 1], at: 'Lilac Fields', lines: ['Lila-Bella: The lavender smells so good here I could eat it.', 'Ember: Please don’t. You’ll sneeze purple.', 'Lila-Bella: That would be fun, actually.'] },
  { need: [3, 4], at: 'Lilac Fields', lines: ['Zen picks a sprig of lavender and doesn’t know what to do with it.', 'Brielle: Is that for me?', 'Zen: It’s… for the road. For you. For the road, for you.', 'Brielle: Thank you. It’s the loveliest road flower I’ve ever had.'] },
  { need: [0, 2], at: 'Lilac Fields', lines: ['Cashamir: The fields look like a painting. Or maybe a song.', 'Ember: Which one?', 'Cashamir: Whichever has you in it.'] },
  { need: [0, 1, 4], at: 'Village', lines: ['Brielle: Look, Lorelei’s window has a new gown! The one with the little pearls.', 'Lila-Bella: Eason sent her the pearl buttons yesterday. Very kind of him, I thought.', 'Ember: Eason is kind to everyone who buys ribbon.', 'Lila-Bella: He’s kind to one person’s ribbon in particular, I think.'] },
  { need: [3, 4], at: 'Village', lines: ['Zen peers into the bakery window and drums his fingers on the glass.', 'Brielle: One honey pastry. That’s all I’m asking.', 'Zen: I’ll buy two. Then it won’t be rude to eat one before you.', 'Brielle: That’s not how rudeness works, but I’ll allow it.'] },
  { need: [0, 2], at: 'Village', lines: ['Cashamir: The market fountain is lovely, isn’t it?', 'Ember: It’s the sound I hear when I can’t sleep. It makes me feel at home.', 'Cashamir: Then I’ll listen with you.'] },
  { need: [0, 1], at: 'Village', lines: ['Lila-Bella: I wonder who Eason is making that hat for.', 'Ember: It’s lilac. And very small.', 'Lila-Bella: Lilac, like Lorelei’s ribbon. A coincidence, I’m sure.'] },
  { need: [3, 4], at: 'Castle Hall', lines: ['Zen: The hall is much bigger when you’re walking in it with someone.', 'Brielle: Is that why you walk so close to me?', 'Zen: I walk close for… structural reasons.', 'Brielle: Of course. Very sturdy walls in here.'] },
  { need: [3, 0], at: 'Ballroom', lines: ['Zen: Ember, would you take a turn around the floor with me?', 'Ember: You want me to dance with you?', 'Zen: Brielle’s watching. I’d like to practise without an audience of one.', 'Ember: Brother, she’s still watching.'] },
  { need: [0, 2], at: 'Ballroom', lines: ['Cashamir: There’s a spot on the dance floor that sings if you stand on it.', 'Ember: Show me.', 'Cashamir: Right there. Ah. No. A little to the left.', 'Ember: I think you were trying to hold my hand.'] },
  { need: [1, 0], at: 'Kitchen', lines: ['Lila-Bella: If Evelynn lets me stay, I could bake a hundred cakes.', 'Ember: You’d eat ninety of them.', 'Lila-Bella: Yes, but think of the ten.'] },
  { need: [2, 0], at: 'Villa', lines: ['Cashamir: Welcome home, Ember. It’s always better with you in it.', 'Ember: It’s funny. I’ve only been here a few times and it already feels like mine too.', 'Cashamir: Then it is.'] },
  { need: [3, 4], at: 'Villa', lines: ['Zen: Is this the villa? It’s very grand. Is it too grand? Should I stand differently?', 'Brielle: You’re standing fine.', 'Zen: I’m holding my hands behind my back so I stop fidgeting.', 'Brielle: Zen, that’s the fidget.'] },
  { need: [1, 2], at: 'Villa', lines: ['Lila-Bella: Does the villa kitchen make cakes?', 'Cashamir: Not as good as yours, I’d imagine. Dessert is the one thing I never trust the cook with.', 'Lila-Bella: You’re my favourite brother-in-law-to-be.', 'Cashamir: I… we haven’t… Lila-Bella!'] },
  { need: [0, 4], at: 'Library', lines: ['Brielle: I could live in a library and be perfectly happy.', 'Ember: With a ladder on wheels and a blanket?', 'Brielle: And someone nearby turning the pages the wrong way.'] },
  { need: [3, 4], at: 'Library', lines: ['Zen: Shh. Libraries are very serious places.', 'Brielle: You’re whispering about the weather.', 'Zen: I’m whispering about everything. It’s safer.'] },
];

const recent = [];   // the last few told, so a walk doesn't repeat itself
function eligible(members, place) {
  const have = new Set(members);
  const fits = e => e.need.every(i => have.has(i));
  const mine = EXCHANGES.filter(e => e.at && place && place.includes(e.at) && fits(e));
  const any = EXCHANGES.filter(e => !e.at && fits(e));
  return { mine, any };
}
// choose what the party says next: its place's own chatter about half the time when there is some, never one from the last dozen
function next(members, place, rnd = Math.random) {
  const { mine, any } = eligible(members, place);
  const fresh = list => list.filter(e => !recent.includes(e));
  let pool = mine.length && rnd() < .55 ? fresh(mine) : [];
  if (!pool.length) pool = fresh(any);
  if (!pool.length) pool = fresh(mine);
  if (!pool.length) { recent.length = 0; pool = any.length ? any : mine; }
  if (!pool.length) return null;
  const e = pool[Math.floor(rnd() * pool.length)];
  recent.push(e); if (recent.length > 12) recent.shift();
  return e.lines.slice();
}
// how long a bubble stays up: time to read it
const linger = text => Math.min(6.5, 2.4 + text.length * .045);
const isSpeech = line => NAMES.some(n => line.startsWith(n + ':'));

window.EmberChatter = { next, linger, isSpeech, EXCHANGES, NAMES, _test: { recent } };
})();
