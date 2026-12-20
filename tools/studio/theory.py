#!/usr/bin/env python3
"""Music theory data for the Bhajan page and the Music studio: raags, taals and instruments.

Writes data/audio/theory.json, which both tools/studio/analyze.py (raag matching) and the
browser (site/studio/*.js) read, so there is one source of truth.

Swar codes (same everywhere on the site):
  S r R g G m M P d D n N   = Sa, komal Re, Re, komal Ga, Ga, Ma, tivra Ma, Pa, komal Dha, Dha, komal Ni, Ni
  a leading "." = mandra (lower) octave, a trailing "'" = taar (upper) octave, "-" = hold one matra.
Semitones above Sa: S0 r1 R2 g3 G4 m5 M6 P7 d8 D9 n10 N11.

Facts are the standard Bhatkhande-system descriptions; where traditions disagree the field is
left out (null) rather than guessed. Sources are listed in SOURCES and shown on the pages.
Run:  python3 tools/studio/theory.py
"""
import json, os

SEMI = {"S": 0, "r": 1, "R": 2, "g": 3, "G": 4, "m": 5, "M": 6, "P": 7, "d": 8, "D": 9, "n": 10, "N": 11}

THAATS = {
    "bilawal": ("Bilawal", "S R G m P D N", "All shuddh swars; the Western major scale."),
    "kalyan": ("Kalyan", "S R G M P D N", "Tivra Ma; bright, evening."),
    "khamaj": ("Khamaj", "S R G m P D n", "Komal Ni; light classical, thumri and bhajan."),
    "kafi": ("Kafi", "S R g m P D n", "Komal Ga and Ni; folk, Holi and bhajan."),
    "asavari": ("Asavari", "S R g m P d n", "Komal Ga, Dha, Ni; grave, late morning."),
    "bhairavi": ("Bhairavi", "S r g m P d n", "All four komal swars; devotion and pathos."),
    "bhairav": ("Bhairav", "S r G m P d N", "Komal Re and Dha; dawn, devotional."),
    "marwa": ("Marwa", "S r G M P D N", "Komal Re, tivra Ma; sunset."),
    "purvi": ("Purvi", "S r G M P d N", "Komal Re and Dha, tivra Ma; sunset."),
    "todi": ("Todi", "S r g M P d N", "Komal Re, Ga, Dha, tivra Ma; late morning."),
}

