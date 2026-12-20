# Raeburn Shield: an unofficial prototype

Every holder of rugby union's Raeburn Shield (men) and Utrecht Shield (women), worked out from scratch from open results.
The shields were created by Dave Algie. Their official home is [raeburnandutrechtshields.com](https://www.raeburnandutrechtshields.com/).

- `site/` is the whole website. Open `site/index.html`; there is nothing to install or build.
- `tools/update.py` fetches pages edited on Wikipedia, rebuilds `site/data.js`, and puts the old data back if anything looks wrong.
- `.github/workflows/publish.yml` runs that every morning, and hourly on Friday, Saturday and Sunday afternoons and evenings.

When a safety check refuses an update, the site keeps its last good data and GitHub emails the owner. The run's log says why.
After looking into it, run `python3 tools/update.py --accept`, or tick "accept" when starting the job by hand.

## Data

Results, line-ups and scorers come from English and German Wikipedia contributors and are shared under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `site/data.js` is under the same licence.
Corrections and additions, each with its source, are in `tools/corrections.json` and `tools/extra.json`.
Font licences are in `site/fonts/OFL.txt`.
