(() => {
'use strict';
// ---- stage constants (logical 960x540) ----
const VW = 960, VH = 540;
const BG_H = 600;              // backgrounds are drawn a little taller than the stage, so each place scrolls
const WALK = 210, HURRY = 340, CYCLE = 120;   // px walked per full walk cycle, whatever the frame count
const SAMPLE = 3, SPACING = 108; // party trail: followers walk SPACING px behind each other along the leader's path
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each place: `yoff` lifts the painting so its landmarks stay in frame, `ground` is where feet go,
// `scale` (default 1) sizes the party to the painting: the rooms are painted much closer up than the outdoors.
const PLACES = [
  { name: 'DeVine Palace', img: 'backgrounds/castle-valley.jpg', yoff: -24, ground: 506, ambient: 'birds',
    spots: [[.07, 'An old oak shades the road out of the valley.'], [.42, 'Waterfalls tumble beneath the old stone bridges.'], [.86, 'The castle gate stands open today.']],
    doors: [[.07, 19, .9, 'Take the road to Azurea', 'The road under the old oak leads out of the valley, all the way to Azurea, the blue continent.'],
      [.35, 'picnic', null, 'Have a picnic by the waterfalls', 'The grass is soft and green beside the waterfalls. A perfect spot for a picnic.'],
      [.64, 'play', 'garden', 'Tend the royal gardens', 'The royal rose gardens bloom along the castle path. Old Bramble the gardener could use a hand.'],
      [.86, 8, .8, 'Enter the castle', 'The open castle gate leads into the sage-green dove hall.']] },
  { name: 'Lilac Fields', img: 'backgrounds/lavender-fields.jpg', yoff: -56, ground: 492, ambient: 'butterflies',
    spots: [[.09, 'A dry-stone wall and an old fence mark the edge of the fields.'], [.37, 'Far off, a little castle sits on the lake shore.'], [.75, 'The village rooftops rise beyond the lavender. A path leads to the market square.']],
    doors: [[.82, 7, .06, 'Visit Lilac Fields Village', 'Follow the lavender-lined path into the village market square.'],
      [.22, 'play', 'horses', 'Visit Annalise’s horses', 'Annalise’s horses graze in the paddock beside the old fence.'],
      [.4, 'picnic', null, 'Have a picnic in the lavender', 'A sunny patch of grass among the lavender, just right for a blanket.'],
      [.55, 'play', 'festival', 'Join the Lilac Festival', 'Bunting and music: the Lilac Festival is under way in the fields.']] },
  { name: 'Emerald Forest', img: 'backgrounds/aspen-meadow.jpg', yoff: -36, ground: 500, ambient: 'leaves',
    spots: [[.1, 'White aspens whisper in the breeze.'], [.52, 'A mountain lake glitters between the pines.']],
    doors: [[.73, 3, .51, 'Climb into the treehouse', 'A treehouse with a spiral stair winds up the great tree.'],
      [.3, 'picnic', null, 'Have a picnic by the lake', 'Soft grass runs down to the mountain lake. Evelynn’s picnic basket is ready.'],
      [.58, 'play', 'treehouse', 'Play at the treehouse', 'Berry bushes, shy woodland animals and games among the aspens around the treehouse.']] },
  // Treehouse rooms (`inside` = the outdoor place they belong to). Their edges are walls unless `left`/`right` names a room.
// Downstairs is the kitchen; upstairs the three bedrooms run in a row: Rose | Loft | Mountain.
  { name: 'Kitchen', inside: 2, img: 'backgrounds/treehouse-kitchen.jpg', yoff: -50, ground: 534, scale: 2.05, ambient: 'motes',
    spots: [[.2, 'Bread and flowers wait on the long kitchen table.'], [.88, 'Cushions heaped on a sofa by the window.']],
    doors: [[.51, 2, .73, 'Go back outside', 'The front door opens onto the spiral stair.'], [.7, 5, .9, 'Climb the stairs', 'The stairs wind up around the trunk.'],
      [.18, 'play', 'kitchen', 'Bake, cook & plan a picnic', 'Evelynn has set out flour, butter and the picnic basket on the long kitchen table.']] },
  { name: 'Mountain Bedroom', inside: 2, img: 'backgrounds/treehouse-study.jpg', yoff: -50, ground: 534, scale: 2.05, ambient: 'motes', left: 5,
    spots: [[.18, 'A big bed piled with quilts, lit by an old lantern.'], [.52, 'A window seat looks out to the mountains.'], [.83, 'A writing desk, with a chair pulled up to it.'], [.03, 'Back through to the loft bedroom.']] },
  { name: 'Loft Bedroom', inside: 2, img: 'backgrounds/treehouse-loft.jpg', yoff: -50, ground: 534, scale: 2.05, ambient: 'motes', left: 6, right: 4,
    spots: [[.08, 'A little balcony hangs over the treetops. The rose bedroom is just beyond.'], [.42, 'A bed draped in white curtains.'], [.66, 'Shelves of books grow right out of the trunk.']],
    doors: [[.9, 3, .7, 'Go down to the kitchen', 'The ladder goes down to the kitchen. Another bedroom lies beyond it.']] },
  { name: 'Rose Bedroom', inside: 2, img: 'backgrounds/treehouse-rose.jpg', yoff: -50, ground: 534, scale: 2.05, ambient: 'motes', right: 5,
    spots: [[.2, 'A canopy bed in rose and cream.'], [.45, 'Sunlight pours through the arched window.'], [.7, 'The balcony doors stand open to the treetops.'], [.96, 'The loft bedroom is through here.']],
    doors: [[.57, 'dress', null, 'Dress up Ember', "Lila-Bella has laid out Ember's gowns by the mirror."]] },
  { name: 'Lilac Fields Village', inside: 1, area: 'in the village', img: 'backgrounds/lavender-village.jpg', yoff: -30, ground: 480, scale: .8, ambient: 'butterflies',
    leftExit: [1, .82], right: 17,
    spots: [[.07, 'The carpenter displays hand-carved toys and wooden treasures.'],
      [.25, 'Warm bread and honey pastries fill the bakery windows.'],
      [.44, 'Water splashes into the market fountain, surrounded by lavender and flowers.'],
      [.63, 'Ruffled gowns fill the dressmaker’s windows. Ember stops to admire them.'],
      [.78, 'Gold and gemstones sparkle in the jeweller’s window.'],
      [.93, 'The haberdasher has ribbons, buttons, spools of thread and hats for sale.']],
    doors: [[.03, 1, .82, 'Return to Lilac Fields', 'The path back to the Lilac Fields starts at the edge of the square.'],
      [.1, 'play', 'carpenter', 'Visit the carpenter’s shop', 'Master Tobias the carpenter waves you into his workshop.'],
      [.44, 'play', 'stage', 'Star in a village play', 'A little stage stands beside the fountain. The players are looking for a leading lady.'],
      [.63, 'play', 'dress', 'Make a dress at the dress shop', 'Lorelei’s dress shop is full of silks and ruffles.'],
      [.88, 'play', 'haberdashery', 'Visit the haberdashery', 'Ribbons, buttons and hats fill Eason’s haberdashery.'],
      [.96, 17, .06, 'Continue along the village street', 'The village continues to the right, past the inn, bookshop and café.']] },
  { name: 'Castle Hall', inside: 0, area: 'inside the castle', img: 'backgrounds/castle-hall.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', left: 9,
    spots: [[.03, 'The ballroom lies to the left, through the grand archway.'], [.25, 'Sage-green tapestries and white dove banners hang above cushioned benches.'],
      [.5, 'A sweeping staircase rises beneath the great arched window.'], [.73, 'Polished armour stands guard beside the castle doors.']],
    doors: [[.1, 9, .9, 'Go left into the ballroom', 'The left archway opens into the royal ballroom.'],
      [.5, 10, .5, 'Go up the grand staircase', 'Climb the grand staircase to the landing and the two upstairs corridors.'],
      [.3, 'play', 'royal-kitchen', 'Help in the royal kitchens', 'A servants’ door beside the benches leads down to the royal kitchens.'],
      [.8, 0, .86, 'Return to DeVine Palace', 'The castle doors lead back out into the valley.']] },
  { name: 'Royal Ballroom', inside: 0, area: 'inside the castle', img: 'backgrounds/castle-ballroom.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', right: 8,
    spots: [[.08, 'A grand piano waits beside the fireplace.'], [.3, 'Crystal chandeliers scatter golden light across the marble.'],
      [.5, 'The wide dance floor shines beneath the blue-and-gold banners.'], [.75, 'Tall windows look over the lake and distant mountains.'],
      [.96, 'The castle hall is through the archway on the right.']],
    doors: [[.9, 8, .1, 'Go right to the castle hall', 'Return through the right archway to the castle hall.'],
      [.5, 'play', 'royal-event', 'Host a royal event', 'The ballroom is yours to fill with music, candles and guests.']] },
  // The landing is only the marble between the two staircases, set back from the steps at the front of the
  // painting: the painting is drawn 1.45x (`zoom`, top cropped by `yoff`) so that floor meets the party's feet,
  // and `walk` keeps them between the staircase posts; walking past either post takes that staircase.
  { name: 'Castle Stair Landing', inside: 0, area: 'upstairs in the castle', img: 'backgrounds/castle-landing.jpg', zoom: 1.45, yoff: -163, ground: 515, walk: [.33, .67], scale: 1.15, ambient: 'motes', left: 11, right: 12,
    spots: [[.5, 'From the stair landing, the two corridors lead left and right. The lake glitters beyond the great window.']],
    doors: [[.35, 11, .865, 'Take the left staircase to the left corridor', 'The left staircase leads to the light-green bedroom and the nursery wing.'],
      [.5, 8, .5, 'Go down to the castle hall', 'The grand staircase leads back down to the castle hall.'],
      [.65, 12, .875, 'Take the right staircase to the right corridor', 'The right staircase leads to the opposite corridor and the dark-green bedroom.']] },
  { name: 'Left Castle Corridor', inside: 0, area: 'upstairs · left wing', img: 'backgrounds/castle-corridor-left.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', right: 10,
    spots: [[.2, 'Sage-green dove banners line the corridor beside the green and pink bedrooms.'], [.65, 'White flowers and sage-green cushioned benches sit beneath the golden tapestries.']],
    doors: [[.865, 10, .36, 'Return to the stair landing', 'The staircase leads back to the central landing.'],
      [.12, 13, .08, 'Enter the light-green bedroom', 'The light-green bedroom is beside the nursery.'],
      [.365, 16, .7, 'Enter the pink bedroom', 'The open archway leads into the pink bedroom.'],
      [.7, 15, .9, 'Enter the nursery and playroom', 'The royal children’s playroom is next to the light-green bedroom.']] },
  { name: 'Right Castle Corridor', inside: 0, area: 'upstairs · right wing', img: 'backgrounds/castle-corridor-right.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', left: 10,
    spots: [[.2, 'Sage-green dove banners hang beside the library arches.'], [.53, 'White flowers and mountain tapestries decorate the corridor.']],
    doors: [[.12, 18, .79, 'Enter the castle library', 'Bookshelves and reading tables wait through the library archway.'],
      [.365, 18, .79, 'Enter the library reading room', 'The second library archway opens beside the reading tables.'],
      [.7, 14, .9, 'Enter the dark-green bedroom', 'The dark-green bedroom is on this side of the castle, across from the light-green bedroom wing.'],
      [.875, 10, .64, 'Return to the stair landing', 'The staircase leads back to the central landing.']] },
  { name: 'Light-Green Bedroom', inside: 0, area: 'upstairs · left wing', img: 'backgrounds/castle-bedroom-light.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', right: 15,
    spots: [[.25, 'Pale green curtains drape the carved canopy bed.'], [.6, 'The writing desk looks out over the mountains and lake.'],
      [.78, 'A cushioned chaise and a gold-framed mirror catch the sunlight.']],
    doors: [[.08, 11, .12, 'Return to the left corridor', 'The bedroom door opens onto the left corridor.'],
      [.9, 15, .08, 'Go next door to the nursery', 'The adjoining room is the royal children’s playroom.'],
      [.75, 'dress', null, 'Dress up Ember', "Lila-Bella has laid out Ember's gowns by the gold-framed mirror."],
      [.25, 'bed', null, 'Go to bed', 'The canopy bed is turned down, with its pale green curtains drawn back.']] },
  { name: 'Dark-Green Bedroom', inside: 0, area: 'upstairs · right wing', img: 'backgrounds/castle-bedroom-dark.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.25, 'Deep green velvet and golden embroidery cover the canopy bed.'], [.52, 'A writing desk stands beneath the great arched window.'],
      [.78, 'Books fill the alcove beside a sofa and a glowing fireplace.']],
    doors: [[.9, 12, .7, 'Return to the right corridor', 'The bedroom door opens onto the opposite corridor.']] },
  { name: 'Royal Children’s Playroom', inside: 0, area: 'upstairs · left wing', img: 'backgrounds/castle-playroom.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', left: 13, right: 16,
    spots: [[.08, 'A rocking horse and shelves of cuddly animals wait beside the toy cupboards.'],
      [.3, 'Soft cushions and a little reading nook make a cosy corner.'],
      [.45, 'A miniature castle fills the play table, surrounded by toy knights and animals.'],
      [.65, 'Sunlight pours over the window seat and the little drawing table.'],
      [.88, 'A green-and-cream play tent is piled with cushions and soft toys.']],
    doors: [[.08, 13, .9, 'Go next door to the light-green bedroom', 'The light-green bedroom adjoins the nursery on the left.'],
      [.7, 11, .7, 'Return to the left corridor', 'The playroom door opens onto the same corridor as the light-green bedroom.'],
      [.94, 16, .08, 'Go right to the pink bedroom', 'The pink bedroom is next door, on the right of the playroom.']] },
  { name: 'Pink Bedroom', inside: 0, area: 'upstairs · left wing', img: 'backgrounds/castle-bedroom-pink.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes', left: 15,
    spots: [[.15, 'A writing desk and armchair stand beside the pink walls and golden banners.'],
      [.45, 'A cushioned window seat looks out over the lake and mountains.'],
      [.75, 'Soft pink curtains frame the ivory-and-gold bed.']],
    doors: [[.08, 15, .94, 'Go left to the playroom', 'The royal children’s playroom is next door on the left.'],
      [.7, 11, .365, 'Return to the left corridor', 'The bedroom archway opens onto the sage-green corridor.']] },
  { name: 'Lilac Fields Village · Inn Street', inside: 1, area: 'in the village', img: 'backgrounds/lavender-village-inn.jpg', yoff: -30, ground: 480, scale: .8, ambient: 'butterflies', left: 7,
    spots: [[.08, 'The shoemaker displays slippers and sturdy walking shoes.'],
      [.26, 'Wooden rocking horses and colourful toys fill the toy shop.'],
      [.42, 'Books spill onto tables outside the village bookshop.'],
      [.64, 'The inn welcomes travellers with flower-covered balconies and seats in the sunshine.'],
      [.83, 'The flower shop is fragrant with lavender and fresh blossoms.'],
      [.96, 'The café serves tea and pastries beside the cobbled street.']],
    doors: [[.03, 7, .94, 'Return to the market square', 'The first village square is back along the street to the left.'],
      [.11, 'play', 'shoes', 'Visit the shoe shop', 'Leighton the shoemaker has slippers, dancing shoes and boots.'],
      [.26, 'play', 'toys', 'Visit the toy shop', 'Benton the toy maker’s shop is full of teddies, kites and music boxes.'],
      [.42, 'play', 'books', 'Browse the bookshop', 'Mabel the bookseller can find you the perfect book.']] },
  { name: 'Castle Library', inside: 0, area: 'upstairs · right wing', img: 'backgrounds/castle-library.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.2, 'Tall shelves hold books and scrolls beside the reading tables.'], [.48, 'Cushioned sofas overlook the mountains through the great windows.'], [.92, 'A stone staircase climbs to the upper bookshelves.']],
    doors: [[.79, 12, .12, 'Return to the right corridor', 'The library door leads back to the sage-green dove corridor.']] },
  // ---- Azurea, the blue continent (reached by the old-oak road out of DeVine Palace) ----
  // Shop Street | Village Square, with the Sapphire Castle across the lake from the square. `zoom` draws a painting
  // larger (top cropped by `yoff`) so its walkway meets the party's feet; `walk` keeps them on the castle terrace.
  { name: 'Azurea · Village Square', inside: 'azurea', area: 'in Azurea', img: 'backgrounds/azurea-square.jpg', yoff: -30, ground: 498, scale: .85, ambient: 'birds',
    left: 20, rightExit: [0, .1],
    spots: [[.06, 'A market stall under a green awning, piled with fruit and flowers.'], [.24, 'Climbing roses frame the arched doors of the old houses.'],
      [.4, 'A carved bench looks out over the water.'], [.82, 'Stone steps climb to a house hung with white flowers.']],
    doors: [[.52, 21, .5, 'Walk to the Sapphire Castle', 'Across the lake, the Sapphire Castle rises in white and blue above the waterfalls.'],
      [.94, 0, .1, 'Take the road home', 'The road home leads back to DeVine Palace and Ember’s land.']] },
  { name: 'Azurea · Shop Street', inside: 'azurea', area: 'in Azurea', img: 'backgrounds/azurea-shops.jpg', zoom: 1.2, yoff: -133, ground: 515, scale: .8, ambient: 'butterflies',
    right: 19,
    spots: [[.06, 'The bookbinder’s window is stacked with leather-bound books.'], [.27, 'Fresh loaves and pastries fill the bakery shelves.'],
      [.43, 'A fountain splashes in the little square, with the castle beyond.'], [.64, 'Blue and white gowns glow in the dressmaker’s windows.'],
      [.8, 'Diamonds and sapphires sparkle at the jeweller’s.'], [.95, 'The herbalist sells flowers, teas and scented oils.']] },
  { name: 'Sapphire Castle', inside: 'azurea', area: 'in Azurea', img: 'backgrounds/azurea-castle.jpg', zoom: 1.1, yoff: -74, ground: 520, walk: [.12, .88], scale: .9, ambient: 'birds',
    leftExit: [19, .52], rightExit: [19, .52],
    spots: [[.3, 'Waterfalls spill from the castle rocks into the sapphire lake.'], [.5, 'A marble causeway, set with a blue compass star, leads up to the castle gate.'],
      [.72, 'Domed pavilions and arched bridges link the little islands.']],
    doors: [[.16, 19, .52, 'Back to the village square', 'The terrace steps lead back to Azurea’s village square.']] },
  // ---- Byzantine: Cashamir's villa on a mountain lake. One painting serves two places: the lakeside promenade, and
  // (drawn closer with `zoom`) the villa terrace (place 30), reached by the steps at the right-hand end of the promenade.
  { name: 'Cashamir’s Villa · Lakeside', inside: 'byzantine', area: 'in Byzantine', img: 'backgrounds/byzantine-villa.jpg', zoom: 1.35, yoff: -38, ground: 505, walk: [.76, .99], scale: .7, ambient: 'birds',
    spots: [[.8, 'Waterfalls tumble down the green mountains into the still blue lake.'], [.9, 'Pink blossom spills over the old stone arcades.'],
      [.97, 'High above the water, the golden villa looks out across the lake.']],
    doors: [[.775, 0, .1, 'Take the boat home', 'A little boat waits at the landing to carry the party back to DeVine Palace.'],
      [.86, 'play', 'boating', 'Go boating on the lake', 'A little sailboat is tied up at the villa landing.'],
      [.945, 30, .95, 'Climb the steps to the villa', 'Stone steps wind up from the lake to the villa’s flowered terrace.'],
      [.8, 'palace-grounds', .1, 'Walk to the Byzantine Palace', 'A meadow path leads along the shore to the cream-and-gold Byzantine Palace.']] },
  // ---- inside Cashamir's villa: the photographed rooms, entered from the villa terrace ----
  { name: 'Cashamir’s Villa · Foyer', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-foyer.jpg', yoff: -30, ground: 520, walk: [0, .64], scale: 1.15, ambient: 'motes',   // stops at the foot of the staircase
    spots: [[.08, 'A landscape painting and a vase of white lilies on a gilded console table.'], [.32, 'An olive tree in a stone urn, beside the arches.'],
      [.45, 'A marble compass rose is set into the floor beneath the crystal chandelier.'], [.58, 'Lamplit arches lead deeper into the villa.'],
      [.62, 'A sweeping marble staircase curves up to the gallery, and tall windows fill the hall with mountain sunlight.']],
    doors: [[.45, 30, .9, 'Out to the terrace', 'The glass doors open onto the terrace and the lake beyond.'],
      [.58, 24, .05, 'Through the arches to the hallway', 'Beyond the lamplit arches, a long sunny hallway runs through the villa.']] },
  // the villa's hallways run left to right: first the hallway of doors, then the hallway of windows
  { name: 'Cashamir’s Villa · Hallway of Doors', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-hall-doors.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    leftExit: [23, .58], right: 25,
    spots: [[.12, 'A carved double door. It’s locked.'], [.3, 'Through the tall window, the lake glitters between the cypresses.'],
      [.69, 'An olive tree in a stone urn stands between the windows.']],
    doors: [[.49, 26, .1, 'Open the library doors', 'The middle doors open onto the villa library, with its white grand piano.'],
      [.87, 28, .08, 'Into the dining room', 'The right-hand doors open onto the long dining room, set for a feast.']] },
  { name: 'Cashamir’s Villa · Hallway of Windows', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-hall-windows.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    left: 24, right: 27,
    spots: [[.14, 'Sunlight pours through the arched windows onto a cushioned bench.'], [.5, 'A painting of the mountains hangs above white lilies on a gilded table.'],
      [.68, 'The windows look out over the lake and the snowy peaks.'], [.9, 'At the end of the hallway, music drifts from the ballroom.']] },
  { name: 'Cashamir’s Villa · Library', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-library.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.12, 'A rolling ladder leans against shelves of leather-bound books.'], [.27, 'An armchair and a little table wait beside a vase of lilies.'],
      [.4, 'A window seat looks out to the snowy mountains.'], [.68, 'A white grand piano stands open, its music ready on the stand.'], [.9, 'More shelves climb to the ceiling, packed with books.']],
    doors: [[.05, 24, .49, 'Back to the hallway', 'The library doors lead back to the hallway of doors.'],
      [.68, 'play', 'villa-piano', 'Watch Cashamir play piano', 'Cashamir, the icy-blue prince, sits down at the white grand piano.']] },
  // the ballroom's twin staircases frame the floor, so the party walks between them; the centre doors open onto the balcony
  { name: 'Cashamir’s Villa · Ballroom', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-ballroom.jpg', yoff: -30, ground: 520, walk: [.2, .8], scale: 1.15, ambient: 'motes',
    left: 25,
    spots: [[.24, 'A sweeping staircase curves up to the gallery.'], [.33, 'A gilded mirror and a little table stand between the arches.'],
      [.5, 'A crystal chandelier hangs above an inlaid marble rose.'], [.76, 'The twin staircase climbs the other side of the ballroom.']],
    doors: [[.5, 29, .5, 'Out to the balcony', 'The tall glass doors open onto a balcony high above the lake.'],
      [.36, 'play', 'villa-dance', 'Dance in the ballroom', 'Musicians strike up beneath the crystal chandelier.']] },
  { name: 'Cashamir’s Villa · Dining Room', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-dining.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.12, 'A carved sideboard holds a bowl of lemons and white lilies.'], [.35, 'Tall windows look out on the lake and the mountains.'],
      [.5, 'The long table is set with candelabra and a great bowl of lilies.'], [.86, 'An olive tree stands beside the crackling fireplace.'], [.95, 'Candles flicker beneath a gilded mirror over the mantel.']],
    doors: [[.04, 24, .87, 'Back to the hallway', 'The dining room doors lead back to the hallway of doors.']] },
  { name: 'Cashamir’s Villa · Balcony', inside: 'byzantine', area: 'inside the villa', img: 'backgrounds/byzantine-balcony.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'butterflies',
    spots: [[.15, 'White blossom hangs from the branches over the balustrade.'], [.5, 'Snowy mountains rise above the shining lake.'], [.83, 'Stone urns spill over with white flowers.']],
    doors: [[.5, 27, .5, 'Back into the ballroom', 'The glass doors lead back into the ballroom.']] },
  { name: 'Cashamir’s Villa · Terrace', inside: 'byzantine', area: 'in Byzantine', img: 'backgrounds/byzantine-villa.jpg', zoom: 2.2, yoff: -156, ground: 515, walk: [.82, .995], scale: .9, ambient: 'butterflies',
    spots: [[.83, 'Stone urns brim with flowers along the balustrade.'], [.93, 'Cool arcades shade the villa’s lower rooms.'], [.99, 'From the terrace, the whole lake glitters below.']],
    doors: [[.955, 22, .945, 'Go down to the lake', 'The steps lead back down to the lakeside promenade.'],
      [.9, 23, .46, 'Step inside the villa', 'Through the arcade, tall glass doors open into the villa’s golden foyer.'],
      [.845, 31, .5, 'Walk round to the villa gardens', 'Behind the villa, a stone path winds between rose beds down to the garden lake.']] },
  // ---- behind the villa: the rose gardens by the garden lake, then (walking right) the animal garden ----
  { name: 'Cashamir’s Villa · Gardens', inside: 'byzantine', area: 'behind the villa', img: 'backgrounds/byzantine-garden.jpg', yoff: -30, ground: 515, scale: .9, ambient: 'butterflies',
    right: 32,
    spots: [[.06, 'Carved stone urns overflow with white and pink roses.'], [.25, 'Clipped box hedges line the rose beds.'],
      [.62, 'An old stone bridge arches over the far end of the garden lake.'], [.86, 'Tall cypresses stand guard over the roses.']],
    doors: [[.22, 'picnic', null, 'Have a picnic among the roses', 'A lawn between the rose beds, with the garden lake beyond.'],
      [.5, 30, .845, 'Back to the villa terrace', 'The stone path leads back up to the villa’s flowered terrace.']] },
  { name: 'Cashamir’s Villa · Animal Garden', inside: 'byzantine', area: 'behind the villa', img: 'backgrounds/byzantine-animal-garden.jpg', yoff: -30, ground: 515, scale: .9, ambient: 'butterflies',
    left: 31,
    spots: [[.11, 'Bright parrots and a white dove chatter in the domed aviary.'], [.32, 'A white horse and a chestnut mare look out over the stable fence.'],
      [.5, 'Rose arches lead away down a long garden walk.'], [.64, 'A little waterfall splashes into a duck pond.'], [.86, 'Deer, a white goat and little fawns graze in the glass enclosure.']],
    doors: [[.78, 'play', 'villa-animals', 'Visit the villa animals', 'Pella the villa keeper is waiting with breakfast for the animals.']] },
  // ---- Petra Island, the training island off Celadonia's coast: the white fortress, and its entrance hall ----
  { name: 'Petra Island · The Fortress', inside: 'petra', area: 'on Petra Island', img: 'backgrounds/petra-fortress.jpg', yoff: -40, ground: 505, scale: .8, ambient: 'birds',
    spots: [[.06, 'A rope climbing frame, balance beams and rings: Petra is a training island.'], [.2, 'A waterfall pours down the cliffs behind the training ground.'],
      [.27, 'Straw practice dummies and a target wait for the next lesson.'], [.47, 'Green and gold banners hang from the white towers.'],
      [.8, 'Shields and spears stand in racks outside the stables.'], [.93, 'A white horse and a chestnut look out over their stable doors.']],
    doors: [[.645, 'petra-hall', .5, 'Enter the fortress', 'Lanterns glow either side of the great golden doors.']] },
  { name: 'Petra Island · Entrance Hall', inside: 'petra', area: 'inside the fortress', img: 'backgrounds/petra-hall.jpg', yoff: -30, ground: 520, scale: 1.1, ambient: 'motes',
    spots: [[.12, 'Spears and painted shields stand ready beside the archway.'], [.35, 'Green and gold banners hang between the lanterns.'],
      [.62, 'A golden star is set into the marble floor.'], [.88, 'Helmets and armour line the room beyond the arch.']],
    doors: [[.5, 'petra-fortress', .645, 'Back outside', 'The great golden doors lead back out to the fortress grounds.']] },
  // ---- the Byzantine Palace: a cream-marble palace with imperial purple banners, up the path from the villa's lakeside ----
  { name: 'Byzantine Palace · Grounds', inside: 'byzantine', area: 'in Byzantine', img: 'backgrounds/palace-grounds.jpg', yoff: -30, ground: 515, scale: .8, ambient: 'birds',
    spots: [[.17, 'Purple banners with a golden fleur-de-lis hang from the great round tower.'], [.45, 'Lilac and white hydrangeas bloom along the foot of the palace walls.'],
      [.75, 'A long arcade with a stone balustrade runs off beside the palace.'], [.9, 'Wildflowers and lavender ripple through the long grass.']],
    doors: [[.69, 'palace-hall', .5, 'Enter the palace', 'The tall wooden doors stand open onto the palace’s great hall.'],
      [.04, 'palace-lakeside', .9, 'Back to the lakeside', 'The meadow path leads back down to the lake and Cashamir’s villa.']] },
  { name: 'Byzantine Palace · Grand Hall', inside: 'byzantine', area: 'inside the palace', img: 'backgrounds/palace-hall.jpg', yoff: -30, ground: 520, scale: 1.1, ambient: 'motes',
    spots: [[.08, 'A gilded landscape painting hangs above white lilies on a golden console table.'], [.3, 'Tall windows look out on sunny gardens.'],
      [.5, 'A golden fleur-de-lis is inlaid in the marble floor beneath the crystal chandelier.'], [.7, 'Twin staircases curve up to the gallery under purple banners.']],
    doors: [[.5, 'palace-gallery', .5, 'Through the arches to the gallery', 'Beneath the curving stairs, an archway leads on to a long gallery of doors.'],
      [.1, 'palace-grounds', .69, 'Back outside', 'The great doors lead back out to the palace grounds.']] },
  { name: 'Byzantine Palace · Gallery', inside: 'byzantine', area: 'inside the palace', img: 'backgrounds/palace-gallery.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.18, 'Candle sconces glow beside a carved and gilded double door.'], [.35, 'White lilies and lilac hydrangeas fill a porcelain vase on a gilded table.'],
      [.62, 'A painting of a castle on a hill hangs between the pillars.'], [.78, 'A purple runner with golden crosses and lilies stretches down the polished marble floor.']],
    doors: [[.09, 'palace-hall', .5, 'Back to the grand hall', 'The left-hand doors lead back to the grand hall.'],
      [.9, 'palace-dining', .17, 'Into the banquet hall', 'The right-hand doors open onto the long banquet hall, set for a feast.']] },
  { name: 'Byzantine Palace · Banquet Hall', inside: 'byzantine', area: 'inside the palace', img: 'backgrounds/palace-dining.jpg', yoff: -30, ground: 520, scale: 1.15, ambient: 'motes',
    spots: [[.04, 'A gilded mirror hangs above a sideboard with a bowl of grapes.'], [.5, 'A great bouquet of lilies and hydrangeas stands among the candelabra.'],
      [.55, 'A golden chandelier drips crystals above the long table.'], [.96, 'A tiered stand of little cakes waits on the sideboard.']],
    doors: [[.17, 'palace-gallery', .9, 'Back to the gallery', 'The left-hand doors lead back to the gallery.']] },
];
const named = name => PLACES.findIndex(p => p.name === name);
const VILLA = PLACES.findIndex(p => p.name === 'Cashamir’s Villa · Lakeside');   // 22; the interior follows it, the terrace is 30
// Petra's doors name each other: turn the names into place numbers
const PETRA = PLACES.findIndex(p => p.name === 'Petra Island · The Fortress'), PETRA_HALL = PETRA + 1;
PLACES[PETRA].doors[0][1] = PETRA_HALL; PLACES[PETRA_HALL].doors[0][1] = PETRA;
// the Byzantine Palace's doors name each other too
const PALACE = { grounds: named('Byzantine Palace · Grounds'), hall: named('Byzantine Palace · Grand Hall'), gallery: named('Byzantine Palace · Gallery'), dining: named('Byzantine Palace · Banquet Hall') };
for (const p of PLACES) for (const d of p.doors || []) if (typeof d[1] === 'string' && d[1].startsWith('palace-')) d[1] = d[1] === 'palace-lakeside' ? VILLA : PALACE[d[1].slice(7)];
const OUTDOORS = PLACES.filter(p => p.inside === undefined).length;
// ---- seasons: DeVine Palace, the Lilac Fields, Emerald Forest, the treehouse kitchen and bedrooms, the castle hall and ballroom, the villa foyer, library (fall only),
// dining room, gardens and animal garden, and Petra's fortress (winter only) follow the calendar; so does Leighton's shoe shop (scenes.js). Spring is March to May, summer June to August,
// fall September to November and winter December to February. A timer checks the date every minute, so the
// places change on their own if the season turns while you play. For testing: index.html?season=winter
// Summer is each place's own picture and words; the other seasons swap in their picture, the things drifting
// through the air, the captions (`spots`) and some door words (`doors`: door number → [button, description]).
const SEASONS = { spring: { icon: '🌸', name: 'Spring' }, summer: { icon: '☀️', name: 'Summer' }, fall: { icon: '🍁', name: 'Fall' }, winter: { icon: '❄️', name: 'Winter' } };
const VALLEY = 0, LAVENDER = 1, ASPEN = 2, KITCHEN = 3, LOFT = 5, ROSE = 6;
const VILLAGE = PLACES.findIndex(p => p.name === 'Lilac Fields Village');
const FOYER = PLACES.findIndex(p => p.name === 'Cashamir’s Villa · Foyer'), ANIMALS = PLACES.findIndex(p => p.name === 'Cashamir’s Villa · Animal Garden');
const STUDY = named('Mountain Bedroom'), HALL = named('Castle Hall'), BALLROOM = named('Royal Ballroom'), LIBRARY = named('Cashamir’s Villa · Library'),
  DINING = named('Cashamir’s Villa · Dining Room'), GARDENS = named('Cashamir’s Villa · Gardens');
