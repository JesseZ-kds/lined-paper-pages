# Settings

Open **Settings → Lined Paper Pages**. Changes show straight away. Click a section's heading to open or
fold it; **Find a setting** searches every section. At the top: **Hotkeys** (every one) and **Set up a
study vault**. Each setting has a ↺
button to put it back to its default, and **Reset all** resets everything.

| Section | Settings |
|---|---|
| **Pages** | Light or dark paper (follow Obsidian, always light, always dark) · A4 pages in reading view (on/off) · Lines per page · Text size · Title size · Title position · Handwriting font · Title font · Start a new page at every # title (on) · Dates on the calendar (on: each dated page linked to its title from that day's daily note, as the Calendar plugin opens it; removed again when the date goes) · A line under a table's header row (off) · Underline links |
| **Text sizes** | A size for each kind of writing, as a share of the text size (100 %): ## headings · ### sub-headings · ####–###### headings · bullet points and numbered lists · > quotes · tables · code · Cornell cue column · notes column · summary. The ruled lines never move. |
| **Pen and paper** | Pen (theme ink, blue ballpoint, black gel pen, blue-black fountain pen, pencil) · Pen thickness · Ink soaks into the paper · Uneven handwriting · Paper (white, ivory, cream, yellow legal pad, recycled grey) · Sub-heading underline (straight, wavy, two lines, dashed, none) · Sub-headings in the heading pen · Bullets (dot, dash, arrow, ↳ arrow from the line above, small circle, star) · Bullets typed with * · Bullets typed with + (each: the same as Bullets, dot, dash, arrow, ↳, small circle, star) · Sub-point bullets (the same, ↳, arrow, dash, dot, small circle) · Bullet colour · Hand-drawn checkboxes (on) · Crossed-out text (one line, scribbled out, two lines, red line) · Highlighter colour (yellow, green, pink, blue, orange) · Arrows (hand-drawn, straight, bold, as typed) · Arrow colour · Marking pen colour |
| **Colours** | Paper · Ruled lines · Red margin line & divider · Text · Title · Labels · Heading underline · Desk |
| **Cornell notes** | Cue column width · Centre the question across the page (off) · Centre full-width lines · Summary height · Summary minimum height · Full-width block lines · Column labels · Labels on page 2, 3 … |
| **Callouts** | Callout box height (80 %) · Callout text size |
| **Toolbar** | Toolbar (on) · Toolbar: Insert / Maths / Pens / Highlighters / Marks / Study (each on or off) · Where (a corner) · Faded until you point at it · The "Add a revised …" button |
| **Subjects** | Folder of your subjects (Subjects) · Show only (a semester: Sem 1, Sem 2 …; empty: everything) · Master page and a base for each subject (on) · What each shows, a checkbox each (all on): master page (Show switch, line at the top, table of subjects, its counts, each subject's units, notes in each unit, notes written last) · canvas (title card, notes on each card, semesters as boxes, empty cards) · bases (a view for each semester, Written lately) · Subjects list (the master page and bases in it, and first). No dates in any of them. |
| **Definitions, quotes and diagrams** | Folder for definitions (Definitions) · Folder for quotes (Quotes) · Folder for diagrams |
| **Cue cards** | Card size (18 / 8 / 6 / 4 a page) · Answers (on the back for double-sided printing, beside the question to fold, on their own pages) · Card text size · Ruled cards · Cards for definitions and quotes · A quote's card (who said it / the quote on the front) · Cue card pages (kept, or only for printing) · Cut lines · Handwriting on the cards · The note's name on each card · Folder for cue card pages |
| **Revision and AI** | Review shows (the notes covered / the highlighted words blanked out) · Gemini API key (and Check) · Gemini model |
| **What's new** | Say which version is running each time Obsidian starts (off: only once after an update) |
| **Advanced** *(hidden until you switch it on)* | Page height used · Text scale on the A4 page · Title bar height · Footer · Gap between pages · Page margins (left, and right: by default the same as the red line's margin, for hole punching) · Ruled line position · Callout lift · Divider spacing · … |

**Fonts:** pick the handwriting and title fonts from a list: Patrick Hand, Caveat, Kalam,
Indie Flower, Shadows Into Light, Architects Daughter, Gloria Hallelujah, Handlee, Gochi Hand,
Schoolbell, Coming Soon, Neucha, Reenie Beanie, Nanum Pen Script, Covered By Your Grace,
Homemade Apple, Dancing Script and Comic Neue. Each one downloads automatically when you pick it.
You can also pick Segoe Print, Bradley Hand or Comic Sans MS, or type the name of any font
installed on your computer.

**Colours:** a colour you leave on its default follows the light and dark themes. A colour you
set is used in both.

**Prefer Style Settings?** Every option is also available in the *Style Settings* community plugin
(*Settings → Style Settings → Lined Paper / Cornell Notes*). If you set the same option in both
places, the Lined Paper Pages settings page wins.

## Changing a setting without the plugin

If you use the CSS snippets on their own (without the plugin), they read every option from a CSS variable with a default (section 1 of each
snippet), so you can also change a default there, e.g. `var(--lp-line, 36px)` → `var(--lp-line, 32px)`.
The settings page and Style Settings both win over these defaults.

