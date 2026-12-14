# A study vault: how to set up Obsidian for note taking

One way to set up Obsidian so that taking notes in class, turning them into questions and revising
them takes as few steps as possible. **Paper: set up a study vault** (or *Settings → Lined Paper
Pages → Set up a study vault*) makes the folders, a folder for each
subject you pick (English, History, Science, Maths …), a Home page and a Cornell template; it only
makes what is not there yet.

## 1. Folders

```
Home                      your start page (pin its tab)
Subjects/
  RS/
    Beginning of Life/    one folder per topic
      Beginning of Life index     (Note: make an index of this folder)
      2026-11-12 IVF              one note per lesson
      2026-11-19 Abortion
  Science/
    …
Definitions/              one page per word (Alt+F makes it)
Quotes/                   one page per quote (Alt+O)
Diagrams/                 one page per diagram (Alt+M, Alt+I)
Cue cards/                cue card pages to print
Templates/                Cornell note
Attachments/              pictures you paste
```

- **A folder per topic**, not per lesson: the topic's notes, its index, and its cue cards
  (*Note: cue cards for every note in this folder*) stay together.
- **Name lesson notes by date and topic** (`2026-11-19 Abortion`): they sort in order.
- **Definitions and quotes have pages of their own**, so the same definition is used in every note
  that needs it, its revised versions are kept, and each one becomes a cue card by itself.

### Your subjects

- **Paper: subjects** (the bookshelf icon on the left): everything in the Subjects folder, beside the
  files, drawn exactly as your theme draws the file list (with AnuPpuccin's rainbow folders, each
  subject its own coloured section). A section for each subject, its topics and notes inside, and
  anything else you keep there (canvases, PDFs, pictures). It works like the file list: click a note
  to open it (Ctrl: a new tab), drag it into a pane, Ctrl-hover to preview it, right-click for
  Obsidian's own menu, and on a folder **New note** (a Cornell note from your template), **New
  folder**, **Title** and **Arrow colour** (its > in one of the theme's colours, or any colour; *The
  theme's colour* puts it back).
- **Move a note into a unit**: *Note: move to a subject's unit* (give it a hotkey in *Settings →
  Hotkeys*), or right-click a note, **Move to a subject's unit**: type a few letters of the unit,
  subject or semester ("eng 1 born"), Enter. Its links are kept.
- **Hide** anything from the list: right-click it, **Hide from Subjects**. The eye at the top shows
  what is hidden again (faded); right-click it, **Show here again**.
- **Only one folder of a subject**: with English → Sem 1, Sem 2, right-click Sem 1, **Show only Sem 1
  in English**: English then lists Sem 1's units in its place (Unit 1, Unit 2). Right-click English
  (or a unit), **Show all of English** to list everything again.
- **One semester at a time**: with a folder for each semester in a subject (English/Sem 1/Unit 1),
  choose what is shown at the top of the master page (Show: All · Sem 1 · Sem 2), with its *show*
  property, or in *Settings → Subjects → Show only*. With Sem 1: in Subjects each subject lists its
  Sem 1 units straight under it (no Sem folders), and the master page is each subject with its units.
  "Sem 1", "Semester 1" and "sem1" are the same; a subject with no semester folders shows as it is.
- What is shown is the same everywhere: the semester shown, a folder shown only, and what you hid
  apply to the master page, the bases and the canvas as to Subjects, and changing any of them
  makes them all again.
- A folder's folders take its colour (the theme's rainbow colour, and its arrow colour), a little
  darker at each level down, so they belong together but can be told apart.
- The master page is listed first, at the top; each subject's base first in the subject.
- **Titles**: keep the folders short (Unit 1, Unit 2 …) and give each a title (*Born a Crime*): the
  master, the bases and the canvas then say *Unit 1 - Born a Crime*. Give it with **Title** on the
  folder's menu, on the master page (a subject's name in its table), or on the canvas: type the card's heading (or a subject page's name) as *Unit 1 -
  Born a Crime*, *Unit 1: Born a Crime* or just *Born a Crime*. Typing only *Unit 1* takes it off.
- **Canvas** (the button at the top): `Subjects.canvas`, a page for each subject with a card of
  links for each topic or unit (a semester's units in a box named after it, each its own card). It is made again from the folders each time you open it from here; cards and
  arrows you add are kept. It is the master of the subjects' colours: change a page's colour on the
  canvas (select it, the palette button) and that subject's arrow in Subjects takes it; choose an
  Arrow colour in Subjects and the page takes it.

- **The master page**, `Subjects/Subjects`: a row for each subject (its base, topics, notes,
  questions), each subject's units, and the notes written last (never with dates); with Show: Sem 1,
  only each subject and its units. Made again by itself a moment after anything in the subjects
  changes.
- **A base in each subject**, `Subjects/English/English.base` (Obsidian's Bases: turn on *Settings →
  Core plugins → Bases*): a live table of the subject's notes, grouped by unit (with the units'
  titles), in the order of their dates (no dates shown); a view for all, one for each semester (the
  semester shown opens first) and *Written lately*. Sort, filter or add columns as you like: a base
  you change is left as you made it. *Settings → Subjects → Master page and a base for each subject*
  turns them off; the checkboxes under it choose what each of them (and the canvas, and the list)
  shows.