const SEASONAL = {
  [VALLEY]: {
    spring: { img: 'backgrounds/castle-valley-spring.jpg', ambient: 'petals',
      spots: [[.07, 'The old oak by the road is covered in pink blossom.'], [.42, 'Snowmelt sends the waterfalls roaring beneath the old stone bridges.'], [.86, 'The castle gate stands open today.']],
      doors: { 1: ['Have a picnic by the waterfalls', 'Wildflowers and blossom beside the waterfalls. A perfect spot for a picnic.'],
        2: ['Tend the royal gardens', 'The royal gardens are waking up for spring. Old Bramble the gardener could use a hand.'] } },
    fall: { img: 'backgrounds/castle-valley-fall.jpg', ambient: 'fall',
      spots: [[.07, 'The old oak blazes red and gold over the road out of the valley.'], [.42, 'Waterfalls tumble beneath the old stone bridges.'], [.86, 'The castle gate stands open today.']],
      doors: { 1: ['Have a picnic by the waterfalls', 'A carpet of fallen leaves beside the waterfalls. A perfect spot for a picnic.'],
        2: ['Tend the royal gardens', 'Leaves to rake and bulbs to plant in the royal gardens. Old Bramble the gardener could use a hand.'] } },
    winter: { img: 'backgrounds/castle-valley-winter.jpg', ambient: 'snow',
      spots: [[.07, 'Snow weighs down the bare branches of the old oak.'], [.42, 'Icicles hang around the waterfalls beneath the old stone bridges.'], [.86, 'The castle gate stands open, even in the snow.']],
      doors: { 1: ['Have a snowy picnic by the waterfalls', 'Fresh snow beside the frosty waterfalls. Wrap up warm for a picnic!'],
        2: ['Tend the royal gardens', 'The royal gardens are tucked up under the snow, but Old Bramble always has a job for you.'] } },
  },
  [LAVENDER]: {   // spring is the same as summer: the lavender in bloom
    fall: { img: 'backgrounds/lavender-fields-fall.jpg', ambient: 'fall',
      spots: [[.09, 'Autumn leaves drift over the dry-stone wall and the old fence.'], [.37, 'Far off, a little castle sits on the lake shore among the autumn trees.'], [.75, 'Golden wheat rolls down towards the village rooftops. A path leads to the market square.']],
      doors: { 0: ['Visit Lilac Fields Village', 'Follow the path through the golden fields into the village market square.'],
        2: ['Have a picnic in the fields', 'A sunny spot among the golden fields, just right for a blanket.'],
        3: ['Join the Harvest Festival', 'Bunting and music: the Harvest Festival is under way in the fields.'] }, titles: { festival: 'The Harvest Festival' } },
    winter: { img: 'backgrounds/lavender-fields-winter.jpg', ambient: 'snow',
      spots: [[.09, 'Snow piles up on the dry-stone wall and the old fence.'], [.37, 'Far off, the lake glitters cold and blue beneath the mountains.'], [.75, 'Snowy rooftops rise beyond the fields. A path leads to the market square.']],
      doors: { 0: ['Visit Lilac Fields Village', 'Follow the snowy path into the village market square.'],
        1: ['Visit Annalise’s horses', 'Annalise’s horses are snug in their winter blankets beside the old fence.'],
        2: ['Have a snowy picnic in the fields', 'A bright patch of snow by the old fence. Wrap up warm for a picnic!'],
        3: ['Join the Winter Festival', 'Bunting, lanterns and music: the Winter Festival is under way in the fields.'] }, titles: { festival: 'The Winter Festival' } },
  },
  [VILLAGE]: {   // the village market square: summer is the lavender in bloom
    spring: { img: 'backgrounds/lavender-village-spring.jpg', ambient: 'petals',
      spots: [[.07, 'The carpenter displays hand-carved toys, with wisteria climbing over the door.'],
        [.25, 'Warm bread and honey pastries fill the bakery windows.'],
        [.44, 'Water splashes into the market fountain, ringed with tulips and daffodils.'],
        [.63, 'Ruffled gowns fill the dressmaker’s windows. Ember stops to admire them.'],
        [.78, 'Gold and gemstones sparkle in the jeweller’s window.'],
        [.93, 'The haberdasher has ribbons, buttons, spools of thread and hats for sale.']],
      doors: { 0: ['Return to Lilac Fields', 'The path back to the Lilac Fields starts at the edge of the square.'],
        2: ['Star in a village play', 'A little stage stands beside the blossoming fountain. The players are looking for a leading lady.'] } },
    fall: { img: 'backgrounds/lavender-village-fall.jpg', ambient: 'fall',
      spots: [[.07, 'The carpenter has pumpkins by the door and red leaves climbing the wall.'],
        [.25, 'Warm bread and honey pastries fill the bakery windows.'],
        [.44, 'Water splashes into the market fountain, circled by pumpkins, chrysanthemums and lanterns.'],
        [.63, 'Ruffled gowns fill the dressmaker’s windows. Ember stops to admire them.'],
        [.78, 'Gold and gemstones sparkle in the jeweller’s window.'],
        [.93, 'The haberdasher has ribbons, buttons, spools of thread and hats for sale.']],
      doors: { 0: ['Return to Lilac Fields', 'The path back to the golden fields starts at the edge of the square.'],
        2: ['Star in a village play', 'A little stage stands beside the fountain, hung with autumn leaves. The players are looking for a leading lady.'] } },
    winter: { img: 'backgrounds/lavender-village-winter.jpg', ambient: 'snow',
      spots: [[.07, 'Holly and a red bow dress the carpenter’s arch, and snow rests on his roof.'],
        [.25, 'Warm bread and honey pastries glow in the bakery windows.'],
        [.44, 'The market fountain still splashes, with snowy flowerpots all around it.'],
        [.63, 'Ruffled gowns fill the dressmaker’s windows, and a red bow hangs over the door. Ember stops to admire them.'],
        [.78, 'Gold and gemstones sparkle in the jeweller’s window.'],
        [.93, 'The haberdasher has ribbons, buttons, spools of thread and hats for sale, all warm inside.']],
      doors: { 0: ['Return to Lilac Fields', 'The snowy path back to the Lilac Fields starts at the edge of the square.'],
        2: ['Star in a village play', 'A little stage stands beside the snowy fountain. The players are looking for a leading lady.'] } },
  },
  [ASPEN]: {
    spring: { img: 'backgrounds/aspen-meadow-spring.jpg', ambient: 'petals',
      spots: [[.1, 'Pink blossom and wildflowers spill across the meadow.'], [.52, 'Snow still caps the mountains above the bright blue lake.']],
      doors: { 1: ['Have a picnic by the lake', 'Wildflowers run down to the mountain lake. Evelynn’s picnic basket is ready.'] } },
    fall: { img: 'backgrounds/aspen-meadow-fall.jpg', ambient: 'fall',
      spots: [[.1, 'The aspens have turned to gold and scarlet.'], [.52, 'Fallen leaves drift down towards the still mountain lake.']],
      doors: { 1: ['Have a picnic by the lake', 'Crunchy red and gold leaves carpet the slope to the lake. Evelynn’s picnic basket is ready.'] } },
    winter: { img: 'backgrounds/aspen-meadow-winter.jpg', ambient: 'snow',
      spots: [[.1, 'Snow lies thick beneath the white aspens.'], [.52, 'Mist hangs over the cold mountain lake.']],
      doors: { 1: ['Have a snowy picnic by the lake', 'Fresh snow runs down to the mountain lake. Wrap up warm! Evelynn’s picnic basket is ready.'] } },
  },
  [KITCHEN]: {   // the treehouse kitchen: spring is the same as summer
    fall: { img: 'backgrounds/treehouse-kitchen-fall.jpg', ambient: 'motes',
      spots: [[.2, 'Pumpkins and candles glow on the long kitchen table.'], [.88, 'Plaid cushions and a knitted throw heaped on the sofa by the window.']],
      doors: { 0: ['Go back outside', 'The front door opens onto the spiral stair, with red and gold leaves all around.'] } },
    winter: { img: 'backgrounds/treehouse-kitchen-winter.jpg', ambient: 'motes',
      spots: [[.2, 'Lanterns and winter greenery dress the long kitchen table.'], [.88, 'Snowflake cushions and soft blankets heaped on the sofa by the window.']],
      doors: { 0: ['Go back outside', 'The front door opens onto the snowy balcony and the spiral stair.'] } },
  },
  [LOFT]: {   // spring is the same as summer
    fall: { img: 'backgrounds/treehouse-loft-fall.jpg', ambient: 'motes',
      spots: [[.08, 'A little balcony hangs over the red and gold treetops. The rose bedroom is just beyond.'], [.42, 'A bed draped in white curtains, with pumpkins by the bedside.'], [.66, 'Shelves of books grow right out of the trunk.']] },
    winter: { img: 'backgrounds/treehouse-loft-winter.jpg', ambient: 'motes',
      spots: [[.08, 'A little balcony hangs over the snowy treetops. The rose bedroom is just beyond.'], [.42, 'A bed draped in white curtains, with a soft fur throw.'], [.66, 'Shelves of books grow right out of the trunk.']] },
  },
  [ROSE]: {   // spring is the same as summer
    fall: { img: 'backgrounds/treehouse-rose-fall.jpg', ambient: 'motes',
      spots: [[.2, 'A canopy bed in cream and russet, with autumn flowers at its foot.'], [.45, 'Autumn sunlight pours through the arched window.'], [.7, 'The balcony doors open onto red and gold treetops.'], [.96, 'The loft bedroom is through here.']] },
    winter: { img: 'backgrounds/treehouse-rose-winter.jpg', ambient: 'motes',
      spots: [[.2, 'A canopy bed piled with snowflake cushions and soft knits.'], [.45, 'Snowy mountains gleam through the arched window.'], [.7, 'The balcony doors open onto snowy treetops.'], [.96, 'The loft bedroom is through here.']] },
  },  [FOYER]: {   // Cashamir's villa: spring is the same as summer
    fall: { img: 'backgrounds/byzantine-foyer-fall.jpg', ambient: 'motes',
      spots: [[.08, 'An autumn landscape painting and a vase of orange blooms on the gilded console table, with pumpkins beside it.'], [.32, 'A stone urn spills over with flame-red autumn branches.'],
        [.45, 'A marble compass rose is set into the floor beneath the crystal chandelier.'], [.58, 'Lamplit arches lead deeper into the villa, past pots of golden chrysanthemums.'],
        [.62, 'A sweeping marble staircase curves up to the gallery, with pumpkins and fallen leaves on the steps.']] },
    winter: { img: 'backgrounds/byzantine-foyer-winter.jpg', ambient: 'motes',
      spots: [[.08, 'A snowy landscape painting and white poinsettias on the gilded console table.'], [.32, 'A little frosted fir tree stands in a stone urn beside the arches.'],
        [.45, 'A marble compass rose is set into the floor beneath the crystal chandelier.'], [.58, 'Wreaths with ivory bows hang above the lamplit arches.'],
        [.62, 'Garlands of lights wind up the sweeping marble staircase, and the tall windows look out on snowy pines.']] },
  },
  [ANIMALS]: {   // spring is the same as summer
    fall: { img: 'backgrounds/byzantine-animal-garden-fall.jpg', ambient: 'fall',
      spots: [[.11, 'White doves perch in the domed aviary, wrapped in red autumn vines.'], [.32, 'A white horse looks out over the stable fence.'],
        [.5, 'Rose arches lead away down a long garden walk, golden with fallen leaves.'], [.64, 'A little fountain splashes among the chrysanthemums.'], [.86, 'A white sheep and more doves wait in the glass enclosure.']] },
    winter: { img: 'backgrounds/byzantine-animal-garden-winter.jpg', ambient: 'snow',
      spots: [[.11, 'Icicles hang from the domed aviary.'], [.32, 'A white horse looks out from the snowy stable.'],
        [.5, 'Snowy arches lead away down a long garden walk.'], [.64, 'The little fountain is dusted with snow.'], [.86, 'A white pony stands snug in the frosted glass enclosure.']] },
  },  [PETRA]: {   // Petra Island's fortress: only winter has its own picture so far
    winter: { img: 'backgrounds/petra-fortress-winter.jpg', ambient: 'snow',
      spots: [[.06, 'Snow lies on the climbing frame and the balance beams: no lessons outside today.'], [.2, 'The waterfall behind the training ground has frozen into icicles.'],
        [.27, 'The practice dummies wear little caps of snow.'], [.47, 'Golden garlands and a great wreath hang over the white towers.'],
        [.8, 'Shields and spears stand in racks beside the snowy stables.'], [.93, 'A white horse and a chestnut look out from their stable, with a wreath on the door.']],
      doors: { 0: ['Enter the fortress', 'Lanterns glow either side of the great golden doors, beneath a winter wreath.'] } },
  },
  [STUDY]: {   // the treehouse's Mountain Bedroom: spring is the same as summer
    fall: { img: 'backgrounds/treehouse-study-fall.jpg', ambient: 'motes',
      spots: [[.18, 'A big bed piled with quilts and a plaid throw, lit by an old lantern.'], [.52, 'A window seat looks out over golden aspens to the mountains.'],
        [.83, 'A writing desk beneath a window full of red and orange leaves.'], [.03, 'Back through to the loft bedroom.']] },
    winter: { img: 'backgrounds/treehouse-study-winter.jpg', ambient: 'motes',
      spots: [[.18, 'A big bed piled with soft blankets, lit by an old lantern.'], [.52, 'A window seat looks out on snowy pines and the mountains.'],
        [.83, 'A writing desk beside a frosty window, with a sprig of winter greenery.'], [.03, 'Back through to the loft bedroom.']] },
  },
  [HALL]: {   // the castle hall: spring is the same as summer
    fall: { img: 'backgrounds/castle-hall-fall.jpg', ambient: 'motes',
      spots: [[.03, 'The ballroom lies to the left, through the grand archway.'], [.25, 'Garlands of autumn leaves hang above the benches, with pumpkins at their feet.'],
        [.5, 'Urns of orange flowers line the grand staircase beneath the great arched window.'], [.73, 'Polished armour stands guard beside the castle doors.']] },
    winter: { img: 'backgrounds/castle-hall-winter.jpg', ambient: 'motes',
      spots: [[.03, 'The ballroom lies to the left, through the grand archway.'], [.25, 'Evergreen garlands and wreaths with golden bows hang above the benches.'],
        [.5, 'Two glittering Christmas trees stand either side of the grand staircase.'], [.73, 'Polished armour stands guard beside the castle doors.']] },
  },
  [BALLROOM]: {   // spring is the same as summer
    fall: { img: 'backgrounds/castle-ballroom-fall.jpg', ambient: 'motes',
      spots: [[.08, 'A fire crackles beside the grand piano.'], [.3, 'Crystal chandeliers scatter golden light across the marble.'],
        [.5, 'Urns of autumn flowers line the wide dance floor beneath the dove banners.'], [.75, 'Tall windows look over red and gold trees to the lake.'],
        [.96, 'The castle hall is through the archway on the right.']] },
    winter: { img: 'backgrounds/castle-ballroom-winter.jpg', ambient: 'motes',
      spots: [[.08, 'A fire crackles beside the grand piano.'], [.3, 'Christmas trees glitter beneath the crystal chandeliers.'],
        [.5, 'Evergreen garlands hang over the wide dance floor.'], [.75, 'Tall windows look out on snowy pines and the frozen lake.'],
        [.96, 'The castle hall is through the archway on the right.']] },
  },
  [LIBRARY]: {   // Cashamir's villa library: only fall has its own picture so far
    fall: { img: 'backgrounds/byzantine-library-fall.jpg', ambient: 'motes',
      spots: [[.12, 'Autumn leaves trail along the shelves beside the rolling ladder.'], [.27, 'An armchair with a russet throw, and pumpkins on the floor beside it.'],
        [.4, 'A window seat looks out through golden trees to the mountains.'], [.68, 'A white grand piano stands open, with autumn flowers on its lid.'], [.9, 'More shelves climb to the ceiling, packed with books.']] },
  },
  [DINING]: {   // spring is the same as summer
    fall: { img: 'backgrounds/byzantine-dining-fall.jpg', ambient: 'motes',
      spots: [[.12, 'A carved sideboard holds a bowl of apples and autumn flowers.'], [.35, 'Tall windows look out on red and gold trees by the lake.'],
        [.5, 'The long table is set with candelabra, pumpkins and a great bowl of autumn blooms.'], [.86, 'Flame-red branches stand beside the crackling fireplace.'], [.95, 'Autumn garlands hang beneath the gilded mirror over the mantel.']] },
    winter: { img: 'backgrounds/byzantine-dining-winter.jpg', ambient: 'motes',
      spots: [[.12, 'A carved sideboard with winter greenery and a bowl of fruit.'], [.35, 'Tall windows look out on snowy pines and the mountains.'],
        [.5, 'The long table is set with candelabra and a great bowl of white flowers.'], [.86, 'A Christmas tree glitters beside the crackling fireplace.'], [.95, 'Evergreen garlands hang beneath the gilded mirror over the mantel.']] },
  },
  [GARDENS]: {   // spring is the same as summer
    fall: { img: 'backgrounds/byzantine-garden-fall.jpg', ambient: 'fall',
      spots: [[.06, 'Carved stone urns overflow with autumn flowers.'], [.25, 'Clipped box hedges line beds of red and gold.'],
        [.62, 'An old stone bridge arches over the far end of the garden lake.'], [.86, 'Tall cypresses stand among the flame-coloured trees.']],
      doors: { 0: ['Have a picnic among the autumn trees', 'A lawn scattered with fallen leaves, with the garden lake beyond.'] } },
    winter: { img: 'backgrounds/byzantine-garden-winter.jpg', ambient: 'snow',
      spots: [[.06, 'Snow caps the carved stone urns, with roses still peeping through.'], [.25, 'Clipped box hedges wear a coat of snow.'],
        [.62, 'An old stone bridge arches over the far end of the icy garden lake.'], [.86, 'Snowy fir trees glitter with little lights.']],
      doors: { 0: ['Have a snowy picnic among the roses', 'A snowy lawn between the rose beds, with the garden lake beyond. Wrap up warm!'] } },
  },
};
// summer is the place as it was painted first, and so is any season without its own picture
for (const i in SEASONAL) {
  const P = PLACES[i];
  SEASONAL[i].summer = { img: P.img, ambient: P.ambient, spots: P.spots, doors: Object.fromEntries((P.doors || []).map((d, k) => [k, [d[3], d[4]]])) };
  for (const s in SEASONS) SEASONAL[i][s] = SEASONAL[i][s] || SEASONAL[i].summer;
}
const MONTH_SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];
const testSeason = new URLSearchParams(location.search).get('season');
const seasonNow = () => SEASONS[testSeason] ? testSeason : MONTH_SEASON[new Date().getMonth()];
let season = seasonNow();
function dressPlaces(s) {   // each seasonal place's picture, drifting things, captions and door words
  for (const i in SEASONAL) {
    const P = PLACES[i], S = SEASONAL[i][s];
    Object.assign(P, { img: S.img, ambient: S.ambient, spots: S.spots });
    for (const k in S.doors) [P.doors[k][3], P.doors[k][4]] = S.doors[k];
    if (S.img_) P.bgImg = S.img_;
  }
}
dressPlaces(season);
// the title screen has its own seasonal pictures (spring keeps the rose garden)
const TITLES = {
  summer: ['menus/title-summer.jpg', 'Ember: the fair-haired prince in an embroidered ivory waistcoat and the girl with golden curls in a pale green gown lean close in a sunny garden, a castle beyond'],
  fall: ['menus/title-fall.jpg', 'Ember: the fair-haired prince in a brown coat and the girl with golden curls in a russet gown embroidered with leaves lean close in an autumn garden, a castle beyond'],
  winter: ['menus/title-winter.jpg', 'Ember: the fair-haired prince in an ivory coat and scarf and the girl with golden curls in a fur-trimmed cape lean close in a snowy garden, a castle beyond'],
};
let titleDefault = null;
function dressTitle(s) {
  const art = document.querySelector('.title-art'), blur = document.querySelector('.title-blur');
  if (!art) return;
  titleDefault = titleDefault || [art.getAttribute('src'), art.alt];
  const [src, alt] = TITLES[s] || titleDefault;
  art.src = src; art.alt = alt; if (blur) blur.src = src;
}
dressTitle(season);
// the timer: when the calendar moves into a new season, load its pictures and swap them in
async function checkSeason() {
  const s = seasonNow();
  if (s === season) return;
  try { await Promise.all(Object.values(SEASONAL).map(async v => { v[s].img_ = v[s].img_ || await loadImg(v[s].img); })); } catch { return; }   // try again next minute
  season = s; dressPlaces(s); dressTitle(s);
  if (SEASONAL[place]) { ambient = []; $('placeNum').textContent = placeLabel(PLACES[place]); }
}
const placeLabel = P => (P.area || (P.inside !== undefined ? 'in the treehouse' : `${PLACES.indexOf(P) + 1} of ${OUTDOORS}`))
  + (SEASONAL[PLACES.indexOf(P)] ? ` · ${SEASONS[season].icon} ${SEASONS[season].name}` : '');   // the first three countryside places loop; village is a branch
