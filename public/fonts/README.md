# Bundled fonts

The journey's caption-style thumbnails render the preview word in the typeface each style is named
for. These are the latin subsets fetched from Google Fonts and served statically by the SPA
(`src/styles.css` declares the `@font-face` rules).

| File | Family | Weight | Used by | Source | Licence |
| --- | --- | --- | --- | --- | --- |
| `poppins-900.woff2` | Poppins | 900 | Bold Stroke, Red Highlight | <https://fonts.google.com/specimen/Poppins> | SIL OFL 1.1 |
| `montserrat-900.woff2` | Montserrat | 900 | Sleek | <https://fonts.google.com/specimen/Montserrat> | SIL OFL 1.1 |
| `dm-sans-900.woff2` | DM Sans | 900 | Karaoke | <https://fonts.google.com/specimen/DM+Sans> | SIL OFL 1.1 |
| `oswald-700.woff2` | Oswald | 700 | Majestic | <https://fonts.google.com/specimen/Oswald> | SIL OFL 1.1 |
| `cormorant-garamond-600.woff2` | Cormorant Garamond | 600 | Elegant | <https://fonts.google.com/specimen/Cormorant+Garamond> | SIL OFL 1.1 |
| `press-start-2p-400.woff2` | Press Start 2P | 400 | Pixel | <https://fonts.google.com/specimen/Press+Start+2P> | SIL OFL 1.1 |
| `inter-variable.woff2` | Inter (variable 100–900) | 100–900 | Minimal, Shadow Pop, Clarity | <https://fonts.google.com/specimen/Inter> | SIL OFL 1.1 |
| `gelasio-400.woff2` | Gelasio | 400 | Classic | <https://fonts.google.com/specimen/Gelasio> | SIL OFL 1.1 |
| `luckiest-guy-400.woff2` | Luckiest Guy | 400 | Beast | <https://fonts.google.com/specimen/Luckiest+Guy> | Apache 2.0 |

The full licence text of every family ships next to it in `licenses/` (`<family>-OFL.txt`, and
`luckiest-guy-LICENSE.txt` for the Apache-2.0 family). Both licences permit bundling and
redistribution inside this product.

## Why these families

FacelessReels draws its two heaviest caption looks with **The Bold Font** (Sven Pels) and
**Komika Axis** (Vigilante Typeface Corporation). Both are *free for personal use only* — their
licences do not allow bundling them in a commercial product — so the previews use close open
stand-ins instead: Poppins Black for Bold Stroke / Red Highlight and Luckiest Guy for Beast.

Classic uses Gelasio, which is metric-compatible with Georgia, so the card and the burned-in
caption agree on machines that ship no Georgia.

The service bundles the same families as static TTFs (`yippilo-studio-application/src/main/resources/fonts`),
which is what the renderer burns into the video — a card is the look the finished video gets.

