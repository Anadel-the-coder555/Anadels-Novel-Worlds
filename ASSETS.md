# Where the pictures live

Every game folder sorts its art the same way:

| Folder         | What goes in it                                                        |
| -------------- | ---------------------------------------------------------------------- |
| `characters/`  | Character portraits, poses and walk-cycle sprite sheets                |
| `characters/npcs/` | (Realm Explorer) helpers and townsfolk who appear in scenes        |
| `backgrounds/` | Rooms, landscapes, ship decks: anything a character stands in front of |
| `items/`       | Props, vehicles, ships, wigs, food (Realm Explorer: `items/picnic/`)   |
| `menus/`       | Title screens, home-page cards, loading screens, maps                  |
| `story/`       | Story/cut-scene illustrations                                          |
| `music/`       | Songs and themes                                                       |

Code files (`index.html`, `game.js`, `style.css`, `*.json`) stay at the top of each game folder.

`ember-wakes/` and `ember-walk/` are shared art folders (not games) and are left as they are.

When you add a new picture, drop it in the matching folder and use that path in the code,
for example `characters/ruby-walk.png` or `backgrounds/ship-deck.jpg`.