# name, thaat, aroh, avroh, vadi, samvadi, pakad, time, mood, jati, note
RAAGS = [
    ("Yaman", "kalyan", ".N R G M D N S'", "S' N D P M G R S", "G", "N", ".N R G R S, P M G R S", "First prahar of night (6–9 pm)", "Peace, devotion, longing", "Sampurna–Sampurna", "One of the first raags taught; many aartis and bhajans use it."),
    ("Bhupali", "kalyan", "S R G P D S'", "S' D P G R S", "G", "D", "G R S .D S R G, P G D P G R S", "First prahar of night", "Calm devotion", "Audav–Audav", "Pentatonic: no Ma and no Ni."),
    ("Shuddh Kalyan", "kalyan", "S R G P D S'", "S' N D P M G R S", "G", "D", None, "First prahar of night", "Serene", "Audav–Sampurna", None),
    ("Kedar", "kalyan", "S m, m P, D P N D S'", "S' N D P M P D P m G m R S", "m", "S", "S m, m P, M P D P m", "First prahar of night", "Devotion, dignity", "Audav–Shadav (vakra)", "Uses both Ma; the shuddh Ma leads."),
    ("Hameer", "kalyan", "S R G m D N S'", "S' N D P M P D P G m R S", "D", "G", None, "First prahar of night", "Heroic, devotional", "Vakra", None),
    ("Maru Bihag", "kalyan", ".N S G M P N S'", "S' N D P M G R S", "G", "N", None, "Second prahar of night", "Romantic, longing", "Audav–Sampurna", None),
    ("Bilawal", "bilawal", "S R G m P D N S'", "S' N D n D P m G R S", "D", "G", "G R G P D n D P, m G m R S", "First prahar of day (morning)", "Joyful", "Sampurna", "Alhaiya Bilawal; komal Ni touches the descent."),
    ("Durga", "bilawal", "S R m P D S'", "S' D P m R S", None, None, None, "Second prahar of night", "Joyful devotion", "Audav–Audav", "No Ga and no Ni; vadi and samvadi differ by tradition."),
    ("Bihag", "bilawal", ".N S G m P N S'", "S' N D P M G m G R S", "G", "N", None, "Second prahar of night", "Love, joy", "Audav–Sampurna", "Tivra Ma touches the descent."),
    ("Hansadhwani", "bilawal", "S R G P N S'", "S' N P G R S", "S", "P", None, "Evening", "Auspicious, bright", "Audav–Audav", "From Carnatic music; often opens a concert with a Ganesh vandana."),
    ("Pahadi", "bilawal", ".G .P .D S R G P D S'", "S' D P G R S .D .P", None, None, None, "Any time (light raag)", "Folk, gentle", "Audav (with touches of m and N)", "Hill folk raag used for many bhajans and film songs."),
    ("Mand", "bilawal", "S G m P D N S'", "S' N D P m G R S", None, None, None, "Any time (light raag)", "Folk, welcoming", "Vakra", "Rajasthani folk raag."),
    ("Khamaj", "khamaj", "S G m P D N S'", "S' n D P m G R S", "G", "N", "n D m P D, m G", "Second prahar of night", "Romance, playful devotion", "Shadav–Sampurna", "Home of thumri, dadra and many bhajans."),
    ("Desh", "khamaj", "S R m P N S'", "S' n D P m G R G .N S", "R", "P", "R m P N S', R n D P", "Second prahar of night", "Monsoon, devotion", "Audav–Sampurna", None),
    ("Tilak Kamod", "khamaj", ".P .N S R G S, R m P N S'", "S' P D m G S R G S .N", "R", "P", None, "Second prahar of night", "Gentle joy", "Vakra", None),
    ("Jog", "khamaj", "S G m P n S'", "S' n P m G m g S", None, None, None, "Second prahar of night", "Longing", "Audav–Shadav", "Uses both Ga."),
    ("Kafi", "kafi", "S R g m P D n S'", "S' n D P m g R S", "P", "S", "S S R R g g m m P", "Second prahar of night", "Spring, Holi, devotion", "Sampurna", "Holi dhamaar and many folk bhajans."),
    ("Bageshree", "kafi", "S g m D n S'", "S' n D m g R S", "m", "S", "S .n .D S, m g R S", "Second prahar of night", "Longing for the beloved", "Audav–Sampurna", None),
    ("Bhimpalasi", "kafi", ".n S g m P n S'", "S' n D P m g R S", "m", "S", ".n S m, m g P m, g m g R S", "Third prahar of day (afternoon)", "Longing, devotion", "Audav–Sampurna", None),
    ("Patdeep", "kafi", ".N S g m P N S'", "S' N D P m g R S", "P", "S", None, "Third prahar of day", "Tender", "Audav–Sampurna", None),
    ("Brindavani Sarang", "kafi", ".N S R m P N S'", "S' n P m R S", "R", "P", None, "Midday", "Bright, Krishna's Vrindavan", "Audav–Audav", None),
    ("Miyan ki Malhar", "kafi", "S R P g m R S, m P n D N S'", "S' n P m P g m R S", "m", "S", None, "Monsoon, night", "Rain, longing", "Vakra", None),
    ("Shivranjani", "kafi", "S R g P D S'", "S' D P g R S", None, None, None, "Night (light raag)", "Pathos, viraha", "Audav–Audav", "Light raag; vadi and samvadi are not fixed."),
    ("Piloo", "kafi", ".N S g m P N S'", "S' n D P m g R S .N S", None, None, None, "Any time (light raag)", "Tender, folk", "Sampurna (mixed)", "Mixes both Ga, Dha and Ni freely."),
    ("Asavari", "asavari", "S R m P d S'", "S' n d P m g R S", "d", "g", "R m P n d P", "Second prahar of day", "Grave devotion", "Audav–Sampurna", None),
    ("Jaunpuri", "asavari", "S R m P d n S'", "S' n d P m g R S", "d", "g", None, "Second prahar of day", "Serious, devotional", "Shadav–Sampurna", None),
    ("Darbari Kanada", "asavari", ".n S R g R S, m P d n S'", "S' d n P m P g m R S", "R", "P", None, "Midnight", "Majestic, deep", "Vakra", None),
    ("Bhairavi", "bhairavi", "S r g m P d n S'", "S' n d P m g r S", "m", "S", "m g S r S, .d .n S", "Morning (also the closing song of any concert)", "Devotion, pathos", "Sampurna", "Many bhajans close in Bhairavi."),
    ("Malkauns", "bhairavi", "S g m d n S'", "S' n d m g S", "m", "S", "m g m d n d m g S", "Third prahar of night", "Deep meditation", "Audav–Audav", None),
    ("Bhairav", "bhairav", "S r G m P d N S'", "S' N d P m G r S", "d", "r", "S G m P d P, G m r S", "Dawn", "Devotion, calm", "Sampurna", "The raag of Shiv and of dawn prayers."),
    ("Ahir Bhairav", "bhairav", "S r G m P D n S'", "S' n D P m G r S", "m", "S", None, "Dawn", "Gentle devotion", "Sampurna", None),
    ("Kalingada", "bhairav", "S r G m P d N S'", "S' N d P m G r S", None, None, None, "Last prahar of night", "Devotion", "Sampurna", "Close to Bhairav, lighter in feel; used for prabhatiya."),
    ("Todi", "todi", "S r g M P d N S'", "S' N d P M g r S", "d", "g", "d N S r g r S, M g r g r S", "Second prahar of day", "Pathos, prayer", "Sampurna", "Miyan ki Todi."),
    ("Multani", "todi", ".N S g M P N S'", "S' N d P M g r S", "P", "S", None, "Third prahar of day", "Intense longing", "Audav–Sampurna", None),
    ("Madhuvanti", "todi", ".N S g M P N S'", "S' N D P M g R S", "P", "S", None, "Late afternoon", "Sweet longing", "Audav–Sampurna", None),
    ("Purvi", "purvi", ".N r G M P d N S'", "S' N d P M G r S", "G", "N", None, "Sunset", "Solemn devotion", "Sampurna", "Shuddh Ma also appears in the descent."),
    ("Puriya Dhanashri", "purvi", ".N r G M P d N S'", "S' N d P M G M r G r S", "P", "r", None, "Sunset", "Devotion, yearning", "Sampurna", None),
    ("Shree", "purvi", "S r M P N S'", "S' N d P M G r S", "r", "P", None, "Sunset", "Grave, devotional", "Audav–Sampurna", None),
    ("Basant", "purvi", "S G M d S'", "S' N d P M G M d M G r S", None, None, None, "Spring; night", "Spring festival", "Vakra", None),
    ("Marwa", "marwa", ".N r G M D N D S'", "S' N D M G r S", "r", "D", None, "Sunset", "Restless longing", "Shadav–Shadav", "No Pa."),
    ("Sohni", "marwa", "S G M D N S'", "S' N D M G r S", "D", "G", None, "Last prahar of night", "Plaintive", "Audav–Shadav", None),
    ("Lalit", "marwa", ".N r G m M m d N S'", "S' N d M d m G r S", "m", "S", None, "Dawn", "Contemplation", "Shadav–Shadav", "Both Ma, no Pa."),
    ("Kirwani", "asavari", "S R g m P d N S'", "S' N d P m g R S", None, None, None, "Night (light raag)", "Pathos", "Sampurna", "From Carnatic music (harmonic minor)."),
    ("Charukeshi", "asavari", "S R G m P d n S'", "S' n d P m G R S", None, None, None, "Any time (light raag)", "Tender", "Sampurna", "From Carnatic music."),
]

