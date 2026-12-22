# Sourabh Somani: personal website

A static site with a scroll-driven 3D journey through seven projects. No build step.

## Host on GitHub Pages

1. Create a public repository. Name it `sourabhsomani.github.io` to get the address `https://sourabhsomani.github.io/`, or use any other name to get `https://sourabhsomani.github.io/<name>/`.
2. Upload everything in this folder, so that `index.html` is at the top level of the repository.
3. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.

To use your own domain, set it in the same Pages screen and update its DNS records.

## Edit

| What | Where |
| --- | --- |
| Text and links | `index.html` |
| Email, store link, resume, talk links | `SITE` at the top of `js/app.js` |
| Camera moves | `CAMERA` in `js/app.js` |
| Colours and layout | `css/style.css` |
| Photos | `img/` |
| Book cover | the `cover-art` image near the end of `index.html` |
| Main web address | the `canonical` link in `index.html` |

## Run locally

Run `python3 -m http.server` in this folder and open `http://localhost:8000`.

## Third-party files

three.js 0.160.0 (MIT), Inter (OFL 1.1) and JetBrains Mono (OFL 1.1). Licences are next to the files.
