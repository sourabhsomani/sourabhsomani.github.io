# sourabhsomani.com

Personal website of Sourabh Somani. Static files, no build step.

| What | Where |
| --- | --- |
| Home page text and links | `index.html` |
| Project pages | `projects/` |
| All talk photos | `gallery.html` |
| Real app screenshots | `img/apps/` |
| Social sharing images | `img/og/` |
| Colours and layout | `css/style.css` |
| 3D model, camera moves and optional links | `js/world.js` |
| Home page behaviour | `js/app.js` |
| Project page and photo ring animation | `js/project.js`, `js/ring.js` |
| Search engine files | `sitemap.xml`, `robots.txt` |

The contact address appears in `index.html`, `gallery.html`, `404.html` and `projects/*.html`.

To view it on your computer, run `python3 -m http.server` in this folder and open `http://localhost:8000`. Opening `index.html` directly shows the drawn version without 3D.

Third-party files: three.js 0.160.0 (MIT), Inter and JetBrains Mono (OFL 1.1). Licences are next to the files.