# name, matras, vibhag sizes, marks per vibhag (X sam, 0 khali, numbers tali), theka bols, laya hint, note
TAALS = [
    ("Keherwa", 8, [4, 4], ["X", "0"], "Dha Ge Na Ti Na Ka Dhi Na", "Madhya to drut", "The most common taal for bhajans, dhun and geet."),
    ("Dadra", 6, [3, 3], ["X", "0"], "Dha Dhi Na Dha Ti Na", "Madhya to drut", "Light songs, garba and raas feel; six beats in two halves."),
    ("Rupak", 7, [3, 2, 2], ["0", "1", "2"], "Tin Tin Na Dhi Na Dhi Na", "Madhya", "Starts on khali: the sam has no clap."),
    ("Teentaal", 16, [4, 4, 4, 4], ["X", "2", "0", "3"], "Dha Dhin Dhin Dha Dha Dhin Dhin Dha Dha Tin Tin Ta Ta Dhin Dhin Dha", "Vilambit to drut", "The main taal of Hindustani music."),
    ("Jhaptaal", 10, [2, 3, 2, 3], ["X", "2", "0", "3"], "Dhi Na Dhi Dhi Na Ti Na Dhi Dhi Na", "Madhya", None),
    ("Ektaal", 12, [2, 2, 2, 2, 2, 2], ["X", "0", "2", "0", "3", "4"], "Dhin Dhin DhaGe TiRaKiTa Tu Na Kat Ta DhaGe TiRaKiTa Dhi Na", "Vilambit to drut", None),
    ("Deepchandi", 14, [3, 4, 3, 4], ["X", "2", "0", "3"], "Dha Dhin - Dha Dha Tin - Ta Tin - Dha Dha Dhin -", "Madhya", "Used for thumri, hori and bhajan."),
    ("Chautaal", 12, [2, 2, 2, 2, 2, 2], ["X", "0", "2", "0", "3", "4"], "Dha Dha Din Ta KiTa Dha Din Ta TiTa KaTa GaDi GaNa", "Madhya", "Played on pakhawaj for dhrupad."),
    ("Dhamar", 14, [5, 2, 3, 4], ["X", "2", "0", "3"], "Ka Dhi Ta Dhi Ta Dha - Ga Ti Ta Ti Ta Ta -", "Madhya", "Holi songs (dhamaar) on pakhawaj."),
    ("Tivra", 7, [3, 2, 2], ["X", "2", "3"], "Dha Din Ta TiTa KaTa GaDi GaNa", "Madhya to drut", "Pakhawaj."),
]

