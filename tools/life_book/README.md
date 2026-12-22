# Shri Swaminarayanam life book (life-book/)

Builds the data for `life-book/` from the book *શ્રી સ્વામિનારાયણમ્* (Shri Sahajanand Gurukul, Asarva, 2011).

- `add/p035…p041.txt`: register pages missing from the shared transcription (Apr–Jun, Sep–Oct 1781), same format: `day|month|sud/vad|tithi|charitra`.
- `detect2.py`: finds the paintings on each page scan (60 dpi renders in /tmp/bk/r60) → boxes.json.
- `build.py`: book.json + pics/yYYYY.jpg sprites (crops from 150 dpi renders in /tmp/bk/r150).
- `art.py`: art.json (prologue scenes, milestone scenes, setting illustrations).
- `outline.py`: outline.json (India/Nepal outline for the mini map).

Render pages first: `pdftoppm -f 35 -l 624 -r 60 -jpeg BOOK.pdf /tmp/bk/r60/p` and the same with `-r 150` into /tmp/bk/r150.
Inputs live in the project files (book transcription, map build data, directory scenes); paths are at the top of each script.