// Dress-up (at the Rose Bedroom mirror): Lila-Bella helps Ember try on her gowns. All gown cutouts share one scale
// (GOWN_H px from hair to hem), so they swap in place; `line` is what Lila-Bella says when Ember puts it on.
const GOWN_H = 713;
const GOWNS = [
  { name: 'Icy Blue', img: 'characters/gown-icy.png', line: "Your icy blue! It's still my favourite." },
  { name: 'Sapphire Ruffles', img: 'characters/gown-sapphire.png', line: 'Sapphire ruffles! You look like the night sky over the lake.' },
  { name: 'Ruby & Jet', img: 'characters/gown-ruby.png', line: 'Red and black! Very brave. Very dashing.' },
  { name: 'Golden Cloak', img: 'characters/gown-gold.png', line: 'Put the hood up! You look like sunshine out for a walk.' },
  { name: 'Lilac Blossom', img: 'characters/gown-lilac.png', line: 'We match! Lilac, just like me.' },
  { name: 'Ivory & Crown', img: 'characters/gown-ivory.png', line: 'Ivory and a crown... you look like a real queen.' },
  { name: 'Blush Rose', img: 'characters/gown-blush.png', line: 'Blush rose! Those soft pink ruffles look like petals in the morning light.' },
];
const LILA_FRONT = { img: 'characters/lila-front.png' };
// Walk-cycle sheets: `frames` per sheet; fw/fh frame size, ax torso anchor, h drawn height, face = button portrait centre/size in frame px.
// `cycle` (default CYCLE) is px walked per loop of the sheet (two steps), matched to each prince's stride so feet stay planted.
const WALKERS = [
  { name: 'Ember', img: 'characters/ember.png', frames: 4, fw: 291, fh: 357, ax: 155, h: 200, face: [176, 44, 76] },
  { name: 'Lila-Bella', img: 'characters/lila-bella.png', frames: 4, fw: 282, fh: 356, ax: 152, h: 166, face: [176, 52, 84] },
  { name: 'Cashamir', img: 'characters/blue-prince.png', frames: 8, cycle: 210, fw: 253, fh: 420, ax: 123, h: 216, face: [133, 31, 61] },
  { name: 'Zen', img: 'characters/ivory-prince.png', frames: 8, cycle: 185, fw: 231, fh: 420, ax: 113, h: 218, face: [122, 32, 61] },
  // Brielle, from Forgotten Beginning, in her white-and-black dress
  { name: 'Brielle', img: 'characters/brielle.png', frames: 8, cycle: 165, fw: 272, fh: 420, ax: 138, h: 200, face: [134, 40, 72] },
];
// Gown order matches the wardrobe. Keep Ember's height and stride while swapping
// the sheet and its torso anchor, so her position in the party stays the same.
const GOWN_WALKS = [
  WALKERS[0],
  { img: 'characters/walk-sapphire.png', frames: 4, fw: 286, fh: 357, ax: 161, h: 200 },
  { img: 'characters/walk-ruby.png', frames: 4, fw: 278, fh: 357, ax: 168, h: 200 },
  { img: 'characters/walk-gold.png', frames: 4, fw: 275, fh: 357, ax: 156, h: 200 },
  { img: 'characters/walk-lilac.png', frames: 4, fw: 277, fh: 357, ax: 156, h: 200 },
  { img: 'characters/walk-ivory.png', frames: 4, fw: 285, fh: 357, ax: 174, h: 200 },
  { img: 'characters/walk-blush.png', frames: 4, fw: 287, fh: 357, ax: 173, h: 200 },
];
// Ember's nightgown: the walk she wakes up in. The sheet holds 6 walking frames, then a standing frame (`idle`).
// She keeps it on until she dresses up (at the mirror, or with the Dress up button).
const NIGHT_WALK = { img: 'characters/walk-night.png', frames: 6, idle: 6, cycle: 160, fw: 212, fh: 407, ax: 100, h: 210 };
let nightgown = false;
try { nightgown = localStorage.getItem('realm-ember-night') === '1'; } catch (_) { /* works without storage too */ }
const emberSheet = () => nightgown ? NIGHT_WALK : GOWN_WALKS[gown];

