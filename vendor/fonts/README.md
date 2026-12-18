# Map label glyphs (served from this site)

`Noto Sans Regular/0-255.pbf` and `Noto Sans Bold/0-255.pbf` are the glyph files MapLibre uses to draw the English district names on the District map.
They are copies of the files OpenFreeMap serves at `https://tiles.openfreemap.org/fonts/` (OpenMapTiles fonts, based on Noto Sans).

Why: with the Streets background off (the default), the map should not contact OpenFreeMap at all, as the privacy page says. District names only use Latin characters (range 0-255).

Licence: Noto fonts are under the SIL Open Font License 1.1 (https://openfontlicense.org). Credit: Google / Noto project; glyph packaging by OpenMapTiles.
