# Raeburn Shield: an unofficial prototype

Every holder of rugby union's Raeburn Shield (men) and Utrecht Shield (women), worked out from scratch from open results.
The shields were created by Dave Algie. Their official home is [raeburnandutrechtshields.com](https://www.raeburnandutrechtshields.com/).

- `site/` is the whole website. Open `site/index.html`; there is nothing to install or build.
- `tools/update.py` fetches pages edited on Wikipedia, rebuilds `site/data.js`, and puts the old data back if anything looks wrong.
- `.github/workflows/publish.yml` runs that every morning, and hourly on Friday, Saturday and Sunday afternoons and evenings.

Each run also looks up any new ground (`tools/places.py`), adds any new match between a nation and the Lions, the Barbarians,
an invitation side or a club (`tools/special.py`), and rewrites the calendars, the alerts feeds, the current-holder box and the widgets' data (`tools/feeds.js`).
When either shield changes hands it also redraws `site/preview.png`, the picture WhatsApp, X and others show when someone shares a link (`tools/preview.js`, which needs Chrome).
Kick-off times come from the match boxes on Wikipedia, with their time zone, so the home page shows the next defence at the visitor's own time.

Add a result has no menu entry: it is at `#/m/admin`, and only changes the browser it is used in.
If the site moves to its own domain, change the addresses in the `og:url` and `og:image` lines of `site/index.html`.

## Widgets for other sites

`site/widgets/` holds parts of the site that another website can show in a frame: the date dial, today's holder, the next defence,
the latest shield matches, on this day, a birthday lookup and every holder. `site/widgets/index.html` (not linked from the site) shows
each one with its code to copy, for either shield, in the site's colours or others. They read `site/widgets/data.js`, which
`tools/feeds.js` rewrites on every update, so they stay current. The date dial uses `site/dial.js`; its look is copied into
`site/widgets/dial.css`, so a change to the dial's look in `site/style.css` goes there too.

## Hiding features

Every feature can be hidden without deleting it. List its key in `site/features.js`, for example
`window.ShieldHidden = ['quiz', 'machine'];`, and it leaves the menu, the More page and its address.
To try the site with something hidden first, open More, then "Turn features on or off" at the bottom: the switches there change only your own browser.

## Checks

`node tools/test_engine.js` checks the lineage against the Python build. `node tools/browser_test.js <folder>` and
`node tools/browser_test_more.js <folder>` drive the site in Chrome (pass `shots` after the folder to keep screenshots).

When a safety check refuses an update, the site keeps its last good data and GitHub emails the owner. The run's log says why.
After looking into it, run `python3 tools/update.py --accept`, or tick "accept" when starting the job by hand.

## Data

Results, line-ups and scorers come from English and German Wikipedia contributors and are shared under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `site/data.js` is under the same licence.
Corrections and additions, each with its source, are in `tools/corrections.json` and `tools/extra.json`.
Font licences are in `site/fonts/OFL.txt`.
Ground positions and articles come from Wikipedia's coordinates (`tools/places.json`; fixes made by hand are marked "manual").
A ground is linked only when a page with its own name is found, or a search finds a page that shares a word of the
ground's name (not just the town's) and describes itself as a stadium, ground or venue. Otherwise the ground is placed
at its town, with no link. To correct one, edit its line in `tools/places.json` to `[lat, lon, "manual", "Page title"]`
(leave the title empty for no link), then run `python3 tools/places.py`.
Team logos (`site/logos/`, 256 x 256 PNG) come from each team's Wikipedia infobox; `tools/logos.json` lists every file and its licence.
Most are shown on Wikipedia as non-free logos, and all are trademarks of their unions: they are not covered by the CC BY-SA licence above.
To take them off the site, add `'logos'` to the list in `site/features.js`.
`site/special.js` lists every match a nation played against a side that isn't a nation (the Lions, the Barbarians, invitation sides, clubs, provinces and counties), read by `tools/special.py` from
Wikipedia's tour pages and its pages on the Lions and the Barbarians. The Beaten page shows the holders' defeats and draws; the Lions & clubs pages show every match, with a page for each side.
Where a table gives only a score, its score order is taken from the tour's Tests (known from `site/data.js`); rows that can't be told are left out,
and a match two sources give opposite results for is left out too.
Each run adds new finds and keeps the old ones; to build it again from scratch, run `python3 tools/special.py --fresh`.
A wrong date in a source page can be put right in the script's `FIX` list.
The world map is drawn from [Natural Earth](https://www.naturalearthdata.com/) land (public domain) by `tools/world.py`.
