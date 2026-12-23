# Tanzaff Productions

The site for the Tanzaff Productions music project: the home page plus one article,
a history of techno. Plain HTML, CSS and one small
JavaScript file. No build step, no framework, no dependencies.

## Preview locally

Open `index.html` in a browser, or run a tiny local server:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000

## Files

| File | What it does |
| --- | --- |
| `index.html` | The home page: hero, Latest release, Featured, About, All tracks, Collaborations, Family tree teaser, Studio, Listen, footer |
| `techno/index.html` | The article *Techno, a family history in 4/4*, in six chapters |
| `techno/media/` | The article's one clip with sound (`loop.mp4`), its poster frame, the four credited photos, the family tree picture for the home page, and the link-preview image `og.jpg` |
| `styles.css` | All the styling. Colors are variables at the top |
| `player.js` | Opens a track in a player on the page instead of sending the visitor to YouTube |
| `monkeys.js` | Makes the monkeys above the footer dance (113 BPM, wilder while scrolling, a trick when tapped, a surprise when all five are tapped), in the player and hanging from the big lettering. Hats from 1 December to 6 January. Tempo, moves and their order are at the top of the file |
| `monkeys/` | The five monkey silhouettes, cut out of the T-shirt artwork |
| `monkeys/parts/` | Each monkey cut into body, arms, thighs, shins, feet and tail, so the limbs can move on their own (`data-leg` in the HTML: hip, knee, ankle, toe in picture pixels) |
| `favicon.svg` | Tab icon and browser mark, site palette |
| `apple-touch-icon.png` | 180x180 home-screen icon, rendered from the favicon |
| `robots.txt` | Crawler rules, points to `sitemap.xml` |
| `sitemap.xml` | Sitemap: the home page and the techno article |
| `404.html` | Branded not-found page, served automatically by GitHub Pages |

## Page structure

- **Latest release**: the newest track, shown large.
- **Featured**: two medium-sized cards for the tracks worth leading with.
- **About**: who Tanzaff Productions is, in three short paragraphs.
- **All tracks**: the full Tanzaff catalogue, newest first, one row per track.
- **Collaborations**: tracks made with the Regata Collective.
- **Family tree**: a teaser for `techno/`, with one example track per branch. Each links to that
  genre's explanation in the article.
- **Studio**: the hardware and studios behind the tracks, grouped by synths, drums and sampling,
  other instruments, effects, and studios.
- **Listen**, the dancing monkeys, footer.

## Adding or changing a track

Copy an existing `<li id="…">` block (with the `<a class="track-link">` inside it) in the **All tracks**
list and change five things:

1. `href` and `data-video`: the YouTube video ID (the part after `watch?v=`).
2. `data-title` and the `<span class="track-title">`: the track name.
3. The thumbnail `src`: `https://i.ytimg.com/vi/<VIDEO_ID>/hqdefault.jpg`
4. The duration in `<span class="track-dur">`.
5. The `id` on the `<li>`: a short name in lowercase with hyphens, used once on the page. It is the
   track's direct link: `<li id="slow-hope">` gives `tanzaff.ch/#slow-hope`. Do not change it later,
   or links people have shared stop opening the track.

Optional: `data-bpm="124"` on the link sets the tempo at which the monkeys dance in the player while
the track plays. Without it they dance at 113.

Rows are ordered newest first. Nothing is generated, so the list is exactly what is in the file.

Small grey tags next to a title (`feat. …`, `Fragment`, `NSFW`, `version 1`) are
`<span class="feat">` elements. Add or drop them freely.

If a track should also appear in **Featured**, copy an existing `<a class="feature-link">` block
as well. The same video can appear in both places.

### Thumbnails and the crop values

Thumbnails are hotlinked from YouTube, so no images are stored in the repo.

YouTube always returns a 4:3 image, and it pads anything that is not 16:9 with bars baked into
the picture. The cards would show those bars, so each image carries up to three values that push
them back out of the frame:

```html
<img src="https://i.ytimg.com/vi/FuIAWa-Lnl0/hqdefault.jpg" alt="" style="--zoom:1.44;--tx:-2.1%" />
```

- `--zoom` scales the picture up until the bars fall outside the card.
- `--tx` and `--ty` shift it sideways and up or down first. They are only needed when the padding
  is lopsided (a wide bar on one side and none on the other). Recentring first means less `--zoom`
  is needed, so less of the picture is thrown away. Most images need neither.

Rule of thumb when adding a track: load `https://i.ytimg.com/vi/<VIDEO_ID>/hqdefault.jpg`
directly in a browser and look at it.

- Bars on the left and right, evenly: start at `--zoom:1.35` and nudge until they are gone.
- One bar much wider than the other: add `--tx`, negative to move the picture left, positive to
  move it right, then find the smallest `--zoom` that clears both sides.
- No bars, picture fills the frame: leave the `style` attribute off entirely.

One warning. **The bars are not always black.** If the video carries a colour effect that was
applied after the letterboxing, the bars carry it too: Tanzschuel's are dark green, OK Boomer's
are dark green, and they are easy to miss at a glance. Judge by whether the strip is flat and
featureless, not by whether it is black.

The values already in the file were measured per image against the real edge of the picture, so
do not "tidy" them into one number.

## Changing colors or layout

Everything visual is in `styles.css`. The palette is defined as variables at the very top
(`--bg`, `--bg-card`, `--ink`, `--muted`, `--rule`, `--accent`, `--accent-2`, `--max`); change
them there and the whole site re-tones.

## After editing styles.css or player.js

Browsers cache those two files. The pages link them with a version number (currently):

```html
<link rel="stylesheet" href="styles.css?v=43" />
<script src="player.js?v=12" defer></script>
```

Bump the number of the file you edited, otherwise a reload may still show the old version.
`styles.css` is linked from three pages: `index.html`, `techno/index.html` and `404.html`.
Keep the number the same in all three.

## The player

Every track is a real link to YouTube, so the site still works with JavaScript switched off.
When JavaScript is on, `player.js` catches the click and opens the video in a panel on the page.
Nothing is loaded from YouTube until someone presses play, and the player uses
`youtube-nocookie.com`. Escape or a click outside closes it and stops playback.

When a track ends, the next one starts by itself; the last one stops. **Copy link** copies the
track's direct link. Opening such a link shows the player with a still, and the video starts on click,
because browsers block sound before the first click.

Ctrl-click, middle-click and "open in new tab" are left alone and go to YouTube as normal.

## The techno article

`techno/index.html` uses the same stylesheet and the same building blocks as the home page:
the masthead lockup, the label-column grid (`.block`), the hairline rows (`.facts`, like the
Studio list) and the footer with the monkeys. Its own pieces are in the **HISTORY** part at the
end of `styles.css`.

It lives one folder down, so every path to a shared file starts with `../` (styles, fonts,
favicon, `monkeys.js`, the monkey pictures). The clip is a plain `<video>` file in
`techno/media/` and only loads when someone presses play.

Each chapter starts with a `<header class="chapter-head" id="...">`; the home page teaser links
to those ids, so keep them stable when editing.
