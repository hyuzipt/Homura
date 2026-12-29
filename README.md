<div align="center">

<img src="assets/icon.png" width="117" alt="Homura peeking in">

# Homura

**Turns the anime, manga and light novels you keep putting off into a New Year's resolution.**

Pick your titles, make the image, and share it on AniList.<br>
You only get one year.

![JavaScript](https://img.shields.io/badge/javascript-no%20build-555?style=flat-square&logo=javascript&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-3a9d6e?style=flat-square)
![AniList](https://img.shields.io/badge/data-AniList-555?style=flat-square&logo=anilist&logoColor=white)

**[Open Homura](https://hyuzipt.github.io/Homura/)**

<img src="assets/preview.png" alt="A 2027 resolution in Homura, with the list on the right">

</div>

## Features

- **Resolution image**: 11 themes, as one picture or as panels that line up in an AniList post
- **Follows your progress**: connect your AniList username and it counts what you've finished, dropped or started
- **Rewatches**: add something you've already finished, and it starts from zero again
- **Next up**: picks the one episode or chapter to go through next, and you can mark titles as a priority
- **Puts your list on AniList**: as a custom list or a tag in your notes, if you log in
- **English and Japanese**: with titles in English, romaji or the original

Your lists are saved in your browser. To move them somewhere else, save a backup file in Settings.

## Run it yourself

Download the repo and open `index.html`. There's nothing to install.

<details>
<summary><b>AniList login on your own copy</b></summary>

<br>

Connecting with a username always works. To log in on your own site:

1. Make a client in the [AniList developer settings](https://anilist.co/settings/developer), with your site's address as the Redirect URL
2. Put its client ID in [`js/config.js`](js/config.js)

</details>

<details>
<summary><b>Changing the text</b></summary>

<br>

The Japanese text is in [`js/lang-ja.js`](js/lang-ja.js). This lists anything that's missing:

```
node tools/check-translations.mjs
```

</details>

---

Made with the [AniList API](https://docs.anilist.co/). Not affiliated with AniList.