const RESIDENTS = [
  { name: 'Evelynn', place: 3, x: .34, img: 'characters/evelynn.png', h: 205, line: 0,
    lines: ["Welcome to my treehouse, Ember. I’m Evelynn. Come in and make yourself at home.", "The kitchen always smells of fresh bread. Will you stay for a cup of tea?", "Upstairs you’ll find the bedrooms. Lila-Bella is waiting by the mirror in the Rose Bedroom."] },
  { name: 'Hendrix', place: 18, x: .63, img: 'characters/hendrix.png', h: 220, line: 0,
    lines: ["Ah, a visitor! I’m Hendrix, keeper of this library. What stories do you enjoy, Ember?", "These shelves hold tales of the castle, the mountain lake, and the paths beyond the Lilac Fields.", "Take your time among the books. Every good adventure begins with a little curiosity."] },
];
let nearbyResident = null;
function talkToResident() {
  if (!nearbyResident || dressing || picnic || fadeDir || playing()) return;
  const resident = nearbyResident;
  if (resident.visitor) { dayTalk(resident.visitor); return; }   // one of today's visitors in the castle foyer
  if (resident.companion != null) { window.EmberParty.meet(resident.companion); return; }   // a friend who might join you
  say(asLead(`${resident.name}: ${resident.lines[resident.line]}`));
  resident.line = (resident.line + 1) % resident.lines.length;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
let K = 1;
function resize() {
  const r = canvas.getBoundingClientRect();
  if (!r.width) return;
  K = Math.min(2.5, (r.width / VW) * (window.devicePixelRatio || 1));
  canvas.width = Math.round(VW * K);
  canvas.height = Math.round(VH * K);
}
new ResizeObserver(resize).observe(canvas);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---- state ----
let place = 0, worldW = 1800, camX = 0, t = 0;
let lead = 0, together = true;
let leaderX = 160, facing = 1, moving = false;
let trail = [];                 // leader positions every SAMPLE px, newest last
const walkerState = WALKERS.map(() => ({ x: 0, dist: 0, facing: 1, moving: false }));
let fade = 0, fadeDir = 0, pending = null, placardT = 0;
let ambient = [];
const keys = { left: false, right: false, hurry: false };

// ---- party trail ----
const sizeAt = () => PLACES[place].scale || 1;
function resetTrail(x, dir) {
  trail = [];
  const n = Math.ceil(SPACING * sizeAt() * (WALKERS.length - 1) / SAMPLE) + 2;
  for (let k = n; k >= 0; k--) trail.push({ x: x - dir * k * SAMPLE, f: dir });
}
function pushTrail(x, dir) {
  let last = trail[trail.length - 1];
  while (Math.abs(x - last.x) >= SAMPLE) {
    last = { x: last.x + Math.sign(x - last.x) * SAMPLE, f: dir };
    trail.push(last);
  }
  if (trail.length > 600) trail.splice(0, trail.length - 600);
}
// ---- the day (day.js): 8 minutes from morning to bedtime; ?day=off turns it off and leaves the realm free to roam ----
const DAY = window.EmberDay, DAY_KEY = 'realm-ember-day';
const dayOn = !!DAY && new URLSearchParams(location.search).get('day') !== 'off';
let dayN = 1, dayT = 0, dayStage = 'dress', dayGuests = [], dayPlan = null, dayShown = null, daySaved = 0, greetLine = 0, lilaEntry = null;   // stage: dress → greet → plan → free
if (dayOn) {
  try { const d = JSON.parse(localStorage.getItem(DAY_KEY)); if (d && d.n >= 1) { dayN = d.n; dayT = d.t || 0; dayStage = d.stage || 'dress'; dayGuests = d.guests || []; } } catch (_) { /* a fresh day */ }
  dayPlan = DAY.planFor(dayN);
}
// who walks with you: the roster in party.js (everyone, when it isn't loaded), with the leader first
function party() {
  if (nightgown) return lilaEntry ? [0, 1] : [0];   // waking up alone; Lila-Bella walks in when Ember asks to get dressed
  if (dayOn) return [lead, ...[0, ...dayGuests].filter(i => i !== lead)];   // each day it is Ember, and only the friend who came to visit her in the castle foyer (once she's said hello)
  const mem = window.EmberParty ? window.EmberParty.members() : WALKERS.map((_, i) => i);
  return [lead, ...mem.filter(i => i !== lead)];
}
const asLead = s => lead === 0 || typeof s !== 'string' ? s : s.replace(/\bEmber\b/g, WALKERS[lead].name);   // shopkeepers and neighbours greet whoever you are playing
const LEAD_LINES = ['Ember: Let’s see what today brings.', 'Lila-Bella: Follow me, I know a shortcut!', 'Cashamir: This way, friends.', 'Zen: Stay close, everyone.'];

// ---- places ----
// `from` is the edge walked in from ('left'/'right'), or the fraction of the way along where a door lets out
function enterPlace(i, from) {
  place = i;
  nearbyResident = null;
  $('talkBtn').hidden = true;
  $('speech').classList.remove('on');
  const P = PLACES[place], bg = P.bgImg;
  worldW = bg.width * BG_H * (P.zoom || 1) / bg.height;
  facing = from === 'right' ? -1 : 1;
  leaderX = typeof from === 'number' ? from * worldW : from === 'right' ? worldW - 90 : 90;
  if (P.walk) leaderX = clamp(leaderX, P.walk[0] * worldW + 66, P.walk[1] * worldW - 66);
  resetTrail(leaderX, facing);
  camX = clamp(leaderX - VW / 2 + facing * 90, 0, worldW - VW);
  ambient = [];
  const outdoor = P.inside ?? place;
  $('placeName').textContent = P.name;
  $('placeNum').textContent = placeLabel(P);
  document.querySelectorAll('#places .place').forEach(b => b.setAttribute('aria-current', Number(b.dataset.place) === (P.area ? place : outdoor) ? 'true' : 'false'));
  $('placard').textContent = P.name; placardT = 2.2;
  caption('');
  hushChat(); chat.gap = Math.min(chat.gap, 3);
  window.EmberProgress?.visit(P.name, { quiet: !$('title').hidden });
  window.EmberParty?.visit(P.name, lead);   // a step of today's chapter, if this is the place it names   // the first time here pays a few Sparks
  if (dayOn) dayArrive(P.name);
}
// where the party can walk: the whole painting, or a place's `walk` stretch (fractions of its width)
const walkLo = () => PLACES[place].walk ? PLACES[place].walk[0] * worldW : 24;
const walkHi = () => PLACES[place].walk ? PLACES[place].walk[1] * worldW : worldW - 24;
// walking off an edge: outdoors loops round the realm; indoors, edges are walls unless they lead to another room
function walkOff(side) {
  const P = PLACES[place];
  if (P.edgeExit) return travel(...P.edgeExit);
  if (P[side + 'Exit']) return travel(...P[side + 'Exit']);
  if (P.inside === undefined) return travel((place + (side === 'right' ? 1 : -1) + OUTDOORS) % OUTDOORS, side === 'right' ? 'left' : 'right');
  const next = P[side];
  if (next !== undefined) travel(next, side === 'right' ? 'left' : 'right');
}
let door = null;                // the door the leader is standing at, if any
function useDoor() {
  if (!door || fadeDir) return;
  if (door[1] === 'dress') openDressUp();
  else if (door[1] === 'play') openPlay(door[2]);
  else if (door[1] === 'sleigh') openSleighMenu();
  else if (door[1] === 'bed') playRoutine(timeOfDay() === 'morning' ? 'wake' : 'bed');
  else if (door[1] === 'picnic') startPicnic();
  else travel(door[1], door[2]);
}
function travel(i, from) {
  fadeTo(() => {
    enterPlace(i, from);
    if (i === LIGHT_BEDROOM && timeOfDay() === 'night' && !reduceMotion && wakeParam !== '0' && bedParam !== '0') playRoutine('bed');   // walking into her own bedroom at night puts her to bed
  });
}
// ---- games (scenes.js): baking with Evelynn, village shops, the royal gardens, Byzantine's villa… ----
const playing = () => !!window.EmberScenes?.active();
function openPlay(key, game) {
  if (playing()) return;
  keys.left = keys.right = keys.hurry = false;
  if (!window.EmberScenes?.has(key)) return;
  if (dayOn && dayStage === 'do' && !game) { dayStage = 'free'; saveDay(); }   // they've started playing: the day's activity is done
  const shut = dayOn && !game && DAY.closedShop(dayPlan, key);   // a shopkeeper who is visiting the castle today isn't at their shop
  if (shut) { say(`The sign on ${shut.shopName} says: “Closed today. ${shut.name} has gone up to the castle.”`); return; }
  // the games play on the stage with the whole party: the leader plays, the others join in
  door = null; $('doorBtn').hidden = $('talkBtn').hidden = true; caption(''); $('speech').classList.remove('on'); hushChat();
  window.EmberScenes.start(key, {
    cast: party().map(wi => ({ name: WALKERS[wi].name, who: wi, sheet: wi === 0 ? GOWN_WALKS[gown] : WALKERS[wi], face: { sheet: WALKERS[wi], box: WALKERS[wi].face } })),
    backdrop: { img: PLACES[place].bgImg, at: leaderX / worldW },
    duck: on => fadeMusic(on || !musicOn ? 0 : THEME_VOLUME),   // the theme hushes for the dancing and the piano
    onClose: () => $('doorBtn').hidden || $('doorBtn').focus({ preventScroll: true }),
    game,
    guest: who => ({ name: WALKERS[who].name, who, sheet: WALKERS[who], face: { sheet: WALKERS[who], box: WALKERS[who].face } }),   // a friend a game needs opposite you (Cashamir for the boat) even when they aren't in the party
    season,   // a hub with seasonal pictures (the shoe shop) shows this season's; a game played in snow also earns the winter sticker
    title: SEASONAL[place]?.[season].titles?.[key],   // e.g. the Lilac Festival is the Winter Festival in the snow
    picnic: () => startPicnic([2, .3]),   // Evelynn's kitchen: carry the basket out to the lake in Emerald Forest
  });
}

// ---- the atlas: Xanthe's Celadonia. Click a land to travel there (lands with no places yet can't be visited).
// x, y: centre of the land's painted name, w, h: the clickable box, all as fractions of the map image.
const LANDS = [
  { key: 'celadonia', name: 'Celadonia', x: .79, y: .274, w: .19, h: .07, to: [0, .5], note: 'Ember’s home' },
  { key: 'azurea', name: 'Azurea', x: .069, y: .72, w: .15, h: .07, to: [19, .5], note: 'The blue land' },
  { key: 'xanthe', name: 'Xanthe', x: .1, y: .176, w: .16, h: .07 },
  { key: 'byzantine', name: 'Byzantine', x: .13, y: .915, w: .17, h: .07, to: [PALACE.grounds, .1], note: 'the Byzantine Palace', here: i => PLACES[i].name.startsWith('Byzantine Palace') },
  { key: 'villa', name: 'Cashamir’s Villa', x: .755, y: .88, w: .15, h: .05, to: [VILLA, .85], note: 'Cashamir’s villa on the lake',   // a place of its own on the map, not a land
    here: i => landOf(i) === 'byzantine' && !PLACES[i].name.startsWith('Byzantine Palace') },
  { key: 'sangria', name: 'Sangria', x: .925, y: .795, w: .14, h: .07 },
  { key: 'petra', name: 'Petra Island', x: .855, y: .556, w: .13, h: .05, to: [PETRA, .5], note: 'The training island and its white fortress' },
];
const isHere = (L, i) => L.here ? L.here(i) : landOf(i) === L.key;
const landOf = i => typeof PLACES[i].inside === 'string' ? PLACES[i].inside : 'celadonia';
function buildAtlas() {
  LANDS.forEach(L => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'land' + (L.to ? '' : ' locked'); b.dataset.land = L.key;
    Object.assign(b.style, { left: `${L.x * 100}%`, top: `${L.y * 100}%`, width: `${L.w * 100}%`, height: `${L.h * 100}%` });
    b.innerHTML = `<span class="badge"></span>`;
    if (L.to) b.addEventListener('click', () => {
      $('mapDialog').close();
      if (!isHere(L, place)) travel(...L.to);
    });
    else b.setAttribute('aria-disabled', 'true');
    $('atlasFrame').appendChild(b);
  });
  $('mapBtn').addEventListener('click', openMap);
  $('bookBtn').addEventListener('click', () => openBook());
  const prog = window.EmberProgress;
  if (prog) { let last = prog.sparks(); showSparks(last, false); prog.onChange(s => { showSparks(s.sparks, s.sparks > last); last = s.sparks; }); }
  $('mapClose').addEventListener('click', () => $('mapDialog').close());
  $('mapDialog').addEventListener('click', e => { if (e.target === $('mapDialog')) $('mapDialog').close(); });   // click outside the map
}
// ---- the Realm Book and the Sparks counter ----
const placeNames = () => [...new Set(PLACES.map(p => p.name))];
function openBook(tab) {
  if (dressing || picnic || fadeDir || $('mapDialog').open || playing() || !$('title').hidden) return;
  keys.left = keys.right = keys.hurry = false;
  window.EmberProgress?.open({ games: window.EmberScenes?.HUBS || {}, places: placeNames() }, typeof tab === 'string' ? tab : undefined);
}
function showSparks(n, bump) {
  const pill = $('sparksCount'); if (!pill) return;
  pill.textContent = n;
  if (bump) { const p = $('sparksPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
}
function openMap() {
  if (dressing || picnic || fadeDir || $('mapDialog').open || playing()) return;
  keys.left = keys.right = keys.hurry = false;
  document.querySelectorAll('.land').forEach(b => {
    const L = LANDS.find(l => l.key === b.dataset.land), here = isHere(L, place);
    b.classList.toggle('here', here);
    b.querySelector('.badge').textContent = here ? 'You are here' : L.to ? `Travel to ${L.name}` : 'Not yet explored';
    b.setAttribute('aria-label', here ? `${L.name}, ${L.note}. You are here` : L.to ? `Travel to ${L.name}, ${L.note}` : `${L.name}, not yet explored`);
  });
  $('mapDialog').showModal();
  document.querySelector('.land.here')?.focus();
}
function fadeTo(fn) {
  if (fadeDir) return;
  pending = fn; fadeDir = 1;
}

// ---- dress-up ----
let dressing = false, gown = 0, prevGown = 0, swapT = 1, sparkles = [];
try {
  const saved = Number(localStorage.getItem('realm-ember-gown'));
  if (Number.isInteger(saved) && saved >= 0 && saved < GOWNS.length) gown = prevGown = saved;
} catch (_) { /* The wardrobe also works when storage is unavailable. */ }
// Ember dresses up in whichever bedroom she's in: the Rose Bedroom in the treehouse, or the light-green bedroom she wakes in.
// From anywhere else, she goes to her own bedroom if she's still in her nightgown, and to the Rose Bedroom otherwise.
const LIGHT_BEDROOM = PLACES.findIndex(P => P.name === 'Light-Green Bedroom');
const DRESS_AT = { 6: .57, [LIGHT_BEDROOM]: .75 };   // how far along each room the mirror view is centred
function openDressUp(entered) {
  if (picnic || lilaEntry) return;
  if (dayOn && nightgown && entered !== true) { startLilaEntry(); return; }   // Lila-Bella comes in first, says good morning, and then the dressing begins
  fadeTo(() => {
    const room = place in DRESS_AT ? place : nightgown ? LIGHT_BEDROOM : 6;
    if (place !== room) enterPlace(room, DRESS_AT[room]);
    dressing = true; keys.left = keys.right = keys.hurry = false;
    document.body.classList.add('dressing');
    $('dressPanel').hidden = false;
    door = null; $('doorBtn').hidden = true; caption('');
    $('placeNum').textContent = 'dressing up';
    $('placard').textContent = 'Dress Up'; placardT = 1.8;
    const wasNight = nightgown;
    nightgown = false; try { localStorage.removeItem('realm-ember-night'); } catch (_) {}
    say(wasNight ? "Good morning, sleepyhead! Time to change out of that nightgown. Which gown first?" : gown ? GOWNS[gown].line : "Ember, let's play dress-up! Which gown first?");
    $('gown-' + gown).focus({ preventScroll: true });
  });
}
function closeDressUp() {
  fadeTo(() => {
    dressing = false; sparkles = [];
    document.body.classList.remove('dressing');
    $('dressPanel').hidden = true; $('speech').classList.remove('on');
    $('placeNum').textContent = placeLabel(PLACES[place]);
    $('dressStart').focus({ preventScroll: true });
    if (dayOn && dayStage === 'dress' && !nightgown) {   // dressed: on to whoever is waiting downstairs
      dayStage = 'greet'; saveDay();
      say(`Lila-Bella: Oh, Ember, you look lovely! ${DAY.guestNames(dayPlan, i => WALKERS[i].name).join(' and ')} ${dayPlan.guests.length > 1 ? 'are' : 'is'} waiting for you downstairs.`);
    }
  });
}
function pickGown(i) {
  i = (i + GOWNS.length) % GOWNS.length;
  if (i === gown) return;
  prevGown = gown; gown = i; swapT = reduceMotion ? 1 : 0;
  document.querySelectorAll('.gown').forEach((b, k) => b.setAttribute('aria-pressed', k === gown ? 'true' : 'false'));
  $('gownName').textContent = GOWNS[gown].name;
  try { localStorage.setItem('realm-ember-gown', String(gown)); } catch (_) {}
  say(GOWNS[gown].line);
  if (!reduceMotion) for (let k = 0; k < 46; k++) {
    const a = Math.random() * 7, r = Math.random();
    sparkles.push({ x: EMBER_X + Math.cos(a) * r * 150, y: 300 + Math.sin(a) * r * 230, life: .6 + Math.random() * .6, age: 0, sz: 3 + Math.random() * 5 });
  }
}
function say(text, chatLine = false) {
  const el = $('speech');
  if (!chatLine) hushChat();
  el.textContent = chatLine ? text : asLead(text);   // friends' own banter names everyone, so the leader swap would garble it
  el.classList.toggle('act', chatLine && !window.EmberChatter.isSpeech(text));
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');   // restart the pop
}

// ---- banter: the party talks to each other as they walk (chatter.js holds the lines) ----
// A conversation starts after a few steps, then another every so often. Only walking (and a little standing) counts toward the gap.
const chat = { gap: 3.5, lines: [], wait: 0, on: false };
function hushChat() { chat.lines = []; if (chat.on) { chat.on = false; chat.gap = 9 + Math.random() * 5; } }
function updateChat(dt, walking) {
  const C = window.EmberChatter;
  if (!C || window.EmberParty?.isMeeting?.()) return;
  if (chat.lines.length || chat.on) {
    chat.wait -= dt;
    if (chat.wait > 0) return;
    if (chat.lines.length) { const line = chat.lines.shift(); say(line, true); chat.on = true; chat.wait = C.linger(line); return; }
    chat.on = false; $('speech').classList.remove('on'); $('speech').classList.remove('act'); chat.gap = 8 + Math.random() * 7; return;
  }
  chat.gap -= dt * (walking ? 1 : .35);
  if (chat.gap > 0 || nearbyResident) return;
  const lines = C.next(party(), PLACES[place].name);
  if (!lines) { chat.gap = 12; return; }
  chat.lines = lines; chat.wait = 0;
}

// ---- picnics: laid out on the grass in the scene itself, with the party standing round the blanket ----
// Each thing is a cutout from the picnic sheet. `h` is its drawn height (px, before the place's scale),
// `at` its home on the blanket: u from -1 (left edge) to 1 (right edge), v from 0 (back edge) to 1 (front edge).
const PICNIC_BASKETS = [
  { id: 'basket-lilac', label: 'Lilac lace basket', img: 'items/picnic/basket-lilac.png', h: 84 },
  { id: 'basket-ribbon', label: 'Blue ribbon basket', img: 'items/picnic/basket-ribbon.png', h: 88 },
  { id: 'basket-daisy', label: 'White blossom basket', img: 'items/picnic/basket-daisy.png', h: 92 },
];
const PICNIC_FOOD = [
  { id: 'cheese', label: 'Cheese & figs', img: 'items/picnic/cheese.png', h: 46, at: [-.12, .06], line: 'Lila-Bella: Three kinds of cheese, and figs too!' },
  { id: 'grapes', label: 'Grapes', img: 'items/picnic/grapes.png', h: 44, at: [.3, .04], line: 'Ember: Grapes from the vines by the lake.' },
  { id: 'punch', label: 'Berry punch', img: 'items/picnic/punch.png', h: 70, at: [.74, .02], line: 'Zen pours everyone a glass of berry punch.' },
  { id: 'lemon-cakes', label: 'Lemon cakes', img: 'items/picnic/lemon-cakes.png', h: 40, at: [-.5, .5], line: 'Lila-Bella: Evelynn’s lemon cakes! I’m having two.' },
  { id: 'cherry-pie', label: 'Cherry pie', img: 'items/picnic/cherry-pie.png', h: 38, at: [.04, .52], line: 'Ember: A cherry pie, still warm from the oven.' },
  { id: 'lavender-tarts', label: 'Lavender tarts', img: 'items/picnic/lavender-tarts.png', h: 38, at: [.5, .5], line: 'Cashamir: Lavender tarts. They taste like the fields smell.' },
  { id: 'sandwiches', label: 'Cucumber sandwiches', img: 'items/picnic/sandwiches.png', h: 40, at: [-.6, .96], line: 'Lila-Bella: Little sandwiches, with the crusts left on.' },
  { id: 'croissant', label: 'Ham croissant', img: 'items/picnic/croissant.png', h: 38, at: [-.18, .98], line: 'Zen: I’ll take the croissant, if no one minds.' },
  { id: 'chicken-sandwich', label: 'Chicken & cranberry', img: 'items/picnic/chicken-sandwich.png', h: 37, at: [.24, .98], line: 'Ember: Chicken and cranberry, my favourite.' },
  { id: 'ice-cream', label: 'Berry ice cream', img: 'items/picnic/ice-cream.png', h: 50, at: [.63, .96], line: 'Cashamir: Ice cream! Quick, before the sun gets to it.' },
  { id: 'tea', label: 'Teacups & plates', img: 'items/picnic/teacup.png', line: 'Ember: A cup and a plate for everyone.' },
];
// the tea things: a plate with a teacup on it for each of the four, two at each end of the blanket
const PICNIC_SETTINGS = [[-.9, .44], [.92, .44], [-.94, .98], [.96, .98]];
const PICNIC_PLATE = { img: 'items/picnic/plate.png', h: 15 }, PICNIC_CUP = { img: 'items/picnic/teacup.png', h: 21 };
const BLANKETS = [
  { id: 'rose', label: 'Rose gingham', color: '#e795ab', check: 'rgba(255,255,255,.34)', hem: '#b8607a' },
  { id: 'lavender', label: 'Lavender check', color: '#ae97da', check: 'rgba(255,255,255,.32)', hem: '#7d66ab' },
  { id: 'sage', label: 'Sage gingham', color: '#9cc08c', check: 'rgba(255,255,255,.32)', hem: '#6c8f5e' },
  { id: 'cream', label: 'Cream & gold', color: '#f3e7cc', check: 'rgba(196,150,80,.22)', hem: '#c9a463' },
];
let picnic = null;              // while picnicking: { cx, blanket, basket, food: Set, pos: {id: [u, v]}, drop: {id: 0..1}, drag }
function picnicPrefs() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem('realm-picnic')); } catch (_) {}
  if (!p || typeof p !== 'object') p = {};
  return {
    blanket: BLANKETS.some(b => b.id === p.blanket) ? p.blanket : 'rose',
    basket: PICNIC_BASKETS.some(b => b.id === p.basket) ? p.basket : 'basket-lilac',
    food: new Set(Array.isArray(p.food) ? p.food.filter(id => PICNIC_FOOD.some(f => f.id === id)) : ['cheese', 'grapes', 'punch', 'cherry-pie', 'sandwiches', 'tea']),
  };
}
function savePicnicPrefs() {
  try { localStorage.setItem('realm-picnic', JSON.stringify({ blanket: picnic.blanket, basket: picnic.basket, food: [...picnic.food] })); } catch (_) {}
}
// the blanket on the grass, in perspective: narrower at the back edge than the front
function blanketGeom() {
  const s = sizeAt(), g = PLACES[place].ground;
  return { s, cx: picnic.cx - camX, yb: g - 46 * s, yf: g + 26 * s, hb: 205 * s, hf: 255 * s };
}
function onBlanket(G, u, v) { return { x: G.cx + u * lerp(G.hb, G.hf, v), y: lerp(G.yb, G.yf, v), k: G.s * (.86 + .14 * v) }; }
// the party stands round the blanket: the leader and one friend at each end, the others a little further out
const PICNIC_STAND = [[-305, 1], [305, -1], [-405, 1], [405, -1], [-505, 1]];
function placePartyForPicnic() {
  const s = sizeAt();
  party().forEach((wi, slot) => {
    const st = walkerState[wi], [dx, f] = PICNIC_STAND[slot];
    st.x = picnic.cx + dx * s; st.facing = f; st.moving = false;
  });
}
function startPicnic(to) {
  if (picnic || dressing || fadeDir || playing()) return;
  keys.left = keys.right = keys.hurry = false;
  fadeTo(() => {
    if (to) enterPlace(to[0], to[1]);
    const s = sizeAt(), half = 470 * s;
    const lo = Math.max(walkLo(), half), hi = Math.min(walkHi(), worldW - half);
    picnic = { ...picnicPrefs(), cx: lo < hi ? clamp(leaderX, lo, hi) : worldW / 2, pos: {}, drop: {}, drag: null };
    PICNIC_FOOD.forEach(f => { if (f.at) picnic.pos[f.id] = [...f.at]; });
    picnic.pos.basket = [-.72, .08];
    [...picnic.food, 'basket'].forEach((id, k) => { picnic.drop[id] = reduceMotion ? 1 : -k * .12; });
    placePartyForPicnic();
    camX = clamp(picnic.cx - VW / 2, 0, worldW - VW);
    document.body.classList.add('picnicking');
    $('picnicPanel').hidden = false;
    door = null; $('doorBtn').hidden = true; nearbyResident = null; $('talkBtn').hidden = true; caption('');
    $('placeNum').textContent = 'having a picnic';
    $('picnicWhere').textContent = PLACES[place].name;
    $('placard').textContent = 'A Picnic'; placardT = 1.8;
    syncPicnicButtons();
    say('Ember: What a perfect spot! Let’s spread out the blanket.');
    $('picnicFood').querySelector('.pfood')?.focus({ preventScroll: true });
  });
}
function closePicnic() {
  if (!picnic) return;
  fadeTo(() => {
    savePicnicPrefs();
    leaderX = clamp(picnic.cx, walkLo(), walkHi()); facing = 1;
    picnic = null;
    resetTrail(leaderX, 1);
    party().forEach((wi, slot) => { walkerState[wi].x = leaderX - slot * SPACING * sizeAt(); walkerState[wi].facing = 1; });
    document.body.classList.remove('picnicking');
    $('picnicPanel').hidden = true; $('speech').classList.remove('on');
    const P = PLACES[place];
    $('placeNum').textContent = placeLabel(P);
  });
}
// a picnic line spoken by a friend who isn't with you is said by someone who is
function presentSpeaker(line) {
  const here = party(), stand = WALKERS[here[Math.min(1, here.length - 1)]].name;
  for (const [i, w] of WALKERS.entries()) if (!here.includes(i) && line.startsWith(w.name)) return stand + line.slice(w.name.length);
  return line;
}
function toggleFood(id) {
  if (!picnic) return;
  const f = PICNIC_FOOD.find(x => x.id === id);
  if (picnic.food.has(id)) { picnic.food.delete(id); say(`${f.label} back in the basket.`); }
  else { picnic.food.add(id); picnic.drop[id] = reduceMotion ? 1 : 0; say(presentSpeaker(f.line)); }
  syncPicnicButtons(); savePicnicPrefs();
}
function setBlanket(id) { if (!picnic) return; picnic.blanket = id; syncPicnicButtons(); savePicnicPrefs(); say(`Lila-Bella: Ooh, the ${BLANKETS.find(b => b.id === id).label.toLowerCase()} blanket!`); }
function setBasket(id) { if (!picnic) return; picnic.basket = id; picnic.drop.basket = reduceMotion ? 1 : 0; syncPicnicButtons(); savePicnicPrefs(); }
function resetPicnicLayout() {
  if (!picnic) return;
  PICNIC_FOOD.forEach(f => { if (f.at) picnic.pos[f.id] = [...f.at]; });
  picnic.pos.basket = [-.72, .08];
  [...picnic.food, 'basket'].forEach((id, k) => { picnic.drop[id] = reduceMotion ? 1 : -k * .08; });
  say('Ember: There. Everything back in its place.');
}
function syncPicnicButtons() {
  if (!picnic) return;
  document.querySelectorAll('#picnicFood .pfood').forEach(b => b.setAttribute('aria-pressed', picnic.food.has(b.dataset.id) ? 'true' : 'false'));
  document.querySelectorAll('#picnicBlankets .pblanket').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === picnic.blanket ? 'true' : 'false'));
  document.querySelectorAll('#picnicBaskets .pbasket').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === picnic.basket ? 'true' : 'false'));
}
function buildPicnicPanel() {
  const btn = (cls, id, html, label, onclick) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.dataset.id = id; b.innerHTML = html;
    if (label) b.setAttribute('aria-label', label);
    if (label) b.title = label;
    b.addEventListener('click', onclick); return b;
  };
  BLANKETS.forEach(B => $('picnicBlankets').appendChild(btn('pblanket', B.id, `<span class="chip" style="--c:${B.color};--k:${B.check}"></span>`, B.label, () => setBlanket(B.id))));
  PICNIC_BASKETS.forEach(B => $('picnicBaskets').appendChild(btn('pbasket', B.id, `<img src="${B.img}" alt="">`, B.label, () => setBasket(B.id))));
  PICNIC_FOOD.forEach(F => $('picnicFood').appendChild(btn('pfood', F.id, `<img src="${F.img}" alt=""><span>${F.label}</span>`, '', () => toggleFood(F.id))));
  $('picnicDone').addEventListener('click', closePicnic);
  $('picnicShuffle').addEventListener('click', resetPicnicLayout);
  $('picnicSave').addEventListener('click', () => {
    ctx.setTransform(K, 0, 0, K, 0, 0); render();
    canvas.toBlob(blob => {
      if (!blob) { say('Please try saving your picture again.'); return; }
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `Ember-picnic-${PLACES[place].name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`;
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      say('A keepsake of a lovely afternoon!');
    }, 'image/png');
  });
  // drag things about on the blanket
  const toStage = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VH / r.height]; };
  canvas.addEventListener('pointerdown', e => {
    if (!picnic || fadeDir) return;
    const [x, y] = toStage(e);
    const hit = [...picnicDrawList()].reverse().find(it => it.r && x >= it.r[0] && x <= it.r[0] + it.r[2] && y >= it.r[1] && y <= it.r[1] + it.r[3]);
    if (!hit || !picnic.pos[hit.key]) return;
    e.preventDefault(); canvas.setPointerCapture?.(e.pointerId);
    const G = blanketGeom(), p = onBlanket(G, ...picnic.pos[hit.key]);
    picnic.drag = { key: hit.key, dx: p.x - x, dy: p.y - y };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', e => {
    if (!picnic) { canvas.style.cursor = ''; return; }
    const [x, y] = toStage(e);
    if (!picnic.drag) {
      const over = picnicDrawList().some(it => it.r && picnic.pos[it.key] && x >= it.r[0] && x <= it.r[0] + it.r[2] && y >= it.r[1] && y <= it.r[1] + it.r[3]);
      canvas.style.cursor = over ? 'grab' : ''; return;
    }
    const G = blanketGeom(), ax = x + picnic.drag.dx, ay = y + picnic.drag.dy;
    const v = clamp((ay - G.yb) / (G.yf - G.yb), 0, 1), u = clamp((ax - G.cx) / lerp(G.hb, G.hf, v), -1, 1);
    picnic.pos[picnic.drag.key] = [u, v];
  });
  const drop = () => { if (picnic?.drag) { picnic.drag = null; canvas.style.cursor = 'grab'; } };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
}
// everything on the blanket, back to front, each with its picture, home and size
function picnicDrawList() {
  if (!picnic) return [];
  const B = PICNIC_BASKETS.find(b => b.id === picnic.basket);
  const list = [{ key: 'basket', item: B }];
  PICNIC_FOOD.forEach(f => { if (f.at && picnic.food.has(f.id)) list.push({ key: f.id, item: f }); });
  if (picnic.food.has('tea')) PICNIC_SETTINGS.forEach((at, k) => { picnic.pos['tea' + k] = picnic.pos['tea' + k] || [...at]; list.push({ key: 'tea' + k, setting: true, drop: 'tea' }); });
  list.forEach(it => { it.at = picnic.pos[it.key]; });
  if (!picnic.drag) list.sort((a, b) => a.at[1] - b.at[1]);
  else list.sort((a, b) => (a.key === picnic.drag.key) - (b.key === picnic.drag.key) || a.at[1] - b.at[1]);   // the thing in hand is drawn on top
  if (!(picnic.drawn && picnic.drawn.length === list.length && picnic.drawn.every((d, k) => d.key === list[k].key && d.item === list[k].item))) picnic.drawn = list;
  else picnic.drawn.forEach((d, k) => { d.at = list[k].at; });
  return picnic.drawn;
}
function updatePicnic(dt) {
  Object.keys(picnic.drop).forEach(id => { picnic.drop[id] = Math.min(1, picnic.drop[id] + dt / .45); });
  placePartyForPicnic();
  camX += (clamp(picnic.cx - VW / 2, 0, worldW - VW) - camX) * Math.min(1, dt * 4);
}
function drawBlanket(G) {
  const B = BLANKETS.find(b => b.id === picnic.blanket);
  const bl = [G.cx - G.hb, G.yb], br = [G.cx + G.hb, G.yb], fr = [G.cx + G.hf, G.yf], fl = [G.cx - G.hf, G.yf];
  const quad = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); };
  ctx.save();
  ctx.fillStyle = 'rgba(30,40,15,.25)';
  ctx.beginPath(); ctx.ellipse(G.cx, (G.yb + G.yf) / 2 + 6 * G.s, G.hf + 14 * G.s, (G.yf - G.yb) / 2 + 6 * G.s, 0, 0, 7); ctx.fill();
  quad(bl, br, fr, fl); ctx.fillStyle = B.color; ctx.fill();
  ctx.clip();
  // gingham: bands running back to front, crossed by bands running side to side
  ctx.fillStyle = B.check;
  const N = 14, at = (u, v) => [G.cx + u * lerp(G.hb, G.hf, v), lerp(G.yb, G.yf, v)];
  for (let k = 0; k < N; k += 2) { const u0 = -1 + 2 * k / N, u1 = -1 + 2 * (k + 1) / N; quad(at(u0, 0), at(u1, 0), at(u1, 1), at(u0, 1)); ctx.fill(); }
  const M = 8;
  for (let k = 0; k < M; k += 2) { const v0 = k / M, v1 = (k + 1) / M; quad(at(-1, v0), at(1, v0), at(1, v1), at(-1, v1)); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = B.hem; ctx.lineWidth = 2.5 * G.s; quad(bl, br, fr, fl); ctx.stroke();
  // the hanging front edge
  ctx.fillStyle = B.hem; ctx.globalAlpha = .55; quad(fl, fr, [fr[0] - 2, fr[1] + 6 * G.s], [fl[0] + 2, fl[1] + 6 * G.s]); ctx.fill(); ctx.globalAlpha = 1;
}
function drawPicnicThing(G, it) {
  const p = onBlanket(G, ...it.at), d = picnic.drop[it.drop || it.key] ?? 1;
  if (d <= 0) { it.r = null; return; }
  const e = 1 - (1 - d) * (1 - d), lift = (1 - e) * 46 + (picnic.drag?.key === it.key ? 8 : 0);
  const pic = (spec, yoff = 0) => {
    const im = spec.img_; if (!im) return null;
    const h = spec.h * p.k, w = im.width * h / im.height, x = p.x - w / 2, y = p.y - h - lift - yoff;
    ctx.drawImage(im, x, y, w, h); return [x, y, w, h];
  };
  ctx.globalAlpha = Math.min(1, e * 1.4);
  ctx.fillStyle = 'rgba(40,30,15,.22)';
  const sw = (it.setting ? 30 : (it.item.img_ ? it.item.img_.width * it.item.h / it.item.img_.height / 2 : 30) * .85) * p.k;
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 2 * p.k, sw, 5 * p.k, 0, 0, 7); ctx.fill();
  if (it.setting) {
    const a = pic(PICNIC_PLATE), b = pic(PICNIC_CUP, 6 * p.k);
    it.r = a && b ? [Math.min(a[0], b[0]), b[1], Math.max(a[2], b[2]), a[1] + a[3] - b[1]] : null;
  } else it.r = pic(it.item);
  ctx.globalAlpha = 1;
}
function drawPicnic() {
  const order = party();
  [4, 3, 2, 1, 0].forEach(slot => { if (order[slot] !== undefined) drawWalker(order[slot], slot > 1 ? 1 : 0); });
  const G = blanketGeom();
  drawBlanket(G);
  picnicDrawList().forEach(it => drawPicnicThing(G, it));
}