(The folder of subjects: *Settings → Definitions, quotes and diagrams → Folder of your subjects*. It
is found however it is written, also inside another folder; with none, your vault's own folders are
the subjects.)

## 2. The window

| Where | What | How |
| --- | --- | --- |
| Left sidebar | Files, search, bookmarks (bookmark Home and the topic you are on) | Ctrl+Shift+F to search everything |
| Middle | The note: **Live Preview** while you write, **reading view** to read, review and print | Ctrl+E switches |
| Right sidebar | **Cue cards beside the note** (Ctrl+Shift+B), **Outline** (the note's headings), **Backlinks** (where a definition or quote is used) | drag them into one sidebar, as tabs |
| Top of the note | The toolbar: Cornell ▾, Insert ▾, ✦ AI, ∑, pens, highlighters, ◯ marks, Review, Study, Cards ▾, ? | *Settings → Toolbar* |

Save it: *Workspaces* (a core plugin) → save as "Study", so it comes back the same.

## 3. Obsidian's own settings

- **Editor → Default editing mode: Live Preview**; **Readable line length: on**; **Spellcheck:
  English (UK)**.
- **Files and links → Default location for new notes: same folder as the current file** (a new
  lesson note goes in the topic's folder); **Default location for attachments: Attachments**.
- **Core plugins:** Templates (folder: Templates), Outline, Backlinks, Bookmarks, Workspaces,
  Page preview.
- **Hotkeys:** search "Lined Paper" to see or change every one (*Paper: hotkeys* lists them).

## 4. A lesson, start to finish

**Before (1 minute).** In the topic's folder, a new note named with the date and the lesson.
**Alt+L** (Insert: Cornell page): the title (today's date in its properties), the essential
question, a cue + notes group, the summary.

**During.** Write in the notes column; a new point is **Alt+N** (a new cue + notes group).
- A word to learn: **Alt+F** (a definition page, embedded). A quote: **Alt+O**.
- Colour as you go: blue pen for one view, red for another (**Ctrl+Alt+B / R**); highlight key words
  (**Alt+Shift+Y**).
- Maths and science: **Alt+=** for maths in the line ($v = \frac{d}{t}$), **Alt+S** for symbols
  (π ± ≤ → ⇌ Δ μ), *Insert: chemical formula* for H₂O and CO₂.
- An arrow: type `->`. A list that is a process or a comparison: select it, **Alt+M** (a diagram).

**After (10 minutes, the same day).**
1. Each line that matters: the cursor on it, **Alt+U**: a question in the cue beside it. Change it
   into your own words.
2. *Insert: summary from the cues and highlights*, then the summary in your own words.
3. Optional: **Alt+I** (Ask AI) for a diagram of the topic, or 5 practice questions as cues.

**Revise.**
- **Every day, 10 minutes: Ctrl+Shift+S (Study).** The cards due today: a card you know comes back
  in 1, 2, 4, 8 … days; one you don't, today.
- **Ctrl+Shift+R (Review):** the note with its notes covered (or its highlighted words blanked);
  answer each cue, click to check.
- **Before a test:** *Note: cue cards for every note in this folder*, then Export to PDF (A4, margin
  none) and print double-sided; and the topic's index page to see what you have.

## 5. Hotkeys

| Family | Keys | For |
| --- | --- | --- |
| Insert | Alt + letter | N cue + notes · Q question · C summary · T title · L Cornell page · D divider · P page break · W full width · K checkbox · F definition · O quote · R revised · A / E / V arrows · M diagram · I AI · U cue for this line · = maths · S symbols |
| Pen | Ctrl + Alt + letter | B blue · R red · G green · P purple · O orange · X remove |
| Highlight | Alt + Shift + letter | Y yellow · O orange · B blue · G green · P pink · H yours · X remove |
| Mark | Ctrl + Alt + Shift + letter | C circle · B box · U underline · W wavy · S scribble · K cross out · X remove · A remove all |
| Study | Ctrl + Shift + letter | R review · S study · K make cue cards · B cards beside the note |

On a Mac: ⌘ for Ctrl, ⌥ for Alt.
