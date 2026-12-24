# Easy Mode Piano

A landscape web app for iPhone that shows you how to play simple tunes on a piano. No sheet music, no note names: press the yellow key.

- **The tune waits for you.** Press the yellow key and it moves on. The green dot shows which key is next, and a number means press the same key that many times.
- **Play** makes it run by itself at Slow, Medium or Full speed, so you can listen or follow along on a real piano.
- **Parts.** Each tune is split into short parts. Tap one to jump to it, or turn on Repeat to practise it.
- **Listen** uses the microphone to follow a real piano: play the right key, in any octave, and the tune moves on. A wrong key shows up grey. The app stays silent while listening, and the sound is analysed on the phone and never recorded or sent.
- **Sparks and stickers.** Each right key bursts, and a ball of light hops to the next one. Play a tune through yourself and it plays back with fireworks, then you earn its sticker. There are no scores, timers or lost points.
- **Find keys** shows where the tune sits on a full-size piano. Without the microphone, tap above the on-screen keys to move one note at a time.
- Works offline once installed, and stays landscape even when the phone's rotation lock is on.

## Run it

There is no build step and nothing to install.

    npm start    # serves http://localhost:8000
    npm test     # checks note counts, key ranges and the offline file list

## Put it on an iPhone

Service workers need HTTPS, so host the folder on something like GitHub Pages (Settings → Pages → Deploy from a branch → root). Open the address in Safari, tap Share, then Add to Home Screen.

When you change any file, bump `VERSION` in `sw.js` so installed copies update.

## Add a tune

Add an entry to `js/songs.js`. The notation is explained at the top of that file. Move the tune into a key that avoids black keys, and split it into parts of about two bars.

## Credits

- Piano samples: Salamander Grand Piano V3 by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened and converted to mono.
- Recent songs belong to their composers and publishers. Only their short, recognisable hooks are included, simplified and moved to an easier key.