// ---- captions ----
let captionText = '';
function caption(text) {
  if (text === captionText) return; captionText = text;
  const el = $('caption');
  if (text) { el.textContent = asLead(text); el.classList.add('on'); } else el.classList.remove('on');
}

// ---- the roster: who is in the party, and the "Coming along" checkboxes ----
const portrait = (i, px) => {   // a round face for the meeting card and the Days tab
  const w = WALKERS[i], k = px / w.face[2];
  return `<span class="pface" style="width:${px}px;height:${px}px;background-image:url('${w.img}');background-size:${w.fw * w.frames * k}px ${w.fh * k}px;background-position:${-(w.face[0] * k - px / 2)}px ${-(w.face[1] * k - px / 2)}px"></span>`;
};
function buildRoster() {
  const EP = window.EmberParty;
  if (!EP) { $('alongGroup').hidden = true; return; }
  EP.init({ portrait, setLead: i => setLead(i, true), say, onJoin: syncRoster, refocus: () => $('stage').focus?.({ preventScroll: true }) });
  EP.onChange(syncRoster);
  WALKERS.forEach((w, i) => {
    if (!i) return;
    const l = document.createElement('label');
    l.className = 'toggle'; l.dataset.i = i;
    l.innerHTML = `<input type="checkbox"> ${w.name}`;
    l.querySelector('input').addEventListener('change', e => { if (e.target.checked) EP.join(i); else EP.leave(i); });
    $('along').appendChild(l);
  });
  syncRoster();
}
function syncRoster() {
  const EP = window.EmberParty;
  if (!EP) return;
  const mem = dayOn ? party() : EP.members();
  document.querySelectorAll('.walker').forEach((b, i) => { b.hidden = !mem.includes(i); });
  document.querySelectorAll('#along .toggle').forEach(l => {
    const i = +l.dataset.i, input = l.querySelector('input');
    l.hidden = !EP.isMet(i); input.checked = mem.includes(i); input.disabled = i === lead;   // whoever is leading can't be sent home
  });
  $('alongGroup').hidden = dayOn || ![1, 2, 3, 4].some(i => EP.isMet(i) && WALKERS[i]);   // on a day, today's visitor is who comes along
  const a = EP.active(), pill = $('dayPill');
  pill.hidden = !a;
  if (a) pill.innerHTML = `<b>${a.title}</b><span>${a.done} of ${a.total}${a.next ? ` · ${a.next}` : ''}${lead !== a.who ? ` · press ${a.who + 1} to lead as ${a.name}` : ''}</span>`;
}