# key, name, Gujarati, family, how it is notated, what it does in a bhajan, AudioSet labels it is heard as
INSTRUMENTS = [
    ("voice", "Voice", "કંઠ", "Vocal", "Sargam (S R G m P D N) with octave dots", "Sings the bhajan's words and melody.", ["Singing", "Male singing", "Female singing", "Child singing", "Vocal music", "Chant", "Mantra"]),
    ("chorus", "Chorus (mandali)", "સમૂહ ગાન", "Vocal", "Sargam", "The group repeats the refrain (dhruvpad) after the lead singer.", ["Choir"]),
    ("harmonium", "Harmonium", "હાર્મોનિયમ", "Reed (aerophone)", "Sargam on the keys, with the scale named by key (Safed 1 = C, Kali 1 = C#…)", "Follows the singer's melody and fills the gaps between lines.", ["Accordion", "Harmonica", "Organ", "Electronic organ", "Hammond organ"]),
    ("tabla", "Tabla", "તબલા", "Membrane drum pair", "Bols (Dha, Dhin, Na, Tin, Ge, Ka) grouped by the taal's vibhag", "Keeps the taal; the theka repeats each cycle (avartan).", ["Tabla"]),
    ("dholak", "Dholak", "ઢોલક", "Barrel drum", "Bols, as for tabla", "Folk drum for bhajan, garba and raas.", ["Drum", "Bass drum", "Drum roll"]),
    ("pakhawaj", "Pakhawaj / mridang", "પખાવજ", "Barrel drum", "Bols (Dha, Ta, Ki Ta, Ga Di Ga Na)", "Older barrel drum for dhrupad and haveli kirtan.", []),
    ("manjira", "Manjira / jhanj", "મંજીરા", "Small cymbals", "Strokes on the tali beats (X and numbers), damped on khali", "Marks the beat; the sam gets the strongest stroke.", ["Cymbal", "Jingle bell", "Tambourine", "Bell", "Wind chime"]),
    ("kartal", "Kartal", "કરતાલ", "Wooden clappers with jingles", "Strokes on every beat, rolls on fills", "Bright rhythm for dhun and kirtan.", ["Wood block", "Rattle (instrument)", "Clapping"]),
    ("tanpura", "Tanpura", "તાનપુરો", "Drone (plucked)", "Pa Sa' Sa' Sa (or Ma Sa' Sa' Sa for raags without Pa)", "Holds the Sa all through so the singer stays in tune.", ["Zither", "Sitar"]),
    ("flute", "Bansuri (flute)", "વાંસળી", "Wind", "Sargam", "Plays the melody in the interludes.", ["Flute", "Wind instrument, woodwind instrument", "Whistling"]),
    ("sitar", "Sitar", "સિતાર", "Plucked string", "Sargam with meend (glide) marks", "Melodic interludes.", ["Sitar", "Plucked string instrument"]),
    ("santoor", "Santoor", "સંતૂર", "Struck strings", "Sargam", "Shimmering melodic interludes.", ["Zither", "Mallet percussion"]),
    ("violin", "Violin / strings", "વાયોલિન", "Bowed string", "Sargam", "Sustained melody and fills.", ["Violin, fiddle", "Bowed string instrument", "String section"]),
    ("keyboard", "Keyboard / synth", "કી-બોર્ડ", "Electronic", "Sargam or chord names", "Pads, strings and modern arrangement.", ["Keyboard (musical)", "Synthesizer", "Piano", "Electric piano", "Electronic music"]),
    ("guitar", "Guitar / mandolin", "ગિટાર", "Plucked string", "Chords and sargam", "Strumming and melody in modern bhajans.", ["Guitar", "Acoustic guitar", "Electric guitar", "Mandolin", "Bass guitar"]),
    ("drumkit", "Drum kit / octapad", "ડ્રમ", "Percussion (electronic)", "Beats per bar", "Modern rhythm section.", ["Drum kit", "Drum machine", "Snare drum"]),
    ("bell", "Ghanta (temple bell)", "ઘંટ", "Bell", "Struck on the sam or in aarti", "Aarti and temple atmosphere.", ["Church bell", "Tubular bells", "Gong", "Singing bowl"]),
    ("shankh", "Shankh (conch)", "શંખ", "Wind", "Long tone", "Start of aarti.", []),
]

