# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.53.0] - 2026-12-14

### Changed
- **Dates on the calendar** (in place of 1.52.0's date that opened its day). Every date given to a
  page, a lined-paper note's date (its first title) and each of its page dates, is linked from that
  day's daily note, to the page's title (`[[Lesson#What is life?|What is life?]] · Lesson`): what the
  Calendar plugin opens for that day. The links sit in a part of the daily note the plugin keeps
  (`%% lp-dates %%` … `%% /lp-dates %%`, hidden in reading view); what you write there is never
  touched. A date taken away or changed, a note moved, renamed or deleted: its link goes (and moves
  to the new day); a daily note made only for the links is deleted once it is empty. The daily
  notes' folder, format and template are your Daily notes (or Periodic Notes) settings. *Settings →
  Pages → Dates on the calendar* (on).
- A click on the date in a title bar changes it again (as before 1.52.0).

## [1.52.0] - 2026-12-14

### Added
- **What the subjects show, as checkboxes** (*Settings → Subjects*), all on to start with. Master
  page: the Show switch, the line at the top, the table of subjects, its counts (topics, notes,
  questions), each subject's units, how many notes in each unit, the notes written last. Canvas: a
  title card on each subject, the notes on each card, semesters as boxes (off: the units' cards one
  under the other, "Sem 1 › Unit 1"), cards with nothing in them. Bases: a view for each semester,
  "Written lately". Subjects: the master page and bases in the list, and first in it. A change remakes
  them all.
- **Note: move to a subject's unit.** Pick any folder in your subjects by typing a few letters of it
  ("eng born": English › Sem 1 › Unit 1 - Born a Crime), Enter: the open note is moved there, its
  links kept (a note there already with its name: "… 2"). Also on every note's right-click menu.
- **A date opens its day (Calendar).** Click the date in a title bar: that day's daily note opens,
  the one the Calendar plugin opens for that day (your daily notes' folder, format and template, or
  Periodic Notes'), made if it is not there yet; Ctrl/Cmd + click in a new tab. Shift + click or
  right-click changes the date. *Settings → Pages → A date opens its day* (off: a click changes it).

### Changed
- **No dates in the subjects.** The master page has no "Last written" column and no days beside the
  notes written last; the bases show no Date or Last written columns. Notes are still in the order of
  their dates (then by name); "Written lately", newest first.

### Fixed
- A title with no properties of its own (a card on the subjects canvas: "Science") no longer gets
  the date of the last note shown beside it.

## [1.51.0] - 2026-12-14

### Changed
- **A base in each subject instead of its contents page.** `Subjects/English/English.base`
  (Obsidian's Bases core plugin): a live table of every note in the subject, grouped by unit (the
  unit with its semester and title: "Sem 1 › Unit 1 - Born a Crime"), with its date and when it was
  last written; a view for all of it, one for each semester (the semester shown opens first) and
  "Written lately". Obsidian keeps it up to date as you write; what you hid is left out. Sort, filter
  or add columns in Obsidian: a base you change is left as you made it. The master page
  (`Subjects/Subjects`) stays, its rows and the canvas's titles linking each subject's base; the
  subjects' old contents pages are moved to the trash. Titles are typed on the master or the canvas,
  or with Title on a folder's menu.

## [1.50.0] - 2026-12-14

### Changed
- **Insert: definition (Alt+F) with text selected** takes that text as the word (Insert: quote,
  Alt+O, as the quote), and puts the page where it was instead of on a new line: part of a line (a
  word in a sentence, a bullet's words) becomes a link to the definition that reads as what was
  there (`[[IVF#^def|IVF]]`); a line of its own, or all of it selected, gets it embedded on that
  line. Without a selection the same: on an empty line embedded there, in a line a link at the
  cursor; never a new line.

### Fixed
- **page-dates showed in Properties as `{"What is life?":"2…`** (with a ? for its type): it was a
  map, which Obsidian's Properties cannot show. It is now a list, one line for each later page:
  `What is life? — 2026-12-10`. A note's page-dates written the old way (a map, or the list of dates
  by place) is still read, and written the new way the next time the note changes.

## [1.49.2] - 2026-12-11

### Fixed
- **Lines typed one under another in the cues and notes skipped a ruled line** in reading view and
  the PDF, with Obsidian's *Strict line breaks* off: Obsidian ends each line with a line break and
  keeps the newline after it, and both made a new line. The newline after a line break is taken out,
  so each line is on the next ruled line, with Strict line breaks off or on.

## [1.49.1] - 2026-12-11

### Fixed
- **A date beside a subject's name on the subjects canvas** ("English10 Dec 2026"): a canvas card's
  # title was given the date of the last note printed, as if it were a note's title bar. Titles on a
  canvas get no date now (a note's title bar keeps its own).

## [1.49.0] - 2026-12-11

### Changed
- **A semester on the subjects canvas** is no longer one card listing its units: it is a box of its
  own named after it (Sem 1, Sem 2) in its subject's page, with a card for each unit inside it, the
  same size as any other unit's card. A unit's title can be typed on its card's heading, a
  semester's on its box's name; a semester box's colour is its folder's arrow colour.

### Added
- **docs/setup.md**: setting up Obsidian for Lined Paper Pages, a checklist: installing, the study
  vault, which of Obsidian's settings to turn on and off and why, AnuPpuccin's options, other
  plugins, the plugin's own settings, printing to PDF.

### Removed
- **The plugin's own updates** (Settings → Updates: looking for a new version when Obsidian starts,
  installing it, and Paper: update Lined Paper Pages), which downloaded new versions from GitHub's
  raw files and its mirrors. Install new versions by hand (or with BRAT). The note of what is new,
  once after you install one, stays (Settings → What's new).

## [1.48.2] - 2026-12-10

### Fixed
- **"… has been modified externally, merging changes automatically"** showed when a contents page was
  open in editing mode while it was brought up to date. A page you are editing (source or Live
  Preview) is no longer written under your cursor: it is brought up to date as soon as you go to
  another note or switch it to reading view (the other pages, and one open in reading view, still
  straight away).

## [1.48.1] - 2026-12-10

### Fixed
- **With All shown, the canvas and the contents pages showed only "Sem 1" and "Sem 2", each
  "Nothing here yet"**: a semester's units were only counted by their notes, so units with none yet
  were left out. Now a topic's folders are listed under it: on a subject's contents page each unit is
  a heading of its own under its semester ("### Unit 1", with its notes, or "No notes yet"); on the
  master, each semester with its units under it; on the canvas, each semester's card lists its units,
  each with its notes. A unit's title can be typed on its heading there too ("### Unit 1 - Biology").

## [1.48.0] - 2026-12-10

### Fixed
- **The contents pages and the canvas did not follow the semester shown** (or a folder shown only,
  or what is hidden): Subjects showed Sem 1's units, the pages and the canvas still Sem 1 and Sem 2.
  All of them are now made from the same subjects as Subjects shows: with Sem 1, a subject's page and
  its canvas page list its Sem 1 units (the page saying "Sem 1"); a hidden folder or file is left out
  of them too. Switching the semester, hiding, showing again or showing only a folder makes the
  pages and the canvas again straight away; a title typed on a page still reaches the right folder.

### Changed
- **A folder's folders take its colour**, a little darker at each level down (the theme's rainbow
  colour, AnuPpuccin's included, and the folder's arrow colour), instead of the theme's next colour.
  An arrow colour chosen for a folder inside starts its own shades.

## [1.47.0] - 2026-12-10

### Added
- **One semester at a time.** With a folder for each semester in a subject (English/Sem 1/Unit 1),
  choose Sem 1 (or Sem 2, Term 1 …): in Subjects each subject then lists that semester's units
  straight under it, without the semester's folder, and the master page is only each subject with
  its units. Switch it at the top of the master page (Show: All · Sem 1 · Sem 2, links), with the
  master page's `show` property, or in Settings → Subjects → Show only. "Sem 1", "Semester 1" and
  "sem1" are the same semester; a subject without semester folders shows as it is.
- **A Subjects section in the settings**: the folder of your subjects, Show only, and the contents
  pages (moved from Definitions, quotes and diagrams).

## [1.46.0] - 2026-12-10

### Added
- **Hide from Subjects**: right-click a file or folder in Subjects to leave it out of the list. The
  eye button at the top shows what is hidden again, faded; right-click one, **Show here again**.
- **Show only one folder of a subject**: right-click a folder (Sem 1) for **Show only Sem 1 in
  English**: English then lists Sem 1's contents in its place (Unit 1, Unit 2), with its contents page
  still first. **Show all of English** (on English, or on anything shown in it) lists it all again.
- What is hidden, and the folder shown only, stay with their folders when renamed or moved.
- **Edit the contents pages too**: type a unit's heading on a subject's contents page ("## Unit 1 -
  Born a Crime", or just "Born a Crime"), or a subject's name in the master's table, and that folder
  takes it as its title; the canvas and every page follow (a few seconds after you stop typing).
- A contents page you rename is kept and kept up to date (no second one is made).

### Changed
- **The contents pages are listed first** in Subjects: the master at the top, each subject's at the
  top of the subject, before its folders and other files. (With AnuPpuccin's rainbow folders, the
  colours it gives in turn may move along one.)

## [1.45.0] - 2026-12-09

### Added
- **Folder titles**: a folder keeps its short name (Unit 1) and is shown with its title on the
  contents pages, the master page and the canvas: "Unit 1 - Born a Crime". Give a title with
  **Title** on the folder's menu in Subjects, or on the canvas (the master): type a topic card's
  heading, or a subject page's name, as "Unit 1 - Born a Crime", "Unit 1: Born a Crime" or just
  "Born a Crime"; typing just "Unit 1" takes the title off. The contents pages and the canvas follow
  a moment later; a title stays with its folder when the folder is renamed or moved.

### Fixed
- **Empty folders in Subjects** showed an open arrow over an empty list: a folder with nothing in it
  now stays closed.
- **A contents page said its name twice** (Obsidian's title above it, then the same as a heading):
  the heading is left out unless it says more (a title: "Unit 1 - Born a Crime").
- **A subject whose units had no notes yet** said "Nothing here yet": its units are listed, each
  with "No notes yet".

## [1.44.0] - 2026-12-09

### Added
- **A contents page in each subject** (`Subjects/English/English.md`): a link up to the master, how
  many topics, notes and questions; each topic with its notes in date order (the date in a note's
  properties or name; the folders in a topic shown as "Characters › …"), each with its date, its
  number of questions, and what it is (definition, quote, diagram, cue cards); the files kept there
  (PDF, canvas, pictures); and the notes not in a topic yet.
- **The master contents page** (`Subjects/Subjects.md`): a link to the canvas; a table of every
  subject (its contents page, topics, notes, questions, last written); each subject's topics; the
  ten notes written last.
- **Everything kept up to date by itself**: a moment after anything in the subjects folder changes
  (a note written, added, moved, renamed or deleted, a folder) or a setting changes, the contents
  pages, the canvas (when there is one) and the Subjects list are made again; only what changed is
  written. On the canvas, each subject's title links its contents page, and the plugin's own pages
  are not listed as notes.
- A note of yours with the page's name is never written over (the page is then "English contents").
- Settings → Contents pages for subjects (on); Paper: subjects contents pages, to make them now.

## [1.43.0] - 2026-12-09

### Added
- **The subjects canvas is the master of the subjects' colours.** Change a subject's page colour on
  `Subjects.canvas` (select the page, then the palette button) and that subject's arrow (>) in
  Subjects takes the same colour straight away; take the colour off and the arrow is the theme's
  again. Choose an Arrow colour in Subjects and the subject's page on the canvas changes to match
  (the canvas's own colours are the theme's: red, orange, yellow, green, cyan, purple; blue and pink
  are written as their colour in your theme). Only the pages you change are taken; the others keep
  their arrows as they are.

## [1.42.0] - 2026-12-08

### Added
- **A colour for each folder's arrow (>) in Subjects**: right-click a folder → **Arrow colour**, then
  one of the theme's colours (red, orange, yellow, green, cyan, blue, purple, pink: AnuPpuccin's own),
  any colour, or **The theme's colour** to put it back. It wins over the theme's (AnuPpuccin's
  rainbow folders too), and stays with the folder when it is renamed or moved.

## [1.41.2] - 2026-12-08

### Changed
- **Subjects tidied up.** Everything in the subjects folder still shows, in Obsidian's own file-list
  markup (AnuPpuccin's rainbow folders, file icons and folder icons included), and now works more
  like the file list: drag a note or folder into a pane, Ctrl-hover a note to preview it.
- **One subjects canvas** (`Subjects.canvas`): a page for each subject, a card of links for each
  topic. Each subject no longer gets a canvas of its own.
- The study vault asks for your subjects in one box (English, History, Science, Maths to start).
- Left out what the notebook shelf of 1.40 needed: subject icons and colours, the second sidebar
  view, the coloured buttons. (About 200 lines fewer.)

## [1.41.1] - 2026-11-23

### Fixed
- **Subjects showed nothing** when the subjects were not in a folder called exactly "Subjects" at the
  top of the vault. It now finds the folder however it is written ("subjects") and wherever it is
  ("School/Subjects", the one nearest the top); with none, it shows the vault's own folders as the
  subjects (not Definitions, Quotes, Diagrams, Cue cards, Templates or Attachments), as 1.40 did, and
  New subject puts a new one beside them. If the list ever cannot be drawn, the pane says why
  instead of staying empty.

## [1.41.0] - 2026-11-23

### Changed
- **Subjects is the file list of the Subjects folder**, not a shelf of notebooks: Obsidian's own
  file-list markup, so your theme draws it exactly as it draws the files (AnuPpuccin's rainbow
  folders: each subject its own coloured section). A section for each subject with everything in it,
  folders first, any kind of file (canvases, PDFs, pictures, with their tag); the note open shown;
  folders open and close (Collapse all / Expand all at the top). It opens in the left sidebar, beside
  the files. Right-click: New note, New folder, a subject's canvas, and Obsidian's own menu.
- The separate sidebar view (Paper: subjects in the sidebar) is now the same view.

## [1.40.0] - 2026-11-23

### Added
- **Subjects in the sidebar** (Paper: subjects in the sidebar, or the panel button on the shelf):
  only the subjects, beside the files; each opens to its topics, a topic to its notes.
- **Canvases of quick links** (Canvas on the shelf, on a subject, or in a notebook's corner; Paper:
  subjects canvas). The subjects' canvas (`Subjects/Subjects.canvas`) has a page for each subject:
  its topics, their newest notes, and a link to the subject's own canvas, which has a page for each
  topic with all its notes linked. In the theme's canvas colours; made again from the folders each
  time it is opened from here, with the cards and arrows you added kept.
- **New note** at the bottom of each topic: a Cornell note from your template, dated, opened.
- **The study vault asks for your subjects** (English, History, Science and Maths ticked; Geography,
  RS, Languages, Art, Music, Computing, Business, PE to tick) and makes a folder for each.

### Changed
- **Subjects looks better**: a sign for each kind of subject (a book for English, a column for
  History, a flask for Science, Σ for Maths, a globe for Geography …) and its own colour from the
  theme; an elastic band on each notebook; **Carry on writing**, the four notes written last; a New
  subject notebook at the end of the shelf, and subjects to pick when there are none; a dotted
  background.
- **No example note**: the study vault no longer makes `Subjects/Example`, and the example an
  earlier version made is moved to the trash (only if it is as it was made: one you changed stays).

## [1.39.1] - 2026-11-22

### Fixed
- **A page of cue cards printed with the backs out of line with the fronts.** The space above the
  cards on screen was printed too, pushing the first sheet (the fronts) about 7 mm down but not the
  next (the backs), so double-sided the backs sat higher than their fronts. Every sheet now starts at
  the top of its page, and only the sheets are printed.
- **"Nextpage" on a card.** A page break (`[!nextpage]`) or a divider in a cue's notes, or in a cue
  card page's answers, showed on the card as "Nextpage" (and made the writing smaller to fit). It is
  left out; the notes after it are kept on the card.

## [1.39.0] - 2026-11-22

### Added
- **Text sizes** (Settings → Text sizes): each kind of writing its own size, as a share of the text
  size: ## headings, ### sub-headings, smaller headings, lists, quotes, tables, code, and the Cornell
  cue column, notes column and summary. The ruled lines never move: bigger writing sits on its line.
- **A few words small, big or huge**: Aa ▾ on the toolbar, or Mark: text small / big / huge / normal
  (Ctrl+Alt+Shift+1, 2, 3, 0). `<span class="lp-big">…</span>`, in editing, reading view and the PDF,
  with a pen, highlighter or mark on the same words.
- **Subjects** (Paper: subjects, or the bookshelf icon): every subject's folder as a notebook on a
  shelf, coloured from the theme's own palette (AnuPpuccin's, or any theme's), with its topics on the
  cover, when it was last written in and the cue cards due. A subject opens to its topics, each an
  index card of its notes, newest first; Study reviews the subject, New subject / New topic make the
  folders. The folder of subjects is a setting (Subjects).
  A size and a mark on the same words (a `<span>` in a `<span>`) show properly while editing.

## [1.38.3] - 2026-11-21

### Fixed
- **The toolbar stretched down the whole note** at the bottom (left or right) with Editing Toolbar's
  bar at the top: the rule that moves it below that bar pinned it to the top as well as the bottom,
  and, that tall, it folded to its narrowest. That rule is now only for a toolbar at the top, and the
  toolbar is never pinned to both edges, by any theme or plugin, so it stays one row in its corner.

## [1.38.2] - 2026-11-20

### Fixed
- **The toolbar at the bottom (or anywhere) in a narrow note:** it went onto two rows, with a stray
  divider, and sat further from the side than from the bottom. It is now always one row, the same
  12px from the note's edges in every corner: in a narrower note its labels are short (Obsidian's
  icons), narrower still the pens and highlighters fold into one button each (● ▾, ▬ ▾), and in the
  narrowest Review, Study and Cards are one Study ▾ menu.
- **Menus opened over the toolbar's own buttons** (a menu from its first row covered the second).
  A menu now opens clear of the bar, on the side of the note with more room (under a bar at the
  top, over one at the bottom), no taller than that room and no wider than the note.

## [1.38.1] - 2026-11-20

### Changed
- **Update notes only once.** What is new is said the first time Obsidian starts after an update, in a
  short note (*What's new* for the whole list); no window opens by itself, and later starts are
  quiet. *Settings → Updates → Say which version is running each time Obsidian starts* (now off) for
  the note every time.

### Added
- **With Editing Toolbar:** its bar at the top of a note is no longer covered (this toolbar goes under
  it); its highlight colours (`<mark style="background: …">`) are kept, drawn as the highlighter in
  that colour (they turned yellow).
- **Every command has an icon**, so it shows properly on Commander's ribbon, page header and menus,
  on Editing Toolbar, and on the mobile toolbar.
- Checked with the AnuPpuccin theme: everything stays on the lines with its defaults and its common
  options (callout styles, coloured headings, list and table colours, card layout).

## [1.38.0] - 2026-11-19

### Added
- **Maths and science notation.** *Insert: maths* (Alt+=, `$…$`), *maths on lines of its own*
  (`$$`, in the notes column too), *maths or science symbol* (Alt+S: a searchable picker of maths,
  Greek and science symbols and LaTeX templates; a symbol in writing, LaTeX inside `$…$`), *chemical
  formula* (H2O → H₂O, SO4^2- → SO₄²⁻, `->` → →, `<=>` → ⇌), *superscript* and *subscript*. On lined
  paper maths in a line keeps to its line, and the writing after maths on its own lines starts on a
  line.
- **A study vault** (*Paper: set up a study vault*, or the button in the settings): the folders
  (Subjects, Definitions, Quotes, Diagrams, Cue cards, Templates, Attachments), a Home page (a lesson
  from start to finish, revising, the hotkeys, the window), a Cornell note template and an example
  note; only what is not there yet. And [a guide](docs/workspace.md) to setting up Obsidian for note
  taking.
- **Paper: hotkeys** (and **?** on the toolbar): every hotkey, by family, as you have them set.
- **Each time Obsidian starts, the plugin says which version is running** and what is new in it
  (*What's new* for the whole list); *Settings → Updates* to switch it off.
- **Study hotkeys** (Mod+Shift): R review, S study the cards, K make cue cards, B cards beside the
  note.

### Changed
- **The toolbar, rebuilt:** Cornell ▾, Insert ▾, ✦ AI, ∑ (quick symbols and the maths commands), the
  pens, the highlighters, ◯ marks ▾, Review, Study, Cards ▾ and ?. Every menu lists its commands
  with their hotkeys; every tooltip shows its hotkey (yours, if you changed it).
- **Settings, organised:** Pages · Pen and paper · Colours · Cornell notes · Callouts · Toolbar ·
  Definitions, quotes and diagrams · Cue cards · Revision and AI · Updates · Advanced. Sections fold
  away (click a heading); a search finds a setting in any of them.
- **Hotkeys in five families**, each command named after its family, none the same, all listed in
  one place.

### Fixed
- **A page's date stays with its title.** The dates of later pages were kept by place (the 2nd title
  the 1st date …): a title taken out moved every date after it onto the wrong page, and its date
  stayed. They are now kept by title in the note's properties, each title with its date:
  ```
  page-dates:
    IVF: 2026-11-19
    Abortion: 2026-11-26
  ```
  A title taken out: its date is taken out of the properties too. Renamed a little: its date kept.
  Moved: its date moves with it. The list of older versions is turned into this the next time the
  note changes.
- **Insert commands from reading view** did nothing (the toolbar's, the hotkeys): the note is now
  switched to editing first.
- **Ask AI:** Gemini's errors said plainly (a wrong key, the free limit, a network that blocks
  Google: use Copy for NotebookLM), and no waiting forever (a minute at most). *Check* next to the
  key tests it.

## [1.37.0] - 2026-11-18

### Changed
- **Alt+U (cue for the selected notes) drafts proper questions.** The statement is turned round:
  "Catholics oppose abortion because life is sacred" → *Why do Catholics oppose abortion?* (was "Why
  catholics oppose abortion?"), "Life begins at birth" → *When does life begin?*, "Abortion is legal
  in the UK up to 24 weeks" → *When is abortion legal in the UK?*, "IVF: fertilisation …" → *What is
  IVF?*, "at birth, when …" → *What happens at birth?*, a term on its own → *What is …?*. Names
  keep their capitals (Catholics, Muslims, Judaism, IVF), other words are written small.
  - Nothing selected: the line the cursor is on.
  - With a Gemini key, Gemini is asked for a better question meanwhile; put in only if you haven't
    changed the drafted one.

### Fixed
- **See-through colours in the PDF.** Obsidian's dark theme blends callouts ("lighten"): printed on
  white paper their tint vanished, and some printers print blended boxes grey. The PDF now has no
  blending; tints are plain see-through fills, printed as they look, the lines showing through.
- **Fuzzy printed writing with the soft ink pen:** its glow went into the PDF as a blurred picture
  behind every line. The writing prints crisp.
- **An embedded diagram looks exactly as one typed on the page**: no embed frame (side bar, indent,
  link icon, scroll box) in any note, in reading view and while editing; the same size and place.
- **Clear diagrams on any paper:** a diagram's arrows and the words on them are in the page's ink
  (they were in Obsidian's theme colour: light grey on light paper in the dark theme).

## [1.36.0] - 2026-11-18

### Changed
- **Every diagram gets a page of its own, embedded where you put it** (`![[… diagram#^diagram]]`,
  in the *Diagrams* folder: *Settings → Embeds*). A diagram inside a callout (the notes column) was
  not drawn well in reading view; embedded, it is, at the column's width, and the writing after it
  starts on the next line. *Note: put this note's diagrams on pages of their own* moves the ones
  already in a note.
- **Diagrams in colour:** each branch of a mind map, flow or tree in one of the pens (a light box,
  the pen's colour round it, dark writing: easy to read on light and dark paper and in the PDF). A
  point written in a pen colour keeps it; a highlighted point is filled with its highlighter; table
  cells keep their pens and highlights. Ask AI is asked to colour its diagrams the same way.
- **Diagrams take less room:** boxes closer together and long labels wrapped sooner, so a diagram
  in the notes column is shrunk less (a tree: half as big again).

### Fixed
- **Words cut off in diagrams** ("Christianit", "life at birt"). Mermaid sizes each box for its own
  font; on lined paper the page's handwriting, size and line height reached inside and the words no
  longer fit. A diagram's words now keep its own font and spacing.
- On dark paper, the words in coloured boxes were light (the page's ink) on light boxes, and a mind
  map's lines were near black. Now dark words, grey lines.
- The writing after an embedded diagram started where the diagram's first label was measured, not
  its top.

### Improved
- The cue cards beside the note keep each card's drawn writing while it is the same, instead of
  drawing every card again as you write.

## [1.35.0] - 2026-11-18

### Added
- **Review cue cards (spaced repetition).** *Note: review cue cards* (**Study** on the toolbar, and
  **Study (N due)** beside the note): one card at a time, *Show the answer*, then *Knew it* /
  *Didn't know* (keys 1 / 2, Space). Known cards come back after 1, 2, 4, 8 … days, the others again
  today. A note, its folder, or all notes; only the cards due, shuffled; quotes with words left out
  to fill in.
- **Diagrams** (Mermaid: text Obsidian draws, not a picture; on lined paper the writing after one
  starts on the next line):
  - *Insert: diagram from the selected list* (Alt+M, ◇): mind map, flow, cycle, tree, timeline or
    comparison table, previewed, put under the list. No AI or internet needed.
  - *Insert: diagram, answer or practice questions from AI* (Alt+I, ✦): from Google's Gemini with a
    free API key (*Settings → Revision and AI*), or copied into NotebookLM / Gemini and the answer
    pasted back. A diagram Obsidian can't draw is sent back to be fixed. Practice questions go in as
    cues (so they become cue cards).
- **Insert: cue for the selected notes** (Alt+U): a question drafted from what you selected, in the
  cue beside it.
- **Insert: summary from the cues and highlights.**
- **Review shows: the highlighted words blanked out** (*Settings → Revision and AI*): click each to
  check.
- **Note: make an index of this folder**: its notes, definitions and quotes on one page, kept up to
  date.
- **Note: cue cards for every note in this folder**, on one page, sharing the sheets.
- **What's new** shows once after an update (*Paper: what's new in Lined Paper Pages* any time).

## [1.34.2] - 2026-11-12

### Fixed
- **Ruled lines missing on printed cue cards.** The lines were drawn as one gradient, which went into
  the PDF as a sampled shading; PDF viewers left some of the thin lines out (which ones depended on
  the viewer and the zoom). Each line is now a solid strip, like the red line, and always prints.
- **Callouts on cue cards have their colour again**: Obsidian's tint behind them, see-through as on the
  page (the lines show through it), their title in their colour, with their icon.
- **An embedded quote or definition on a card printed differently from reading view.** The page's own
  layout (made for lined pages) was being done to the cards' writing in the PDF export: the embed was
  swapped for a page copy, styled as on a page. The cards' writing is now left as it is.

## [1.34.1] - 2026-11-12

### Fixed
- **Update now gave a 404** when a version was pushed to GitHub without its tag (`git push` without
  `--tags`): the updater found the new version on the main branch, then downloaded its files from the
  tag, which wasn't there. It now takes them from the main branch in that case, only if main is that
  same version (its manifest says so), all three files from the same place.

## [1.34.0] - 2026-11-12

### Added
- **Cue cards for definitions and quotes, made by themselves.**
  - A note's cue cards also have a card for each definition and quote the note uses.
  - A *Definitions and quotes cue cards* page with all of them is kept up to date as you make or
    change them. *Note: cue cards for all definitions and quotes* makes it any time.
  - A definition's card: the word on the front, what it means on the back. A quote's card: who said
    it on the front, the quote on the back, or the other way round (*Settings → Cue cards → A quote's
    card*). The latest revised version, or the one a note embeds.
  - The cards beside the note show them too.
- **Cue card pages only for printing** (*Settings → Cue cards → Cue card pages*): no cue card files are
  kept. Making the cards opens a page to print; closing its tab removes it.
- **Enter in the card editor** starts a new line: a list goes on with its next point, Enter on an
  empty point ends it, Shift+Enter is just a new line. Every line shows as a line of its own on the
  card (also with Obsidian's *Strict line breaks* on).

### Fixed
- **The PDF shows the cue cards as reading view does.** Each card's writing was put in the middle
  of its card by a distance measured on screen, which was wrong at the size the PDF prints (the
  writing sat lower, off the lines); and the PDF export draws the page off screen, where the cards
  could not be measured at all. The cards are now measured before they are placed, and every size is
  in rows of the card, the same on screen and on paper.
- With the export's page margins on, each sheet is made a little smaller (the same shape) so it
  still fits one page, instead of running onto a second.
- A lined-paper note with cue cards in it is not cut into lined pages through the cards.

## [1.33.0] - 2026-11-12

### Changed
- **Cue cards look like the page.** The writing on a card has your page's look: your bullets (dot,
  dash, arrow, hook …, and those typed with * or +), pens, highlighters (blue, pink …), marks,
  arrows and links, in their colours for white paper, also in a dark note. An embedded quote or
  definition (`![[Page#^quote]]`) shows its source and its words with a bar down the left. Every
  line, the embed's too, sits on a ruled line.
- **The card editor is written in as in Live Preview.** The question and answer are Obsidian's own
  editor, on white ruled paper in your handwriting: highlights, pens, bold, bullets and embeds show
  as you write, the markdown under the cursor. (On an Obsidian where that editor can't be made, a
  text box, with everything else the same.)

### Added
- **A format bar in the card editor:** bold, bullet, arrow, the five pens, the five highlighters and
  the marks (circle, box, underline, wavy, cross out), each with a remove. Their hotkeys work in the
  editor too, and Ctrl/Cmd+B for bold.
- **Double-click a card** (on the page or beside the note) to change it: the editor opens at that
  card.

## [1.32.0] - 2026-11-12

### Changed
- **The card editor shows one card at a time.** Flip through with ‹ › (or Page Up / Page Down), or
  pick a card from the list. Under the card, its front and back as they will look. Add a card after
  this one, move it earlier or later, take it out; the page's options are folded away. Save with
  Ctrl/Cmd + Enter.
- **Cards beside the note** show one at a time (‹ 3 / 12 ›), and the card you are writing in.
- **The top of each card is the heading the cue is under** (the `# Title` before it), a little above
  the red line. The note's name only when there is no heading.

### Fixed
- **The writing sits on the lines.** It was placed by the wrong row height (10% short on a standard
  card), so on most cards it floated between two lines.
- **Hidden comments** (`%% … %%`, `<!-- … -->`) in a cue or its notes are left out of the cards. A
  cue with a comment after its question mark (`What is IVF? %% [slide](…) %%`) is a card again.
- A note with no question cues shows nothing beside it (no message), and an empty card block shows
  nothing.

## [1.31.0] - 2026-11-12

### Changed
- **Cue cards look like ruled index cards.** White, a red line under the top row (the note's name
  and the card's number), blue lines, the writing on the lines and in the middle of the card. The
  same on screen, while editing and in the PDF. *Settings → Cue cards → Ruled cards* (off: blank).
- **Highlights on cue cards** look like the highlighter in your notes, in its light colours (a card
  is white, also in dark mode), and print as solid colour. Pens, bold and lists show too.
- The cards are now a ` ```cuecards ` block (`Q:` / `A:` lines), easy to change as text. Pages made
  by 1.29 / 1.30 still show; make them again to edit them.

### Added
- **Edit cards:** a button on the cards and *Note: edit cue cards*. Change, add, take out and move
  cards, and set the page's title, card size, answers and text size.
- **The cards while you edit:** the block shows as cards in Live Preview too.
- **Cue cards beside the note:** *Note: show cue cards beside the note* (or **▤** on the toolbar) opens
  a side panel with the cards of the note you are in, updated as you write.

## [1.30.0] - 2026-11-12

### Added
- **Updates without BRAT, also on a network that blocks it.**
  - When Obsidian starts, Lined Paper Pages looks for a new version on GitHub and offers it
    (**Update now**). *Paper: update Lined Paper Pages* looks any time.
  - It tries several mirrors of GitHub in turn: raw.githubusercontent.com, jsDelivr, Statically,
    Githack. On a school or work network one of them usually gets through where BRAT does not.
  - It downloads the new files into the plugin's folder, checks them, and reloads the plugin.
    Nothing is written unless all three files came through.
  - *Settings → Updates*: look when Obsidian starts (on), install without asking (off).

## [1.29.0] - 2026-11-12

### Added
- **Printable cue cards.** *Note: make cue cards* (or **Cards** on the toolbar) makes a cue card
  page from a Cornell note.
  - Every cue that ends with a question mark becomes a card: the question on the front, its notes
    on the back. Any other cue is left out.
  - **Sheets** shows the A4 pages as they print. Cards are all one size, with the text centred
    (and made smaller on a card where it would not fit) and dashed cut lines.
  - **Cut out** shows each card on its own; click one to turn it over.
  - Print with *Export to PDF* (A4, margin none), double-sided, flipping on the long edge: each
    answer lands right behind its question.
  - *Settings → Cue cards*:
    - card size: 18, 8, 6 or 4 a page;
    - answers: on the back, beside the question to fold, or on pages of their own;
    - text size, cut lines, handwriting or a plain font, the note's name on each card, the folder.
- **Settings → Toolbar and buttons:** which toolbar groups show (Insert, Pens, Highlighters, Marks,
  Review and Cards), where it sits (any corner), faded or always shown, and the "Add a revised …"
  button on or off.

## [1.28.0] - 2026-11-11

### Added
- **Review mode: flashcards from your cues.** On a Cornell note, *Review* (the toolbar button, or
  *Note: review*) covers every notes column in reading view and leaves the cues.
  - Answer each cue from memory, then click its notes to check; click again to cover them.
  - Nothing on the page moves, and the PDF is never covered.
- **A toolbar on lined-paper notes:** a small bar at the top right that fades until you point at
  it, with buttons for:
  - **Insert:** cue + notes, question, summary, title, divider, page break, definition, quote,
    arrow;
  - **Pen:** the five pens, and remove;
  - **Highlight:** the five highlighters, and remove;
  - **Mark:** circle, box, underline, wavy, cross out, and remove;
  - **Review**.

  The buttons do the same as the hotkeys, shown when you point at a button, and keep the cursor
  and selection in the note. In reading view only Review shows. *Settings → Toolbar* switches it
  off.

## [1.27.1] - 2026-11-11

### Changed
- **Insert: definition** is Alt + F (embedded) and Alt + Shift + F (linked), instead of
  Ctrl/Cmd + F and Ctrl/Cmd + Shift + F, which were also Obsidian's Search keys.

## [1.27.0] - 2026-11-11

### Added
- **Aliases for small changes of letters, made automatically:**
  - other capitals (hello, Hello, Hello World);
  - the plural or singular (abortion, abortions; analysis, analyses);
  - British and American spellings (fertilisation, fertilization; colour, color; centre, center;
    foetus, fetus; haemorrhage, hemorrhage);
  - a hyphen or a space (test-tube baby, test tube baby).

  A quote's source and an abbreviation only get their capitals.
- **Definitions:** the title is written small (an abbreviation like IVF stays as it is), and the
  definition ends with a full stop (added if it has none). A quote is kept exactly as written.

### Changed
- **Fewer properties:** `format`, `date`, `aliases`, and a quote's `link`. A quote's `source`
  property is gone; the source is its title.

### Fixed
- **The "Add a revised definition / quote" button is back.** It looked for the callout before
  Obsidian had made it from `> [!info]`, so it never showed. It now goes by the note's text and
  looks again as the page fills in.

## [1.26.1] - 2026-11-11

### Changed
- **Definition and quote pages:**
  - no `from` property;
  - plain notes, not lined paper.
- **Aliases:** a definition's or quote's page gets every other way it may be written as aliases,
  so links, search and autocomplete find it however you write it:
  - its name in other capitals;
  - its abbreviations, from the new *Abbreviations or other names* field, or in brackets after the
    name (*In vitro fertilisation (IVF)* gets IVF, and the title is *In vitro fertilisation*).
- **Insert: definition:** Ctrl/Cmd + F makes the page and embeds it; Ctrl/Cmd + Shift + F makes it
  and puts just a link to it. (These are also Obsidian's Search keys: take them off Search in
  Settings → Hotkeys if it opens instead.) *Insert: quote, linked here* added, with no hotkey.

### Fixed
- **A new definition's or quote's embed no longer shows the whole note with its properties at
  first.**
  - The embed is put in once Obsidian has read the new note's block.
  - An embed of one block never shows its note's properties.

## [1.26.0] - 2026-11-11

### Added
- **Definitions and quotes on pages of their own, embedded where you use them.** No Templater
  needed.
  - **Insert: definition** (Alt + F) asks for the word and its definition. It makes its page
    (`> [!info] Word` / `^def`) and embeds it at your cursor (`![[Word#^def]]`), on a `>>` notes
    line too.
  - **Insert: quote** (Alt + O) asks for the author or source, a link (optional) and the quote.
    The quote's title is its source, as a link to it when given (`> [!quote] [Source](https://…)` /
    `^quote`).
  - Each page has its format in its properties (`format: def` / `quote`), the date, and `from`, a
    link to the note it was made from. A quote also has `source` and `link`.
- **Revised versions.**
  - A definition's or quote's page has an **Add a revised definition / quote** button under its
    last version (also *Insert: revised version*, Alt + R). It adds a new version with the same
    title (no "revised" in it) and the next block id, `^revised`, `^revised-2` …, and copies its
    embed.
  - The button takes no room, and never shows in an embed or the PDF.
- **Folders:** *Settings → Embeds → Folder for definitions / Folder for quotes* (default:
  Definitions and Quotes, made when needed).
- **Formats:** a note's `format` property (def, quote, img …) gives its page the class
  `lp-format-…`, for a look of its own.

## [1.25.0] - 2026-11-11

### Added
- **Hotkeys, by family.** The commands come with hotkeys. **Mod** is Ctrl, or Cmd on a Mac.

  | Family | Keys |
  | --- | --- |
  | Insert | Alt + letter |
  | Pen | Mod + Alt + letter |
  | Highlight | Alt + Shift + letter |
  | Mark | Mod + Alt + Shift + letter |

  - No two are the same, and none is one of Obsidian's own.
  - A hotkey you set yourself wins.
  - The full list is in the README.

### Changed
- **Command names say their family:** *Insert: summary*, *Pen: red*, *Highlight: pink*, *Mark:
  circle*, *Paper: make this note Cornell notes*, *Note: set the date*. The command IDs are
  unchanged, so hotkeys you have already set keep working.

## [1.24.1] - 2026-11-08

### Fixed
- **No more empty lines round an embedded table.** Obsidian's HTML has line breaks between its
  blocks: inside a table (before the header row, between it and the rows, after them) and round
  an embed in the notes. Obsidian keeps line breaks as new lines inside callouts (that is how Enter
  writes a new line in the notes), so each of those became an empty ruled line:
  - one above the table's header row,
  - one between the header and the rows,
  - one under the table.

  Those line breaks between blocks are now taken out. The table's header is level with the cue,
  its rows follow straight after, and the next group follows right after it. A line break in your
  writing still makes a new line. Found from a layout report.

## [1.24.0] - 2026-11-08

### Added
- **A line under a table's header row: your choice.** New setting *A line under a table's header
  row*: leave an empty ruled line between a table's header row and its other rows, or not (the
  default). An empty row typed straight under the header, as a gap, is left out either way, so the
  setting decides.

### Fixed
- **Embedded tables line up with the notes and take no extra line.**
  - The table's first line is on the notes' first line, level with the cue.
  - Each row is exactly as many whole lines as its writing takes. A theme's line between rows,
    padding or spacing between rows no longer makes the rows creep off the ruled lines, and never
    adds a line.
  - The table's frame (borders, spacing under it) takes no line of its own: the writing after the
    table starts on the very next ruled line, with no extra blank line.
  - The same for typed tables. The table keeps its look.

## [1.23.3] - 2026-11-08

### Changed
- **Embeds and tables are left as they are inside; the lines round them are put right.**
  - Every embedded block (`![[Note#^id]]`: a table, a paragraph, a list …) is treated the same.
    It starts on its line, and the writing after it starts on the next ruled line after it.
  - So does the writing after a typed table.
  - Their inside keeps its own look and spacing; 1.23.2's changes to tables (borders and spacing
    taken off, rows made whole lines) are undone.
  - The next line is found from the page's own ruled lines, so a theme's spacing round a table or
    inside an embed cannot push the rest of the page off the lines.

## [1.23.2] - 2026-11-08

### Fixed
- **Tables are on the lines, and so is everything under them.** A table's rows (typed or embedded
  with `![[Note#^table]]`) could drift off the ruled lines, and the writing under the table landed
  between them. A theme's table borders, cell padding, the heavier line under the header and the
  spacing round a table each added a part of a line.
  - Those are taken off.
  - The plugin measures every row and makes it exactly one line, or as many whole lines as its
    writing takes.
  - The writing under an embedded block starts on the next line after its last one.
- The layout report lists the note's tables: each row's height in lines and what the cells add.

## [1.23.1] - 2026-11-08

### Fixed
- **Bullets in Obsidian.** Every point shows one bullet, the one chosen for the character it was
  typed with (`-`, `*`, `+`).
  - Obsidian draws each bullet itself (an element in the list item), so with ↳ or → a point showed
    two bullets: Obsidian's, now restyled to a ↳ or → character, and the drawn one.
  - A point's choice also leaked onto the bullets of the points under it.
  - Now Obsidian's bullet is restyled for dot, dash, circle and star (sub-points too), and hidden
    (its room kept) where the plugin draws ↳ or →.
  - A point's choice applies only to its own bullet.

## [1.23.0] - 2026-11-08

### Added
- **A different bullet for each kind of point, by the character you type.** Markdown lists can start
  with `-`, `*` or `+`, and each now has its own bullet, so one note can mix them:

  ```
  - a point
    + a point that follows from the line above (↳)
    * a point that leads on (→)
  ```

  - New settings in *Pen and paper*: *Bullets typed with \** and *Bullets typed with +*, each with
    dot, dash, arrow, ↳, small circle, star, or the same as *Bullets*.
  - *Bullets* is for points typed with `-`.
  - Shown in reading view, the PDF and while editing. A `*` or `+` choice wins over *Sub-point
    bullets*.

### Changed
- **The arrow bullet (→) is drawn with lines**, like ↳, in the bullet colour, instead of a small
  character from the font.

## [1.22.0] - 2026-11-08

### Added
- **↳ arrow bullets.** A list bullet shaped like ↳: a line coming down from just under the line
  above, turning to point at the writing.
  - *Bullets* has a new choice, *↳ Arrow from the line above*.
  - The new *Sub-point bullets* setting gives indented points their own bullet: ↳, arrow, dash, dot
    or small circle, or the same as *Bullets*. So top-level points can keep their dots while
    sub-points get ↳.
  - Drawn with lines (crisp in the PDF), in the bullet colour. No word moves.
- **Coloured arrows.**
  - An arrow written in a pen colour is drawn in that colour, even when *Arrow colour* is set.
  - With the cursor on an arrow and nothing selected, the *Pen: …* colour commands colour that
    arrow.
  - While editing, an arrow in a pen colour is drawn in that colour too.

## [1.21.0] - 2026-11-06

### Added
- **Arrows.** Type an arrow in a note and it is drawn, in reading view, the PDF and while editing.
  While editing, the typed text shows again when the cursor is on it. Code is left alone.

  | Type | Arrow |
  | --- | --- |
  | `->` `<-` `<->` | single (right, left, both ways) |
  | `=>` `<=>` | double |
  | `-->` `<--` | long |
  | `~>` | wavy |

  - *Settings → Pen and paper → Arrows*: hand-drawn (the default), straight, bold with filled heads,
    or as typed.
  - *Arrow colour*: by default the arrow takes the colour of the writing round it.
  - New commands: *Insert arrow*, *Insert double arrow*, *Insert wavy arrow*.
  - The note keeps what you typed, so `->` copies as `->`.

### Changed
- **The highlighter on dark paper** is now a vivid see-through stroke with the light writing on it
  and the same slanted ends as on light paper. Before, it was a solid box with dark text, which
  looked like a label and hid a full stop next to it. In the PDF it prints as the same colour,
  solid.

## [1.20.2] - 2026-11-06

### Fixed
- **The release (and the tests) run on GitHub again.** GitHub's `ubuntu-latest` became Ubuntu 26.04,
  where the test browser (Playwright 1.56) cannot be installed, so the 1.20.1 release was never
  published. The workflows now run on Ubuntu 24.04. The plugin itself is the same as 1.20.1.

## [1.20.1] - 2026-11-05

### Fixed
- **Smudged highlights in the PDF.** Highlights came out grey or brownish in some PDF viewers: a
  see-through colour gradient is saved in a PDF with a transparency mask, which those viewers draw
  darker. The PDF now prints each highlight as one solid colour (the stroke's colour as it looks on
  the paper, with square ends), with no transparency at all. Reading view is unchanged.
- **A highlight inside another** (`==<mark class="hl-blue">…</mark>==`, as older versions of the
  commands wrote it) shows only the inner colour instead of a murky mix of the two.
  - The highlighter commands and *Remove highlight* now take off both layers.
  - They also recognise `==…==` around text that contains an `=`.

## [1.20.0] - 2026-11-04

### Added
- **Change or remove a colour, highlight or mark easily.**
  - A pen colour, highlighter or pen mark now takes the place of the one already there instead of
    going inside it. Recolour part of a coloured phrase and the rest keeps its colour.
  - Without a selection, the command changes the whole run the cursor is in.
  - New commands: *Remove pen colour*, *Remove highlight*, *Remove pen marks* and *Remove all
    colours, highlights and marks*, for the selection or the run the cursor is in.

### Fixed
- **Embedded quotes start on the notes' first line.** An embedded callout (`![[Note#^quote]]`)
  first in the notes (or a cue, a full-width block, ...) starts on that column's first line, like
  the same callout typed there, in reading view and the PDF. Before, something Obsidian put above
  it could push it a line down.

- **Highlighted links:** a `[[link]]` that is highlighted is written in the colour of the writing
  round it, not the link colour. The highlight already marks it, and the link still works (while
  editing too).

### Changed
- **The highlighter is one even colour.** No streaks or darker ends, and it runs a little past the
  first and last letter, like a real highlighter. The ends are still cut on the slant (square on
  dark paper).

## [1.19.1] - 2026-11-04

### Fixed
- **No more grey highlights.** The highlighter came out grey or murky on some pages (light paper
  in Obsidian's dark theme, some themes), because it was blended with what was behind it. It is
  never blended now, so it looks the same on every page, in reading view and in the PDF.

- **The box and circle pen marks show in reading view and the PDF.** They were drawn as an extra
  layer positioned round the words, which did not always show. They are now a line round the words
  themselves, which takes no room, so the words stay exactly where they were.

### Changed
- **The highlighter looks like a real felt-tip.**
  - On light paper: a see-through lemon stroke over the body of the letters (not the whole row),
    chisel-tip slanted ends a little darker where the pen lands and lifts, and faint streaks.
  - On dark paper: a solid bright stroke with dark text and square ends.
  - The same for every highlighter colour.

## [1.19.0] - 2026-11-04

### Added
- **Highlighters of several colours in one note.** The *Highlighter: yellow / green / pink / blue /
  orange* commands write `<mark class="hl-pink">text</mark>`, which shows while editing, in reading
  view and in the PDF. `==text==` stays the colour picked in the settings.

### Fixed
- **Highlight edges:** a highlight covers the words and the spaces between them, but no longer
  runs into the space before or after it, so that space stays clear up to the next word.
- **Selected spaces:** the pen and highlighter commands leave a space selected at either end
  outside the mark.

## [1.18.1] - 2026-11-04

### Fixed
- The PDF export has the dates: the note's date on page 1 and each later page's date (its own from
  `page-dates`, or the note's) in its title bar.
  - Before, they were only added a moment after the export was made, which could be too late.
  - Now each part of the export gets its date as Obsidian renders it, from the note's properties
    and its source.

## [1.18.0] - 2026-11-02

### Added
- **Dates on every new page.** Each page that starts with a `# Title` shows a date in its title
  bar corner, in reading view and the PDF:
  - Its own date comes from the `page-dates` list property: the first item for the 2nd title, the
    second for the 3rd, and so on.
  - A page without its own date shows the note's date.
  - Clicking a page's date sets that page's own date.
  - *Insert title* and *Insert Cornell page* on a later page put today in the list, at that page's
    place, so the pages after it keep their dates.

## [1.17.1] - 2026-11-02

### Added
- The date stays easy to change. In reading view, click the date in the title bar and pick a new
  one; it is saved to the note's date property (Enter or click away to save, Esc to cancel). The
  *Set this note's date* command does the same from anywhere, also for a note that has no date
  yet. While editing, the date is the note's ordinary date property.

## [1.17.0] - 2026-11-02

### Added
- **Light or dark paper, whatever Obsidian's theme:**
  - for every note: *Settings → Light or dark paper* (follow Obsidian, always light, always dark),
    the *Switch the paper between light and dark* command, or the ☀/☾ button in the left ribbon;
  - for one note: the *Switch this note's paper* command, or `cssclasses: dark-paper` /
    `light-paper`.

  Obsidian's own colours on the page (callouts, tables, properties) follow the paper, and the PDF
  export uses it too.

### Changed
- **The date is no longer written into the title.** The title bar's corner shows the note's `date`
  property (`date: 2026-10-26` shows as "26 Oct 2026"; `Date` or `created` work too), in reading
  view and the PDF.
  - *Insert title* and *Insert Cornell page* write just `# Title` and set the date property to
    today if the note has none.
  - Titles that still have `<span class="paper-date">` keep working.

## [1.16.1] - 2026-11-02

### Fixed
- Every embedded block (`![[Note#^id]]`) starts on its own line in reading view and the PDF: its
  first line goes straight under whatever is written above it (or on the column's first line), so
  the `![[]]` line takes no room. The plugin now measures from the writing above the embed instead
  of only inside the embed. That also catches an empty line outside it, from a line break, an
  invisible character, an empty element or an empty paragraph Obsidian puts before it.

### Changed
- The layout report (Copy layout report) lists the note's embeds: where each one is, how far it
  was pulled up, and the shape of its line (tags only, none of your text).

## [1.16.0] - 2026-11-02

### Added
- **Pen and paper** settings, for notes that feel written by hand:
  - **Pen:** blue ballpoint, black gel pen, blue-black fountain pen or pencil (lighter versions on
    dark paper).
  - **Pen thickness**, **ink that soaks into the paper** (soft letter edges) and **uneven
    handwriting** (each line sits a touch differently). None of these moves anything to another
    line.
  - **Paper:** ivory, cream, a yellow legal pad or recycled grey.
  - **Sub-headings:** the underline can be wavy, two lines, dashed or none, and the headings can be
    written in the heading pen.
  - **Bullets:** dash, arrow, small circle or star, in a colour of your choice.
  - **Checkboxes:** hand-drawn, ticked in green (on by default).
  - **Crossed-out text:** scribbled out, two lines or a red line.
  - **Highlighter:** yellow, green, pink, blue or orange.
- **Pen marks:** circle, box, underline, wavy underline and scribble out
  (`<span class="pen-circle">…</span>` and so on). They are drawn over the writing in a marking pen
  colour you choose, take no room, and show while editing, in reading view and in the PDF. Each has
  a command, as do *Pen: cross out* (`~~`) and *Insert checkbox (task)*.

### Fixed
- A table written with an empty header row (`| | |` over `|---|---|`, the way to write a table
  without a header) no longer leaves an empty line above its first row. This also fixes an embedded
  table (`![[Note#^table]]`) starting a line low in the notes.

## [1.15.4] - 2026-11-01

### Fixed
- Reading view with the browser's own pages (newer Obsidian): the summary of a part (before a new
  `# Title` or `[!nextpage]`) sits on the bottom lines of the page that part ends on, above the next
  page's title, as in the PDF. It is placed from where the part's notes really are, not from CSS
  anchors, which put it in the footer, under the next title, in some Chromium versions.

### Changed
- Faster reading view: the summaries are all measured first and then all placed (one layout of the
  note instead of one per summary).
- The layout report (Copy layout report) shows how many layouts the note has had and how long the
  last one took.

## [1.15.3] - 2026-11-01

### Fixed
- In reading view and the PDF, the `![[Note#^id]]` line takes no room of its own: text written on the
  line right after an embed (in the same paragraph) came a line too low, under an empty line left by
  the line break after the embed. That break is left out now.

## [1.15.2] - 2026-11-01

### Fixed
- An embedded table (or any embedded block, `![[Note#^id]]`) starts on the embed's own line: nothing
  of Obsidian's inside the embed above it (spacing above the table, an element where the hidden
  embed title was) pushes it a line down. Anything left there is measured and the embed pulled up
  by it. Reading view and the PDF (the spacing in editing view too).

## [1.15.1] - 2026-11-01

### Fixed
- In editing view an embedded block (`>> ![[Note#^id]]` of a paragraph, a list, ...) on a quote line
  started one line lower, under the `>>`; it starts on its own line now, as an embedded callout does.
- A `[!summary]` written inside the notes (`>> > [!summary]`) is laid out like one written after
  them: on the bottom lines of its part's page (before, it stayed among the notes, or pushed itself
  into the footer).
- The check for old copies of the plugin's styles also finds snippets that only style `.cornell` or
  the cue / notes callouts.

### Changed
- *Copy layout report* also tells which snippets are old copies, and, for each summary, where the
  content above it ends and the shape of its block (no text).

## [1.15.0] - 2026-11-01

### Changed
- Reading view is laid out much faster: a long note (28 pages) in about 0.2 s instead of 4 s with the
  browser's own pages, 3 s instead of 7 s with the plugin's. Measuring the note's sizes made the
  browser lay the whole note out again for every value; now they are read without a new layout,
  and titles and questions are measured all together. A note that was just opened or changed is
  laid out on the next frame instead of after a pause.
- Folding headings is for editing view: the fold arrow shows in the margin gap left of a heading
  line there. Reading view has no fold arrows any more (a part folded while editing stays folded
  there).

## [1.14.3] - 2026-11-01

### Fixed
- Older copies of the plugin's styles kept as CSS snippets under other names (e.g. "cornell",
  "lined-paper-print-a4") are switched off too, not only the ones called "lined-paper" and
  "cornell-notes": any switched-on snippet whose CSS is for lined paper. They load after the plugin's
  styles and overrode them (pages not laid out, a new page's title on top of the summary before it,
  an empty row under the question). Their files are kept.
- *Copy layout report* reports the note on screen (not a hidden one).

## [1.14.2] - 2026-11-01

### Fixed
- **Bold** text is bold in the PDF too: the handwriting font has no bold of its own, and the PDF
  export could leave out the way it is drawn on screen; in the PDF it is now a thin outline round the
  letters (it takes no room, so every line still breaks as on screen).

### Added
- Command *Copy layout report*: copies how the open note is laid out (pages, titles, summaries, the
  plugin version and settings) to paste into a message when the pages look wrong. Nothing is changed.

## [1.14.1] - 2026-11-01

### Changed
- Cues start on the same line as their notes again (1.14.0 moved a short cue down to the middle of
  its notes); their text stays centred in the cue column.

### Added
- Folding headings in reading view: the fold arrow shows in the margin gap left of a heading (and
  of the title) when you point at it. Folding takes that part away and the pages are laid out again
  for what is left; unfolding brings it back.

### Fixed
- Folding a heading (e.g. with "Toggle fold") did not work on lined paper: the plugin, which keeps
  every part of a long note on the page, put the folded part straight back, which could leave the
  page laid out wrongly (a summary cut off by the next page's title).

## [1.14.0] - 2026-11-01

### Changed
- Cue text is centred in the cue column (and, in this version only, a short cue was moved down to
  the middle of its notes).

## [1.13.4] - 2026-10-29

### Fixed
- Switching to reading view (or opening a note) showed the note half laid out for a moment: the
  titles of later pages piled up in the first page's title bar, their questions stacked under it.
  Until a changed note is laid out again, only the paper shows now (at most 1.5 s), then the
  finished pages.

## [1.13.3] - 2026-10-29

### Fixed
- Reading view could lay a long note out wrongly when it was opened partway down (a `# Title` not at
  the top of its page, everything after it shifted): as Obsidian built the note a piece at a time,
  the rest of a group continued on the next page could end up after other blocks. It is now put
  straight back after the block it continues (and keeping your place while scrolling no longer
  follows such a block when Obsidian moves it).

### Changed
- An embed of any one block (`![[Note#^block-id]]`: a paragraph, a list, ...) has no embed frame,
  like an embedded callout: no side bar, no title, no link icon, no padding; its text is written on
  the ruled lines like your own. Reading view, editing view and the PDF.

## [1.13.2] - 2026-10-27

### Fixed
- Each part of a note (up to a new `# Title` or a `[!nextpage]`) is a page of its own: its summary
  goes on the bottom lines of that part's last page also when it is written straight under the
  part's last group (`>> [!summary]` inside the group's quote) or with other blocks between it and
  the next title. Before, such a summary went to the end of the note, on top of the last one.

## [1.13.1] - 2026-10-27

### Fixed
- Reading view jumped back to the top while scrolling a note with more than one `# Title`. To start a
  new page at a title, 1.13.0 put an invisible page break between Obsidian's own blocks, which made
  Obsidian lose its place. Now the title's own block is only marked (a class), and the page breaks
  there as before.

## [1.13.0] - 2026-10-27

### Added
- Every `# Title` after the note's own title starts a new page by itself, as if `[!nextpage]` were
  written above it: it is that page's title, and a summary just before it stays with the part above
  it. Setting: *Start a new page at every # title* (on).

## [1.12.1] - 2026-10-27

### Added
- A `[!summary]` written just before `[!nextpage]` stays with the part of the note above it: on the
  bottom lines of that part's last page (shrinking, or taking a page of its own, like the summary at
  the end), with the next part starting on the page after it. Before, it was moved to the end of
  the note, on top of the last summary. Reading view and the PDF.

## [1.12.0] - 2026-10-27

### Added
- A `# Title` straight under `[!nextpage]` is the title of the new page: in its title bar, like the
  note's title on page 1, with the page carrying on under it the same way (a `[!question]` or a
  `[!wide]` under it too). Reading view and the PDF.

### Changed
- The highlighter (`==text==`) looks like a real highlighter: a see-through yellow stroke across the
  middle of the words, slightly slanted, darker at its ends; on dark paper a solid yellow stroke
  with dark text.
- In dark theme the Word / Office colours often used in notes (`#4f81bd`, `#c0504d`, `#9bbb59`,
  `#8064a2`, `#4bacc6`, `#f79646`) are a little lighter, like the pens, so they stay easy to read.

## [1.11.0] - 2026-10-27

### Added
- Pen colours: *Pen: blue / red / green / purple / orange* and *Pen: highlighter* (`==text==`),
  like pens on paper: clear to read and to print on white paper, a little lighter in dark theme.
  See *Pen colours* in docs/writing-notes.md.

### Changed
- An empty `>>` line in the cues or notes (between two paragraphs, or after a list) is an empty
  ruled line on the page.
- The *Colour text …* commands are now the *Pen* commands (same hotkeys), with the pen colours.

### Fixed
- The red line under the `[!question]` replaced the ruled line there: in the margin, left of the red
  margin line, that ruled line was missing. The red line is now drawn on top of it.

## [1.10.2] - 2026-10-27

### Changed
- The red line under the `[!question]` is back (1.10.1 had made it an ordinary ruled line).
- The question block is always exactly three rows: the "Question" label, the question, then the
  Cues | Notes row, so the cues and notes start on the line right below the question. The
  *Essential question lines* setting is gone: a value of 2 saved by an earlier version (in the
  plugin or in Style Settings) left an empty row under the question.

## [1.10.1] - 2026-10-26

### Changed
- The line under the `[!question]` is an ordinary ruled line, like every other writing line (it was
  a red rule): the question is written on it like any other line.
- *Insert title with today's date* and *Insert Cornell page* write the date like `26 Oct 2026`.

## [1.10.0] - 2026-10-26

### Added
- A *Keyboard shortcuts* list in the README.
- Every page block works in a quote of its own (`>> [!divider]`, `>> [!nextpage]`, `>> [!wide]`,
  `>> [!question]`, `>> [!summary]`), like the cue / notes groups.

### Changed
- `[!question]`: the "Question" label is back on a row of its own, the question one line under it.
- The insert commands write every block as `>> [!…]`.

### Fixed
- In editing view a `[!divider]` took no ruled row, so everything after it moved up a line: it keeps
  its row now.
- `>> [!nextpage]` didn't start a new page, and `>> [!divider]` could lose its red line.

## [1.9.9] - 2026-10-26

### Fixed
- An empty row under the `[!question]`: a `cornell-notes` snippet left on from an earlier install
  set the question to its old 2 lines. The question ignores that now, and the plugin switches the
  old `lined-paper` / `cornell-notes` snippets off when it loads (their newer styles are in the
  plugin; the snippet files are kept).

### Added
- Command *Insert title with today's date*: `# Note name <span class="paper-date">26 Oct 2026</span>`
  (the date sits in the title bar's corner). *Insert Cornell page* writes its title the same way.

### Changed
- The plugin writes its version in the developer console when it loads.
- A date written in the title (`<span class="paper-date">`) no longer counts towards the title's
  length when the plugin fits the title on its line.

## [1.9.8] - 2026-10-26

### Added
- Commands (give them hotkeys in Settings → Hotkeys): *Make this note lined paper / Cornell notes /
  a plain note again* (sets `cssclasses`, keeping other classes), *Insert Cornell page*, *Insert cue
  + notes*, *Insert essential question*, *Insert summary*, *Insert full-width lines*, *Insert divider
  line*, *Insert page break*, and *Colour text blue / red / green / orange / purple*.

### Changed
- `[!question]` is one row: the "Question" label and the question on the same ruled line.

### Fixed
- A cue + notes group starting on the last row of a page could leave its cue there and move its
  notes to the next page in reading view, while the PDF moved the whole group: now both move it.

## [1.9.7] - 2026-10-26

### Changed
- The note title sits ON the title bar's double line, like handwriting, whatever the font: the
  plugin measures where the letters sit. The tails of g, y and p hang below the line, in reading
  view and the PDF.
- The `[!question]` text is always one line: a long question is made smaller to fit instead of
  wrapping.
- External links in the PDF are written in the colour of the text around them, without the
  coloured ↗ icon.

## [1.9.6] - 2026-10-26

### Changed
- The note title stays on one line, low in the title bar, as before: it may run under the date (which
  sits in the bar's top corner) up to the right margin, and a title a little too long for that is
  made smaller instead of going on two lines. Only a very long title goes on two lines.

## [1.9.5] - 2026-10-26

### Changed
- The writing reaches further right: the right margin is the red margin line's distance from the
  left edge, mirrored, so double-sided pages can be hole-punched on either side (new setting:
  *Page margin (right)*; *Page margin* is now *Page margin (left)*).
- `[!question]` text: each line is centred in the height of its own row, starting on the first
  row. The *Centre the question in its lines* setting from 1.9.4 is gone.

## [1.9.4] - 2026-10-26

### Added
- Settings for the `[!question]` text: *Centre the question across the page* (off by default) and
  *Centre the question in its lines* (on by default).

### Changed
- `[!question]` text starts on the left by default, centred in the height only.
- *Centre the question and full-width lines* is now *Centre full-width lines*, for `[!wide]` only.

## [1.9.3] - 2026-10-26

### Changed
- The text of `[!question]` is centred in the height as well: in the middle of its rows, between
  the "Question" label and the red line.

### Fixed
- The note title looks as it did in 1.9.1 again (same size, place and room in the title bar,
  with or without a date).

## [1.9.2] - 2026-10-26

### Changed
- The text of `[!question]` and `[!wide]` is centred on the page (setting: *Centre the question
  and full-width lines*).
- `[!question]` keeps 1 line by default (was 2).
- A note without a date gives its title the room the date would take.

### Fixed
- A title that fits on one line could still be put on two lines: it is now measured against the
  real title bar in reading view, and again once the handwriting fonts have loaded.

## [1.9.1] - 2026-10-26

### Fixed
- The Cues | Notes labels and the shadow of a new page appeared late (after a layout, or only once
  scrolling stopped). They now follow the note's height at once, in the same frame as the page,
  and a layout never takes them away and puts them back.
- A blank line followed every callout inside the cues or notes. The next line now starts right
  under it; the blank line between two notes stays.

## [1.9.0] - 2026-10-26

### Changed
- **One install.** The plugin's stylesheet now includes everything the two CSS snippets did, so
  installing the plugin is all it takes (from Obsidian's community plugins, with BRAT, or by hand).
  The snippets are still published for using the look without the plugin.
- `styles.css` is built from `src/plugin.css` and the snippets with `npm run build`.
- Author: JesseZ-kds.

### Added
- A one-time reminder to switch off the old snippets when they are still on next to the plugin.

## [1.8.1] - 2026-10-26

### Fixed
- A callout that landed on a page break was split between two pages (its title or last line
  hidden behind the page edge) in reading view with CSS pagination. A callout, table, code block
  or picture now always moves to the next page whole, as in the PDF.
- Long callout titles were cut off with "…": they now continue on the next line, and the callout
  grows by whole lines.
- A note title too long for the title bar was cut off with "…": it now goes on two lines inside
  the bar, a little smaller, in reading view and the PDF.

## [1.8.0] - 2026-10-25

### Added
- Repository layout: snippets in `snippets/`, user documentation in `docs/`, example notes in
  `examples/`.
- Automated test suite (Playwright, `node:test`): reading view = PDF word for word, summary
  placement, column containment, embeds, scrolling, editing view, settings.
- Release tooling: lint, packaging into a ready-to-install zip, version bump, CI and release
  workflows.

### Changed
- The plugin logs its start-up messages at debug level only.

## [1.7.11] - 2026-10-25

### Fixed
- At 125 % / 150 % display scaling, a ruled line every few rows sat a pixel off or looked doubled:
  every row is now a whole number of screen pixels.

## [1.7.10] - 2026-10-25

### Fixed
- Scrolling stuttered: the pages are no longer laid out again while scrolling, only once it stops
  and only when the note really changed.

## [1.7.9] - 2026-10-25

### Fixed
- Reading view jumped back to the top while scrolling (introduced in 1.7.8).

## [1.7.8] - 2026-10-25

### Fixed
- Pages, labels and text moved while scrolling long notes: the whole note now stays on the page.

## [1.7.7] - 2026-10-25

### Added
- Coloured text with links (`<font color>[[link]]</font>`) in editing view, links clickable.

### Fixed
- A link inside a colour tag could disappear in reading view and the PDF.

## [1.7.6] - 2026-10-25

### Added
- `[!divider]`: a red line across the page.

### Changed
- In editing view, callouts and `[!wide]` no longer add blank lines of their own.

## [1.7.5] - 2026-10-25

### Fixed
- Embedded callouts took extra lines in editing view.
- A callout inside `[!wide]` used the body text size.

## [1.7.4] - 2026-10-25

### Fixed
- Callout titles used Obsidian's own font instead of the handwriting.
- An embedded callout on a `>>` line took an extra line in editing view.

## [1.7.3] - 2026-10-25

### Changed
- Embedded callouts are recognised whatever Obsidian's embed wrappers look like.
- The settings page shows the running version.

## [1.7.2] - 2026-10-23

### Added
- *Underline links* setting; links are no longer underlined by default.

## [1.7.1] - 2026-10-23

### Added
- Embedded callouts (`![[Note#^id]]`) are shown as the callout itself, anywhere in a note.
- Coloured links and embeds with `<font color>` / `<span style="color">`.

## [1.7.0] - 2026-10-23

### Added
- Settings page for every option, handwriting font list, `[!wide]`, `[!nextpage]`.

### Changed
- The title sits on its line like handwriting; the red margin line runs through the footer.

## Earlier versions

1.0 – 1.6: lined paper and Cornell snippets, A4 pagination in reading view, the summary at the
bottom of the last page, callouts and pictures on the rows, reading view matching the PDF export.

[Unreleased]: ../../compare/1.15.3...HEAD
[1.15.3]: ../../compare/1.15.2...1.15.3
[1.15.2]: ../../compare/1.15.1...1.15.2
[1.15.1]: ../../compare/1.15.0...1.15.1
[1.15.0]: ../../compare/1.14.3...1.15.0
[1.14.3]: ../../compare/1.14.2...1.14.3
[1.14.2]: ../../compare/1.14.1...1.14.2
[1.14.1]: ../../compare/1.14.0...1.14.1
[1.14.0]: ../../compare/1.13.4...1.14.0
[1.13.4]: ../../compare/1.13.3...1.13.4
[1.13.3]: ../../compare/1.13.2...1.13.3
[1.13.2]: ../../compare/1.13.1...1.13.2
[1.13.1]: ../../compare/1.13.0...1.13.1
[1.13.0]: ../../compare/1.12.1...1.13.0
[1.12.1]: ../../compare/1.12.0...1.12.1
[1.12.0]: ../../compare/1.11.0...1.12.0
[1.11.0]: ../../compare/1.10.2...1.11.0
[1.10.2]: ../../compare/1.10.1...1.10.2
[1.10.1]: ../../compare/1.10.0...1.10.1
[1.10.0]: ../../compare/1.9.9...1.10.0
[1.9.9]: ../../compare/1.9.8...1.9.9
[1.9.8]: ../../compare/1.9.7...1.9.8
[1.9.7]: ../../compare/1.9.6...1.9.7
[1.9.6]: ../../compare/1.9.5...1.9.6
[1.9.5]: ../../compare/1.9.4...1.9.5
[1.9.4]: ../../compare/1.9.3...1.9.4
[1.9.3]: ../../compare/1.9.2...1.9.3
[1.9.2]: ../../compare/1.9.1...1.9.2
[1.9.1]: ../../compare/1.9.0...1.9.1
[1.9.0]: ../../compare/1.8.1...1.9.0
[1.8.1]: ../../compare/1.8.0...1.8.1
[1.8.0]: ../../releases/tag/1.8.0