// ---- controls ----
function buildControls() {
  const box = $('walkers');
  WALKERS.forEach((w, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'walker'; b.id = 'walker-' + i;
    const k = 44 / w.face[2];
    b.innerHTML = `<span class="face" style="background-image:url('${w.img}');background-size:${w.fw * w.frames * k}px ${w.fh * k}px;background-position:${-(w.face[0] * k - 22)}px ${-(w.face[1] * k - 22)}px"></span><span>${w.name}</span><kbd>${i + 1}</kbd>`;
    b.addEventListener('click', () => setLead(i, true));
    box.appendChild(b);
  });
  [0, 1, 2, 7, 8, 9, 10, 19, 20, 21, VILLA, PETRA].forEach(i => {
    const p = PLACES[i];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'place'; b.textContent = p.name;
    b.dataset.place = i;
    b.addEventListener('click', () => { if (i !== place) travel(i, 'left'); });
    $('places').appendChild(b);
  });
  $('together').addEventListener('change', e => { together = e.target.checked; });
  $('music').checked = musicOn;
  $('music').addEventListener('change', e => setMusic(e.target.checked));
  $('doorBtn').addEventListener('click', useDoor);
  buildRoster();
  buildAtlas();
  GOWNS.forEach((g, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gown'; b.id = 'gown-' + i;
    b.setAttribute('aria-pressed', i === gown ? 'true' : 'false');
    b.innerHTML = `<img src="${g.img}" alt=""><span>${g.name}</span><kbd>${i + 1}</kbd>`;
    b.addEventListener('click', () => pickGown(i));
    $('gowns').appendChild(b);
  });
  $('gownName').textContent = GOWNS[gown].name;
  $('dressDone').addEventListener('click', closeDressUp);
  $('dressStart').addEventListener('click', openDressUp);
  buildPicnicPanel();
  $('surpriseGown').addEventListener('click', () => pickGown(gown + 1 + Math.floor(Math.random() * (GOWNS.length - 1))));
  $('saveLook').addEventListener('click', () => {
    // Export a settled scene, even when a gown is still fading in.
    const oldSwap = swapT, oldSparkles = sparkles;
    swapT = 1; sparkles = [];
    ctx.setTransform(K, 0, 0, K, 0, 0);
    renderDressUp();
    canvas.toBlob(blob => {
      if (!blob) { say('Please try saving your picture again.'); return; }
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `Ember-${GOWNS[gown].name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`;
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      say('A keepsake of your lovely gown!');
    }, 'image/png');
    swapT = oldSwap; sparkles = oldSparkles;
  });
}
function setLead(i, speak = false) {
  if (i === lead || (nightgown && i !== 0)) return;   // waking up alone: nobody else leads, or walks along, until she's dressed
  // the new leader steps to the front; everyone keeps walking the same trail
  walkerState[i].dist = walkerState[lead].dist;
  lead = i;
  document.querySelectorAll('.walker').forEach((b, k) => b.setAttribute('aria-pressed', k === lead ? 'true' : 'false'));
  if (speak) say(LEAD_LINES[i]);
  syncRoster();
}

// ---- music: Ember's main theme, looping quietly. Browsers only allow sound after the player does something,
// so it starts on the first key press or click. Turning it off is remembered.
const THEME_VOLUME = .45;
const theme = new Audio(encodeURI('music/Ember Main Theme.mp3'));
theme.loop = true; theme.preload = 'auto'; theme.volume = 0;
let musicOn = true, musicFade = 0;
try { musicOn = localStorage.getItem('realm-music') !== 'off'; } catch (_) {}
function fadeMusic(to) {
  clearInterval(musicFade);
  if (to > 0 && theme.paused) theme.play().catch(() => {});
  musicFade = setInterval(() => {
    theme.volume = Math.max(0, Math.min(THEME_VOLUME, theme.volume + (to > theme.volume ? .03 : -.04)));
    if (Math.abs(theme.volume - to) < .04) { theme.volume = to; clearInterval(musicFade); if (!to) theme.pause(); }
  }, 60);
}
function setMusic(on) {
  musicOn = on; $('music').checked = on;
  try { localStorage.setItem('realm-music', on ? 'on' : 'off'); } catch (_) {}
  fadeMusic(on ? THEME_VOLUME : 0);
}
// ---- title card: stays up once everything has loaded, until the player clicks the button or presses a key
let ready = false;
function begin() {
  if (!ready || $('title').hidden) return;
  $('title').hidden = true;
  if (musicOn) fadeMusic(THEME_VOLUME);
  if (dayOn) { beginDay(); return; }
  const due = routineNow();
  if (due) playRoutine(due);
}

// ---- the winter sleigh: in the snow a sleigh takes the party to places around the area, and sometimes the driver spots a shortcut ----
// Ember does not drive: the driver does, and Ember, Lila-Bella, Cashamir, Zen and the rest ride in the seats. Eight frames of the reindeer
// at a gallop (items/sleigh.png: 4 across, 2 down) play while it runs; on arrival the sleigh stops on one still frame (still).
const SLEIGH = { img: 'items/sleigh.png', cols: 4, frames: 8, fw: 542, fh: 277, w: 500, still: 0, fps: 12 };
const SLEIGH_STOPS = { 0: [.5, 'DeVine Palace'], 1: [.38, 'the Lilac Fields'], 2: [.44, 'the Emerald Forest'], 7: [.27, 'the village market square'] };   // place → where the sleigh waits, and what the button calls it
const SEATS = [.09, .185, .265];   // where the friends' heads sit, as a fraction of the sleigh's width (the driver has the front seat)
const sleighDoors = () => season === 'winter' && SLEIGH.img_ && SLEIGH_STOPS[place] && !nightgown ? [[SLEIGH_STOPS[place][0], 'sleigh', null, 'Take the sleigh', '']] : [];
let sleigh = null, sleighMenu = null;
const RIDE = { slide: .8, run: 6.4, stop: 7.4, end: 9.6 };   // seconds: the sleigh drives in, runs, slows to a stop, and waits a moment
// the sleigh at (x, y) with its friends in the seats: they sit behind the seat backs, so only heads and shoulders show above them
function drawSleighAt(c, x, y, w, frame) {
  const k = w / SLEIGH.fw, h = SLEIGH.fh * k;
  c.drawImage(SLEIGH.img_, (frame % SLEIGH.cols) * SLEIGH.fw, Math.floor(frame / SLEIGH.cols) * SLEIGH.fh, SLEIGH.fw, SLEIGH.fh, x, y - h, w, h);
  c.save(); c.beginPath(); c.rect(x, y - h, w * .4, h * .55); c.clip();   // sitting in front of the seat backs, hidden from the waist down by the side of the sleigh
  party().slice(0, SEATS.length).forEach((wi, n) => {
    const sh = wi === 0 ? emberSheet() : WALKERS[wi];
    if (!sh.img_) return;
    const kk = h * .56 * (sh.h / 200) / sh.fh, keep = sh.fh * .6, seat = SEATS[n];
    c.drawImage(sh.img_, (sh.idle ?? 0) * sh.fw, 0, sh.fw, keep, x + seat * w - sh.ax * kk, y - h * .78, sh.fw * kk, keep * kk);
  });
  c.restore();
}
function closeSleighMenu() { if (sleighMenu) sleighMenu.hidden = true; $('stage').focus?.({ preventScroll: true }); }
function openSleighMenu() {
  if (sleigh || sleighMenu && !sleighMenu.hidden || picnic || dressing || fadeDir || playing() || lilaEntry || endWake) return;
  keys.left = keys.right = keys.hurry = false; door = null; $('doorBtn').hidden = $('talkBtn').hidden = true;
  if (!sleighMenu) { sleighMenu = document.createElement('div'); sleighMenu.className = 'meet'; sleighMenu.setAttribute('role', 'dialog'); sleighMenu.setAttribute('aria-label', 'Where to?'); $('stage').appendChild(sleighMenu); }
  const go = Object.keys(SLEIGH_STOPS).map(Number).filter(i => i !== place).map(i => `<button type="button" data-go="${i}">${SLEIGH_STOPS[i][1].replace(/^the /, '').replace(/^./, c => c.toUpperCase())}</button>`).join('');
  sleighMenu.innerHTML = `<p class="meet-line">Hop in, everyone, and wrap up warm. Where to?</p><div class="meet-actions">${go}<button type="button" class="meet-yes" data-go="ride">Off-road ride</button><button type="button" data-go="no">Not now</button></div>`;
  sleighMenu.hidden = false;
  sleighMenu.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const to = b.dataset.go; closeSleighMenu();
    if (to === 'ride') startSleigh(place, true); else if (to !== 'no') startSleigh(+to);
  };
  sleighMenu.querySelector('button').focus({ preventScroll: true });
}
function startSleigh(dest, offroad) {
  if (sleigh || picnic || dressing || fadeDir || playing() || lilaEntry || endWake || !SLEIGH.img_) return;
  keys.left = keys.right = keys.hurry = false; door = null; $('doorBtn').hidden = $('talkBtn').hidden = true; caption(''); $('speech').classList.remove('on'); hushChat();
  const total = reduceMotion ? 2.2 : RIDE.end, canGame = !!window.EmberOffroad && !reduceMotion;
  sleigh = { t: 0, from: place, dest, total, said: false, ending: false, game: canGame && (offroad || Math.random() < .3) ? (offroad ? 1.2 : 2.8) : 0 };   // when the shortcut turns up
  ambient = [];
}
function endSleigh() {
  if (!sleigh || sleigh.ending) return;
  sleigh.ending = true;
  const dest = sleigh.dest, mate = party().find(i => i !== 0);
  fadeTo(() => { sleigh = null; enterPlace(dest, (SLEIGH_STOPS[dest]?.[0] ?? .3) + .03); say(mate ? ['', 'Lila-Bella: Again, again! That was wonderful.', 'Cashamir: A fine ride. Thank you, driver.', 'Zen: My cheeks are frozen, and I loved it!', 'Brielle: The reindeer were so fast!'][mate] || 'Ember: Brrr! What a ride.' : 'Ember: Brrr! What a ride.'); });
}
function startOffroad() {
  const g = sleigh; g.game = 0; g.racing = true;
  window.EmberOffroad.start({
    bg: PLACES[g.from === 0 ? 1 : 0].bgImg || PLACES[g.from].bgImg,   // a different winter view from the road
    drawSleigh: (c, x, y, w, frame) => drawSleighAt(c, x, y, w, frame), say: t => say(t),
    onEnd: r => {
      g.racing = false; g.t = g.total - .4;   // the shortcut rejoins the road: on to where they were going
      const pr = window.EmberProgress;
      if (pr) { const res = pr.award({ key: 'sleigh', name: 'The off-road sleigh ride', icon: '🛷', stars: r.stars, season }); pr.toast(`${pr.icon('star')} <b>Off-road ride</b> <span>${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} +${res.sparks} ${pr.icon('spark')}</span>`, 4200); }
    },
  });
}
function updateSleigh(dt) {
  const S = sleigh;
  if (S.racing) { window.EmberOffroad.update(dt); updateAmbient(dt, 'snow'); return; }
  S.t += dt;
  if (S.game && S.t >= S.game) { startOffroad(); return; }
  if (!S.said && S.t > (reduceMotion ? 0 : RIDE.stop)) { S.said = true; say('Driver: Whoa, whoa! Easy now, my beauties.'); }
  if (S.t >= S.total) endSleigh();
  camX = 0; updateAmbient(dt, 'snow');   // the snow drifts by
}
function renderSleigh() {
  const S = sleigh;
  if (S.racing) { window.EmberOffroad.render(ctx); drawAmbient('snow'); return; }
  const run = reduceMotion ? 0 : S.t;
  const ease = x => x * x * (3 - 2 * x), prog = clamp(run / RIDE.stop, 0, 1);   // 0 to 1 over the whole run
  const speed = ease(clamp(run / RIDE.slide, 0, 1)) * (1 - ease(clamp((run - RIDE.run) / (RIDE.stop - RIDE.run), 0, 1)));   // 0 at the start and the end
  const drawBg = (P, u, alpha) => {
    if (!P.bgImg || alpha <= 0) return;
    const bw = P.bgImg.width * BG_H * (P.zoom || 1) / P.bgImg.height, scroll = (bw - VW) * u;
    ctx.globalAlpha = alpha; ctx.drawImage(P.bgImg, -scroll, P.yoff, bw, BG_H * (P.zoom || 1)); ctx.globalAlpha = 1;
  };
  const mix = ease(clamp((prog - .42) / .2, 0, 1));   // the picture changes over from here to there halfway
  drawBg(PLACES[S.from], clamp(prog / .62, 0, 1) * .85, 1);
  drawBg(PLACES[S.dest], .15 + clamp((prog - .38) / .62, 0, 1) * .85, mix);
  // the sleigh drives in from the left, gallops, then settles on its still picture
  const k = SLEIGH.w / SLEIGH.fw, w = SLEIGH.fw * k, h = SLEIGH.fh * k;
  const sx = reduceMotion ? 230 : -w + (clamp(run / RIDE.slide, 0, 1) < 1 ? ease(run / RIDE.slide) : 1) * (w + 250) + ease(clamp((run - RIDE.run) / (RIDE.stop - RIDE.run), 0, 1)) * 40;
  const moving = !reduceMotion && run < RIDE.stop - .25, frame = moving ? Math.floor(run * SLEIGH.fps) % SLEIGH.frames : SLEIGH.still;
  const bob = moving ? Math.sin(run * 11) * 3 * speed : 0, y = 505 + bob;
  ctx.fillStyle = 'rgba(30,40,70,.18)'; ctx.beginPath(); ctx.ellipse(sx + w * .45, y + 4, w * .42, 9, 0, 0, 7); ctx.fill();
  drawSleighAt(ctx, sx, y, w, frame);
  drawAmbient('snow');
}

