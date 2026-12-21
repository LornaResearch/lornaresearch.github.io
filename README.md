# lorna-site

Static site behind lornaresearch.0xbbuddha.fr. No framework, no client JS.

    npm install
    npm run build     # writes dist/
    npm run serve     # http://localhost:8080
    npm run dev       # build, then serve

- `data/publications.ts`: the list of articles and CVEs
- `content/<slug>.<lang>.md`: article bodies (en and fr)
- `strings.mjs`: all UI text, both languages
- `static/`: CSS, fonts, images, copied as is
- `python3 scripts/halftone.py scripts/lorna-visual.jpg`: regenerates the dotted plate on the home page from the source illustration
