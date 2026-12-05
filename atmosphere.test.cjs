const assert = require('node:assert/strict');
const A = require('./atmosphere.js');

// weather: valid values, changes every single day, and all three kinds turn up
let prev = null; const seen = {};
for (let i = 0; i < 1500; i++) {
  const w = A.weatherForDay(i);
  assert.ok(A.WEATHERS.includes(w));
  if (prev) assert.notEqual(w, prev, 'weather repeated on day ' + i);
  prev = w; seen[w] = (seen[w] || 0) + 1;
}
for (const w of A.WEATHERS) assert.ok(seen[w] > 250, w + ' too rare: ' + seen[w]);
assert.equal(A.weatherForDay(700), A.weatherForDay(700));

// every game and every device agree on a day
assert.equal(A.dayIndex(new Date(2024, 0, 1, 23, 59)), 0);
assert.equal(A.dayIndex(new Date(2024, 0, 2, 0, 1)), 1);

// time of day
assert.equal(A.timeForHour(4), 'night'); assert.equal(A.timeForHour(5), 'morning');
assert.equal(A.timeForHour(11), 'morning'); assert.equal(A.timeForHour(12), 'afternoon');
assert.equal(A.timeForHour(17), 'afternoon'); assert.equal(A.timeForHour(18), 'night'); assert.equal(A.timeForHour(0), 'night');

// rooms vs outdoors, and winter pictures
const indoor = ['ship-dining.jpg', 'castle-ballroom.jpg', 'treehouse-kitchen.jpg', 'academy-atrium.jpg', 'room-day.jpg', 'workshop.jpg', 'ship-below.jpg', 'galley.jpg', 'shoes.jpg', 'byzantine-library-fall.jpg', 'ship-hall-left.jpg', 'x/backdrops/palace-hall.jpg?v=2'];
const outdoor = ['ship-deck.jpg', 'castle-valley.jpg', 'lavender-fields.jpg', 'promenade.jpg', 'street.jpg', 'forest.jpg', 'skycity.jpg', 'harbour-town.jpg', 'island-beach.jpg', 'byzantine-balcony.jpg', 'palace-grounds.jpg', 'valley.jpg'];
indoor.forEach(n => assert.equal(A.classifyScene(n).indoor, true, n));
outdoor.forEach(n => assert.equal(A.classifyScene(n).indoor, false, n));
assert.equal(A.classifyScene('lavender-fields-winter.jpg').winter, true);
assert.equal(A.classifyScene('lavender-fields.jpg').winter, false);
console.log('atmosphere ok');