// ---- the day: the clock, who is waiting, and what to do next ----
const saveDay = () => { try { localStorage.setItem(DAY_KEY, JSON.stringify({ n: dayN, t: Math.floor(dayT), stage: dayStage, guests: dayGuests })); } catch (_) {} };
const dayGoal = () => DAY.goalFor({ stage: dayStage, plan: dayPlan, phase: DAY.phaseAt(dayT), asleep: !!endWake }, i => WALKERS[i].name);
const dayBusy = () => sleigh || sleighMenu && !sleighMenu.hidden || dressing || picnic || fadeDir || playing() || lilaEntry || endWake || window.EmberParty?.isMeeting() || $('mapDialog').open || window.EmberProgress?.isOpen();
function updateDay(dt) {
  if (!dayOn || !$('title').hidden || endWake) return;   // the day starts when you press Begin, and stands still while Ember sleeps
  dayT += dt;
  const phase = DAY.phaseAt(dayT);
  if (phase !== dayShown) {
    dayShown = phase;
    window.Atmosphere?.drive?.(phase);   // the sky follows the day, not the clock on the wall
    if (phase === 'night') window.EmberProgress?.toast('🌙 Night is falling', 4200);
  }
  if ((daySaved += dt) > 4) { daySaved = 0; saveDay(); }
  if (dayT >= DAY.DAY_LEN && !dayBusy()) sleepNow();   // the day is over, whether or not Ember has found her bed
}
// bedtime that was not chosen: she goes to bed wherever she is
function sleepNow() {
  if (!reduceMotion) { playRoutine('bed'); return; }
  fadeTo(() => { nightgown = true; try { localStorage.setItem('realm-ember-night', '1'); } catch (_) {} setLead(0); if (LIGHT_BEDROOM >= 0) enterPlace(LIGHT_BEDROOM, .3); newDay(); });
}
function newDay() {
  dayN++; dayT = 0; dayStage = 'dress'; dayPlan = DAY.planFor(dayN); dayGuests = []; dayShown = null; greetLine = 0;
  saveDay(); syncRoster();
  window.EmberProgress?.toast(`🌅 Day ${dayN}`, 3200);
  if (!reduceMotion && wakeParam !== '0') setTimeout(() => { if (!endWake) playRoutine('wake'); }, 1400);
}
function beginDay() {
  window.Atmosphere?.drive?.(DAY.phaseAt(dayT));
  const forced = wakeParam === '1' || bedParam === '1';
  if (forced) { const due = routineNow(); if (due) playRoutine(due); return; }
  if (dayT < 1 && dayStage === 'dress' && !reduceMotion && wakeParam !== '0' && bedParam !== '0') { playRoutine('wake'); return; }
  if (dayStage === 'dress') { nightgown = true; try { localStorage.setItem('realm-ember-night', '1'); } catch (_) {} setLead(0); if (LIGHT_BEDROOM >= 0) enterPlace(LIGHT_BEDROOM, .3); }
}
// getting to the place today's plan names finishes it
function dayArrive(name) {
  if (dayStage === 'do' && dayPlan.target !== name) { dayStage = 'free'; saveDay(); return; }   // they've moved on from the day's activity
  if (dayStage !== 'plan' || dayPlan.target !== name) return;
  dayStage = dayPlan.back ? 'return' : dayPlan.then ? 'do' : 'free'; saveDay();   // shopkeepers want to hear how it went; friends want a game; otherwise the day is yours
  setTimeout(() => { say(dayPlan.arrive); if (!dayPlan.back) dayReward(name); }, 700);
}
function dayReward(what) {
  const pr = window.EmberProgress, reward = dayPlan.reward || 10;
  pr?.bonus(reward);
  pr?.toast(`${pr.icon('star')} <b>${what}</b> <span>+${reward} ${pr.icon('spark')}</span>`, 4200);
}
// the visitors in the Castle Hall: everyone until you've said hello, and the shopkeepers for the rest of the day
function visitorsHere() {
  if (!dayOn || nightgown || dayStage === 'dress' || DAY.phaseAt(dayT) === 'night' || PLACES[place].name !== DAY.FOYER) return [];
  return dayPlan.guests.filter(g => dayStage === 'greet' || g.shop).map((g, k) => ({ ...g, name: g.name || WALKERS[g.who].name, x: .5 + k * .08 }));
}
const standersHere = () => dayOn ? [] : window.EmberParty?.standers(PLACES[place].name) || [];   // on a day, friends come to the foyer to visit you instead of waiting at home
function dayTalk(v) {
  const e = dayPlan;
  if (dayStage === 'return') { say(e.thanks); dayStage = 'free'; saveDay(); dayReward('A good deed for ' + e.guests[0].name); return; }
  if (dayStage !== 'greet') { say(dayStage === 'plan' && e.goal ? `${v.name}: ${e.goal}` : e.done); return; }
  say(e.intro[greetLine++]);
  if (greetLine < e.intro.length) return;
  greetLine = 0;
  dayStage = 'plan';
  if (e.stay) dayGuests = e.guests.filter(g => g.who != null).map(g => g.who);
  saveDay(); syncRoster();
  const pr = window.EmberProgress;   // meeting a friend for the first time still earns their sticker
  e.guests.forEach(g => { const k = g.who != null && pr?.grant('met-' + WALKERS[g.who].name.toLowerCase()); if (k) pr.toast(`${pr.icon(k.sym)} Sticker: <b>${k.name}</b>`, 4200); });
  window.EmberProgress?.toast(`🧭 ${e.goal}`, 5200);
}
function drawVisitor(v) {
  if (v.who != null) { drawStander({ who: v.who, x: v.x, name: WALKERS[v.who].name }); return; }
  if (!v.img_) return;
  const P = PLACES[place], height = v.h * sizeAt(), width = v.img_.width * height / v.img_.height, x = v.x * worldW - camX;
  ctx.save(); ctx.translate(x, 0);
  ctx.fillStyle = 'rgba(30,25,15,.26)'; ctx.beginPath(); ctx.ellipse(0, P.ground, width * .3, 8, 0, 0, 7); ctx.fill();
  if (leaderX < v.x * worldW) ctx.scale(-1, 1);
  ctx.drawImage(v.img_, -width / 2, P.ground - height, width, height);
  ctx.restore();
  ctx.save(); ctx.font = '16px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#31443b'; ctx.lineWidth = 3;
  ctx.strokeText(v.name, x, P.ground - height - 9); ctx.fillText(v.name, x, P.ground - height - 9); ctx.restore();
}
// "Get Ember dressed": Lila-Bella walks into the bedroom, says good morning in a speech bubble, and the dressing starts
function startLilaEntry() {
  const begin = () => {
    keys.left = keys.right = keys.hurry = false; door = null; $('doorBtn').hidden = true;
    facing = 1;
    Object.assign(walkerState[1], { x: worldW - 40, facing: -1, moving: true, dist: 0 });
    lilaEntry = { said: false, wait: reduceMotion ? 1.2 : 2.6 };
  };
  if (place === LIGHT_BEDROOM) begin(); else fadeTo(() => { enterPlace(LIGHT_BEDROOM, .5); begin(); });
}
function updateLilaEntry(dt) {
  const s = walkerState[1], stop = leaderX + 120 * sizeAt();
  walkerState[0].moving = false; walkerState[0].x = leaderX; walkerState[0].facing = 1;
  if (!lilaEntry.said) {
    const step = (reduceMotion ? 900 : 230) * dt;
    s.x = Math.max(stop, s.x - step); s.dist += step; s.facing = -1; s.moving = s.x > stop;
    if (s.x <= stop) { lilaEntry.said = true; s.moving = false; say("Lila-Bella: Good morning, sleepyhead! I’ve laid out all your gowns by the mirror. Come on, let’s get you dressed!"); }
  } else if ((lilaEntry.wait -= dt) <= 0) { lilaEntry = null; openDressUp(true); }
  camX += (clamp(leaderX - VW / 2 + 90, 0, worldW - VW) - camX) * Math.min(1, dt * 4);
}

// ---- the bedroom routines: Ember wakes up on mornings and goes to bed at night (?wake=1 / ?bed=1 force one, ?wake=0 skips them)
// Eight pictures of Ember in the light-green bed. Waking up plays them first to last; going to bed plays the same pictures backwards.
const BED_FRAMES = Array.from({ length: 8 }, (_, i) => `../ember-wakes/bed-${i + 1}.jpg`);
const BED_HOLD = [1500, 1200, 1200, 1300, 1200, 1200, 1900, 1800];   // how long each picture stays up (ms)
const BED_TEXT = { wake: ['Good morning, Ember', 4], bed: ['Goodnight, Ember', 5] };   // caption, and the step it appears on
const wakeParam = new URLSearchParams(location.search).get('wake'), bedParam = new URLSearchParams(location.search).get('bed');
// Which routine is due: mornings wake her, nights put her to bed, afternoons leave her be. Reduced motion never starts one by itself.
function routineFor(time, wake, bed, reduce) {
  if (wake === '0' || bed === '0') return null;
  if (wake === '1') return 'wake';
  if (bed === '1') return 'bed';
  if (reduce) return null;
  return time === 'morning' ? 'wake' : time === 'night' ? 'bed' : null;
}
const timeOfDay = () => window.Atmosphere?.state?.().time || (h => h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : 'night')(new Date().getHours());   // the same clock the sky follows
const routineNow = () => routineFor(timeOfDay(), wakeParam, bedParam, reduceMotion);
const bedPictures = {};
function loadBed() {
  return Promise.all(BED_FRAMES.map(src => bedPictures[src] || (bedPictures[src] = new Promise(done => { const im = new Image(); im.onload = im.onerror = () => done(im); im.src = src; }))));
}
let endWake = null;   // set while a routine is up
function playRoutine(kind) {
  if (endWake) return;
  const box = $('wake'), layers = [$('bedA'), $('bedB')];
  keys.left = keys.right = keys.hurry = false;
  door = null; $('doorBtn').hidden = true; caption('');
  if (kind === 'bed') { nightgown = true; setLead(0); }   // every night Ember is in her nightgown when she goes to bed
  const order = kind === 'bed' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const [text, textStep] = BED_TEXT[kind], cap = $('bedCap'), timers = [];
  box.setAttribute('aria-label', kind === 'bed' ? 'Ember goes to bed' : 'Ember wakes up');
  cap.textContent = ''; cap.classList.remove('on');
  layers.forEach(l => l.classList.remove('on'));
  box.classList.remove('out'); box.hidden = false;
  box.style.setProperty('--fade', reduceMotion ? '0s' : '.65s');
  let over = false;
  const finish = () => {
    if (over) return;
    over = true; endWake = null; timers.forEach(clearTimeout);
    try { localStorage.setItem('realm-ember-night', '1'); } catch (_) {}
    nightgown = true; setLead(0);   // she's in her nightgown and alone: the party joins once she's dressed
    if (LIGHT_BEDROOM >= 0) enterPlace(LIGHT_BEDROOM, .3);
    if (dayOn && kind === 'bed') newDay();   // asleep: the day is over
    box.classList.add('out');
    timers.push(setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, reduceMotion ? 0 : 700));
  };
  endWake = finish;
  $('wakeSkip').onclick = finish;
  $('wakeSkip').focus({ preventScroll: true });
  let side = 0;
  const show = i => {
    const to = layers[side ^ 1], from = layers[side];
    to.querySelectorAll('img').forEach(im => { im.src = BED_FRAMES[i]; });
    to.classList.add('on'); from.classList.remove('on'); side ^= 1;
  };
  const step = n => {
    if (over) return;
    show(order[n]);
    if (n === textStep) { cap.textContent = text; cap.classList.add('on'); }
    const last = n === order.length - 1;
    timers.push(setTimeout(last ? finish : () => step(n + 1), (last ? 2200 : BED_HOLD[order[n]]) * (reduceMotion ? 1.4 : 1)));
  };
  loadBed().then(() => step(0));   // every picture is in before the first one shows, so it never stutters
  timers.push(setTimeout(() => { if (!layers.some(l => l.classList.contains('on'))) step(0); }, 5000));   // a slow connection doesn't hold her in bed forever
}
addEventListener('keydown', e => {
  if (!endWake) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
  e.stopImmediatePropagation(); e.preventDefault();   // the realm doesn't move behind the pictures
  if (['Escape', 'Enter', ' '].includes(e.key) && !e.repeat) endWake();
}, true);
$('begin').addEventListener('click', begin);
if (routineNow()) loadBed();   // start fetching the pictures while the title is up
addEventListener('keydown', e => {
  if ($('title').hidden) return;
  if (e.target.closest?.('a,select,input,button') || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
  e.stopImmediatePropagation(); e.preventDefault();   // the realm doesn't move behind the cover
  if (ready && !e.repeat) begin();
}, true);

['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, function first() {
  ['pointerdown', 'keydown'].forEach(x => removeEventListener(x, first));
  if (musicOn) fadeMusic(THEME_VOLUME);
}));

addEventListener('keydown', e => {
  if (sleighMenu && !sleighMenu.hidden) { if (e.key === 'Escape' && !e.repeat) { closeSleighMenu(); e.preventDefault(); } return; }   // the "where to?" card has its own buttons
  if (sleigh?.racing) {   // off-road: ↑ ↓ point the way, Esc ends the game
    if (['ArrowUp', 'w', 'W'].includes(e.key)) window.EmberOffroad.nudge(-1); else if (['ArrowDown', 's', 'S'].includes(e.key)) window.EmberOffroad.nudge(1); else if (e.key === 'Escape' && !e.repeat) window.EmberOffroad.skip();
    e.preventDefault(); return;
  }
  if (sleigh) { if (['Escape', 'Enter', ' '].includes(e.key) && !e.repeat) endSleigh(); e.preventDefault(); return; }   // Esc skips the ride
  if (playing()) return;   // the games dialog has its own keys
  if (window.EmberParty?.isMeeting()) { keys.left = keys.right = keys.hurry = false; if (e.key === 'Escape' && !e.repeat) window.EmberParty.cancelMeeting(); return; }   // a meeting card has its own buttons
  if (window.EmberProgress?.isOpen()) { if ((e.key === 'b' || e.key === 'B') && !e.repeat) window.EmberProgress.close(); return; }   // the Realm Book takes the keys while open
  if ($('mapDialog').open) { if ((e.key === 'g' || e.key === 'G') && !e.repeat) $('mapDialog').close(); return; }   // the map takes the keys while open
  if (e.target.closest && e.target.closest('input,button') && (e.key === ' ' || e.key === 'Enter')) return;
  if ((e.key === 'm' || e.key === 'M') && !e.repeat) { setMusic(!musicOn); return; }
  if ((e.key === 'g' || e.key === 'G') && !e.repeat && !dressing && !picnic) { e.preventDefault(); openMap(); return; }
  if ((e.key === 'b' || e.key === 'B') && !e.repeat && !dressing && !picnic) { e.preventDefault(); openBook(); return; }
  if (picnic) { if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); closePicnic(); } return; }   // the party stays put round the blanket
  if (dressing) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') pickGown(gown - 1);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') pickGown(gown + 1);
    else if (e.key >= '1' && e.key <= String(GOWNS.length)) pickGown(+e.key - 1);
    else if (['Escape', 'ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) { if (!e.repeat) closeDressUp(); }
    else return;
    e.preventDefault(); return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  else if (e.key === 'Shift') { keys.hurry = true; return; }
  else if (e.key >= '1' && e.key <= String(WALKERS.length)) { if (dayOn ? party().includes(+e.key - 1) : !window.EmberParty || window.EmberParty.inParty(+e.key - 1)) setLead(+e.key - 1, true); return; }
  else if (e.key === 'e' || e.key === 'E') { if (!e.repeat) talkToResident(); e.preventDefault(); return; }
  else if (e.key === 't' || e.key === 'T') { together = !together; $('together').checked = together; return; }
  else if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) { if (!e.repeat) useDoor(); }
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  if (e.key === 'Shift') keys.hurry = false;
});
addEventListener('blur', () => { keys.left = keys.right = keys.hurry = false; });
function hold(id, on, off) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); el.classList.add('held'); on(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => el.addEventListener(ev, () => { el.classList.remove('held'); off(); }));
}
$('talkBtn').addEventListener('click', talkToResident);
canvas.addEventListener('pointerdown', e => {   // off-road: tap above or below the sleigh to point the way
  if (!sleigh?.racing) return;
  const r = canvas.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * VH, d = window.EmberOffroad.laneOf(y);
  if (d) window.EmberOffroad.nudge(d);
});
hold('tLeft', () => keys.left = true, () => keys.left = false);
hold('tRight', () => keys.right = true, () => keys.right = false);