SOURCES = [
    ("Thaat — Wikipedia", "https://en.wikipedia.org/wiki/Thaat"),
    ("Raga — Wikipedia", "https://en.wikipedia.org/wiki/Raga"),
    ("Tala (music) — Wikipedia", "https://en.wikipedia.org/wiki/Tala_(music)"),
    ("Vadi (music) — Wikipedia", "https://en.wikipedia.org/wiki/Vadi_(music)"),
    ("Pakad — Wikipedia", "https://en.wikipedia.org/wiki/Pakad"),
    ("Sargam / Svara — Wikipedia", "https://en.wikipedia.org/wiki/Svara"),
    ("Bhatkhande notation — Wikipedia", "https://en.wikipedia.org/wiki/Vishnu_Narayan_Bhatkhande"),
    ("Harmonium in Indian music — Wikipedia", "https://en.wikipedia.org/wiki/Harmonium#In_Indian_music"),
    ("Tabla — Wikipedia", "https://en.wikipedia.org/wiki/Tabla"),
    ("Tanpura — Wikipedia", "https://en.wikipedia.org/wiki/Tanpura"),
    ("Manjira — Wikipedia", "https://en.wikipedia.org/wiki/Manjira"),
    ("Dholak — Wikipedia", "https://en.wikipedia.org/wiki/Dholak"),
    ("AudioSet ontology (sound labels) — Google Research", "https://research.google.com/audioset/ontology/index.html"),
    ("Audio Spectrogram Transformer (AST), MIT — model card", "https://huggingface.co/MIT/ast-finetuned-audioset-10-10-0.4593"),
    ("librosa: audio analysis in Python (pYIN pitch, beat tracking, chroma)", "https://librosa.org/doc/latest/index.html"),
]


def notes_of(s):
    out = []
    for tok in s.replace(",", " ").split():
        c = tok.strip(".'")
        if c and c[0] in SEMI:
            out.append(SEMI[c[0]])
    return sorted(set(out))


def build():
    raags = []
    for (n, th, ar, av, va, sa, pk, tm, mood, jati, note) in RAAGS:
        raags.append({"id": n.lower().replace(" ", "-"), "n": n, "thaat": th, "aroh": ar, "avroh": av,
                      "vadi": va, "samvadi": sa, "pakad": pk, "time": tm, "mood": mood, "jati": jati, "note": note,
                      "pcs": sorted(set(notes_of(ar) + notes_of(av))),
                      "wiki": "https://en.wikipedia.org/wiki/Special:Search?search=" + n.replace(" ", "+") + "+raga"})
    taals = [{"id": n.lower(), "n": n, "matras": m, "vibhag": vb, "marks": mk, "theka": th.split(), "laya": la, "note": no}
             for (n, m, vb, mk, th, la, no) in TAALS]
    for t in taals:
        assert sum(t["vibhag"]) == t["matras"] == len(t["theka"]), t["n"]
        assert len(t["marks"]) == len(t["vibhag"]), t["n"]
    inst = [{"id": k, "n": n, "gu": gu, "family": f, "notation": no, "role": ro, "as": la}
            for (k, n, gu, f, no, ro, la) in INSTRUMENTS]
    thaats = {k: {"n": v[0], "swars": v[1], "note": v[2], "pcs": notes_of(v[1])} for k, v in THAATS.items()}
    return {"semi": SEMI, "thaats": thaats, "raags": raags, "taals": taals, "instruments": inst,
            "sources": [{"t": t, "u": u} for t, u in SOURCES],
            "keys": ["Safed 1 (C)", "Kali 1 (C#)", "Safed 2 (D)", "Kali 2 (D#)", "Safed 3 (E)", "Safed 4 (F)",
                     "Kali 3 (F#)", "Safed 5 (G)", "Kali 4 (G#)", "Safed 6 (A)", "Kali 5 (A#)", "Safed 7 (B)"]}


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    out = os.path.join(root, "data", "audio", "theory.json")
    d = build()
    with open(out, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print(out, len(d["raags"]), "raags,", len(d["taals"]), "taals,", len(d["instruments"]), "instruments")
