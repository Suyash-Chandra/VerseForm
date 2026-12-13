# VerseForm

VerseForm turns a song into an animated lyric poster. Search by title and artist, paste a Spotify or YouTube link, or attach a recording from your device. The poster and lyric sheet follow the same playback clock, so you can click a line to jump straight to it.

[Open VerseForm](https://verseform-lyric-studio.timelessamity32.chatgpt.site/) · [Run locally](#run-locally) · [Edit the timing](#edit-the-timing) · [Troubleshooting](#troubleshooting)

![VerseForm showing the Night Transmission demo in the Redshift scene, with the lyric sheet, song queue and art controls visible](docs/screenshots/studio.jpg)

## Try it in a minute

1. Press **Play sound** on the built-in *Night Transmission* demo. Click a timestamp in the lyric sheet to hear the transition.
2. Choose **Afterglow** in the queue. Switch between **Chrome Bloom** and **Velvet Dusk** to see how the same track looks in different styles.
3. Search for a song and artist, such as `Husn Anuv Jain`. Pick a result marked **Timed lyrics**. VerseForm looks for a matching YouTube recording automatically.

| Chrome Bloom | Velvet Dusk |
| --- | --- |
| ![Chrome Bloom with bold black type over a lime background and a chrome loop](docs/screenshots/chrome.jpg) | ![Velvet Dusk with italic type over burgundy hills and a golden sun](docs/screenshots/dusk.jpg) |

**Auto mood** uses the title, lyrics and available audio features to pick a scene, color and motion intensity. Choose any of the six scenes to take control, then adjust **Ink** and **Motion**. Use the expand button for a fullscreen view.

## What plays when you paste a link?

| Input | What VerseForm does |
| --- | --- |
| Song title and artist | Shows lyric matches. Selecting one starts a YouTube search using its title, artist and duration. |
| Spotify track | Reads song details and looks for a YouTube recording. Spotify supplies metadata only. |
| Spotify playlist | Builds an ordered queue from available tracks. While a song plays, VerseForm looks up the next YouTube match. |
| YouTube video or playlist | Loads the embedded player and looks up each song’s lyrics. A YouTube radio link opens the selected song. |
| Local audio | **Attach audio** pairs a file on your device with the current lyric sheet. The file stays in your browser. |

Use **Add track links** to paste a mix of Spotify and YouTube song links, one per line. Select any queue entry to play it. During continuous playback, the queue skips songs without a playable match.

Public Spotify playlists can return only the first 50 tracks. Use **Import full list** to paste the complete set of track links or authorize a compatible Spotify app. Private playlists may require authorization.

## Edit the timing

**Timed lyrics** use timestamps from the lyric provider. **Estimated timing** spreads plain text across the song, so lines may drift around instrumental passages.

- **The entire song is late or early.** Adjust **Video intro offset (seconds)**. If the first word is sung at 15 seconds and its lyric is marked at 12 seconds, enter `3`. VerseForm remembers the offset for that video in your browser.
- **Only a few lines are off.** Click the pencil beside **Lyric sheet**, change the timestamps and select **Apply lyrics**. Use one line per cue and keep timestamps in increasing order. An untimed first line starts at zero. Each subsequent untimed line starts 4.5 seconds after the previous cue.

<img src="docs/screenshots/editor.jpg" alt="Lyric editor with six timestamped lines from Afterglow and the Apply lyrics button" width="500">

## Run locally

Use Node.js and npm. The steps below were tested with Node.js 24. The app has no external npm dependencies.

```sh
git clone https://github.com/Suyash-Chandra/VerseForm.git
cd VerseForm
npm run build
npm run dev
```

Open [localhost:5173](http://localhost:5173). The built-in demo works without API keys. Song searches, playlist imports and embedded playback require internet access.

The preview server reads the built worker from `dist/server/index.js`. After editing source files, stop the server, rebuild and restart it. To use a different port, run `npm run dev -- --port 8080`.

### Test the queue

```sh
node scripts/test-spotify.mjs
```

The test simulates the player and checks Spotify track routing, playlist order, preloading, skipping an unavailable song and applying the video offset. It does not test live YouTube playback.

### Deploy to Vercel

Import the repository with the project root set to the repository root. Leave the framework preset on **Other** and let [vercel.json](vercel.json) set the build command and output directory. The build creates the shared API module in `dist/server/api.js`. Vercel serves `public/` as static files and routes `/api/*` through the Node function in `api/[endpoint].js`.

After deploying, open `/api/search?q=Husn` on your domain. A working deployment returns a JSON array. If you see a plain-text 404, check that the deployed branch includes the root `api/` directory and that Vercel runs the build. Run `node scripts/test-vercel.mjs` after building to check the adapter locally.

### Optional configuration

The hosted worker accepts two optional environment bindings. The local preview calls the worker without bindings.

| Binding | Purpose |
| --- | --- |
| `YOUTUBE_API_KEY` | Enables an additional YouTube Data API search for embeddable recordings. Keep this key on the server. |
| `SPOTIFY_CLIENT_ID` | Prefills the public client ID for read-only playlist authorization. You can also enter it in the import dialog. Register the exact redirect URI shown there. |

## How it works

The browser requests song metadata, lyrics and recording candidates through the worker. For YouTube playback, the visualizer subtracts the saved intro offset from the player time and displays the most recent lyric cue. Local recordings use the browser audio element’s current time.

| Files | Responsibility |
| --- | --- |
| [stage.js](public/stage.js) · [links.js](public/links.js) · [spotify-import.js](public/spotify-import.js) | Link parsing, queue navigation and Spotify playlist imports |
| [app.js](public/app.js) · [video-source.js](public/video-source.js) | Playback controls, timing, seeking and lyric editing |
| [mood.js](public/mood.js) · [field.js](public/field.js) · [style.css](public/style.css) | Scene selection, Canvas animation and visual design |
| [catalog.mjs](catalog.mjs) · [lyric-match.js](public/lyric-match.js) · [video-catalog.mjs](video-catalog.mjs) | Metadata lookup, lyric ranking and YouTube matching |
| [worker.mjs](worker.mjs) · [build.mjs](scripts/build.mjs) | API routes and packaging the frontend assets into a single worker |

## Troubleshooting

| Symptom | Try this |
| --- | --- |
| The player stays at 0:00 | Press **Play sound** or play inside the embedded player. If embedding is restricted, choose **Find YouTube recording** or attach audio. |
| A cover or different edit plays | Choose another recording with a duration closer to the lyric sheet. |
| Lyrics are missing or incorrect | Use **Find lyrics** and search without the album or movie name. You can also enter your own timed sheet. |
| A playlist is incomplete | Paste the complete track list from Spotify desktop using **Import full list**. |

Catalog coverage and embedding permissions vary by recording. Public metadata lookups can also stop working when a provider changes its pages.

## Credits

- Lyrics and timing from [LRCLIB](https://lrclib.net/) with a plain-text fallback from [lyrics.ovh](https://lyrics.ovh/).
- Playback through the [YouTube embedded player](https://developers.google.com/youtube/iframe_api_reference) and browser audio. Additional track information comes from [ReccoBeats](https://reccobeats.com/) and [TheAudioDB](https://www.theaudiodb.com/).
- [Coffee](https://commons.wikimedia.org/wiki/File:Josh_Woodward_-_Sunny_Side_of_the_Street_-_09_-_Coffee.ogg) by Josh Woodward, licensed under [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/), transcoded to MP3.
- Font licenses are included in [public/fonts](public/fonts/).