// ---- update ----
function update(dt) {
  t += dt;
  // fade between places
  if (fadeDir) {
    fade = clamp(fade + fadeDir * dt / .35, 0, 1);
    if (fadeDir === 1 && fade === 1) { pending(); pending = null; fadeDir = -1; }
    else if (fadeDir === -1 && fade === 0) fadeDir = 0;
  }
  placardT = Math.max(0, placardT - dt);
  $('placard').classList.toggle('on', placardT > .3);
  if (dressing) {
    swapT = Math.min(1, swapT + dt / .35);
    sparkles.forEach(p => { p.age += dt; p.y -= 14 * dt; });
    sparkles = sparkles.filter(p => p.age < p.life);
    return;
  }
  if (window.EmberScenes?.active()) { window.EmberScenes.update(dt); return; }
  if (picnic) { updatePicnic(dt); updateAmbient(dt, PLACES[place].ambient); return; }
  updateDay(dt);
  if (sleigh) { updateSleigh(dt); return; }
  if (lilaEntry) { updateLilaEntry(dt); return; }

  const dir = fadeDir === 1 ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  moving = dir !== 0;
  if (moving) {
    facing = dir;
    leaderX += dir * (keys.hurry ? HURRY : WALK) * dt;
    pushTrail(leaderX, dir);
    if (leaderX > walkHi()) walkOff('right');
    else if (leaderX < walkLo()) walkOff('left');
    leaderX = clamp(leaderX, walkLo() - 14, walkHi() + 14);
  }
  // place each member of the party along the trail
  party().forEach((wi, slot) => {
    const s = walkerState[wi];
    let x, f;
    if (slot === 0) { x = leaderX; f = facing; }
    else { const p = trail[Math.max(0, trail.length - 1 - Math.round(slot * SPACING * sizeAt() / SAMPLE))]; x = clamp(p.x, walkLo() - 14, walkHi() + 14); f = p.f; }
    const dx = x - s.x;
    s.moving = Math.abs(dx) > .01 && Math.abs(dx) < 50;
    if (s.moving) s.dist += Math.abs(dx);
    s.x = x; s.facing = slot === 0 ? f : (Math.abs(dx) > .01 ? Math.sign(dx) : s.facing);
  });

  updateChat(dt, moving);
  const target = clamp(leaderX - VW / 2 + facing * 90, 0, worldW - VW);
  camX += (target - camX) * Math.min(1, dt * (reduceMotion ? 20 : 4));

  // what's nearby
  const P = PLACES[place];
  let best = null, bestD = 150;
  P.spots.forEach(([fx, text]) => { const d = Math.abs(leaderX - fx * worldW); if (d < bestD) { bestD = d; best = text; } });
  let near = null, doorDistance = 90;
  (P.doors || []).concat(sleighDoors()).forEach(dr => { const d = Math.abs(leaderX - dr[0] * worldW); if (d < doorDistance && (dr[1] !== 'bed' || timeOfDay() === 'night')) { doorDistance = d; best = dr[4]; near = dr; } });   // the bed is only for nights
  if (fadeDir) near = null;
  if (near !== door) {
    door = near;
    $('doorBtn').hidden = !door;
    if (door) $('doorLabel').textContent = door[1] === 'bed' ? (timeOfDay() === 'morning' ? 'Wake up' : 'Go to bed') : door[1] === 'dress' && nightgown ? 'Get Ember dressed' : door[3];
  }
  const visitor = fadeDir ? null : visitorsHere().find(v => Math.abs(leaderX - v.x * worldW) < 135);
  const friend = fadeDir ? null : standersHere().find(s => Math.abs(leaderX - s.x * worldW) < 135);   // a friend waiting here, not yet with you
  nearbyResident = fadeDir ? null : RESIDENTS.find(r => r.img_ && r.place === place && Math.abs(leaderX - r.x * worldW) < 135) || (visitor && { name: visitor.name, visitor }) || (friend && { name: friend.name, companion: friend.who, met: friend.met }) || null;
  $('talkBtn').hidden = !nearbyResident || !!window.EmberParty?.isMeeting();
  if (nearbyResident) $('talkLabel').textContent = nearbyResident.companion != null && !nearbyResident.met ? `Meet ${nearbyResident.name}` : `Talk to ${nearbyResident.name}`;
  if (!nearbyResident && !chat.on) $('speech').classList.remove('on');
  caption(fadeDir || !dayOn || dressing || lilaEntry ? '' : dayGoal());   // the box at the bottom says only what to do next, never what is on the scenery

  updateAmbient(dt, P.ambient);
}

// ---- ambient life ----
// falling leaves in summer, red and gold ones in fall, blossom petals in spring
const LEAF_COLOURS = { leaves: ['#cfe07a', '#e9d36a', '#a8c75a'], fall: ['#d9531e', '#e8a33a', '#b8321f', '#f0c24a'], petals: ['#f7c6d9', '#fbe3ec', '#e9a3c0', '#fffaf6'] };
function updateAmbient(dt, kind) {
  if (reduceMotion) { ambient = []; return; }
  const want = kind === 'birds' ? 5 : kind === 'butterflies' ? 7 : kind === 'motes' ? 26 : kind === 'snow' ? 60 : 16;
  while (ambient.length < want) {
    const a = { x: camX + Math.random() * VW, y: 0, ph: Math.random() * 7, sp: .6 + Math.random() * .8 };
    if (kind === 'birds') { a.y = 50 + Math.random() * 130; a.vx = 20 + Math.random() * 25; }
    if (kind === 'butterflies') { a.y = 380 + Math.random() * 110; a.vx = (Math.random() - .5) * 30; a.col = ['#f6f1e4', '#f2c14e', '#c9a7e8'][Math.floor(Math.random() * 3)]; }
    if (kind === 'motes') { a.y = 40 + Math.random() * 440; a.vx = (Math.random() - .5) * 8; a.r = .8 + Math.random() * 1.4; }
    if (LEAF_COLOURS[kind]) { const c = LEAF_COLOURS[kind]; a.y = -10 - Math.random() * 400; a.vx = 10 + Math.random() * 20; a.vy = 18 + Math.random() * 22; a.col = c[Math.floor(Math.random() * c.length)]; }
    if (kind === 'snow') { a.y = -10 - Math.random() * 540; a.vx = -4 + Math.random() * 12; a.vy = 22 + Math.random() * 28; a.r = .9 + Math.random() * 2.1; }
    ambient.push(a);
  }
  ambient.forEach(a => {
    a.x += a.vx * dt;
    if (kind === 'butterflies') { a.y += Math.sin(t * 2 * a.sp + a.ph) * 30 * dt; a.x += Math.cos(t * 1.3 + a.ph) * 25 * dt; }
    if (kind === 'motes') { a.y += Math.sin(t * .5 * a.sp + a.ph) * 6 * dt; if (Math.random() < dt * .02) a.dead = true; }
    if (LEAF_COLOURS[kind]) { a.y += a.vy * dt; a.x += Math.sin(t * 2 + a.ph) * 14 * dt; }
    if (kind === 'snow') { a.y += a.vy * a.r / 2 * dt; a.x += Math.sin(t * a.sp + a.ph) * 10 * dt; }
    if (a.x < camX - 80 || a.x > camX + VW + 80 || a.y > VH + 20) a.dead = true;
  });
  ambient = ambient.filter(a => !a.dead);
}
function drawAmbient(kind) {
  ambient.forEach(a => {
    const x = a.x - camX;
    if (kind === 'birds') {
      const f = Math.sin(t * 8 * a.sp + a.ph) * 4;
      ctx.strokeStyle = 'rgba(50,60,80,.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 7, a.y - f); ctx.quadraticCurveTo(x - 3, a.y - 3, x, a.y); ctx.quadraticCurveTo(x + 3, a.y - 3, x + 7, a.y - f); ctx.stroke();
    } else if (kind === 'butterflies') {
      const w = Math.abs(Math.sin(t * 14 * a.sp + a.ph)) * 5 + 1;
      ctx.fillStyle = a.col;
      ctx.beginPath(); ctx.ellipse(x - w / 2, a.y, w / 2 + .5, 4, -.3, 0, 7); ctx.ellipse(x + w / 2, a.y, w / 2 + .5, 4, .3, 0, 7); ctx.fill();
    } else if (kind === 'motes') {
      ctx.fillStyle = `rgba(255,236,170,${.35 + .3 * Math.sin(t * 1.7 * a.sp + a.ph)})`;
      ctx.beginPath(); ctx.arc(x, a.y, a.r, 0, 7); ctx.fill();
    } else if (kind === 'snow') {
      ctx.fillStyle = `rgba(255,255,255,${.55 + a.r * .15})`;
      ctx.beginPath(); ctx.arc(x, a.y, a.r, 0, 7); ctx.fill();
    } else {
      ctx.save(); ctx.translate(x, a.y); ctx.rotate(t * a.sp * 2 + a.ph); ctx.fillStyle = a.col; ctx.globalAlpha = .85;
      ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.2, 0, 0, 7); ctx.fill(); ctx.restore();
    }
  });
}

// ---- drawing ----
// a friend waiting at home, standing still and turned towards you
function drawStander(s) {
  const w = WALKERS[s.who], P = PLACES[place], k = w.h / w.fh * sizeAt(), x = s.x * worldW - camX, y = P.ground;
  if (!w.img_ || x < -200 || x > VW + 200) return;
  ctx.fillStyle = 'rgba(30,25,15,.26)';
  ctx.beginPath(); ctx.ellipse(x, y, w.fw * k * .36, 8, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); if (leaderX < s.x * worldW) ctx.scale(-1, 1);
  ctx.drawImage(w.img_, 0, 0, w.fw, w.fh, -w.ax * k, -(w.fh - 2) * k, w.fw * k, w.fh * k);
  ctx.restore();
  ctx.save(); ctx.font = '16px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#31443b'; ctx.lineWidth = 3;
  ctx.strokeText(s.name, x, y - w.h * sizeAt() - 9); ctx.fillText(s.name, x, y - w.h * sizeAt() - 9); ctx.restore();
}
function drawWalker(wi, depth) {
  const w = wi === 0 ? emberSheet() : WALKERS[wi], s = walkerState[wi], P = PLACES[place];
  const k = w.h / w.fh * sizeAt() * (1 - depth * .025), x = s.x - camX, y = P.ground - depth * 4;
  if (x < -200 || x > VW + 200) return;
  const frame = s.moving ? Math.floor(s.dist / ((w.cycle || CYCLE) * sizeAt() / w.frames)) % w.frames : (w.idle ?? 0);
  ctx.fillStyle = 'rgba(30,25,15,.26)';
  ctx.beginPath(); ctx.ellipse(x + s.facing * 4, y, w.fw * k * .36, 8, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); if (s.facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(w.img_, frame * w.fw, 0, w.fw, w.fh, -w.ax * k, -(w.fh - 2) * k, w.fw * k, w.fh * k);
  ctx.restore();
}

// Dress-up scene: a closer view of the room by the mirror, Lila-Bella in front on the left, Ember centre stage.
const EMBER_X = 600, EMBER_H = 440, EMBER_FEET = 526;
function renderDressUp() {
  const P = PLACES[place], bh = 780, bw = worldW * bh / BG_H;
  ctx.drawImage(P.bgImg, -((DRESS_AT[place] ?? .57) * bw - 470), -112, bw, bh);
  const v = ctx.createRadialGradient(480, 300, 160, 480, 300, 620);
  v.addColorStop(0, 'rgba(40,20,8,0)'); v.addColorStop(1, 'rgba(40,20,8,.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VW, VH);

  const k = EMBER_H / GOWN_H;
  ctx.fillStyle = 'rgba(40,22,10,.3)';
  ctx.beginPath(); ctx.ellipse(EMBER_X, EMBER_FEET - 4, 150, 14, 0, 0, 7); ctx.fill();
  const drawGown = (g, alpha) => {
    const im = GOWNS[g].img_;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, EMBER_X - im.width * k / 2, EMBER_FEET - im.height * k, im.width * k, im.height * k);
    ctx.globalAlpha = 1;
  };
  const e = swapT * swapT * (3 - 2 * swapT);
  if (e < 1) drawGown(prevGown, 1 - e);
  drawGown(gown, e);

  sparkles.forEach(p => {
    const f = p.age / p.life, r = p.sz * Math.sin(f * Math.PI);
    ctx.fillStyle = `rgba(255,${230 + (p.sz | 0) * 3},170,${1 - f})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
    ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r); ctx.fill();
  });

  const L = LILA_FRONT.img_, lk = 410 / L.height;
  ctx.drawImage(L, 215 - L.width * lk / 2, 556 - L.height * lk, L.width * lk, L.height * lk);
}

function render() {
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  if (dressing) { renderDressUp(); drawFade(); return; }
  if (window.EmberScenes?.active()) { window.EmberScenes.render(ctx); drawFade(); return; }
  if (sleigh) { renderSleigh(); drawFade(); return; }
  const P = PLACES[place];
  ctx.drawImage(P.bgImg, -camX, P.yoff, worldW, BG_H * (P.zoom || 1));
  if (P.ambient === 'birds') drawAmbient('birds');

  for (const resident of RESIDENTS.filter(r => r.img_ && r.place === place)) {
    const height = resident.h * sizeAt(), width = resident.img_.width * height / resident.img_.height;
    const x = resident.x * worldW - camX;
    ctx.drawImage(resident.img_, x - width / 2, P.ground - height, width, height);
    ctx.save(); ctx.font = '16px "Alegreya Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#31443b'; ctx.lineWidth = 3;
    ctx.strokeText(resident.name, x, P.ground - height - 9); ctx.fillText(resident.name, x, P.ground - height - 9); ctx.restore();
  }

  for (const s of standersHere()) drawStander(s);
  for (const v of visitorsHere()) drawVisitor(v);
  if (picnic) drawPicnic();
  else {
    // the party: last in line drawn first so the leader is in front
    const order = together ? party() : [lead];
    for (let slot = order.length - 1; slot >= 0; slot--) drawWalker(order[slot], slot);
  }

  if (P.ambient !== 'birds') drawAmbient(P.ambient);

  drawFade();
}
function drawFade() {
  if (fade > 0) { ctx.fillStyle = `rgba(12,16,18,${fade})`; ctx.fillRect(0, 0, VW, VH); }
}

// ---- loop ----
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  update(dt); render();
  requestAnimationFrame(frame);
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not load ' + src)); i.src = src; }); }

(async () => {
  resize();
  buildControls();
  try { await Promise.race([document.fonts.load('19px "IM Fell English"'), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
  try { await Promise.all([
    ...(DAY ? DAY.EVENTS.flatMap(e => e.guests).filter(g => g.img) : []).map(async g => { try { g.img_ = await loadImg(g.img); } catch { g.img_ = null; } }),
    ...RESIDENTS.map(async r => { try { r.img_ = await loadImg(r.img); } catch { r.img_ = null; } }),
    ...PLACES.map(async p => { p.bgImg = p.paint ? p.paint() : await loadImg(p.img); }),
    ...WALKERS.map(async w => { w.img_ = await loadImg(w.img); }),
    ...GOWN_WALKS.slice(1).map(async w => { w.img_ = await loadImg(w.img); }),
    (async () => { NIGHT_WALK.img_ = await loadImg(NIGHT_WALK.img); })(),
    (async () => { try { SLEIGH.img_ = await loadImg(SLEIGH.img); } catch { SLEIGH.img_ = null; } })(),
    ...[...GOWNS, LILA_FRONT].map(async g => { g.img_ = await loadImg(g.img); }),
    ...[...PICNIC_BASKETS, ...PICNIC_FOOD, PICNIC_PLATE, PICNIC_CUP].map(async p => { try { p.img_ = await loadImg(p.img); } catch { p.img_ = null; } }),
  ]); } catch (error) {
    $('loadStatus').textContent = `${error.message}. Refresh to try again.`;
    return;
  }
  $('loadStatus').hidden = true; $('begin').hidden = false; ready = true;
  $('dressStart').disabled = false;
  document.querySelectorAll('.walker').forEach((b, k) => b.setAttribute('aria-pressed', k === lead ? 'true' : 'false'));
  enterPlace(0, 'left');
  leaderX = 260; resetTrail(leaderX, 1);
  party().forEach((wi, slot) => { walkerState[wi].x = leaderX - slot * SPACING; });
  camX = 0;
  requestAnimationFrame(now => { last = now; requestAnimationFrame(frame); });
  for (const i in SEASONAL) SEASONAL[i][season].img_ = PLACES[i].bgImg;
  setInterval(checkSeason, 60 * 1000);   // the season timer
  // for testing: index.html?game=bake opens that game straight away (or ?game=kitchen for the kitchen's games)
  const testGame = new URLSearchParams(location.search).get('game'), testHub = testGame && window.EmberScenes?.hubOf(testGame);
  if (testHub) openPlay(testHub, testGame);
})();
})();
