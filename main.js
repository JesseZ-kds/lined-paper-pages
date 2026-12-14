'use strict';
/*
 * Lined Paper Pages: lined paper and Cornell notes for Obsidian.
 *
 * The look comes from the plugin's styles.css, built from snippets/lined-paper.css and
 * snippets/cornell-notes.css (which also work on their own, as CSS snippets) and src/plugin.css:
 * paper, ruled lines, title bar, Cornell columns, and the A4 pages of reading view and the PDF.
 * This plugin does what CSS can't (see docs/architecture.md):
 *
 *   Reading view   - pagination: a block that would touch a sheet's footer or the next sheet's
 *                    header is pushed to the next sheet; a Cornell group that is too tall is split
 *                    by line (the notes continue in the notes column, a long cue in the cue
 *                    column); the summary goes to the bottom of the last sheet; every sheet gets
 *                    its shadow and, from sheet 2, its Cues | Notes labels. In Chromium builds
 *                    with CSS `column-wrap` the browser makes the pages and the plugin only adds
 *                    the shadows and labels;
 *                  - embedded callouts (`![[Note#^id]]`) are shown as the callout itself;
 *                  - the whole note is kept on the page (Obsidian builds long notes bit by bit),
 *                    and the pages are never laid out again while scrolling.
 *   PDF export     - markdown post-processors: the summary's invisible copy, embedded callouts,
 *                    coloured links.
 *   Editing view   - an editor extension shows <font color>/<span style="color"> text, links in it
 *                    working.
 *   Settings page  - every option sets one of the CSS variables the snippets read (--lp-…, --cn-…)
 *                    on <body>; see SETTINGS below.
 *
 * Nothing is ever written into a note. Every layout starts by undoing the previous one.
 */
const OB = require('obsidian');
const { Plugin, Notice, PluginSettingTab, Setting, Modal, MarkdownRenderer, requestUrl, ItemView } = OB;

// ---------- settings ----------
// Every option of the settings page. Each sets the CSS variable --<key> (read by lined-paper.css /
// cornell-notes.css), or a class on <body> (type 'toggle' with cls). Not set = the snippet's default.
//   unit   appended to the number ('px', 'mm'; percentages are stored as 0..1)
//   pct    shown as a percentage on the page (stored 0..1)
const SETTINGS = [
  { section: 'Pages', desc: 'The A4 pages, the writing and the titles.' },
  { key: 'pages', type: 'toggle', cls: 'lp-no-pages', invert: true, def: true, name: 'A4 pages in reading view',
    desc: 'Show reading view as separate A4 sheets, exactly like the PDF export. Off: one long lined page.' },
  { key: 'paper-theme', type: 'select', cls: 'lp-paper-theme-', def: 'auto', name: 'Light or dark paper',
    options: { auto: 'Follow Obsidian\'s theme', light: 'Always light paper', dark: 'Always dark paper' },
    desc: 'Light or dark pages, whatever Obsidian\'s theme is (the PDF too). A single note can have its own: the "Switch this note\'s paper" command, or cssclasses: dark-paper / light-paper.' },
  { key: 'lp-body-rows', type: 'slider', min: 20, max: 48, step: 1, def: 32, name: 'Lines per page',
    desc: 'Ruled lines on each A4 page (not counting the title bar and footer). Fewer lines = bigger writing.' },
  { key: 'lp-text', type: 'slider', min: 14, max: 40, step: 1, def: 22, unit: 'px', name: 'Text size' },
  { key: 'lp-title', type: 'slider', min: 24, max: 80, step: 1, def: 48, unit: 'px', name: 'Title size' },
  { key: 'lp-title-drop', type: 'slider', min: 0, max: 1.2, step: 0.05, def: 0.8, name: 'Title position',
    desc: 'How far down the title sits in its bar, in lines. 0.8 = on the double line like handwriting; less lifts it off the line.' },
  { key: 'lp-hand', type: 'font', def: 'Patrick Hand', name: 'Handwriting font',
    desc: 'The writing on the page. The handwriting fonts download automatically; the last three must be installed on your computer.' },
  { key: 'lp-hand-title', type: 'font', def: 'Caveat', name: 'Title font' },
  { key: 'auto-break', type: 'toggle', cls: 'lp-no-auto-break', invert: true, def: true, name: 'Start a new page at every # title',
    desc: 'Every # title after the note\'s own title starts a new page and is that page\'s title, as if [!nextpage] were written above it.' },
  { key: 'date-calendar', type: 'toggle', cls: 'lp-date-no-calendar', invert: true, def: true, name: 'Dates on the calendar',
    desc: 'Each page given a date (a note\'s date, and its page dates) is linked from that day\'s daily note, to its title: what the Calendar plugin opens for that day. A date taken away or changed, or a note moved, and the link goes with it; a daily note made for it alone is deleted once it is empty. Uses your daily notes\' folder, format and template (Settings → Daily notes).' },
  { key: 'table-gap', type: 'toggle', cls: 'lp-table-gap', def: false, name: 'A line under a table\'s header row',
    desc: 'Leave an empty ruled line between a table\'s header row and its other rows. Off: the rows follow the header straight away (an empty row typed there as a gap is left out).' },
  { key: 'links', type: 'toggle', cls: 'lp-link-underline', def: false, name: 'Underline links',
    desc: 'Links are shown in their colour only, like writing. Switch this on to underline them.' },

  { section: 'Text sizes', desc: 'Each kind of writing its own size, as a share of the text size (Pages → Text size). The lines stay where they are: bigger writing still sits on its line. A word or two bigger or smaller: select them, then Aa on the toolbar (or Mark: text small / big / huge).' },
  { key: 'lp-size-h2', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: '## Headings' },
  { key: 'lp-size-h3', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: '### Sub-headings' },
  { key: 'lp-size-h4', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: '#### Smaller headings (####, #####, ######)' },
  { key: 'lp-size-list', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Bullet points and numbered lists' },
  { key: 'lp-size-quote', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: '> Quotes (blockquotes)' },
  { key: 'lp-size-table', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Tables' },
  { key: 'lp-size-code', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Code' },
  { key: 'lp-size-cue', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Cornell: the cue column' },
  { key: 'lp-size-notes', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Cornell: the notes column' },
  { key: 'lp-size-summary', type: 'slider', min: 0.6, max: 1.5, step: 0.05, def: 1, pct: true, name: 'Cornell: the summary' },

  { section: 'Pen and paper', desc: 'Make the page feel like writing by hand. Everything here shows in reading view, while editing and in the PDF.' },
  { key: 'pen', type: 'select', cls: 'lp-ink-', def: 'default', name: 'Pen',
    options: { default: 'Theme ink (Colours → Text)', ballpoint: 'Blue ballpoint', black: 'Black gel pen', fountain: 'Blue-black fountain pen', pencil: 'Pencil' },
    desc: 'The colour of all your writing. A colour set under Colours → Text wins.' },
  { key: 'lp-pen-weight', type: 'slider', min: 0, max: 1, step: 0.05, def: 0, unit: 'px', name: 'Pen thickness',
    desc: 'Thicker letters, as with a broader pen. It takes no room: every line breaks the same.' },
  { key: 'ink-soft', type: 'toggle', cls: 'lp-ink-soft', def: false, name: 'Ink soaks into the paper',
    desc: 'Soft letter edges, as with a fountain or gel pen.' },
  { key: 'wobble', type: 'toggle', cls: 'lp-wobble', def: false, name: 'Uneven handwriting',
    desc: 'Each line of writing sits a touch differently, as no hand writes two lines the same. Nothing moves to another line.' },
  { key: 'paper', type: 'select', cls: 'lp-paper-', def: 'white', name: 'Paper',
    options: { white: 'White', ivory: 'Ivory', cream: 'Cream', legal: 'Yellow legal pad', recycled: 'Recycled grey' },
    desc: 'The paper you write on (light theme; the PDF is printed on it too). A colour set under Colours → Paper wins.' },
  { key: 'heading', type: 'select', cls: 'lp-head-', def: 'line', name: 'Sub-heading underline',
    options: { line: 'A straight line', wavy: 'A wavy line', double: 'Two lines', dashed: 'A dashed line', none: 'None' },
    desc: 'How ## … ###### headings are underlined (in the heading pen colour: Colours → Heading underline).' },
  { key: 'heading-ink', type: 'toggle', cls: 'lp-head-ink', def: false, name: 'Sub-headings in the heading pen',
    desc: 'Write the headings themselves in the heading underline colour, not only their underline.' },
  { key: 'bullet', type: 'select', cls: 'lp-bullet-', def: 'dot', name: 'Bullets', desc: 'Points typed with - (and with * or +, unless they have their own below).',
    options: { dot: '• Dot', dash: '– Dash', arrow: '→ Arrow', hook: '↳ Arrow from the line above', circle: '∘ Small circle', star: '✱ Star' } },
  { key: 'bullet-star', type: 'select', cls: 'lp-star-', def: 'same', name: 'Bullets typed with *',
    options: { same: 'The same as Bullets', dot: '• Dot', dash: '– Dash', arrow: '→ Arrow', hook: '↳ Arrow from the line above', circle: '∘ Small circle', star: '✱ Star' },
    desc: 'A point typed with * instead of - gets this bullet, so one note can have several kinds: - point, * point, + point.' },
  { key: 'bullet-plus', type: 'select', cls: 'lp-plus-', def: 'same', name: 'Bullets typed with +',
    options: { same: 'The same as Bullets', dot: '• Dot', dash: '– Dash', arrow: '→ Arrow', hook: '↳ Arrow from the line above', circle: '∘ Small circle', star: '✱ Star' },
    desc: 'A point typed with + gets this bullet.' },
  { key: 'sub-bullet', type: 'select', cls: 'lp-sub-', def: 'same', name: 'Sub-point bullets',
    options: { same: 'The same as Bullets', hook: '↳ Arrow from the line above', arrow: '→ Arrow', dash: '– Dash', dot: '• Dot', circle: '∘ Small circle' },
    desc: 'The bullets of indented points (a list inside a list). ↳ comes down from the line above and points at the sub-point.' },
  { key: 'lp-bullet-ink', type: 'color', def: '#1f2937', name: 'Bullet colour', desc: 'Default: the colour of the writing.' },
  { key: 'checkbox', type: 'toggle', cls: 'lp-plain-checkbox', invert: true, def: true, name: 'Hand-drawn checkboxes',
    desc: 'Tasks (- [ ] and - [x]) get a box drawn with the pen, ticked in green.' },
  { key: 'strike', type: 'select', cls: 'lp-strike-', def: 'line', name: 'Crossed-out text (~~text~~)',
    options: { line: 'One line', scribble: 'Scribbled out', double: 'Two lines', red: 'A red line' } },
  { key: 'highlighter', type: 'select', cls: 'lp-hl-', def: 'yellow', name: 'Highlighter (==text==)',
    options: { yellow: 'Yellow', green: 'Green', pink: 'Pink', blue: 'Blue', orange: 'Orange' } },
  { key: 'arrows', type: 'select', cls: 'lp-arrows-', def: 'hand', name: 'Arrows',
    options: { hand: 'Hand-drawn', simple: 'Straight', bold: 'Bold (filled heads)', off: 'As typed (->)' },
    desc: 'Type -> <- <-> => <=> --> <-- or ~> in a note and it is drawn as an arrow in this style (=> double, --> long, ~> wavy).' },
  { key: 'lp-arrow-ink', type: 'color', def: '#1f2937', name: 'Arrow colour', desc: 'Default: the colour of the writing round it. An arrow you write in a pen colour (Pen: red …, with the cursor on the arrow) keeps that colour.' },
  { key: 'lp-mark', type: 'color', def: '#c0392b', name: 'Marking pen colour',
    desc: 'For the circles, boxes, underlines and scribbles of the "Pen: circle / box / underline …" commands. Default: the heading underline colour.' },

  { section: 'Colours', desc: 'Leave a colour on its default to follow the light / dark theme. A colour you set is used in both.' },
  { key: 'lp-paper', type: 'color', def: '#fffffe', name: 'Paper' },
  { key: 'lp-rule', type: 'color', def: '#c9ddf1', name: 'Ruled lines' },
  { key: 'lp-margin', type: 'color', def: '#f1a7b0', name: 'Red margin line and divider' },
  { key: 'lp-ink', type: 'color', def: '#1f2937', name: 'Text' },
  { key: 'lp-title-ink', type: 'color', def: '#111827', name: 'Title' },
  { key: 'lp-muted', type: 'color', def: '#4b5d85', name: 'Labels and date' },
  { key: 'lp-pen-red', type: 'color', def: '#c0392b', name: 'Heading underline' },
  { key: 'lp-desk', type: 'color', def: '#d9dde3', name: 'Desk behind the pages' },

  { section: 'Cornell notes' },
  { key: 'cn-cue', type: 'slider', min: 0.15, max: 0.5, step: 0.01, def: 0.3, pct: true, name: 'Cue column width',
    desc: 'Share of the page for the cue column (left of the divider).' },
  { key: 'cn-summary-rows', type: 'slider', min: 3, max: 15, step: 1, def: 5, name: 'Summary height',
    desc: 'Lines the [!summary] takes at the bottom of the last page, its "Summary" label included.' },
  { key: 'cn-summary-min-rows', type: 'slider', min: 2, max: 5, step: 1, def: 3, name: 'Summary minimum height',
    desc: 'When the notes need the room, the summary shrinks, but never below this (or below its text). If that does not fit, it moves to a new page.' },
  { key: 'question-centre', type: 'toggle', cls: 'cn-question-centre', def: false, name: 'Centre the question across the page',
    desc: 'The text of [!question] in the middle of the line. Off: it starts on the left.' },
  { key: 'centre', type: 'toggle', cls: 'cn-wide-left', invert: true, def: true, name: 'Centre full-width lines',
    desc: 'The text of [!wide] in the middle of the page. Off: it starts on the left.' },
  { key: 'cn-wide-lines', type: 'slider', min: 1, max: 6, step: 1, def: 2, name: 'Full-width block lines',
    desc: 'Ruled lines a [!wide] block keeps at least. It grows with longer text.' },
  { key: 'cn-label-cue', type: 'text', def: 'Cues', quote: true, name: 'Cue column label' },
  { key: 'cn-label-notes', type: 'text', def: 'Notes', quote: true, name: 'Notes column label' },
  { key: 'labels', type: 'toggle', cls: 'cn-hide-page-labels', invert: true, def: true, name: 'Column labels on page 2, 3 ...',
    desc: 'Repeat the Cues | Notes labels under the header of every page.' },

  { section: 'Callouts', desc: 'Every callout except the Cornell ones (cue, notes, question, summary, wide).' },
  { key: 'lp-callout-height', type: 'slider', min: 0.5, max: 1, step: 0.01, def: 0.8, pct: true, name: 'Callout box height',
    desc: 'Height of a callout box, as a share of the ruled lines it spans. It is centred on them; its text is spaced to fit the box.' },
  { key: 'lp-callout-text', type: 'slider', min: 0.6, max: 1, step: 0.01, def: 0.9, pct: true, name: 'Callout text size',
    desc: 'As a share of the normal text size.' },

  { section: 'Toolbar', desc: 'The bar at the top of a lined-paper note: Insert (Cornell, Insert, AI), Maths, the pens, the highlighters, Mark, Study and ? (the hotkeys).' },
  { key: 'toolbar', type: 'toggle', cls: 'lp-no-toolbar', invert: true, def: true, name: 'Toolbar',
    desc: 'A small bar on lined-paper notes: insert, pens, highlighters, marks and Review (hide the notes, answer the cues from memory). The same as the hotkeys.' },
  { key: 'tb-insert', type: 'toggle', cls: 'lp-tb-no-insert', invert: true, def: true, name: 'Toolbar: Insert (Cornell, Insert, AI)' },
  { key: 'tb-maths', type: 'toggle', cls: 'lp-tb-no-maths', invert: true, def: true, name: 'Toolbar: Maths (∑)' },
  { key: 'tb-pen', type: 'toggle', cls: 'lp-tb-no-pen', invert: true, def: true, name: 'Toolbar: Pens' },
  { key: 'tb-highlight', type: 'toggle', cls: 'lp-tb-no-highlight', invert: true, def: true, name: 'Toolbar: Highlighters' },
  { key: 'tb-mark', type: 'toggle', cls: 'lp-tb-no-mark', invert: true, def: true, name: 'Toolbar: Marks' },
  { key: 'tb-review', type: 'toggle', cls: 'lp-tb-no-review', invert: true, def: true, name: 'Toolbar: Study (Review, Study, Cards)' },
  { key: 'tb-place', type: 'select', cls: 'lp-tb-at-', def: 'tr', name: 'Toolbar: where',
    options: { tr: 'Top right', tl: 'Top left', br: 'Bottom right', bl: 'Bottom left' } },
  { key: 'tb-fade', type: 'toggle', cls: 'lp-tb-solid', invert: true, def: true, name: 'Toolbar: faded until you point at it', desc: 'Off: always fully shown.' },
  { key: 'revise-button', type: 'toggle', cls: 'lp-no-revise', invert: true, def: true, name: 'The "Add a revised …" button', desc: 'Under a definition\'s or quote\'s last version. (Insert: revised version, Alt + R, works either way.)' },

  { section: 'Subjects', desc: 'Paper: subjects (the bookshelf icon): everything in your subjects folder, beside the files; the master page over them, a base in each subject, and the canvas.' },
  { key: 'subjects-folder', type: 'path', def: 'Subjects', name: 'Folder of your subjects',
    desc: 'A folder for each subject in it, a folder for each topic or unit in those (a folder for each semester first, if you like: English/Sem 1/Unit 1).' },
  { key: 'subjects-show', type: 'path', def: '', name: 'Show only',
    desc: 'A semester (Sem 1, Sem 2, Term 1 …): each subject then shows only that semester\'s units, without the semester\'s folder, in Subjects and on the master page. Empty: everything. Also on the master page: Show: All · Sem 1 · Sem 2.' },
  { key: 'contents-pages', type: 'toggle', cls: 'lp-no-contents-pages', invert: true, def: true, name: 'Master page and a base for each subject',
    desc: 'The master page (Subjects/Subjects: every subject, its units, the notes written last) kept up to date, and in each subject a base (Subjects/English/English.base: a live table of its notes by unit, a view for each semester; Obsidian\'s Bases core plugin). A base you change yourself is left as you made it.' },

  // (what the master page, the canvas, the bases and the list show: no dates in any, notes in date order)
  { key: 'sj-switch', type: 'toggle', cls: 'lp-sj-no-switch', invert: true, def: true, name: 'Master page: the Show switch', desc: 'Show: All · Sem 1 · Sem 2, at its top.' },
  { key: 'sj-summary', type: 'toggle', cls: 'lp-sj-no-summary', invert: true, def: true, name: 'Master page: the line at the top', desc: 'A link to the canvas, how many subjects and notes.' },
  { key: 'sj-table', type: 'toggle', cls: 'lp-sj-no-table', invert: true, def: true, name: 'Master page: the table of subjects' },
  { key: 'sj-table-counts', type: 'toggle', cls: 'lp-sj-no-table-counts', invert: true, def: true, name: 'Master page: topics, notes and questions in the table', desc: 'Off: the table lists the subjects only.' },
  { key: 'sj-units', type: 'toggle', cls: 'lp-sj-no-units', invert: true, def: true, name: 'Master page: the units of each subject' },
  { key: 'sj-unit-counts', type: 'toggle', cls: 'lp-sj-no-unit-counts', invert: true, def: true, name: 'Master page: how many notes in each unit' },
  { key: 'sj-recent', type: 'toggle', cls: 'lp-sj-no-recent', invert: true, def: true, name: 'Master page: the notes written last', desc: 'Newest first; never with their dates.' },
  { key: 'sj-cv-title', type: 'toggle', cls: 'lp-sj-no-cv-title', invert: true, def: true, name: 'Canvas: a title card on each subject', desc: 'Its name, linking its base.' },
  { key: 'sj-cv-notes', type: 'toggle', cls: 'lp-sj-no-cv-notes', invert: true, def: true, name: 'Canvas: the notes on each card', desc: 'Off: a card for each unit, its name only.' },
  { key: 'sj-cv-sems', type: 'toggle', cls: 'lp-sj-no-cv-sems', invert: true, def: true, name: 'Canvas: semesters as boxes', desc: 'A box for each semester with the cards of its units in it. Off: the cards one under the other.' },
  { key: 'sj-cv-empty', type: 'toggle', cls: 'lp-sj-no-cv-empty', invert: true, def: true, name: 'Canvas: cards with nothing in them', desc: '"Nothing here yet".' },
  { key: 'sj-base-sems', type: 'toggle', cls: 'lp-sj-no-base-sems', invert: true, def: true, name: 'Bases: a view for each semester', desc: 'Off: All only.' },
  { key: 'sj-base-recent', type: 'toggle', cls: 'lp-sj-no-base-recent', invert: true, def: true, name: 'Bases: a "Written lately" view' },
  { key: 'sj-list-own', type: 'toggle', cls: 'lp-sj-no-list-own', invert: true, def: true, name: 'Subjects: the master page and bases in the list' },
  { key: 'sj-list-first', type: 'toggle', cls: 'lp-sj-no-list-first', invert: true, def: true, name: 'Subjects: the master page and bases first', desc: 'Off: in their places, by name.' },
  { section: 'Definitions, quotes and diagrams', desc: 'Definitions and quotes each get a page of their own (a note), embedded where you use them: Insert: definition / quote. Embedded blocks (![[Note#^id]]) all start on their line, and the writing after them on the next.' },
  { key: 'def-folder', type: 'path', def: 'Definitions', name: 'Folder for definitions',
    desc: 'Where Insert: definition makes the definition\'s page. Made if it is not there.' },
  { key: 'quote-folder', type: 'path', def: 'Quotes', name: 'Folder for quotes',
    desc: 'Where Insert: quote makes the quote\'s page.' },
  { key: 'diagram-folder', type: 'path', def: 'Diagrams', name: 'Folder for diagrams',
    desc: 'Every diagram (Insert: diagram, Ask AI) gets a page of its own here, embedded where you put it: a diagram typed inside a callout (>>) is not drawn well in reading view, an embedded one is.' },

  { section: 'Cue cards', desc: 'Note: make cue cards (or Cards on the toolbar) makes a printable page of cue cards from a Cornell note: the question (a cue ending with ?) on the front, its notes on the back. Print it with Export to PDF (A4, margin: none).' },
  { key: 'cards-size', type: 'select', cls: 'lp-cards-size-', def: 'standard', name: 'Card size',
    options: { small: 'Small: 18 a page (70 × 49 mm)', standard: 'Standard: 8 a page (105 × 74 mm)', large: 'Large: 6 a page (105 × 99 mm)', big: 'Big: 4 a page (105 × 148 mm)' } },
  { key: 'cards-back', type: 'select', cls: 'lp-cards-back-', def: 'mirror', name: 'Answers',
    options: { mirror: 'On the back: print double-sided, flip on the long edge', fold: 'Beside the question: cut out, fold in half', separate: 'On their own pages, in the same places (print single-sided)' } },
  { key: 'lp-cards-text', type: 'slider', min: 0.6, max: 1.6, step: 0.05, def: 1, pct: true, name: 'Card text size',
    desc: 'Text that does not fit is made smaller on its card, so every card shows all of it.' },
  { key: 'cards-cut', type: 'toggle', cls: 'lp-cards-nocut', invert: true, def: true, name: 'Cut lines', desc: 'Dashed lines to cut along.' },
  { key: 'cards-hand', type: 'toggle', cls: 'lp-cards-plain', invert: true, def: true, name: 'Handwriting on the cards', desc: 'Off: a plain print font.' },
  { key: 'cards-lines', type: 'toggle', cls: 'lp-cards-blank', invert: true, def: true, name: 'Ruled cards', desc: 'Like an index card: a red line under the top row, blue lines for the writing. Off: blank cards.' },
  { key: 'cards-label', type: 'toggle', cls: 'lp-cards-nolabel', invert: true, def: true, name: 'The note\'s name on each card', desc: 'In the top row (the title in Edit cards), so mixed cards can be sorted.' },
  { key: 'cards-defs', type: 'toggle', cls: 'lp-cards-defs', def: true, name: 'Cards for definitions and quotes',
    desc: 'A "Definitions and quotes" cue card page, kept up to date as you make or change them; and, with a note\'s cue cards, a card for each definition and quote the note uses.' },
  { key: 'cards-quote-front', type: 'select', cls: 'lp-cards-quote-', def: 'source', name: 'A quote\'s card',
    options: { source: 'Who said it on the front, the quote on the back', quote: 'The quote on the front, who said it on the back' } },
  { key: 'cards-keep', type: 'select', cls: 'lp-cards-keep-', def: 'keep', name: 'Cue card pages',
    options: { keep: 'Kept: pages in the cue cards folder', print: 'Only for printing: made when you make the cards, removed when you close them' },
    desc: 'Only for printing: no cue card files are kept. Make the cards, print them (Export to PDF), close the tab: the page is gone. (The cards beside the note still show as you write.)' },
  { key: 'cards-folder', type: 'path', def: 'Cue cards', name: 'Folder for cue card pages' },

  { section: 'Revision and AI', desc: 'Review cue cards (Study on the toolbar), and Ask AI (✦): diagrams, answers and practice questions from Google\'s Gemini, or copied into NotebookLM.' },
  { key: 'review-mode', type: 'select', cls: 'lp-review-', def: 'cover', name: 'Review shows',
    options: { cover: 'The notes covered: answer each cue, click its notes to check', blanks: 'Your notes with the highlighted words blanked out: click one to see it' } },
  { key: 'ai-key', type: 'path', secret: true, def: '', name: 'Gemini API key',
    desc: 'Free from Google AI Studio (aistudio.google.com → Get API key). Kept in this vault\'s plugin settings (.obsidian/plugins/lined-paper-pages/data.json), sent only to Google, only when you press Ask Gemini. Without one: Copy for NotebookLM.' },
  { key: 'ai-model', type: 'path', def: 'gemini-2.5-flash', name: 'Gemini model', desc: 'If Google retires it, the newest Flash model your key can use is taken instead.' },

  { section: 'What\'s new', desc: 'A short note of what is new, the first time Obsidian starts after you install a new version (Paper: what\'s new, for the whole list).' },
  { key: 'load-notice', type: 'toggle', cls: 'lp-load-say', def: false, name: 'Say which version is running each time Obsidian starts',
    desc: 'Off: only once, the first time after an update (a short note; What\'s new for the whole list).' },

  { section: 'Advanced', advanced: true, desc: 'Fine-tuning. The defaults match the PDF export; change these only if something does not fit.' },
  { key: 'lp-print-h', type: 'slider', min: 270, max: 297, step: 1, def: 290, unit: 'mm', name: 'Page height used',
    desc: 'If the last lines of a PDF page spill onto an extra page, lower this a little.' },
  { key: 'lp-print-scale', type: 'slider', min: 0.6, max: 1, step: 0.01, def: 0.88, pct: true, name: 'Text scale on the A4 page' },
  { key: 'lp-bar-lines', type: 'slider', min: 2, max: 5, step: 1, def: 3, name: 'Title bar height (lines)' },
  { key: 'lp-foot-ratio', type: 'slider', min: 0, max: 1, step: 0.01, def: 0.11, pct: true, name: 'Footer height',
    desc: 'Blank space at the bottom of each page, as a share of the title bar.' },
  { key: 'lp-sheet-gap', type: 'slider', min: 0, max: 80, step: 1, def: 24, unit: 'px', name: 'Gap between pages' },
  { key: 'lp-pad-x', type: 'slider', min: 40, max: 200, step: 1, def: 76, unit: 'px', name: 'Page margin (left)' },
  { key: 'lp-pad-r', type: 'slider', min: 20, max: 200, step: 1, def: 60, unit: 'px', name: 'Page margin (right)',
    desc: 'Space from the text to the right page edge. By default the red margin line\'s distance from the left edge, mirrored, so a double-sided page can be hole-punched on either side.' },
  { key: 'lp-margin-gap', type: 'slider', min: 6, max: 40, step: 1, def: 16, unit: 'px', name: 'Gap after the red margin line' },
  { key: 'lp-line', type: 'slider', min: 24, max: 60, step: 1, def: 36, unit: 'px', name: 'Line height without A4 pages',
    desc: 'Only used when "A4 pages in reading view" is off, and while editing.' },
  { key: 'lp-shift', type: 'slider', min: 0, max: 16, step: 1, def: 6, unit: 'px', name: 'Ruled line position',
    desc: 'How far the ruled line sits above the bottom of its row (where the text sits on it).' },
  { key: 'lp-callout-lift', type: 'slider', min: 0, max: 0.5, step: 0.01, def: 0, pct: true, name: 'Callout lift',
    desc: 'Moves callouts up by this share of a line.' },
  { key: 'cn-cue-narrow', type: 'slider', min: 0.2, max: 0.6, step: 0.01, def: 0.36, pct: true, name: 'Cue column width (narrow window, A4 pages off)' },
  { key: 'cn-gap', type: 'slider', min: 4, max: 40, step: 1, def: 16, unit: 'px', name: 'Space either side of the divider' },
  { key: 'cn-row-min', type: 'slider', min: 1, max: 6, step: 1, def: 2, name: 'Minimum lines per cue (separate callouts)' },
  { key: 'cn-label-size', type: 'slider', min: 0.6, max: 1, step: 0.01, def: 0.85, pct: true, name: 'Label size (Question, Summary, Cues, Notes)' },
  { key: 'cn-text-size', type: 'slider', min: 0.8, max: 1.3, step: 0.01, def: 1, pct: true, name: 'Cornell writing size' },
];

// the fonts offered in the font lists (lined-paper.css downloads the handwriting ones from Google Fonts)
const FONTS = ['Patrick Hand', 'Caveat', 'Kalam', 'Indie Flower', 'Shadows Into Light', 'Architects Daughter', 'Gloria Hallelujah', 'Handlee', 'Gochi Hand', 'Schoolbell', 'Coming Soon', 'Neucha', 'Reenie Beanie', 'Nanum Pen Script', 'Covered By Your Grace', 'Homemade Apple', 'Dancing Script', 'Comic Neue', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS'];

// the CSS value for a stored setting
function cssValue(def, v) {
  if (def.type === 'slider') return def.unit ? v + def.unit : String(v);
  if (def.type === 'font') return '"' + String(v).replace(/"/g, '') + '"';
  if (def.type === 'text') return JSON.stringify(String(v));
  if (def.type === 'color' && def.rgb) {
    const n = parseInt(String(v).replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(', ');
  }
  return String(v);
}

const SEL_VIEW = '.markdown-reading-view .markdown-preview-view.lined-paper';

// a CSS length in px, worked out where the note's variables are. (A hidden element that stays in
// the note, never laid out, and the length read from its style: measuring with an element that is
// laid out made the browser lay the whole note out again for every value, seconds on a long note.)
function px(view, expr) {
  let p = view.__lpProbe;
  if (!p || p.parentNode !== view) {
    p = document.createElement('div');
    p.className = 'lp-probe';
    p.setAttribute('aria-hidden', 'true');
    p.style.setProperty('display', 'none', 'important');
    view.appendChild(p);
    view.__lpProbe = p;
  }
  p.style.letterSpacing = '';
  p.style.letterSpacing = expr;
  const v = p.style.letterSpacing ? parseFloat(getComputedStyle(p).letterSpacing) : 0;
  return Number.isFinite(v) ? Math.round(v * 64) / 64 : 0;   // (as the browser lays lengths out: in 1/64 px)
}
const rows = (view, name) => Math.round(px(view, 'calc(var(' + name + ') * 1px)'));

// The Cornell summary is positioned at the bottom of the page, out of the normal flow, so on its
// own nothing knows how many rows its text takes. Next to it goes an invisible copy that stays
// in the flow (cornell-notes.css: .cn-sum-sizer): it is exactly as tall as the summary's label +
// text, so the page breaks before the summary when it would not fit, and the summary is never
// made shorter than its text. Added here for reading view and by the post-processor for exports.
function addSummarySizer(root) {
  for (const sum of root.querySelectorAll('.callout[data-callout="summary"]')) {
    if (sum.closest('.lp-embed-unwrapped')) continue; // (an embed shown as a copy: the copy gets it)
    const host = sum.parentElement;
    if (!host || host.querySelector(':scope > .cn-sum-sizer')) continue;
    const copy = sum.cloneNode(true);
    copy.removeAttribute('style');
    copy.removeAttribute('data-callout');
    copy.removeAttribute('data-callout-metadata');
    copy.removeAttribute('data-callout-fold');
    copy.className = 'cn-sum-sizer';
    copy.setAttribute('aria-hidden', 'true');
    host.appendChild(copy);
  }
}

// `![[Note#^id]]` alone on its line, where the block is one callout (or one cue/notes group):
// Obsidian shows it as an embed (a small note inside the note, with its own frame). Instead show
// a copy of the callout straight in the page, exactly as if it had been written there, and hide
// the embed. The copy goes first in the block so it is laid out like any other callout.
// `undo` (reading view only) collects what to take away again before the next layout.
// A note title stays on one line in its usual place, low in the title bar. It runs under the date
// (which sits in the bar's top corner) up to the right margin. One a little too long for that is
// made smaller until it fits (down to TITLE_MIN of its size, lined-paper.css: h1.lp-title-fit);
// only a very long one goes on two lines instead (h1.lp-title-wrap), never cut off with "…".
// CSS can't tell whether text fits, so it is measured here: the title's width on one line, in
// units of its font size, at the A4 title size, against the room in an A4 title bar, so it holds
// for reading view and the PDF alike, whatever the window is like while the export is prepared.
// Then the title is put ON the bar's double line like handwriting: where a font's letters sit
// depends on the font, so the baseline is measured and the title moved down (or up) onto the line
// (--lp-title-adjust). "Title position" in the settings moves it from there.
const TITLE_MIN = 0.6;
// the width of a title's text on one line (a date written in it, <span class="paper-date">, sits in
// the bar's corner and doesn't count)
function titleWidth(h) {
  const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  let left = Infinity, right = -Infinity;
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.data.trim() || (n.parentElement && n.parentElement.closest('.paper-date'))) continue;
    r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width) continue;
    left = Math.min(left, b.left); right = Math.max(right, b.right);
  }
  return right > left ? right - left : 0;
}
function fitTitles(root, undo) {
  // (all titles are changed, then all measured, and so on: changing and measuring one title after
  // another made the browser lay the whole note out again for each)
  const all = [];
  for (const h of root.querySelectorAll('h1')) {
    const view = h.closest('.markdown-preview-view.lined-paper');
    if (!view || h.closest('.markdown-embed')) continue;
    const t = { h, view, had: h.classList.contains('lp-title-wrap'), hadFit: h.classList.contains('lp-title-fit'), hadAdjust: h.style.getPropertyValue('--lp-title-adjust') !== '' };
    h.classList.remove('lp-title-wrap', 'lp-title-fit');         // (measured on one line, full size)
    h.style.removeProperty('--lp-title-fit');
    h.style.removeProperty('--lp-title-adjust');
    all.push(t);
  }
  // 1. how wide each title is, against the room in the bar
  for (const t of all) {
    const { h, view } = t;
    const cs = getComputedStyle(h);
    const size = parseFloat(cs.fontSize);
    const textW = titleWidth(h);
    if (!size || !textW) { t.skip = true; continue; }
    if (document.body.classList.contains('lp-no-pages') && view.closest('.markdown-reading-view')) {
      // (no A4 pages: the bar is the pane's width)
      t.ratio = (h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / textW;
    } else {
      const room = px(view, '210mm') - px(view, 'var(--pad-x)') - px(view, 'var(--pad-r)');
      t.ratio = room / ((textW / size) * px(view, 'calc(var(--lp-title, 48px) * var(--print-scale))'));
    }
    t.want = px(view, 'calc(var(--line) * (var(--bar-lines) - 0.8 + var(--lp-title-drop, 0.8)))') - 7;
  }
  // 2. smaller, or on two lines; and a mark at the end of each, held on one line, for its baseline.
  // (Measured on the first line: an export is prepared in a window that is not A4 wide, so how it
  // wraps there says nothing. A two-line title's last line is one line lower.)
  for (const t of all) {
    if (t.skip) continue;
    const { h } = t;
    if (t.ratio >= 1) { /* fits */ }
    else if (t.ratio >= TITLE_MIN) {
      h.classList.add('lp-title-fit');
      h.style.setProperty('--lp-title-fit', String(Math.floor(t.ratio * 100) / 100));
      if (undo && !t.hadFit) undo.push({ t: 'cls', el: h, name: 'lp-title-fit' }, { t: 'prop', el: h, name: '--lp-title-fit' });
    } else {
      h.classList.add('lp-title-wrap');
      if (undo && !t.had) undo.push({ t: 'cls', el: h, name: 'lp-title-wrap' });
    }
    t.probe = document.createElement('span');
    t.probe.style.cssText = 'display:inline-block;width:0;height:0;';
    h.style.setProperty('white-space', 'nowrap', 'important');
    h.appendChild(t.probe);
  }
  // 3. where each baseline is
  for (const t of all) {
    if (t.skip) continue;
    t.base = t.probe.getBoundingClientRect().bottom - t.h.getBoundingClientRect().top;
    if (t.h.classList.contains('lp-title-wrap')) t.base += parseFloat(getComputedStyle(t.h).lineHeight);
  }
  // 4. onto the line: the (last line's) baseline on the top of the double line, 7px above the bar's end
  for (const t of all) {
    if (t.skip) continue;
    t.probe.remove();
    t.h.style.removeProperty('white-space');
    t.h.style.setProperty('--lp-title-adjust', (Math.round((t.want - t.base) * 4) / 4) + 'px');
    if (undo && !t.hadAdjust) undo.push({ t: 'prop', el: t.h, name: '--lp-title-adjust' });
  }
  fitQuestions(root, undo);
}

// The [!question]'s text is ONE line, under its label: it never wraps (cornell-notes.css); a
// question too long for the line is made smaller until it fits (--lp-q-fit). Measured like the title:
// in units of the font size, at the A4 sizes, against an A4 line (an export is prepared in a window
// that is not A4 wide); without A4 pages, against the line on screen.
function fitQuestions(root, undo) {
  // (all reset, then all measured, then all set: see fitTitles)
  const all = [];
  for (const c of root.querySelectorAll('.lined-paper .callout[data-callout="question"] > .callout-content')) {
    const view = c.closest('.markdown-preview-view.lined-paper');
    if (!view || c.closest('.markdown-embed:not(.lp-embed-copy)')) continue;
    all.push({ c, view, had: c.style.getPropertyValue('--lp-q-fit') !== '' });
    c.style.removeProperty('--lp-q-fit');
  }
  const width = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
  for (const q of all) {
    const { c, view } = q;
    q.ratio = 1;
    for (const b of c.children) {
      const w = width(b);
      if (!w) continue;
      if (document.body.classList.contains('lp-no-pages') && view.closest('.markdown-reading-view')) {
        q.ratio = Math.min(q.ratio, b.clientWidth / w);
      } else {
        const text = px(view, 'calc(var(--lp-text, 22px) * var(--print-scale) * var(--text-size, 1))');
        const room = px(view, '210mm') - px(view, 'var(--pad-x)') - px(view, 'var(--pad-r)');
        q.ratio = Math.min(q.ratio, room / ((w / parseFloat(getComputedStyle(b).fontSize)) * text));
      }
    }
  }
  for (const q of all) {
    if (q.ratio < 1) {
      q.c.style.setProperty('--lp-q-fit', String(Math.floor(q.ratio * 100) / 100));
      if (undo && !q.had) undo.push({ t: 'prop', el: q.c, name: '--lp-q-fit' });
    }
  }
}

const SEL_EMBED = '.markdown-embed, .internal-embed';
const EMBED_SKIP = '.mod-header, .mod-footer, .markdown-preview-pusher, .embed-title, .markdown-embed-title, .markdown-embed-link, .cn-sum-sizer, .lp-embed-copy';
// The callout an embed shows, or null when it shows anything else too. Obsidian's wrappers around
// it (and empty paragraphs, e.g. the one of the ^block-id line) do not matter.
function embeddedCallout(emb) {
  const tops = Array.from(emb.querySelectorAll('.callout')).filter((c) => {
    const up = c.parentElement.closest('.callout');
    return !(up && emb.contains(up)) && !c.closest(EMBED_SKIP);
  });
  if (!tops.length) return null;
  // one callout, or one cue/notes group (callouts side by side in one quote)
  let el = tops[0];
  const bq = el.parentElement;
  if (bq && bq.tagName === 'BLOCKQUOTE' && emb.contains(bq) && tops.every((c) => c.parentElement === bq)) el = bq;
  else if (tops.length > 1) return null;
  // nothing else may show: no other text, picture, table, ...
  const w = document.createTreeWalker(emb, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n === el || (n.nodeType === 1 && n.matches(EMBED_SKIP)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3 ? n.textContent.trim() : n.matches('img, svg, video, audio, iframe, canvas, table, hr, input, .callout')) return null;
  }
  return el;
}
// A page block written in a quote of its own, `>> [!divider]` (as the cue / notes groups are
// written), is laid out like the plain `> [!divider]`: the plugin takes the callout out of its outer
// quote (reading view and the PDF). For [!divider], [!nextpage], [!wide], [!question], [!summary].
const PAGE_BLOCKS = ['divider', 'nextpage', 'wide', 'question', 'summary'];
function unwrapQuotedBlocks(root, undo) {
  for (const bq of root.querySelectorAll('blockquote')) {
    const kids = bq.children;
    if (kids.length !== 1 || !kids[0].matches('.callout') || !PAGE_BLOCKS.includes(kids[0].dataset.callout)) continue;
    if (!bq.parentElement || bq.parentElement.tagName !== 'DIV' || bq.parentElement.closest('.callout, .markdown-embed:not(.lp-embed-copy)')) continue;
    if (Array.from(bq.childNodes).some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const c = kids[0];
    bq.replaceWith(c);
    if (undo) undo.push({ t: 'unq', bq, c });
  }
}

// Every `# Title` after the note's own title starts a new page and is that page's title, as if
// a [!nextpage] were written above it (unless one is). The plugin only marks the title's block
// (.lp-break-before): reading view is Obsidian's, built a piece at a time, and an element put in
// between its blocks made it lose its place (it jumped back to the top while scrolling).
// Off with "Start a new page at every # title" in the settings.
const breaksBefore = (b) => !!(b && b.classList.contains('lp-break-before'));
const nextPageBlock = (b) => !!(b && b.querySelector(':scope > .callout[data-callout="nextpage"]'));
function autoBreaks(root, undo) {
  const off = document.body.classList.contains('lp-no-auto-break');
  for (const h of root.querySelectorAll('.lined-paper h1')) {
    if (h.closest('.lp-card-paper')) continue;
    const block = h.parentElement;
    const view = h.closest('.markdown-preview-view');
    if (!block || !view || block.tagName !== 'DIV' || h.closest('.markdown-embed, .callout')) continue;
    const want = !off && view.querySelector('h1') !== h && !nextPageBlock(block.previousElementSibling);   // (not the note's own title)
    if (want === breaksBefore(block)) continue;
    block.classList.toggle('lp-break-before', want);
    if (want && undo) undo.push({ t: 'cls', el: block, name: 'lp-break-before' });
  }
}

// A [!summary] written before a [!nextpage] belongs to the part of the note above it: it goes on the
// bottom rows of THAT page (not with the summary at the end of the note). The plugin's own pages place
// it themselves (paginate); for the PDF and the browser's own pages it is tied, with anchors named for
// it alone, to the content above it and to the first block after the page break: its top is the
// last --summary-rows rows of that page (or one blank line under the content, if lower), its bottom
// the end of that page's writing (the start of the next page's body, less the header and footer).
let midSummaries = 0;
// Each part of a note (up to a [!nextpage], or a `# Title` that starts a new page) is a page of its
// own: a summary anywhere in it (its own block, or written inside the part's last group) belongs at
// the bottom of that part's last page.
const topBlock = (el) => {
  let b = el;
  while (b.parentElement && !b.parentElement.matches('.markdown-preview-section, .markdown-preview-view, .print')) b = b.parentElement;
  return b;
};
const breakAfter = (b) => {
  for (let n = b && b.nextElementSibling; n; n = n.nextElementSibling) if (nextPageBlock(n) || breaksBefore(n)) return n;
  return null;
};
const isMidSummary = (sum) => !!breakAfter(topBlock(sum));
// the last of a part's content before a page break (a group: its cue and its notes), not counting
// a summary written in a block of its own
function partEnd(brk) {
  for (let p = brk.previousElementSibling; p; p = p.previousElementSibling) {
    if (p.matches('.lp-sheet, .lp-hdr, .markdown-preview-pusher, .mod-header, .metadata-container') || p.querySelector(':scope > .callout[data-callout="summary"]')) continue;
    if (!p.textContent.trim() && !p.querySelector('img')) continue;
    const cols = p.querySelectorAll(':scope > blockquote > .callout:is([data-callout="cue"], [data-callout="notes"])');
    return cols.length ? Array.from(cols) : [p];
  }
  return [];
}
function anchorMidSummaries(root, undo) {
  for (const sum of root.querySelectorAll('.lined-paper.cornell .callout[data-callout="summary"], .lined-paper .cornell .callout[data-callout="summary"]')) {
    if (sum.closest('.markdown-embed:not(.lp-embed-copy)')) continue;
    const brk = breakAfter(topBlock(sum));
    if (!brk) continue;
    const after = nextPageBlock(brk) ? brk.nextElementSibling : brk;
    const above = partEnd(brk);
    if (!above.length || !after) continue;
    const n = sum.dataset.lpMid || String(++midSummaries);
    const set = (el, name, val) => {
      if (undo && el.style.getPropertyValue(name) === '') undo.push({ t: 'prop', el, name });
      el.style.setProperty(name, val, 'important');
    };
    if (!sum.dataset.lpMid) { sum.dataset.lpMid = n; if (undo) undo.push({ t: 'attr', el: sum, name: 'data-lp-mid' }); }
    const own = (el, names) => {
      const has = getComputedStyle(el).anchorName;
      const keep = has && has !== 'none' ? has.split(',').map((x) => x.trim()).filter((x) => !x.startsWith(`--lp-sum-`)) : [];
      return [...keep, ...names].join(', ');
    };
    // (two anchors above: the bottom of the cue and of the notes, whichever is lower)
    set(above[0], 'anchor-name', own(above[0], above.length > 1 ? [`--lp-sum-above-${n}`] : [`--lp-sum-above-${n}`, `--lp-sum-above2-${n}`]));
    if (above.length > 1) set(above[above.length - 1], 'anchor-name', own(above[above.length - 1], [`--lp-sum-above2-${n}`]));
    set(after, 'anchor-name', own(after, [`--lp-sum-next-${n}`]));
    set(sum, 'top', `max(calc(anchor(--lp-sum-next-${n} top) - var(--lp-break-gap) - var(--line) * var(--summary-rows)), calc(max(anchor(--lp-sum-above-${n} bottom), anchor(--lp-sum-above2-${n} bottom)) + var(--line)))`);
    set(sum, 'bottom', `calc(anchor(--lp-sum-next-${n} top) + var(--lp-break-gap))`);
  }
}

// A [!summary] written inside a cue or the notes (`>> > [!summary]`) is laid out as one written in
// the group after them: the plugin moves it there (reading view and the PDF), so it goes on the
// bottom lines of the page like any other, and the notes don't hold the room it keeps.
function liftSummaries(root, undo) {
  for (const sum of root.querySelectorAll('.callout:is([data-callout="cue"], [data-callout="notes"]) > .callout-content .callout[data-callout="summary"]')) {
    if (sum.closest('.markdown-embed:not(.lp-embed-copy)')) continue;
    const col = sum.parentElement.closest('.callout:is([data-callout="cue"], [data-callout="notes"])');
    const bq = col && col.parentElement;
    if (!bq || bq.tagName !== 'BLOCKQUOTE') continue;
    const mark = document.createComment('lp-summary');
    sum.replaceWith(mark);
    bq.appendChild(sum);
    if (undo) undo.push({ t: 'lift', sum, mark });
  }
}

// An embedded block's text starts on the embed's own line: the `![[Note#^id]]` line itself takes
// no room. Its first line goes straight under whatever is written above it in the same column or
// block (or on that column's first line, when nothing is), whatever sits in between: something of
// Obsidian's inside the embed (spacing, an empty element where the hidden title was), or outside it
// (an empty line, a line break or an invisible character before the embed). The embed is pulled up
// by that much (--lp-embed-pull: lined-paper.css). All measured first, then all set.
const VISIBLE = /[^\s​-‍⁠﻿]/;
const EMBED_HIDDEN = '.markdown-embed-title, .embed-title, .markdown-embed-link, .mod-header, .mod-footer, .markdown-preview-pusher, .cn-sum-sizer, .lp-probe, .callout-title';
// the rows a node's writing takes: [top of its first row, bottom of its last row], or null
function writtenRows(n) {
  if (n.nodeType === 3) {
    if (!VISIBLE.test(n.data)) return null;
    const r = document.createRange();
    r.selectNodeContents(n);
    const rects = Array.from(r.getClientRects()).filter((b) => b.height);
    if (!rects.length) return null;
    const lh = parseFloat(getComputedStyle(n.parentElement).lineHeight) || rects[0].height;
    const first = rects[0], last = rects[rects.length - 1];
    return [first.top - (lh - first.height) / 2, last.bottom + (lh - last.height) / 2];
  }
  if (!n.matches('img, table, tr, hr, input, svg, .math, mjx-container, .callout')) return null;
  const b = n.getBoundingClientRect();
  return b.height ? [b.top, b.bottom] : null;
}
function alignEmbeds(root, undo) {
  const embeds = Array.from(root.querySelectorAll('.internal-embed[src*="#^"]'))
    .filter((e) => e.closest('.lined-paper, .print') && !e.closest('.lp-embed-unwrapped, .lp-card-paper') && !e.parentElement.closest('.internal-embed') && e.getClientRects().length);
  for (const e of embeds) e.style.removeProperty('--lp-embed-pull');
  const walk = (el, f, skip) => {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && (n === skip || n.matches(EMBED_HIDDEN) || n.matches('svg, .mermaid, .block-language-mermaid')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (f(n) === false) return;
  };
  const pulls = embeds.map((e) => {
    // where its writing starts now
    let first = null;
    walk(e, (n) => { const r = writtenRows(n); if (r) { first = r[0]; return false; } return true; });
    if (first === null) return 0;
    // where it should start: under the writing above it in its column / block, or at the top of that
    const box = e.parentElement.closest('.callout-content, .markdown-preview-section > div, .markdown-preview-view > div, li, td, th') || e.parentElement;
    const bb = box.getBoundingClientRect(), cs = getComputedStyle(box);
    let want = bb.top + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.paddingTop) || 0);
    walk(box, (n) => {
      if (n.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) return false;   // (past the embed)
      if (n.nodeType === 1 && n.contains(e)) return true;                                   // (around it)
      const r = writtenRows(n);
      if (r) want = Math.max(want, r[1]);
      return true;
    }, e);
    return Math.round(first - want);
  });
  embeds.forEach((e, i) => {
    if (pulls[i] > 1) {
      e.style.setProperty('--lp-embed-pull', -pulls[i] + 'px');
      if (undo) undo.push({ t: 'prop', el: e, name: '--lp-embed-pull' });
    }
  });
  // ... and the writing under it starts on the next ruled line after it (its bottom margin takes the
  // rest of its last line)
  for (const e of embeds) e.style.removeProperty('--lp-embed-push');
  const L = embeds.length ? px(embeds[0].closest('.markdown-preview-view, .print, .lined-paper') || root, 'var(--line)') : 0;
  if (!(L > 4)) return;
  // (all embeds alike, whatever is inside, which is left as it is)
  const pushes = embeds.map((e) => toNextLine(e, L));
  embeds.forEach((e, i) => {
    if (!pushes[i]) return;
    e.style.setProperty('--lp-embed-push', pushes[i] + 'px');
    if (undo) undo.push({ t: 'prop', el: e, name: '--lp-embed-push' });
  });
}

// An embedded callout (the copy shown for `![[Note#^callout]]`) that is the first thing written in its
// column (the notes, a cue, [!wide], a block of the note) starts on that column's first line, exactly
// where the same callout typed there would: anything of Obsidian's that takes a line above it (an
// empty line, a line break, an element where the embed was) is not counted. Measured, then set: the
// whole rows it sits too low are taken off its top margin.
function alignEmbedCopies(root, undo) {
  // (not a summary: that goes to the bottom of its page; nor anything else placed on its own)
  const copies = Array.from(root.querySelectorAll('.lp-embed-copy')).filter((c) => c.getClientRects().length && !c.parentElement.closest('.lp-embed-copy, .lp-card-paper') &&
    !c.matches('[data-callout="summary"], [data-callout="nextpage"], [data-callout="divider"]') && !/absolute|fixed/.test(getComputedStyle(c).position));
  for (const c of copies) if (c._lpPull) { c.style.removeProperty('margin-top'); c._lpPull = 0; }
  const L = copies.length ? px(copies[0].closest('.lined-paper, .print') || root, 'var(--line)') : 0;
  if (!(L > 4)) return;
  const plans = copies.map((c) => {
    const box = c.parentElement.closest('.callout-content, li, .markdown-preview-section > div, .markdown-preview-view > div');
    if (!box) return 0;
    // (only when nothing is written above it in its column)
    let before = false;
    const tw = document.createTreeWalker(box, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n === c || (n.nodeType === 1 && n.matches(EMBED_HIDDEN + ', .lp-embed-unwrapped')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING) break;   // (past it)
      if (n.nodeType === 1 && n.contains(c)) continue;
      if (writtenRows(n)) { before = true; break; }
    }
    if (before) return 0;
    const b = box.getBoundingClientRect(), cs = getComputedStyle(box);
    const top = b.top + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.paddingTop) || 0);
    // (a callout's box sits a little above its first line: whole rows lower than that are too low)
    const rows = Math.floor((c.getBoundingClientRect().top - top) / L + 0.5);
    return rows >= 1 ? { margin: parseFloat(getComputedStyle(c).marginTop) || 0, pull: rows * L } : 0;
  });
  copies.forEach((c, i) => {
    const p = plans[i];
    if (!p) return;
    c.style.setProperty('margin-top', p.margin - p.pull + 'px', 'important');
    c._lpPull = p.pull;
    if (undo) undo.push({ t: 'prop', el: c, name: 'margin-top' });
  });
}

// Each table row exactly as many whole lines as its writing takes, never more: a row a little taller
// (a theme's line between rows, padding: a few pixels) takes those pixels from its own line spacing, a
// little shorter one is made up. So the rows don't creep off the lines one by one, and the table ends
// on a ruled line. (Typed and embedded tables. The look of the table is kept.) Measured, then set.
function evenRows(root, undo) {
  const tables = Array.from(root.querySelectorAll('table')).filter((t) => t.getClientRects().length && t.closest('.lined-paper, .print') && !t.closest('.lp-card-paper'));
  if (!tables.length) return;
  for (const t of tables) for (const tr of t.rows) {
    if (tr._lpH) { tr.style.removeProperty('height'); tr._lpH = 0; }
    for (const c of tr.cells) if (c._lpLh) { c.style.removeProperty('line-height'); c.style.removeProperty('height'); c._lpLh = 0; }
  }
  const L = px(tables[0].closest('.markdown-preview-view, .print, .lined-paper') || root, 'var(--line)');
  if (!(L > 4)) return;
  const plans = [];
  for (const t of tables) {
    // (spacing between the rows, border-spacing, counts as part of each row)
    const cs = getComputedStyle(t);
    const sp = cs.borderCollapse === 'separate' ? (parseFloat(String(cs.borderSpacing).split(' ').pop()) || 0) : 0;
    for (const tr of t.rows) {
    const h = tr.getBoundingClientRect().height + (tr.getClientRects().length ? sp : 0);
    if (!h || !tr.getClientRects().length) continue;
    const n = Math.max(1, Math.round(h / L));
    const delta = h - n * L;
    if (Math.abs(delta) <= 0.5) continue;
    plans.push({ tr, n, delta });
    }
  }
  // (each cell's own top and bottom padding, measured before anything is set: its height is without them)
  for (const p of plans) p.pads = Array.from(p.tr.cells, (c) => { const cs = getComputedStyle(c); return (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0); });
  for (const { tr, n, delta, pads } of plans) {
    if (delta < 0) {
      tr.style.setProperty('height', n * L + 'px', 'important');
      tr._lpH = 1;
      if (undo) undo.push({ t: 'prop', el: tr, name: 'height' });
    } else {
      Array.from(tr.cells).forEach((c, k) => {
        const lines = Math.max(1, Math.round((n * L - pads[k]) / L));   // (its writing's lines: without a padding line)
        c.style.setProperty('line-height', (L - delta / lines) + 'px', 'important');
        c.style.setProperty('height', Math.max(0, n * L - delta - pads[k]) + 'px', 'important');
        c._lpLh = 1;
        if (undo) undo.push({ t: 'prop', el: c, name: 'line-height' }, { t: 'prop', el: c, name: 'height' });
      });
    }
  }
}
// The ruled lines of the page an element is on: they are whole lines down from the top of its page
// (the browser's own pages), or from the top of the note (the plugin's pages are made after this, on
// whole lines; and the PDF export)
function lineGrid(el) {
  const print = el.closest('.print');
  if (print) return { top: (print.querySelector('.markdown-preview-view') || print).getBoundingClientRect().top, P: 0 };
  const view = el.closest('.markdown-reading-view .markdown-preview-view') || el.closest('.markdown-preview-view');
  if (!view) return null;
  const sizer = view.querySelector('.markdown-preview-sizer') || view;
  const cssPages = !document.body.classList.contains('lp-no-pages') && window.CSS && CSS.supports('column-wrap', 'wrap') && CSS.supports('column-height', '1px');
  return { top: sizer.getBoundingClientRect().top, P: cssPages ? px(view, 'var(--page-h)') : 0 };
}
// how much more (or, if negative, less) room a block needs so that what follows it starts on the ruled
// line right after its last line of writing: its frame (a table's borders, padding, spacing under it)
// does not take a line of its own. 0 if it already does.
function toNextLine(el, L) {
  const g = lineGrid(el);
  const b = el.getBoundingClientRect();
  if (!g || !b.height) return 0;
  let last = null;
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && n.matches(EMBED_HIDDEN) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 1 && !n.matches('img, svg, hr, input, .math, mjx-container')) continue;
    const r = writtenRows(n);
    if (r) last = Math.max(last === null ? r[1] : last, r[1]);
  }
  if (last === null) last = b.bottom;
  const page = g.P > 0 ? Math.floor((b.top - g.top + 0.5) / g.P) * g.P : 0;   // (from the top of its page)
  const lastRel = last - g.top - page;
  const now = b.bottom + (parseFloat(getComputedStyle(el).marginBottom) || 0) - g.top - page;   // (where what follows starts now)
  const want = Math.ceil((lastRel - 0.5) / L) * L;
  const extra = Math.round((want - now) * 64) / 64;
  return Math.abs(extra) > 0.5 ? extra : 0;
}
// The writing after a table starts on the next ruled line after the table, whatever the table is like
// inside (its rows, a theme's borders and padding: left as they are). An embedded block is done the
// same way by alignEmbeds. Measured, then set: the table takes the rest of its last line.
function roundTables(root, undo) {
  const blocks = Array.from(root.querySelectorAll('table'))
    .filter((t) => t.getClientRects().length && t.closest('.lined-paper, .print') && !t.closest('.internal-embed, .markdown-embed, .lp-card-paper'))
    .map((t) => t.closest('.table-wrapper') || t);
  if (!blocks.length) return;
  for (const b of blocks) if (b._lpPush) { b.style.removeProperty('margin-bottom'); b.style.removeProperty('margin-top'); b._lpPush = 0; }
  const L = px(blocks[0].closest('.markdown-preview-view, .print, .lined-paper') || root, 'var(--line)');
  if (!(L > 4)) return;
  const set = (b, name, v) => {
    b.style.setProperty(name, v + 'px', 'important');
    b._lpPush = 1;
    if (undo) undo.push({ t: 'prop', el: b, name });
  };
  // its first row on the line it is in (a theme's spacing above a table does not push it into the line)
  const pulls = blocks.map((b) => {
    const g = lineGrid(b);
    const tr = b.querySelector('tr:not(.lp-empty-row)');
    const first = tr && Array.from(b.querySelectorAll('tr')).find((r) => r.getClientRects().length);
    if (!g || !first) return null;
    const top = first.getBoundingClientRect().top - g.top;
    const page = g.P > 0 ? Math.floor((top + 0.5) / g.P) * g.P : 0;
    const off = Math.round(((((top - page) % L) + L) % L) * 64) / 64;
    return off > 0.5 && off < L - 0.5 ? { margin: parseFloat(getComputedStyle(b).marginTop) || 0, off } : null;
  });
  blocks.forEach((b, i) => { if (pulls[i]) set(b, 'margin-top', pulls[i].margin - pulls[i].off); });
  // ... and what follows on the next line after its last
  const plans = blocks.map((b) => {
    const extra = toNextLine(b, L);
    return extra ? { margin: parseFloat(getComputedStyle(b).marginBottom) || 0, extra } : null;
  });
  blocks.forEach((b, i) => { if (plans[i]) set(b, 'margin-bottom', plans[i].margin + plans[i].extra); });
}

// A diagram (```mermaid, drawn by Obsidian) is as tall as it is drawn: the writing after it starts on
// the next ruled line. Measured, then set.
function roundDiagrams(root, undo) {
  const blocks = Array.from(root.querySelectorAll('.block-language-mermaid, pre.mermaid, div.mermaid, .math-block, mjx-container[display="true"]'))
    .filter((b) => b.getClientRects().length && b.closest('.lined-paper, .print') && !b.closest('.lp-card-paper, .internal-embed') && !b.parentElement.closest('.block-language-mermaid, .math-block'));
  if (!blocks.length) return;
  for (const b of blocks) if (b._lpPush) { b.style.removeProperty('margin-bottom'); b._lpPush = 0; }
  const L = px(blocks[0].closest('.markdown-preview-view, .print, .lined-paper') || root, 'var(--line)');
  if (!(L > 4)) return;
  const plans = blocks.map((b) => { const extra = toNextLine(b, L); return extra ? (parseFloat(getComputedStyle(b).marginBottom) || 0) + extra : null; });
  blocks.forEach((b, i) => {
    if (plans[i] === null) return;
    b.style.setProperty('margin-bottom', plans[i] + 'px', 'important');
    b._lpPush = 1;
    if (undo) undo.push({ t: 'prop', el: b, name: 'margin-bottom' });
  });
}

// Obsidian's HTML has line breaks between its blocks (inside a table: before the header, between the
// header and the rows, after them; round an embed in the notes). Where line breaks are kept as new
// lines (in callouts, so Enter writes a new line in the notes) each became an empty ruled line: a
// line above an embedded table, between its header and rows, and under it. Such a line break, with
// only blocks round it, is taken out. (Line breaks in your writing stay; never in code.)
const BLOCK_DISPLAY = /^(block|flow-root|flex|grid|table|table-row-group|table-header-group|table-footer-group|table-row|table-caption|list-item)$/;
// (and with Strict line breaks off, Obsidian ends each line with a <br> and keeps the line break after
// it: where line breaks are kept, both made a new line, so each line of the notes took two ruled
// lines. The line break after a <br> is taken out: the <br> is the new line.)
function dropBlankLines(root) {
  const blank = [], afterBr = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const prev = n.previousSibling;
    if (prev && prev.nodeName === 'BR' && /^\r?\n/.test(n.data) && !(n.parentElement && n.parentElement.closest('pre, code, textarea, .cm-editor'))) afterBr.push(n);
    if (/\S/.test(n.data) || !/[\n\r]/.test(n.data)) continue;
    const p = n.parentElement;
    if (!p || p.closest('pre, code, textarea, .cm-editor')) continue;
    if (p.matches('table, thead, tbody, tfoot, tr, colgroup')) { blank.push(n); continue; }
    blank.push(n);
  }
  const isBlock = (x) => !x || (x.nodeType === 3 && !/\S/.test(x.data)) || (x.nodeType === 8) ||
    (x.nodeType === 1 && BLOCK_DISPLAY.test(getComputedStyle(x).display));
  const drop = blank.filter((n) => n.parentElement.matches('table, thead, tbody, tfoot, tr, colgroup') ||
    (getComputedStyle(n.parentElement).display !== 'inline' && /pre/.test(getComputedStyle(n.parentElement).whiteSpace) && isBlock(n.previousSibling) && isBlock(n.nextSibling) &&
     (n.previousElementSibling || n.nextElementSibling)));
  for (const n of drop) n.remove();
  for (const n of afterBr) { if (!n.parentNode) continue; n.data = n.data.replace(/^\r?\n/, ''); if (!n.data) n.remove(); }
}

// A table written with an empty header row (Markdown needs one, so `| | |` over `|---|---|` is how
// a table without a header is written) has no header on the page: that row takes no line, and the
// table's first row is on the line the table starts on (reading view and the PDF; lined-paper.css:
// thead.lp-empty-head). An empty <th></th> is caught by the CSS alone; this also catches a header
// holding only spaces or a <br>.
function markEmptyHeads(root, undo) {
  // (and an empty row typed straight under the header, as a gap: left out; the setting "A line under
  // a table's header row" puts a gap there instead)
  for (const tb of root.querySelectorAll('thead + tbody')) {
    const row = tb.rows[0];
    if (!row || row.classList.contains('lp-empty-row') || tb.rows.length < 2) continue;
    if (row.textContent.trim() || row.querySelector('img, svg, input, .internal-embed, .math, mjx-container')) continue;
    row.classList.add('lp-empty-row');
    if (undo) undo.push({ t: 'cls', el: row, name: 'lp-empty-row' });
  }
  for (const head of root.querySelectorAll('thead')) {
    if (head.classList.contains('lp-empty-head')) continue;
    if (head.textContent.trim() || head.querySelector('img, svg, input, .internal-embed, .math, mjx-container')) continue;
    head.classList.add('lp-empty-head');
    if (undo) undo.push({ t: 'cls', el: head, name: 'lp-empty-head' });
  }
}

// The `![[Note#^id]]` line itself takes no room: an embed is a block of its own, which already ends
// its line, so the line break after it (a <br>, or the newline in the notes' Enter-is-a-new-line text)
// would add an empty line under it. That break is left out (reading view and the PDF).
function tidyEmbedLines(root, undo) {
  for (const e of root.querySelectorAll('.internal-embed[src*="#^"], .lp-embed-copy')) {
    if (e.closest('.markdown-embed:not(.lp-embed-copy) .markdown-embed')) continue;
    let n = e.nextSibling;
    while (n && n.nodeType === 3 && /^[ \t]*$/.test(n.data)) n = n.nextSibling;   // (spaces only)
    if (!n) continue;
    if (n.nodeType === 1 && n.tagName === 'BR' && n.style.display !== 'none') {
      n.style.setProperty('display', 'none', 'important');
      if (undo) undo.push({ t: 'prop', el: n, name: 'display' });
    } else if (n.nodeType === 3 && /^[ \t]*\n/.test(n.data)) {
      const was = n.data;
      n.data = n.data.replace(/^[ \t]*\n/, '');
      if (undo) undo.push({ t: 'text', node: n, data: was });
    }
  }
}

function unwrapCalloutEmbeds(root, undo) {
  for (const emb of root.querySelectorAll(SEL_EMBED)) {
    if (emb.closest('.lp-embed-unwrapped') || emb.parentElement.closest(SEL_EMBED)) continue;
    // the line the embed is on: its paragraph, wherever it is (top level, inside [!notes] or a
    // [!cue], another callout, a list item, ...)
    const line = emb.parentElement.closest('p') ||
      emb.parentElement.closest('li, .callout-content, .markdown-preview-section > div, .markdown-preview-view > div');
    if (!line) continue;
    // only an embed that is alone on its line (a summary's invisible copy from an earlier layout aside)
    const sizer = (n) => n.nodeType === 1 && n.matches('.cn-sum-sizer');
    const other = Array.from(line.querySelectorAll('*')).some((n) => !n.contains(emb) && !emb.contains(n) && n.tagName !== 'BR' && !n.closest('.cn-sum-sizer')) ||
      Array.from(line.childNodes).filter((n) => !sizer(n)).map((n) => n.textContent).join('').trim() !== emb.textContent.trim();
    if (other) continue;
    const src = embeddedCallout(emb);
    if (!src) continue;
    const copy = src.cloneNode(true);
    copy.classList.add('lp-embed-copy');
    for (const s of copy.querySelectorAll('.cn-sum-sizer')) s.remove();
    // a colour put around the embed (<font color="...">, <span style="color: ...">) colours the copy's text
    for (let n = emb.parentElement; n && n !== line.parentElement; n = n.parentElement) {
      const c = n.getAttribute('color') || n.style.color;
      if (c) { copy.style.color = c; break; }
    }
    let hidden;
    if (line.tagName === 'P') {
      // the copy takes the paragraph's place: first in a block of the note, as a typed callout is;
      // inside a callout just after the paragraph, so a callout that was the last thing in it still is
      for (const s of line.parentElement.querySelectorAll(':scope > .cn-sum-sizer')) s.remove(); // (made again for the copy)
      if (line.parentElement.matches('.markdown-preview-section > div, .markdown-preview-view > div')) line.before(copy);
      else line.after(copy);
      hidden = [line];
    } else {
      for (const s of line.querySelectorAll(':scope > .cn-sum-sizer')) s.remove();
      hidden = Array.from(line.children);
      line.prepend(copy);
    }
    if (undo) undo.push({ t: 'el', el: copy });
    for (const h of hidden) {
      h.classList.add('lp-embed-unwrapped');
      if (undo) undo.push({ t: 'cls', el: h, name: 'lp-embed-unwrapped' });
    }
  }
}

// ---------- bullets by the character typed: -  *  + ----------
// Markdown lists can start with -, * or +, and Obsidian shows them all alike. Each gets its own bullet
// here (Settings → Pen and paper: Bullets, Bullets typed with *, Bullets typed with +): every list
// item is marked lp-mark-dash / lp-mark-star / lp-mark-plus by the character it was typed with,
// found in the note's source (reading view and the PDF: the source Obsidian hands a post-processor;
// while editing: an editor extension marks the line).
const BULLET_LINE = /^\s*(?:>\s*)*([-*+])[ \t]/;
const RULE_LINE = /^\s*(?:>\s*)*([-*_])(?:[ \t]*\1){2,}[ \t]*$/;   // (---, ***: a rule, not a bullet)
const MARK_CLASS = { '-': 'lp-mark-dash', '*': 'lp-mark-star', '+': 'lp-mark-plus' };
function markBullets(el, ctx) {
  let info = null;
  try { info = ctx && ctx.getSectionInfo && ctx.getSectionInfo(el); } catch (e) { info = null; }
  if (!info || typeof info.text !== 'string') return;
  const marks = [];
  let fence = false;
  for (const l of info.text.split('\n').slice(info.lineStart, info.lineEnd + 1)) {
    if (/^\s*(?:>\s*)*(```|~~~)/.test(l)) { fence = !fence; continue; }
    if (fence || RULE_LINE.test(l)) continue;
    const m = BULLET_LINE.exec(l);
    if (m) marks.push(m[1]);
  }
  // (each bullet item in order; only when they pair up one to one)
  const lis = Array.from(el.querySelectorAll('ul > li')).filter((li) => !li.closest('.internal-embed, .markdown-embed, .lp-embed-copy'));
  if (!lis.length || lis.length !== marks.length) return;
  lis.forEach((li, i) => {
    for (const c of Object.values(MARK_CLASS)) if (c !== MARK_CLASS[marks[i]]) li.classList.remove(c);
    li.classList.add(MARK_CLASS[marks[i]]);
  });
}
// editing view: each list line marked by its bullet character (not in code)
function bulletEditorExtension() {
  let V, S, Lang;
  try { V = require('@codemirror/view'); S = require('@codemirror/state'); } catch (e) { return null; }
  try { Lang = require('@codemirror/language'); } catch (e) { Lang = null; }
  if (!V || !V.ViewPlugin || !V.Decoration || !S || !S.RangeSetBuilder) return null;
  const deco = Object.fromEntries(Object.entries(MARK_CLASS).map(([k, c]) => [k, V.Decoration.line({ class: c })]));
  const inCode = (state, pos) => {
    if (!Lang || !Lang.syntaxTree) return false;
    for (let n = Lang.syntaxTree(state).resolveInner(pos, 1); n; n = n.parent) if (/codeblock|code-block|fenced/i.test(n.type.name)) return true;
    return false;
  };
  const build = (view) => {
    const b = new S.RangeSetBuilder();
    if (!view.dom.closest('.lined-paper')) return b.finish();
    let seen = -1;
    for (const { from, to } of view.visibleRanges) {
      for (let pos = from; pos <= to;) {
        const line = view.state.doc.lineAt(pos);
        pos = line.to + 1;
        if (line.from <= seen) continue;
        seen = line.from;
        const m = BULLET_LINE.exec(line.text);
        if (m && !RULE_LINE.test(line.text) && !inCode(view.state, line.from)) b.add(line.from, line.from, deco[m[1]]);
      }
    }
    return b.finish();
  };
  return V.ViewPlugin.fromClass(class {
    constructor(view) { this.decorations = build(view); }
    update(u) { if (u.docChanged || u.viewportChanged) this.decorations = build(u.view); }
  }, { decorations: (v) => v.decorations });
}

// ---------- arrows: ->  <-  <->  =>  <=>  -->  <--  ~> ----------
// Typed in a note, each is drawn as an arrow (lined-paper.css "ARROWS"): in reading view and the PDF
// the text is put in a <span class="lp-arrow"> holding the drawing and, hidden, the typed text (so it
// still copies as typed); while editing, an editor extension shows the same drawing. Never in code.
const ARROW_RE = /<=>|<->|<--|-->|<-|->|=>|~>/g;
const ARROW_KIND = { '->': 'r', '<-': 'l', '<->': 'lr', '=>': 'dr', '<=>': 'dlr', '-->': 'long', '<--': 'longl', '~>': 'wave' };
const ARROW_SKIP = 'code, pre, kbd, samp, script, style, textarea, svg, .math, mjx-container, .lp-arrow, .cm-editor, .metadata-container, .frontmatter-container';
function arrowEl(src) {
  const kind = ARROW_KIND[src];
  const s = document.createElement('span');
  s.className = 'lp-arrow';
  s.dataset.arrow = kind;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', /long/.test(kind) ? '0 0 36 12' : '0 0 24 12');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const c of ['lp-a1', 'lp-a2', 'lp-a3']) {
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('class', c);
    svg.appendChild(p);
  }
  const t = document.createElement('span');
  t.className = 'lp-arrow-src';
  t.textContent = src;
  s.append(svg, t);
  return s;
}
function drawArrows(root) {
  const nodes = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    ARROW_RE.lastIndex = 0;
    if (!ARROW_RE.test(n.data)) continue;
    const p = n.parentElement;
    if (!p || p.closest(ARROW_SKIP)) continue;
    nodes.push(n);
  }
  for (const n of nodes) {
    const frag = document.createDocumentFragment();
    let last = 0;
    ARROW_RE.lastIndex = 0;
    for (let m; (m = ARROW_RE.exec(n.data));) {
      if (m.index > last) frag.appendChild(document.createTextNode(n.data.slice(last, m.index)));
      frag.appendChild(arrowEl(m[0]));
      last = m.index + m[0].length;
    }
    if (last < n.data.length) frag.appendChild(document.createTextNode(n.data.slice(last)));
    n.replaceWith(frag);
  }
}
// editing view: each arrow shown drawn, its text again while the cursor is on it (not in code)
function arrowEditorExtension() {
  let V, S, Lang;
  try { V = require('@codemirror/view'); S = require('@codemirror/state'); } catch (e) { return null; }
  try { Lang = require('@codemirror/language'); } catch (e) { Lang = null; }
  if (!V || !V.ViewPlugin || !V.Decoration || !V.WidgetType || !S || !S.RangeSetBuilder) return null;
  class ArrowWidget extends V.WidgetType {
    constructor(src) { super(); this.src = src; }
    eq(o) { return o.src === this.src; }
    toDOM() { return arrowEl(this.src); }
  }
  const inCode = (state, pos) => {
    if (!Lang || !Lang.syntaxTree) return false;
    for (let n = Lang.syntaxTree(state).resolveInner(pos, 1); n; n = n.parent) if (/code|math|comment|url|html/i.test(n.type.name)) return true;
    return false;
  };
  const off = () => document.body.classList.contains('lp-arrows-off');
  const build = (view) => {
    const b = new S.RangeSetBuilder();
    if (off() || !view.dom.closest('.lined-paper') || !view.dom.closest('.is-live-preview')) return b.finish();
    const sel = view.state.selection.ranges;
    let seen = -1;
    for (const { from, to } of view.visibleRanges) {
      for (let pos = from; pos <= to;) {
        const line = view.state.doc.lineAt(pos);
        pos = line.to + 1;
        if (line.from <= seen) continue;
        seen = line.from;
        ARROW_RE.lastIndex = 0;
        for (let m; (m = ARROW_RE.exec(line.text));) {
          const a = line.from + m.index, z = a + m[0].length;
          if (sel.some((r) => r.from <= z && r.to >= a) || inCode(view.state, a)) continue;
          b.add(a, z, V.Decoration.replace({ widget: new ArrowWidget(m[0]) }));
        }
      }
    }
    return b.finish();
  };
  return V.ViewPlugin.fromClass(class {
    constructor(view) { this.off = off(); this.decorations = build(view); }
    update(u) {
      const o = off();
      if (u.docChanged || u.viewportChanged || u.selectionSet || o !== this.off) { this.off = o; this.decorations = build(u.view); }
    }
  }, { decorations: (v) => v.decorations });
}

// ---------- coloured text: <font color="..."> ... </font>, <span style="color: ..."> ... </span> ----------
// Obsidian does not turn a [[link]] inside such a tag into a link everywhere (it can come out as
// plain text, or not at all). The plugin shows the text in its colour with the link working: in
// editing view through an editor extension, in reading view and the PDF by rebuilding the tag.
const COLOUR_RE = /<font\b[^>]*?\bcolor\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>(.*?)<\/font\s*>|<span\b([^>]*)>(.*?)<\/span\s*>|<mark\b([^>]*)>(.*?)<\/mark\s*>/gi;
// a pen mark: <span class="pen-circle"> (box, underline, wavy, scribble)
const PEN_CLASS_RE = /\bclass\s*=\s*(?:"[^"]*?\b(pen-(?:circle|box|underline|wavy|scribble))\b[^"]*"|'[^']*?\b(pen-(?:circle|box|underline|wavy|scribble))\b[^']*')/i;
const SAFE_COLOUR = /^[#\w(),.%\s-]+$/;
// a size: <span class="lp-big"> (small, big, huge), the writing on its line all the same
const SIZE_CLASS_RE = /\bclass\s*=\s*(?:"[^"]*?\b(lp-(?:small|big|huge))\b[^"]*"|'[^']*?\b(lp-(?:small|big|huge))\b[^']*')/i;
const TEXT_SIZES = [['small', 'small'], ['big', 'big'], ['huge', 'huge']];
// every coloured run in one line of source: where it is, where its text is, its colour
// where a tag opened at `at` closes, tags of its name inside it counted (a <span> in a <span>)
function tagEnd(text, at, name) {
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  re.lastIndex = at;
  let depth = 0;
  for (let m; (m = re.exec(text));) {
    depth += m[1] ? -1 : 1;
    if (!depth) return { inner: m.index, end: m.index + m[0].length };
  }
  return null;
}
function colourRuns(text) {
  const out = [];
  COLOUR_RE.lastIndex = 0;
  for (let m; (m = COLOUR_RE.exec(text));) {
    // (a span with a span in it: up to its own </span>)
    if (m[6] !== undefined && /<span\b/i.test(m[6])) {
      const e = tagEnd(text, m.index, 'span');
      if (!e) continue;
      const open = m[0].indexOf('>') + 1;
      m = Object.assign([text.slice(m.index, e.end)], m, { 0: text.slice(m.index, e.end), 6: text.slice(m.index + open, e.inner), index: m.index });
      COLOUR_RE.lastIndex = e.end;
    }
    let colour = '', inner, mark = '';
    if (m[4] !== undefined) { colour = m[1] ?? m[2] ?? m[3]; inner = m[4]; }
    else if (m[8] !== undefined) {
      // <mark class="hl-pink">: a highlighter of that colour
      const h = /\bclass\s*=\s*["'][^"']*?\b(hl-(?:yellow|green|pink|blue|orange))\b/i.exec(m[7]);
      if (!h) continue;
      mark = 'cm-highlight ' + h[1].toLowerCase(); inner = m[8];
    } else {
      const st = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[5]);
      const c = st && /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(st[1] ?? st[2] ?? '');
      const p = PEN_CLASS_RE.exec(m[5]);
      const z = SIZE_CLASS_RE.exec(m[5]);
      if (!c && !p && !z) continue;
      if (c) colour = c[1].trim();
      mark = [p && (p[1] || p[2]), z && (z[1] || z[2])].filter(Boolean).join(' ').toLowerCase();
      inner = m[6];
    }
    if (colour && !SAFE_COLOUR.test(colour)) continue;
    const innerFrom = m.index + m[0].indexOf('>') + 1;
    out.push({ from: m.index, to: m.index + m[0].length, innerFrom, innerTo: innerFrom + inner.length, colour, inner, mark });
  }
  return out;
}
const LINK_RE = /(!?)\[\[([^\[\]|]+?)(?:\|([^\[\]]*))?\]\]/g;
// what Obsidian shows for a link: its alias, or "note > heading"
function linkLabel(target, alias) {
  if (alias) return alias;
  const [file, ...sub] = target.split('#');
  return sub.length ? [file, ...sub.filter(Boolean)].filter(Boolean).join(' > ') : file;
}
// fill `parent` with `inner` (the source between the tags): text, **bold**, and [[links]]
function fillColoured(parent, inner, open, nested) {
  // (a coloured, marked or sized run inside: a span of its own, filled the same way)
  const runs = colourRuns(inner);
  if (runs.length) {
    let last = 0;
    for (const r of runs) {
      fillColoured(parent, inner.slice(last, r.from), open, true);
      const s = document.createElement('span');
      s.className = 'lp-colour' + (r.mark ? ' ' + r.mark : '');
      if (r.colour) s.style.color = PEN_VAR[r.colour.toLowerCase()] || r.colour;
      fillColoured(s, r.inner, open, true);
      parent.appendChild(s);
      last = r.to;
    }
    fillColoured(parent, inner.slice(last), open, true);
    if (!nested) drawArrows(parent);
    return;
  }
  const text = (str) => {
    str.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (!part) return;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        const b = document.createElement('strong');
        b.textContent = part.slice(2, -2);
        parent.appendChild(b);
      } else parent.appendChild(document.createTextNode(part));
    });
  };
  let last = 0;
  LINK_RE.lastIndex = 0;
  for (let m; (m = LINK_RE.exec(inner));) {
    text(inner.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1]) { text(m[0]); continue; } // (an embed: left as it is)
    const a = document.createElement('a');
    a.className = 'internal-link';
    a.setAttribute('data-href', m[2]);
    a.setAttribute('href', m[2]);
    a.textContent = linkLabel(m[2], m[3]);
    if (open) {
      // (mousedown: in editing view the editor would otherwise move the cursor into the tag first)
      a.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
      a.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(m[2], e); });
    }
    parent.appendChild(a);
  }
  text(inner.slice(last));
  if (!nested) drawArrows(parent);   // (an arrow in a colour: drawn, in that colour)
}
// reading view / PDF: a coloured tag whose [[link]] did not come out as a link is rebuilt from the
// note's source (or from its own text, when the link was left there as plain text)
function fixColouredLinks(el, ctx, open) {
  const tags = Array.from(el.querySelectorAll('font[color], span[style*="color"]'));
  if (!tags.length) return;
  let runs = [];
  try {
    const info = ctx && ctx.getSectionInfo && ctx.getSectionInfo(el);
    if (info) runs = colourRuns(info.text.split('\n').slice(info.lineStart, info.lineEnd + 1).join('\n')).filter((r) => r.colour);
  } catch (e) { /* no source: use the tag's own text */ }
  tags.forEach((tag, i) => {
    if (tag._lpFixed || tag.querySelector('a, .internal-embed')) return;
    const run = runs.length === tags.length ? runs[i] : null;
    let inner = run && /\[\[/.test(run.inner) ? run.inner : null;
    if (inner === null && /\[\[[^\]]+\]\]/.test(tag.textContent)) inner = tag.textContent;
    if (inner === null || /!\[\[/.test(inner)) return;
    tag.textContent = '';
    fillColoured(tag, inner, open);
    tag._lpFixed = true;
  });
}
// editing view: an editor extension (CodeMirror 6) that shows each coloured tag as its coloured
// text, links working, and the source again while the cursor is in it
function colourEditorExtension(plugin) {
  let V, S;
  try { V = require('@codemirror/view'); S = require('@codemirror/state'); } catch (e) { return null; }
  if (!V || !V.ViewPlugin || !V.Decoration || !V.WidgetType || !S || !S.RangeSetBuilder || !S.Prec) return null;
  let infoField = null;
  try { infoField = require('obsidian').editorInfoField || null; } catch (e) { /* older Obsidian */ }
  const open = (view) => (href, e) => {
    let path = '';
    try { const info = infoField && view.state.field(infoField, false); path = (info && info.file && info.file.path) || ''; } catch (err) { /* */ }
    plugin.app.workspace.openLinkText(href, path, !!(e && (e.ctrlKey || e.metaKey)));
  };
  class ColourWidget extends V.WidgetType {
    constructor(run, opener) { super(); this.run = run; this.opener = opener; }
    eq(o) { return o.run.colour === this.run.colour && o.run.inner === this.run.inner && o.run.mark === this.run.mark; }
    toDOM() {
      const s = document.createElement('span');
      s.className = 'lp-colour' + (this.run.mark ? ' ' + this.run.mark : '');
      if (this.run.colour) s.style.color = PEN_VAR[this.run.colour.toLowerCase()] || this.run.colour;
      fillColoured(s, this.run.inner, this.opener);
      return s;
    }
    ignoreEvent(e) { return !!(e.target && e.target.closest && e.target.closest('a')); }
  }
  const build = (view) => {
    const b = new S.RangeSetBuilder();
    if (!view.dom.closest('.lined-paper')) return b.finish();
    const live = !!view.dom.closest('.is-live-preview');
    const sel = view.state.selection.ranges;
    const opener = open(view);
    let seen = -1;
    for (const { from, to } of view.visibleRanges) {
      for (let pos = from; pos <= to;) {
        const line = view.state.doc.lineAt(pos);
        pos = line.to + 1;
        if (line.from <= seen) continue;
        seen = line.from;
        for (const r of colourRuns(line.text)) {
          const a = line.from + r.from, z = line.from + r.to;
          if (live && !sel.some((s) => s.from <= z && s.to >= a)) {
            b.add(a, z, V.Decoration.replace({ widget: new ColourWidget(r, opener) }));
          } else if (r.innerTo > r.innerFrom) {
            b.add(line.from + r.innerFrom, line.from + r.innerTo, V.Decoration.mark({ class: 'lp-colour' + (r.mark ? ' ' + r.mark : ''), attributes: r.colour ? { style: 'color: ' + r.colour } : {} }));
          }
        }
      }
    }
    return b.finish();
  };
  return S.Prec.highest(V.ViewPlugin.fromClass(class {
    constructor(view) { this.on = !!view.dom.closest('.lined-paper'); this.decorations = build(view); }
    update(u) {
      const on = !!u.view.dom.closest('.lined-paper');
      if (u.docChanged || u.viewportChanged || u.selectionSet || on !== this.on) { this.on = on; this.decorations = build(u.view); }
    }
  }, { decorations: (v) => v.decorations }));
}

// whether a batch of DOM changes changed the note (not just moved blocks that are already there)
function changedNote(recs) {
  const added = new Set(), removed = new Set();
  for (const r of recs) {
    if (r.type !== 'childList') return true;
    for (const n of r.removedNodes) { if (added.has(n)) added.delete(n); else removed.add(n); }
    for (const n of r.addedNodes) { if (removed.has(n)) removed.delete(n); else added.add(n); }
  }
  // what is left: nodes that really came or went (a node moved within the note shows up in both)
  const real = (n) => !(n.nodeType === 3 && !n.textContent.trim()) && !(n.nodeType === 1 && n.matches('.lp-sheet, .lp-hdr, .lp-auto-break, .lp-probe, .lp-prop-date'));
  return [...added].some(real) || [...removed].some(real);
}

// Obsidian puts its blocks back next to each other as it builds and rebuilds a long note: the rest
// of a block continued on the next sheet (.lp-cont) can end up further down, after other blocks,
// which would shift everything after it (and as a block only moved, no new layout comes). Each
// continuation goes straight back right after the block it continues.
function keepOrder(view) {
  const top = view.scrollTop;
  let moved = false;
  for (const w of view.querySelectorAll('.lp-cont')) {
    if (w._lpAfter && w._lpAfter.isConnected && w.parentNode === w._lpAfter.parentNode && w.previousElementSibling !== w._lpAfter) { w._lpAfter.after(w); moved = true; }
  }
  // (putting it back changes nothing on the page; the browser must not scroll for it)
  if (moved && view.scrollTop !== top) view.scrollTop = top;
}

// the first block at the top of the screen in a reading view (to keep it where it is)
function screenAnchor(scroller) {
  const sizer = scroller.querySelector('.markdown-preview-sizer');
  if (!sizer) return null;
  const top = scroller.getBoundingClientRect().top;
  for (const b of sizer.children) {
    if (b.matches('.markdown-preview-pusher, .mod-header, .lp-sheet, .lp-hdr, .lp-cont')) continue;   // (one of Obsidian's own blocks)
    const r = b.getBoundingClientRect();
    if (r.height && r.bottom > top) return b;
  }
  return null;
}
// put back the sections Obsidian took off the page, in their places (only ones it has already
// built, and not ones it now uses elsewhere); the spacer then holds no room any more
function putSectionsBack(r) {
  const secs = r.sections, sizer = r.sizerEl;
  if (!Array.isArray(secs) || !sizer) return;
  let prev = (r.header && r.header.el && r.header.el.parentNode === sizer && r.header.el) ||
    (r.pusherEl && r.pusherEl.parentNode === sizer && r.pusherEl) || null;
  let all = true;
  // (a folded heading: the sections under it, down to the next heading as big or bigger, are folded
  // away by Obsidian, and stay away)
  const level = (el) => { const h = el.querySelector(':scope > :is(h1, h2, h3, h4, h5, h6)'); return h ? +h.tagName[1] : 0; };
  const folded = (el) => el.classList.contains('is-collapsed') || !!el.querySelector(':scope > :is(h1, h2, h3, h4, h5, h6).is-collapsed');
  let fold = 0;
  for (const s of secs) {
    const el = s && s.el;
    if (!el) continue;
    const lv = level(el);
    if (fold && (!lv || lv > fold)) continue;
    fold = lv && folded(el) ? lv : 0;
    if (el.parentNode === sizer) { prev = el; continue; }
    if (el.parentNode || !el.childNodes.length) { all = false; continue; }
    if (prev) prev.after(el); else sizer.prepend(el);
    prev = el;
  }
  if (all && r.pusherEl) r.pusherEl.style.marginBottom = '0px';
}

// ---------- commands ----------
// Commands for the command palette; give them hotkeys in Settings → Hotkeys (search "Lined Paper").
// Two kinds: ones that make the open note lined paper / Cornell notes (its cssclasses property), and
// ones that type a block at the cursor ("|" in a template is where the cursor goes).

// the note's cssclasses with lined paper set to `kind` ('lined', 'cornell' or 'off'); other classes kept.
// (cssclasses may be a list, a single word or "a, b"; the old `cssclass` property is folded in)
function paperClasses(fm, kind) {
  const list = [];
  for (const v of [fm.cssclasses, fm.cssclass]) {
    for (const c of Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : []) {
      if (c && !list.includes(String(c))) list.push(String(c));
    }
  }
  const rest = list.filter((c) => c !== 'lined-paper' && c !== 'cornell');
  const paper = kind === 'cornell' ? ['lined-paper', 'cornell'] : kind === 'lined' ? ['lined-paper'] : [];
  return [...paper, ...rest];
}

// a note's cssclasses with dark-paper or light-paper (the other one taken away), the rest kept
function noteThemeClasses(fm, theme) {
  const raw = fm.cssclasses !== undefined ? fm.cssclasses : fm.cssclass;
  const list = (Array.isArray(raw) ? raw : String(raw || '').split(/[\s,]+/)).map(String).filter(Boolean);
  return [...list.filter((c) => c !== 'dark-paper' && c !== 'light-paper'), theme + '-paper'];
}

// today, written like "26 Oct 2026" (moment comes with Obsidian)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const today = () => {
  if (globalThis.moment) return globalThis.moment().locale('en').format('D MMM YYYY');
  const d = new Date();
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
// a date property, written like "26 Oct 2026" (a date as 2026-10-26, with or without a time;
// anything else is shown as written)
function formatDate(v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) v = v[0];
  const str = String(v).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(str);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
  return str.slice(0, 40);
}
// the date of a note: its `date` property (any capitals), else `created`
function dateKey(fm) {
  if (!fm || typeof fm !== 'object') return null;
  const keys = Object.keys(fm);
  return keys.find((x) => /^date$/i.test(x)) || keys.find((x) => /^created([ _-]?(at|on))?$/i.test(x)) || null;
}
// a date as shown ("23 Dec 2026", or 2026-12-23): the day, '2026-12-23' ('' when it is not one)
function dayOf(text) {
  const t = String(text || '').trim();
  const iso = isoDate(t);
  if (iso) return iso;
  const m = /^(\d{1,2}) (\w{3}) (\d{4})$/.exec(t);
  const k = m ? MONTHS.indexOf(m[2]) : -1;
  return k < 0 ? '' : `${m[3]}-${String(k + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
// Dates on the calendar. notes: [{ path, name, fm, titles }] → { '2026-12-23': ['- [[Lesson#IVF|IVF]] · Lesson'] }:
// a note's date for its first title (the note itself without one), each page date for its title.
function calendarLinks(notes) {
  const days = {};
  const add = (d, line) => { if (d) (days[d] = days[d] || []).push(line); };
  for (const n of notes) {
    const target = n.path.replace(/\.md$/i, ''), k = dateKey(n.fm);
    const first = k ? dayOf(formatDate(n.fm[k])) : '';
    const link = (t) => {
      const shown = titleKey(t) || n.name;
      const head = String(t || '').replace(/[#|^[\]]/g, ' ').replace(/\s+/g, ' ').trim();
      return `- [[${target}${head ? '#' + head : ''}|${shown.replace(/[|\]]/g, '')}]]${shown === n.name ? '' : ' · ' + n.name}`;
    };
    if (!n.titles.length) { add(first, link('')); continue; }
    const pages = pageDatesFor(n.titles, n.fm['page-dates']);
    n.titles.forEach((t, i) => add(i ? dayOf(formatDate(pages[i])) : first, link(t)));
  }
  for (const d of Object.keys(days)) days[d] = [...new Set(days[d])];
  return days;
}
// a daily note's text with its links (the part the plugin keeps) put in, changed or taken out
const DAY_LINKS_RE = /\n*%% lp-dates %%[\s\S]*?%% \/lp-dates %%\n?/;
function withDayLinks(text, lines) {
  const block = lines.length ? ['%% lp-dates %%', ...lines, '%% /lp-dates %%'].join('\n') : '';
  const rest = String(text || '').replace(DAY_LINKS_RE, '\n').replace(/\s*$/, '');
  return block ? (rest ? rest + '\n\n' : '') + block + '\n' : (rest ? rest + '\n' : '');
}
function frontmatterDate(fm) {
  const k = dateKey(fm);
  return k ? formatDate(fm[k]) : '';
}
// a date property's value as YYYY-MM-DD for the date picker ('' when it is not a date like that)
function isoDate(v) {
  if (Array.isArray(v)) v = v[0];
  const m = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/.exec(String(v === null || v === undefined ? '' : v).trim());
  return m ? m[1] : '';
}
// The date in a title bar's corner comes from the note's properties: the note's title (page 1)
// shows its `date`, and the title of every later page (a # title that starts a new page) its own
// date from the `page-dates` list (the 2nd # title the 1st date, the 3rd # title the 2nd ...), or
// the note's date when it has none. The plugin puts it into the title on the page, never into the
// note, so the title line stays just `# Title`. A date written in a title
// (<span class="paper-date">) is used as it is. Idempotent.
const noteTitles = (root) => Array.from(root.querySelectorAll('h1')).filter((h) => !h.closest('.markdown-embed, .internal-embed, .callout'));
function showDates(root, first, pages) {
  const titles = noteTitles(root);
  const want = new Map();
  titles.forEach((h, i) => {
    const b = h.parentElement;
    const page = i === 0 || (b && (breaksBefore(b) || nextPageBlock(b.previousElementSibling)));
    const date = page ? ((i > 0 && formatDate((pages || [])[i - 1])) || first) : '';
    if (date && !h.querySelector('.paper-date:not(.lp-prop-date)')) want.set(h, [date, i]);
  });
  for (const d of root.querySelectorAll('.lp-prop-date')) if (!want.has(d.parentElement)) d.remove();
  for (const [h, [date, i]] of want) {
    let d = h.querySelector(':scope > .lp-prop-date');
    if (!d) {
      d = document.createElement('span');
      d.className = 'paper-date lp-prop-date';
      d.setAttribute('contenteditable', 'false');
      h.appendChild(d);
    }
    if (d.textContent !== date) d.textContent = date;
    if (d.dataset.lpPage !== String(i)) d.dataset.lpPage = String(i);
  }
}
const showDate = (root, date) => showDates(root, date, []);
// The PDF export: Obsidian renders the note bit by bit and prints it straight away, so each part gets
// its date as it is rendered (a markdown post-processor), from the note's properties Obsidian hands
// over (ctx.frontmatter) and the note's source (ctx.getSectionInfo): which # title of the note this
// is, and whether it starts a page (every # title after the first, with "Start a new page at every
// # title" on, or one under a [!nextpage]).
function sectionDates(el, ctx, fm) {
  const hs = noteTitles(el);
  if (!hs.length || !fm) return;
  const first = frontmatterDate(fm);
  let pages = listValue(Array.isArray(fm['page-dates']) ? fm['page-dates'] : []);
  let lines = null, start = 0;
  try {
    const info = ctx && ctx.getSectionInfo && ctx.getSectionInfo(el);
    if (info && typeof info.text === 'string') { lines = info.text.split('\n'); start = info.lineStart; }
  } catch (e) { /* no source */ }
  if (!lines) {
    // no source: the whole export, once this part is in it (which titles start a page is on the page
    // then); a part not in it yet: its title gets the note's date (put right with the rest later)
    const pr = el.closest('.print');
    if (pr) { autoBreaks(pr); showDates(pr, first, pageDatesFor(noteTitles(pr).map((h) => { const c = h.cloneNode(true); c.querySelectorAll('.paper-date, .lp-prop-date').forEach((d) => d.remove()); return c.textContent; }), fm['page-dates']).slice(1)); return; }
    for (const h of hs) sectionDates(h.parentElement || h, { getSectionInfo: () => ({ text: '# x', lineStart: 0 }) }, { date: fm[dateKey(fm)] });
    return;
  }
  // the # titles of the note, in order, with whether each starts a page
  const titles = [];
  let i = 0, fence = false;
  if (lines[0] === '---') { for (i = 1; i < lines.length && !/^(---|\.\.\.)\s*$/.test(lines[i]); i++); i++; }
  const auto = !document.body.classList.contains('lp-no-auto-break');
  for (let prev = ''; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    else if (!fence && /^# /.test(l)) titles.push({ line: i, text: l.slice(2), page: !titles.length || auto || /\[!nextpage\]/i.test(prev) });
    if (l.trim()) prev = l;
  }
  pages = pageDatesFor(titles.map((t) => t.text), fm['page-dates']).slice(1);
  const mine = titles.filter((t) => t.line >= start);
  hs.forEach((h, k) => {
    const t = mine[k];
    if (!t || h.querySelector('.paper-date:not(.lp-prop-date)')) return;
    const n = titles.indexOf(t);
    const date = t.page ? ((n > 0 && formatDate(pages[n - 1])) || first) : '';
    let d = h.querySelector(':scope > .lp-prop-date');
    if (!date) { if (d) d.remove(); return; }
    if (!d) {
      d = document.createElement('span');
      d.className = 'paper-date lp-prop-date';
      d.setAttribute('contenteditable', 'false');
      h.appendChild(d);
    }
    if (d.textContent !== date) d.textContent = date;
    d.dataset.lpPage = String(n);
  });
}
// a list property's items ('' for none)
const listValue = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v]).map((x) => (x === null || x === undefined ? '' : String(x)));
// The dates of the later pages are kept by their # title, so a date stays with its page whatever
// is added, moved or taken out round it:
//     page-dates:
//       - IVF — 2026-11-19
//       - Abortion — 2026-11-26
// a list, as Obsidian's Properties shows one (a title written twice: the second "Abortion (2)"). The
// older ones are read too, and turned into this the next time the note changes: a map (IVF:
// 2026-11-19, which Properties could only show as {"IVF": …}) and a list of dates by place.
const PAGE_DATE_SEP = ' — ';
// page-dates as title → date, whichever way it is written; null: an older list by place
function pageDatesEntries(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return Object.entries(v).map(([k, d]) => [String(k), d === null || d === undefined ? '' : String(d)]);
  const list = listValue(v).filter((x) => x.trim());
  if (!list.length || !list.every((x) => x.includes(PAGE_DATE_SEP))) return null;
  return list.map((x) => { const i = x.lastIndexOf(PAGE_DATE_SEP); return [x.slice(0, i).trim(), x.slice(i + PAGE_DATE_SEP.length).trim()]; });
}
// title → date as the property is written: the list ("IVF — 2026-11-19"); null when there are none
const pageDatesList = (map) => (map && Object.keys(map).length ? Object.entries(map).map(([k, d]) => k + PAGE_DATE_SEP + d) : null);
const titleKey = (raw) => String(raw || '').replace(/<span[^>]*paper-date[\s\S]*?<\/span>/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_=~`]/g, '').replace(/\s+/g, ' ').trim();
function titleKeys(titles) {
  const seen = {};
  return titles.map((t) => { const k = titleKey(t) || 'Untitled'; seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${k} (${seen[k]})` : k; });
}
// the same title, renamed a little (a word changed, added or taken off), or a title just written
const renamed = (from, to) => {
  if (!from || from === 'Untitled') return true;
  const a = from.toLowerCase(), b = to.toLowerCase();
  if (a.includes(b) || b.includes(a)) return true;
  const wa = new Set(a.split(/\W+/).filter(Boolean)), wb = b.split(/\W+/).filter(Boolean);
  return wb.filter((w) => wa.has(w)).length * 2 >= Math.max(wa.size, wb.length);
};
// each # title's own date ('' none: the note's date), for the note's # titles in order (the first is
// the note's own title: its date is the date property)
function pageDatesFor(titles, v) {
  const out = titles.map(() => '');
  if (v === null || v === undefined || v === '') return out;
  const entries = pageDatesEntries(v);
  if (!entries) { const list = listValue(v); titles.forEach((t, i) => { if (i) out[i] = list[i - 1] || ''; }); return out; }
  const keys = titleKeys(titles);
  const used = new Set();
  keys.forEach((k, i) => { if (!i) return; const n = entries.findIndex(([key], j) => !used.has(j) && key === k); if (n >= 0) { used.add(n); out[i] = entries[n][1]; } });
  // (a title renamed, or one just written: the date left over that was its)
  keys.forEach((k, i) => {
    if (!i || out[i]) return;
    const n = entries.findIndex(([key], j) => !used.has(j) && renamed(key, k));
    if (n >= 0) { used.add(n); out[i] = entries[n][1]; }
  });
  return out;
}
// page-dates as it should be for these titles: each later page's title with its date (a title taken
// out: its date with it); null when there are none
function pageDatesMap(titles, v) {
  const dates = pageDatesFor(titles, v), keys = titleKeys(titles), out = {};
  keys.forEach((k, i) => { if (i && dates[i]) out[k] = dates[i]; });
  return Object.keys(out).length ? out : null;
}

// the note's date property, set to today (YYYY-MM-DD) if it has none, through the editor (the
// cursor stays where it was)
function setDateProperty(editor) {
  const iso = globalThis.moment ? globalThis.moment().format('YYYY-MM-DD') : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const cur = editor.getCursor();
  const n = editor.lineCount();
  if (editor.getLine(0) === '---') {
    let end = -1;
    for (let i = 1; i < n; i++) if (/^(---|\.\.\.)\s*$/.test(editor.getLine(i))) { end = i; break; }
    if (end > 0) {
      for (let i = 1; i < end; i++) if (/^(date|created)\s*:/i.test(editor.getLine(i))) return;
      editor.replaceRange(`date: ${iso}\n`, { line: end, ch: 0 });
      editor.setCursor({ line: cur.line + (cur.line >= end ? 1 : 0), ch: cur.ch });
      return;
    }
  }
  editor.replaceRange(`---\ndate: ${iso}\n---\n`, { line: 0, ch: 0 });
  editor.setCursor({ line: cur.line + 3, ch: cur.ch });
}
// a new page's own date: today into the note's `page-dates` list, at the place of the # title
// written at the cursor (the list keeps the dates of the pages after it with their pages). Through
// the editor; the cursor stays where it was.
function addPageDate(editor) {
  const iso = globalThis.moment ? globalThis.moment().format('YYYY-MM-DD') : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const cur = editor.getCursor();
  const n = editor.lineCount();
  // the frontmatter (setDateProperty has made one)
  if (editor.getLine(0) !== '---') return;
  let end = -1;
  for (let i = 1; i < n; i++) if (/^(---|\.\.\.)\s*$/.test(editor.getLine(i))) { end = i; break; }
  if (end < 0) return;
  // the note's # titles (not in code), and which one is at the cursor
  const titles = [];
  let at = -1, fence = false;
  for (let i = end + 1; i < n; i++) {
    const l = editor.getLine(i);
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    else if (!fence && /^# /.test(l)) { if (i <= cur.line) at = titles.length; titles.push(l.slice(2)); }
  }
  if (at < 1) return;   // (the note's own title: its date is the date property)
  // page-dates as it is: a map (title: date), or the list of older versions
  let from = -1, to = -1, v = null;
  for (let i = 1; i < end; i++) {
    const m = /^page-dates\s*:\s*(.*)$/i.exec(editor.getLine(i));
    if (!m) continue;
    from = i; to = i + 1;
    const inline = m[1].trim();
    const unq = (x) => x.trim().replace(/^["']|["']$/g, '');
    if (inline.startsWith('[')) v = inline.replace(/^\[|\]$/g, '').split(',').map(unq).filter((x, k, a) => x || a.length > 1);
    else if (inline) v = [unq(inline)];
    while (to < end && /^\s+\S/.test(editor.getLine(to))) {
      const l = editor.getLine(to);
      const item = /^\s+-\s*(.*)$/.exec(l), pair = /^\s+("(?:[^"\\]|\\.)*"|'[^']*'|[^:]+?)\s*:\s*(.*)$/.exec(l);
      if (item) (v = Array.isArray(v) ? v : []).push(unq(item[1]));
      else if (pair) { v = v && !Array.isArray(v) ? v : {}; v[pair[1].startsWith('"') ? JSON.parse(pair[1]) : unq(pair[1])] = unq(pair[2]); }
      to++;
    }
    break;
  }
  // (the titles before this one with their dates as they are; this one: today)
  const others = titles.slice();
  others.splice(at, 1);
  const map = pageDatesMap(others, v) || {};
  const keys = titleKeys(titles);
  const out = {};
  keys.forEach((k, i) => { if (i === at) out[k] = iso; else if (i) { const ok = titleKeys(others)[i < at ? i : i - 1]; if (map[ok]) out[k] = map[ok]; } });
  // (a list, as Properties shows one: "- IVF — 2026-11-19"; quoted where YAML needs it)
  const yamlItem = (x) => (/:\s|^[\s'"[\]{}&*!|>%@`#,?-]|\s#|\s$/.test(x) ? JSON.stringify(x) : x);
  const lines = ['page-dates:', ...(pageDatesList(out) || []).map((x) => `  - ${yamlItem(x)}`)];
  const text = lines.join('\n') + '\n';
  if (from < 0) { editor.replaceRange(text, { line: end, ch: 0 }); from = end; to = end; }
  else editor.replaceRange(text, { line: from, ch: 0 }, { line: to, ch: 0 });
  editor.setCursor({ line: cur.line + lines.length - (to - from), ch: cur.ch });
}
// (every block written in a quote of its own, `>> [!…]`, like the cue / notes groups)
const TEMPLATES = {
  title: (title) => `# ${title}\n|`,
  cornell: (title) => `# ${title}\n\n>> [!question] Question\n>> |\n\n>> [!cue]\n>> \n>\n>> [!notes]\n>> \n\n>> [!summary] Summary\n>> \n`,
  group: () => '>> [!cue]\n>> |\n>\n>> [!notes]\n>> \n',
  question: () => '>> [!question] Question\n>> |\n',
  summary: () => '>> [!summary] Summary\n>> |\n',
  wide: () => '>> [!wide]\n>> |\n',
  divider: () => '>> [!divider]\n\n|',
  nextpage: () => '>> [!nextpage]\n\n|',
};
// the pens (lined-paper.css "PEN COLOURS": each shown as var(--pen-…), lighter in dark theme)
const COLOURS = [['blue', '#1e4fbf'], ['red', '#c62828'], ['green', '#2e7d32'], ['purple', '#6a1b9a'], ['orange', '#d84315']];
// Default hotkeys, by family (a hotkey you set yourself in Settings → Hotkeys wins). Mod = Ctrl
// (Cmd on a Mac). No two are the same, and none is one of Obsidian's own. (A definition linked, not
// embedded, is Alt + Shift + F, next to its embedded one, Alt + F.)
//   Insert:     Alt + letter
//   Pen:        Mod + Alt + letter
//   Highlight:  Alt + Shift + letter
//   Mark:       Mod + Alt + Shift + letter
// (the Paper: and Note: commands have none: give them one in Settings → Hotkeys)
const HK = (mods) => (key) => [{ modifiers: mods, key }];
const ALT = HK(['Alt']), PEN = HK(['Mod', 'Alt']), HL = HK(['Alt', 'Shift']), MARK = HK(['Mod', 'Alt', 'Shift']), STUDY = HK(['Mod', 'Shift']);
const HOTKEYS = {
  'insert-cue-notes': ALT('n'), 'insert-summary': ALT('c'), 'insert-question': ALT('q'), 'insert-title': ALT('t'),
  'insert-divider': ALT('d'), 'insert-nextpage': ALT('p'), 'insert-wide': ALT('w'), 'insert-cornell-page': ALT('l'),
  'insert-task': ALT('k'), 'insert-arrow': ALT('a'), 'insert-arrow-double': ALT('e'), 'insert-arrow-wavy': ALT('v'),
  'insert-diagram': ALT('m'), 'ask-ai': ALT('i'), 'insert-cue-from-selection': ALT('u'),
  'insert-math': ALT('='), 'insert-symbol': ALT('s'),
  'insert-definition': ALT('f'), 'insert-definition-link': HL('f'), 'insert-quote': ALT('o'), 'add-revised': ALT('r'),
  'colour-red': PEN('r'), 'colour-blue': PEN('b'), 'colour-green': PEN('g'), 'colour-orange': PEN('o'), 'colour-purple': PEN('p'),
  'remove-colour': PEN('x'),
  'highlighter-yellow': HL('y'), 'highlighter-orange': HL('o'), 'highlighter-blue': HL('b'), 'highlighter-green': HL('g'),
  'highlighter-pink': HL('p'), 'highlighter': HL('h'), 'remove-highlight': HL('x'),
  'pen-circle': MARK('c'), 'pen-box': MARK('b'), 'pen-underline': MARK('u'), 'pen-wavy': MARK('w'), 'pen-scribble': MARK('s'),
  'cross-out': MARK('k'), 'remove-marks': MARK('x'), 'remove-all-styles': MARK('a'),
  'size-small': MARK('1'), 'size-big': MARK('2'), 'size-huge': MARK('3'), 'size-normal': MARK('0'),
  'review': STUDY('r'), 'review-cards': STUDY('s'), 'cue-cards': STUDY('k'), 'show-cue-cards': STUDY('b'),
};
// the families, in order: their keys, what their commands start with, and what they are for
const HOTKEY_FAMILIES = [
  { mods: 'Alt', prefix: 'Insert: ', name: 'Insert', what: 'cues, titles, pages, definitions, quotes, arrows, diagrams, maths' },
  { mods: 'Mod+Alt', prefix: 'Pen: ', name: 'Pen', what: 'write in a colour (first letter of the colour; X: remove)' },
  { mods: 'Alt+Shift', prefix: 'Highlight: ', name: 'Highlight', what: 'a highlighter (first letter of the colour; H: yours; X: remove)' },
  { mods: 'Mod+Alt+Shift', prefix: 'Mark: ', name: 'Mark', what: 'circle, box, underline, wavy, scribble, cross out (X: remove); text size 1 small, 2 big, 3 huge, 0 normal' },
  { mods: 'Mod+Shift', prefix: 'Note: ', name: 'Study', what: 'review, study the cards, make cue cards, cards beside the note' },
];
// a hotkey as it reads on this computer: Alt+N, Ctrl+Alt+B (Windows / Linux), ⌥N, ⌘⌥B (Mac)
function hotkeyText(h, mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')) {
  if (!h) return '';
  const key = h.key === '=' ? '=' : String(h.key).length === 1 ? String(h.key).toUpperCase() : h.key;
  const names = mac ? { Mod: '⌘', Ctrl: '⌃', Meta: '⌘', Alt: '⌥', Shift: '⇧' } : { Mod: 'Ctrl', Ctrl: 'Ctrl', Meta: 'Win', Alt: 'Alt', Shift: 'Shift' };
  const order = ['Mod', 'Ctrl', 'Meta', 'Alt', 'Shift'];
  const mods = order.filter((m) => (h.modifiers || []).includes(m)).map((m) => names[m]);
  return mac ? mods.join('') + key : mods.concat(key).join('+');
}
// the highlighters of the "Highlighter: …" commands, <mark class="hl-…">
const HIGHLIGHTERS = ['yellow', 'green', 'pink', 'blue', 'orange'];
// the marks of the "Pen: …" commands, <span class="pen-…">
const PEN_MARKS = [['circle', 'circle'], ['box', 'box'], ['underline', 'underline'], ['wavy', 'wavy underline'], ['scribble', 'scribble out']];
const PEN_VAR = Object.fromEntries(COLOURS.map(([name, hex]) => [hex, `var(--pen-${name}, ${hex})`]));

// type a block on lines of its own at the cursor (a blank line before it where needed; every template
// ends with a line break, which leaves the blank line after it), and put the cursor at its "|"
function insertBlock(editor, template) {
  const cur = editor.getCursor();
  const line = editor.getLine(cur.line);
  let text = template;
  let at = { line: cur.line, ch: line.length };
  if (line.trim() === '') {
    at = { line: cur.line, ch: 0 };
    if (cur.line > 0 && editor.getLine(cur.line - 1).trim() !== '') text = '\n' + text;
    editor.replaceRange('', at, { line: cur.line, ch: line.length });
  } else {
    text = '\n\n' + text;
  }
  const mark = text.indexOf('|');
  text = text.replace('|', '');
  editor.replaceRange(text, at);
  const before = text.slice(0, mark).split('\n');
  editor.setCursor({ line: at.line + before.length - 1, ch: (before.length === 1 ? at.ch : 0) + before[before.length - 1].length });
}

// write the selected text with a pen (or type an empty pen span to write in)
// ---------- cue cards: a printable page from a Cornell note ----------
// Every cue that is a question (it ends with ?) with its notes: the question on the front of a card, the
// notes on the back. The cards are kept as plain text, easy to change, in a ```cuecards block:
//     title: Beginning of Life          (and size: / back: / text: for this page only)
//     Q: At which point does Judaism hold life begins?
//     A: Rabbinical scholars hold … life begins at ==birth==.
// The plugin draws them as ruled index cards (a red line under the top row, blue lines under the rest,
// the writing on the lines), on A4 sheets for the size and the way of printing set, in reading view,
// while editing and in the PDF. Columns × rows of cards on a portrait A4, and ruled rows on a card:
const CARD_GRIDS = { small: [3, 6], standard: [2, 4], large: [2, 3], big: [2, 2] };
const CARD_ROWS = { small: 8, standard: 10, large: 13, big: 18 };
const CARD_BACKS = ['mirror', 'fold', 'separate'];
const FORMAT_DECK = 'Definitions and quotes cue cards';
// the question / answer pairs of a Cornell note's source (cue + notes groups, written >> [!cue] … or
// > [!cue] …): the markdown of each, as written, without hidden comments (%% … %%, <!-- … -->), and
// the heading each is under (h: the # Title before it). With { lines: true }, each card's line too.
const plainHeading = (t) => String(t || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_=~`]/g, '').replace(/\s+#+\s*$/, '').trim();
// a page break or a divider ([!nextpage], [!divider]) is where the note's page ends, not writing: on a
// card it is left out (and the writing after it, in the same notes, kept)
const BREAK_LINE = /^\s*(?:>\s*)*\[!(?:nextpage|divider)\][+-]?.*$/i;
const noBreaks = (s) => String(s || '').split('\n').filter((l) => !BREAK_LINE.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
function cornellCards(md, o = {}) {
  let src = String(md || '').replace(/\r\n?/g, '\n');
  const fm = /^---\n[\s\S]*?\n---\n/.exec(src);
  const skip = fm ? fm[0].split('\n').length - 1 : 0;
  if (fm) src = src.slice(fm[0].length);
  // (a hidden comment taken out where it is, keeping the lines: a card still knows its line)
  src = src.replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, (c, at) => {
    const prefix = /^(?:>\s?)*/.exec(src.slice(src.lastIndexOf('\n', at - 1) + 1))[0];
    return c.replace(/[^\n]/g, '').replace(/\n/g, '\n' + prefix);
  });
  const lines = src.split('\n');
  const parts = [];
  let heading = '';
  for (let i = 0; i < lines.length; i++) {
    const h = /^(?:>\s?)*#{1,6}\s+(.+)$/.exec(lines[i]);
    if (h && !/^\s*$/.test(plainHeading(h[1]))) { heading = plainHeading(h[1]); continue; }
    const m = /^((?:>\s?)+)\[!(cue|notes)\][+-]?(.*)$/i.exec(lines[i]);
    if (!m) continue;
    const depth = (m[1].match(/>/g) || []).length;
    const body = [];
    const title = m[3].trim();
    if (title) body.push(title);
    let j = i + 1;
    for (; j < lines.length; j++) {
      const q = /^((?:>\s?)*)(.*)$/.exec(lines[j]);
      const d = (q[1].match(/>/g) || []).length;
      if (d > depth && BREAK_LINE.test(q[2])) continue;   // (a page break inside the notes)
      if (d < depth || /^\s*\[![\w-]+\]/.test(q[2])) break;
      body.push(q[2]);
    }
    parts.push({ kind: m[2].toLowerCase(), text: body.map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, ''), h: heading, line: i + skip });
    i = j - 1;
  }
  const cards = [];
  parts.forEach((p, k) => {
    if (p.kind !== 'cue') return;
    const plain = p.text.replace(/[\s*_"'”’)\]=]+$/, '');
    if (!o.all && !plain.endsWith('?')) return;      // (not a question: no card)
    const next = parts[k + 1];
    const c = { q: p.text, a: next && next.kind === 'notes' ? next.text : '', h: p.h };
    if (o.lines) c.line = p.line;
    cards.push(c);
  });
  return cards;
}
// the ```cuecards block of the cards (its options first; "# Heading" before the cards under it)
function cueBlockText(cards, opts = {}) {
  const head = Object.entries(opts).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}: ${v}`);
  const one = (prefix, s) => String(s || '').split('\n').map((l, i) => (i ? (l ? '   ' + l : '') : prefix + l)).join('\n');
  let h = '';
  const body = cards.map((c) => {
    const ch = String(c.h || '').trim();
    const mark = ch !== h ? `# ${ch}\n` : '';
    h = ch;
    return `${mark}${one('Q: ', c.q)}\n${one('A: ', c.a)}`;
  }).join('\n\n');
  return '```cuecards\n' + (head.length ? head.join('\n') + '\n\n' : '') + body + '\n```';
}
// a ```cuecards block's options and cards
function parseCueBlock(src) {
  const opts = {}, cards = [];
  let cur = null, field = null, h = '';
  for (const raw of String(src || '').replace(/\r\n?/g, '\n').split('\n')) {
    const hd = /^#(?:\s+(.*))?$/.exec(raw);
    if (hd) { h = (hd[1] || '').trim(); cur = null; field = null; continue; }
    const qa = /^([QA]):\s?(.*)$/i.exec(raw);
    if (qa) {
      field = qa[1].toUpperCase() === 'Q' ? 'q' : 'a';
      if (field === 'q' || !cur) { cur = { q: '', a: '', h }; cards.push(cur); }
      cur[field] = qa[2];
      continue;
    }
    if (!cur) {
      const o = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/.exec(raw);
      if (o && !cards.length) opts[o[1].toLowerCase()] = o[2];
      continue;
    }
    cur[field] += '\n' + raw.replace(/^ {1,3}/, '');
  }
  for (const c of cards) { c.q = noBreaks(c.q); c.a = noBreaks(c.a); }
  return { opts, cards };
}
// the note made from a Cornell note: its properties and its cards
function cueCardsNote(cards, title) {
  return `---\nformat: cuecards\ncssclasses:\n  - lp-cuecards\n---\n${cueBlockText(cards, { title })}\n`;
}
// a definition's or quote's page (format: def / quote) as a card: the latest version (the last
// ^revised one), or the block asked for. A definition: the word on the front, what it means on the
// back. A quote: who said it on the front, the quote on the back (front: 'quote' the other way round).
const COMMENTS = /%%[\s\S]*?%%|<!--[\s\S]*?-->/g;
function formatCard(md, kind, o = {}) {
  const src = String(md || '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').replace(COMMENTS, '');
  const lines = src.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^>\s*\[![\w-]+\][+-]?\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const body = [];
    let j = i + 1;
    for (; j < lines.length && /^>/.test(lines[j]); j++) body.push(lines[j].replace(/^>\s?/, ''));
    let id = '';
    for (let n = j; n < lines.length; n++) { if (!lines[n].trim()) continue; const b = /^\^([\w-]+)\s*$/.exec(lines[n]); if (b) id = b[1]; break; }
    blocks.push({ title: m[1].trim(), body: body.join('\n').replace(/\n{3,}/g, '\n\n').trim(), id });
    i = j - 1;
  }
  const said = blocks.filter((b) => b.body);
  const pick = (o.block && blocks.find((b) => b.id === o.block)) || said[said.length - 1];
  if (!pick || !pick.body) return null;
  const title = pick.title || (blocks[0] && blocks[0].title) || o.name || '';
  if (kind === 'def') return { q: title || o.name || '', a: pick.body, h: 'Definitions' };
  return o.front === 'quote' ? { q: pick.body, a: title, h: 'Quotes' } : { q: title, a: pick.body, h: 'Quotes' };
}
// the pages a note links or embeds ([[Page]], ![[Page#^def]]): { link, block } (not in code)
function linkedPages(md) {
  const src = String(md || '').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^(\s*(?:>\s*)*)(```|~~~)[\s\S]*?^\1\2/gm, '').replace(COMMENTS, '');
  const out = [], seen = new Set();
  for (const m of src.matchAll(/!?\[\[([^\]|#^]+)(?:#\^([\w-]+)|#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
    const key = m[1].trim() + '#' + (m[2] || '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ link: m[1].trim(), block: m[2] || '' });
  }
  return out;
}
// which card goes in each place of a sheet: fronts in order; backs mirrored (double-sided printing,
// flipped on the long edge: the answer is right behind its question), or in the same places
function sheetOrder(n, cols, rows, back) {
  const per = cols * rows, sheets = [];
  for (let s = 0; s < n; s += per) {
    const idx = Array.from({ length: per }, (_, k) => (s + k < n ? s + k : -1));
    sheets.push({ side: 'front', cells: idx });
    if (back === 'mirror') sheets.push({ side: 'back', cells: idx.map((_, k) => { const r = Math.floor(k / cols), c = k % cols; return idx[r * cols + (cols - 1 - c)]; }) });
    else if (back === 'separate') sheets.push({ side: 'back', cells: idx.slice() });
  }
  return sheets;
}
// the cards drawn: A4 sheets as they print (Sheets), or each card on its own, as if cut out, turned
// over with a click (Cut out). cards: [{ q, a }] of elements (their writing); opts: size, back, title.
// onEdit: the Edit button (when the cards can be changed there).
function buildCardWrap(cards, opts = {}, onEdit = null) {
  const size = CARD_GRIDS[opts.size] ? opts.size : 'standard';
  const back = CARD_BACKS.includes(opts.back) ? opts.back : 'mirror';
  const rows = CARD_ROWS[size];
  const [cols, sheetRows] = back === 'fold' ? [2, CARD_GRIDS[size][1]] : CARD_GRIDS[size];
  const title = opts.title || '';
  const label = (k) => (cards[k] && cards[k].h) || title;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const wrap = el('div', 'lp-cards-wrap');
  Object.assign(wrap.dataset, { size, back, view: opts.view || 'sheets', key: size + '|' + back });
  wrap.style.setProperty('--cols', cols);
  wrap.style.setProperty('--rows', sheetRows);
  wrap.style.setProperty('--card-rows', rows);
  if (opts.text && !isNaN(parseFloat(opts.text))) wrap.style.setProperty('--lp-cards-text', String(parseFloat(opts.text) > 3 ? parseFloat(opts.text) / 100 : parseFloat(opts.text)));
  const bar = el('div', 'lp-cards-controls');
  const btn = (label, f) => { const b = el('button', 'lp-cards-btn', label); b.type = 'button'; b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); f(b); }); bar.appendChild(b); return b; };
  bar.appendChild(el('span', 'lp-cards-count', `${cards.length} card${cards.length === 1 ? '' : 's'}`));
  btn('Sheets', () => { wrap.dataset.view = 'sheets'; fitCards(wrap); });
  btn('Cut out', () => { wrap.dataset.view = 'deck'; fitCards(wrap); });
  btn('Flip all', () => { const on = !wrap.classList.contains('lp-flipped'); wrap.classList.toggle('lp-flipped', on); wrap.querySelectorAll('.lp-deck-card').forEach((c) => c.classList.toggle('lp-flip', on)); fitCards(wrap); });
  if (onEdit) {
    btn('Edit cards', () => onEdit(wrap.dataset.at ? +wrap.dataset.at : 0));
    // (a double click on a card: the editor, at that card)
    wrap.addEventListener('dblclick', (e) => {
      const cell = e.target.closest && e.target.closest('.lp-card-cell[data-card]');
      if (!cell || e.target.closest('a')) return;
      e.preventDefault(); e.stopPropagation();
      onEdit(+cell.dataset.card);
    });
    wrap.title = 'Double-click a card to change it';
  }
  wrap.appendChild(bar);
  // flip through (beside the note, in the editor): one card at a time, ‹ 3 / 12 ›
  if (opts.flip) {
    wrap.classList.add('lp-cards-flip');
    wrap.dataset.view = 'deck';
    const nav = el('div', 'lp-cards-nav');
    const prev = el('button', 'lp-cards-btn lp-nav-prev', '‹'), next = el('button', 'lp-cards-btn lp-nav-next', '›'), at = el('span', 'lp-cards-at');
    prev.type = next.type = 'button';
    prev.title = 'The card before'; next.title = 'The next card';
    nav.append(prev, at, next);
    wrap.appendChild(nav);
    wrap.lpShow = (k) => {
      const all = wrap.querySelectorAll('.lp-deck-card');
      const n = all.length;
      if (!n) return;
      k = Math.max(0, Math.min(n - 1, k | 0));
      all.forEach((c, i) => c.classList.toggle('lp-current', i === k));
      wrap.dataset.at = k;
      at.textContent = `${k + 1} / ${n}`;
      prev.disabled = k === 0; next.disabled = k === n - 1;
      if (opts.onShow) opts.onShow(k);
      fitCards(wrap);
    };
    prev.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); wrap.lpShow(+wrap.dataset.at - 1); });
    next.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); wrap.lpShow(+wrap.dataset.at + 1); });
  }
  // a face: a ruled card, its writing on the lines; the top row: the note's name and the card's number
  const face = (src, side, k) => {
    const cell = el('div', 'lp-card-cell lp-' + side);
    cell.dataset.card = k;
    // (the ruled lines: solid strips, one under each row. Drawn as a gradient they went into the PDF
    // as a sampled shading, and a PDF viewer left some thin lines out, depending on the zoom)
    const rules = el('div', 'lp-card-rules');
    for (let r = 2; r <= rows; r++) { const i = el('i'); i.style.setProperty('--r', r); rules.appendChild(i); }
    cell.appendChild(rules);
    const f = el('div', 'lp-card-face');
    f.dataset.rows = rows;
    // (the writing styled as on the page: bullets, pens, highlighters, marks, arrows, embeds; on white paper)
    const t = el('div', 'lp-card-text lp-card-paper lined-paper light-paper lp-light');
    if (src) t.append(...Array.from(src.childNodes, (n) => n.cloneNode(true)));
    f.appendChild(t);
    cell.appendChild(f);
    const top = el('div', 'lp-card-top');
    top.append(el('span', 'lp-card-label', label(k)), el('span', 'lp-card-no', `${k + 1}${side === 'back' ? ' ✓' : ''}`));
    cell.appendChild(top);
    return cell;
  };
  const sheets = el('div', 'lp-card-sheets');
  if (back === 'fold') {
    for (let s = 0; s < cards.length; s += sheetRows) {
      const sheet = el('div', 'lp-card-sheet lp-fold');
      for (let k = s; k < s + sheetRows; k++) {
        const c = cards[k];
        sheet.appendChild(c ? face(c.q, 'front', k) : el('div', 'lp-card-cell lp-empty'));
        sheet.appendChild(c ? face(c.a, 'back', k) : el('div', 'lp-card-cell lp-empty'));
      }
      sheets.appendChild(sheet);
    }
  } else {
    for (const sh of sheetOrder(cards.length, cols, sheetRows, back)) {
      const sheet = el('div', 'lp-card-sheet lp-' + sh.side);
      for (const i of sh.cells) sheet.appendChild(i < 0 ? el('div', 'lp-card-cell lp-empty') : face(sh.side === 'front' ? cards[i].q : cards[i].a, sh.side, i));
      sheets.appendChild(sheet);
    }
  }
  wrap.appendChild(sheets);
  const deck = el('div', 'lp-card-deck');
  cards.forEach((c, k) => {
    const card = el('div', 'lp-deck-card');
    card.append(face(c.q, 'front', k), face(c.a, 'back', k));
    card.addEventListener('click', (e) => { if (e.target.closest('a')) return; card.classList.toggle('lp-flip'); fitCards(card); });
    deck.appendChild(card);
  });
  wrap.appendChild(deck);
  if (opts.flip) wrap.lpShow(opts.at || 0);
  return wrap;
}
// the cue card pages made by 1.29 / 1.30 (the cards as HTML, <div class="lp-cards">): drawn the same way
function layoutCards(root, settings = {}) {
  for (const list of root.querySelectorAll('.lp-cards')) {
    const size = CARD_GRIDS[settings['cards-size']] ? settings['cards-size'] : 'standard';
    const back = CARD_BACKS.includes(settings['cards-back']) ? settings['cards-back'] : 'mirror';
    const old = list.nextElementSibling && list.nextElementSibling.classList.contains('lp-cards-wrap') ? list.nextElementSibling : null;
    if (old && old.dataset.key === size + '|' + back) continue;
    const view = old ? old.dataset.view : 'sheets';
    if (old) old.remove();
    list.classList.add('lp-cards-src');
    const cards = Array.from(list.querySelectorAll(':scope > .lp-card')).map((c) => ({ q: c.querySelector('.lp-card-q'), a: c.querySelector('.lp-card-a') }));
    list.after(buildCardWrap(cards, { size, back, view, title: list.dataset.title || '' }));
  }
}
// the cards fitted away from the page (on an A4-wide sheet, out of sight), once the handwriting font
// is there: every size given in rows and shares of the card, so it holds wherever they are shown
async function fitOffscreen(wrap) {
  const box = document.createElement('div');
  box.className = 'lp-card-measure';
  box.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;visibility:hidden;pointer-events:none;';
  document.body.appendChild(box);
  box.appendChild(wrap);
  try {
    const t = wrap.querySelector('.lp-card-text');
    if (t && document.fonts && document.fonts.load) {
      const fam = getComputedStyle(t).fontFamily;
      await Promise.race([document.fonts.load('20px ' + fam).catch(() => {}), new Promise((ok) => window.setTimeout(ok, 1500))]);
    }
    const view = wrap.dataset.view;
    for (const v of ['sheets', 'deck']) { wrap.dataset.view = v; fitCards(wrap); }
    wrap.dataset.view = view;
  } finally { box.remove(); }
}
// each card's writing on its lines: made smaller (on that card only) where it would not fit, then put
// in the middle of the card's lines, on a line
function fitCards(root) {
  for (const f of root.querySelectorAll('.lp-card-face')) {
    if (!f.offsetParent || !f.clientHeight) continue;
    const key = f.clientWidth + 'x' + f.clientHeight;
    if (f.dataset.fit === key) continue;
    const t = f.querySelector('.lp-card-text');
    if (!t) continue;
    const row = parseFloat(getComputedStyle(t).lineHeight) || f.clientHeight / ((+f.dataset.rows || 10) - 1);
    const body = Math.max(1, Math.round(f.clientHeight / row));
    t.style.removeProperty('font-size');
    t.style.removeProperty('--text');
    t.style.removeProperty('margin-top');
    let k = 1;
    while (k > 0.45 && (t.offsetHeight > body * row + 1 || t.scrollWidth > t.clientWidth + 1)) {
      k -= 0.07;
      t.style.setProperty('font-size', `calc(var(--card-font) * ${k.toFixed(2)})`);
      t.style.setProperty('--text', `calc(var(--card-font) * ${k.toFixed(2)})`);
    }
    const n = Math.max(1, Math.min(body, Math.round(t.offsetHeight / row)));
    t.style.setProperty('margin-top', `calc(var(--row) * ${Math.floor((body - n) / 2)})`);   // (in rows: the same at any size, on screen and printed)
    f.dataset.fit = key;
  }
}

// ---------- definitions and quotes: a page of their own, embedded where they are used ----------
// A definition's page:   > [!info] Name / > the definition / ^def
// a quote's page:        > [!quote] Author (a link to the source, when there is one) / > the quote / ^quote
// with the format in its properties (format: def / quote) and the date; a plain note (not lined
// paper). It is embedded where it is used, ![[Name#^def]], or linked, [[Name#^def|Name]]. A revised version goes under it, with the same
// title and its own block id: ^revised, ^revised-2 … (embed ![[Name#^revised]]).
const FORMATS = { def: { callout: 'info', id: 'def', label: 'definition' }, quote: { callout: 'quote', id: 'quote', label: 'quote' } };
const isoToday = () => (globalThis.moment ? globalThis.moment().format('YYYY-MM-DD') : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
// a name that can be a file name
const fileName = (s) => String(s || '').replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
const yaml = (s) => JSON.stringify(String(s));
// The other ways a definition / quote may be written, for its aliases, so links and search find it
// however it is written: other capitals (hello, Hello, Hello World), the plural / singular, British /
// American spellings (fertilisation / fertilization, colour / color, centre / center, foetus /
// fetus, haemorrhage / hemorrhage), a hyphen or a space (test-tube / test tube), and its
// abbreviations (given, or in brackets after the name: "In vitro fertilisation (IVF)"). A
// definition's name is written small (but an abbreviation, IVF, stays as it is). No repeats.
const SPELLINGS = [
  [/isation\b/g, 'ization'], [/ization\b/g, 'isation'], [/ise(d|s)?\b/g, 'ize$1'], [/ize(d|s)?\b/g, 'ise$1'],
  [/(\w{3,})our\b/g, '$1or'], [/(\w{3,}[^aeiou\s])or\b/g, '$1our'], [/(\w{2,})tre\b/g, '$1ter'], [/(\w{2,})ter\b/g, '$1tre'],
  [/(\w)oe(\w)/g, '$1e$2'], [/(\w)ae(\w)/g, '$1e$2'], [/-/g, ' '], [/^([^\s-]+) ([^\s-]+)$/, '$1-$2'],
];
function spellings(low) {
  const out = new Set();
  for (const [re, to] of SPELLINGS) { const v = low.replace(re, to); if (v !== low) out.add(v); }
  // the plural / singular (of the last word)
  const m = /^(.*?)(\p{L}+)$/u.exec(low);
  if (m) {
    const w = m[2];
    if (/is$/.test(w)) out.add(m[1] + w.slice(0, -2) + 'es');
    else if (/(ss|us)$/.test(w)) out.add(m[1] + w + 'es');
    else if (/ies$/.test(w)) out.add(m[1] + w.slice(0, -3) + 'y');
    else if (/[^aeiou]y$/.test(w)) out.add(m[1] + w.slice(0, -1) + 'ies');
    else if (/(ch|sh|x)es$/.test(w)) out.add(m[1] + w.slice(0, -2));
    else if (/s$/.test(w)) out.add(m[1] + w.slice(0, -1));
    else if (/(ch|sh|x)$/.test(w)) out.add(m[1] + w + 'es');
    else out.add(m[1] + w + 's');
  }
  return [...out];
}
const isAbbr = (w) => /^[\p{Lu}\d]{2,}s?$/u.test(w);
function nameAndAliases(name, extra = '', { small = false, spelling = small } = {}) {
  let base = String(name || '').trim();
  const abbr = [];
  const m = /^(.*\S)\s*\(([^()]+)\)\s*$/.exec(base);
  if (m) { base = m[1]; abbr.push(m[2].trim()); }
  for (const a of String(extra || '').split(/[,;\n]/)) if (a.trim()) abbr.push(a.trim());
  if (small) base = base.split(/(\s+)/).map((w) => (isAbbr(w) ? w : w.toLowerCase())).join('');
  const low = base.toLowerCase();
  const cases = (s) => [s, s.charAt(0).toUpperCase() + s.slice(1), s.replace(/(^|[\s-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase())];
  // (a quote's source is a name, and an abbreviation a name of its own: only their capitals)
  const forms = [...cases(low), ...(spelling && !isAbbr(base) ? spellings(low).flatMap((v) => cases(v).slice(0, 2)) : [])];
  const out = [];
  for (const a of [...forms, ...abbr]) if (a && a !== base && !out.includes(a)) out.push(a);
  return { name: base, aliases: out };
}
function formatNoteText(kind, { name = '', text = '', author = '', link = '', aliases = '', date = isoToday() } = {}) {
  const f = FORMATS[kind];
  const na = nameAndAliases(kind === 'quote' ? author : name, aliases, { small: kind === 'def' });
  const title = kind === 'quote' ? (link ? `[${na.name || link}](${link})` : na.name) : na.name;
  const fm = ['---', `format: ${kind}`, `date: ${date}`];
  if (kind === 'quote' && link) fm.push(`link: ${yaml(link)}`);
  if (na.aliases.length) fm.push('aliases:', ...na.aliases.map((a) => '  - ' + yaml(a)));
  fm.push('---');
  // (a definition ends with a full stop; a quote is kept as it is)
  let said = String(text || '').replace(/\s+$/, '');
  if (kind === 'def' && said && !/[.!?…:;)"'”’\]]$/.test(said)) said += '.';
  const body = said.split('\n').map((l) => '> ' + l).join('\n');
  return `${fm.join('\n')}\n> [!${f.callout}] ${title}\n${body}\n\n^${f.id}\n`;
}
// the note with a revised version added under it: the same title, the next ^revised id. Returns the
// new text, the id, and the line to write on.
function addRevised(content) {
  const head = /^>\s*\[!(?:info|quote)\][^\n]*$/m.exec(content);
  const title = head ? head[0] : '> [!info]';
  let n = 0;
  for (const m of content.matchAll(/^\^revised(?:-(\d+))?\s*$/gm)) n = Math.max(n, m[1] ? +m[1] : 1);
  const id = n ? `revised-${n + 1}` : 'revised';
  const base = content.replace(/\s*$/, '');
  const text = `${base}\n\n${title}\n> \n\n^${id}\n`;
  const line = text.split('\n').length - 4;   // (the "> " line)
  return { text, id, line };
}
// a little form: the fields asked for, then ok(values)
function askFields(app, title, fields, ok) {
  if (!Modal) { new Notice('Lined Paper Pages: this needs a newer Obsidian'); return; }
  const m = new Modal(app);
  m.titleEl.setText(title);
  const values = {};
  for (const f of fields) {
    values[f.key] = f.value || '';
    const row = new Setting(m.contentEl).setName(f.name);
    if (f.desc) row.setDesc(f.desc);
    const add = f.long ? row.addTextArea.bind(row) : row.addText.bind(row);
    add((t) => {
      t.setPlaceholder(f.placeholder || '').setValue(values[f.key]).onChange((v) => { values[f.key] = v; });
      if (f === fields[0]) window.setTimeout(() => t.inputEl.focus(), 30);
      if (!f.long) t.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
    });
  }
  let finished = false;
  const done = () => {
    if (finished) return;
    if (fields.some((f) => f.required && !String(values[f.key]).trim())) { new Notice('Lined Paper Pages: ' + fields.find((f) => f.required).name + ' is needed'); return; }
    finished = true; m.close(); ok(values);
  };
  new Setting(m.contentEl).addButton((b) => b.setButtonText('Create').setCta().onClick(done));
  m.open();
}

// ---------- pen colours, highlighters and pen marks: put on, change, take off ----------
// The styled runs in one line of source: <font color>, <span style="color">  (colour),
// <span class="pen-…">  (mark), <mark …> and ==…==  (highlight). Where each is, and its tags.
function styledRuns(text) {
  const out = [];
  // (==…== may hold an `=`, as in ==<mark class="hl-blue">…</mark>==)
  const re = /<(font|span|mark)\b([^>]*)>([\s\S]*?)<\/\1\s*>|==(?![=\s])([^\n]*?[^\s=])==/gi;
  for (let m; (m = re.exec(text));) {
    // (a span with a span in it: up to its own </span>)
    if (m[1] && m[1].toLowerCase() === 'span' && /<span\b/i.test(m[3])) {
      const e = tagEnd(text, m.index, 'span');
      if (!e) continue;
      m = Object.assign([], m, { 0: text.slice(m.index, e.end), 3: text.slice(m.index + m[0].indexOf('>') + 1, e.inner), index: m.index });
      re.lastIndex = e.end;
    }
    let kind = null;
    if (m[4] !== undefined) kind = 'highlight';
    else {
      const tag = m[1].toLowerCase(), attrs = m[2];
      if (tag === 'mark') kind = 'highlight';
      else if (tag === 'span' && PEN_CLASS_RE.test(attrs)) kind = 'mark';
      else if (tag === 'span' && SIZE_CLASS_RE.test(attrs)) kind = 'size';
      else if ((tag === 'font' && /\bcolor\s*=/i.test(attrs)) || (tag === 'span' && /\bstyle\s*=\s*["'][^"']*\bcolor\s*:/i.test(attrs))) kind = 'colour';
    }
    if (!kind) continue;
    const open = m[4] !== undefined ? '==' : m[0].slice(0, m[0].indexOf('>') + 1);
    const close = m[4] !== undefined ? '==' : m[0].slice(m[0].lastIndexOf('</'));
    out.push({ kind, from: m.index, to: m.index + m[0].length, innerFrom: m.index + open.length, innerTo: m.index + m[0].length - close.length, open, close });
  }
  return out;
}
// One line: the runs of `kinds` over [a, b) taken off (the parts of a run outside [a, b) keep their
// style), then [a, b) styled with `wrap` ({ open, close }; none: only taken off). Without a selection
// (a === b), the run the cursor is in is changed (or taken off) as a whole; outside one, an empty
// `wrap` is put at the cursor to write in. Spaces at either end of the selection stay outside.
// Returns { text, a, b }: the new line and the styled text's place in it.
function restyleLine(line, a, b, kinds, wrap) {
  const of = (r) => kinds.includes(r.kind);
  if (a === b) {
    const r = styledRuns(line).find((x) => of(x) && a >= x.from && a <= x.to);
    // (the cursor on an arrow, -> => ~> …, outside any run: that arrow)
    let arrow = null;
    if (!r) { ARROW_RE.lastIndex = 0; for (let m; (m = ARROW_RE.exec(line));) if (a >= m.index && a <= m.index + m[0].length) { arrow = m; break; } }
    if (arrow) { a = arrow.index; b = arrow.index + arrow[0].length; } else if (!r) {
      if (!wrap) return { text: line, a, b };
      return { text: line.slice(0, a) + wrap.open + wrap.close + line.slice(a), a: a + wrap.open.length, b: a + wrap.open.length };
    } else { a = r.innerFrom; b = r.innerTo; }
  }
  while (a < b && /\s/.test(line[a])) a++;
  while (b > a && /\s/.test(line[b - 1])) b--;
  if (a === b) return { text: line, a, b };
  // take the runs off one at a time, the innermost / rightmost first, looking again after each (one may
  // be inside another; what is left of a run outside the selection keeps its style)
  for (let guard = 0; guard < 50; guard++) {
    const all = [];
    // (runs inside a run: found by looking inside it too)
    const find = (text, base) => {
      for (const r of styledRuns(text)) {
        const run = { ...r, from: r.from + base, to: r.to + base, innerFrom: r.innerFrom + base, innerTo: r.innerTo + base };
        all.push(run);
        find(text.slice(r.innerFrom, r.innerTo), run.innerFrom);
      }
    };
    find(line, 0);
    const r = all.filter((x) => of(x) && x.from < b && x.to > a).sort((x, y) => (y.from - x.from) || (x.to - y.to))[0];
    if (!r) break;
    const inner = line.slice(r.innerFrom, r.innerTo);
    const s = Math.min(Math.max(a - r.innerFrom, 0), inner.length), e = Math.min(Math.max(b - r.innerFrom, 0), inner.length);
    const keep = (part) => {
      if (!part.trim()) return part;
      const lead = part.match(/^\s*/)[0], trail = part.match(/\s*$/)[0];
      return lead + r.open + part.trim() + r.close + trail;
    };
    const left = keep(inner.slice(0, s)), mid = inner.slice(s, e), right = keep(inner.slice(e));
    const rep = left + mid + right;
    const delta = rep.length - (r.to - r.from);
    line = line.slice(0, r.from) + rep + line.slice(r.to);
    const midStart = r.from + left.length;
    if (a >= r.from) a = midStart; 
    if (b <= r.to) b = midStart + mid.length; else b += delta;
  }
  while (a < b && /\s/.test(line[a])) a++;
  while (b > a && /\s/.test(line[b - 1])) b--;
  if (!wrap || a === b) return { text: line, a, b };
  const mid = line.slice(a, b);
  return { text: line.slice(0, a) + wrap.open + mid + wrap.close + line.slice(b), a: a + wrap.open.length, b: a + wrap.open.length + mid.length };
}
// the editor: each selected line (or the cursor's run) restyled, the styled text selected after
function restyleSelection(editor, kinds, wrap) {
  const from = editor.getCursor('from'), to = editor.getCursor('to');
  let sel = null;
  for (let l = from.line; l <= to.line; l++) {
    const line = editor.getLine(l);
    const a = l === from.line ? from.ch : 0;
    const b = l === to.line ? to.ch : line.length;
    if (from.line !== to.line && a === b) continue;
    const r = restyleLine(line, a, b, kinds, wrap);
    if (r.text !== line) editor.replaceRange(r.text, { line: l, ch: 0 }, { line: l, ch: line.length });
    if (!sel) sel = { anchor: { line: l, ch: r.a } };
    sel.head = { line: l, ch: r.b };
  }
  if (sel && editor.setSelection) editor.setSelection(sel.anchor, sel.head);
}

// write the selected text with a pen or highlighter (or type an empty one to write in)
function wrapSelection(editor, open, close) {
  const sel = editor.getSelection();
  // (spaces selected at either end stay outside: the mark covers the words and the spaces between
  // them, never the space next to a word that isn't marked)
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(sel || '');
  if (sel && m[2]) editor.replaceSelection(m[1] + open + m[2] + close + m[3]);
  else if (sel) editor.replaceSelection(sel);
  else {
    const cur = editor.getCursor();
    editor.replaceRange(open + close, cur);
    editor.setCursor({ line: cur.line, ch: cur.ch + open.length });
  }
}

// each command's icon (Obsidian's Lucide icons): shown by Commander, Editing Toolbar and the mobile
// toolbar, wherever you put a command
const COMMAND_ICONS = {
  'make-lined-paper': 'notebook-pen', 'make-cornell': 'columns-2', 'make-plain': 'file-text', 'toggle-paper-theme': 'sun-moon', 'paper-theme-auto': 'monitor',
  'insert-cue-notes': 'columns-2', 'insert-question': 'help-circle', 'insert-summary': 'align-left', 'insert-title': 'heading-1', 'insert-cornell-page': 'file-plus',
  'insert-wide': 'rectangle-horizontal', 'insert-divider': 'separator-horizontal', 'insert-nextpage': 'file-down', 'insert-task': 'square-check',
  'insert-arrow': 'arrow-right', 'insert-arrow-double': 'arrow-big-right', 'insert-arrow-wavy': 'waves',
  'insert-definition': 'book-open', 'insert-definition-link': 'book-marked', 'insert-quote': 'quote', 'insert-quote-link': 'message-square-quote', 'add-revised': 'history',
  'insert-diagram': 'git-fork', 'diagrams-to-pages': 'files', 'ask-ai': 'sparkles', 'insert-cue-from-selection': 'message-circle-question', 'insert-summary-from-cues': 'list-collapse',
  'insert-math': 'sigma', 'insert-math-block': 'square-sigma', 'insert-symbol': 'omega', 'insert-chem': 'flask-conical', 'insert-superscript': 'superscript', 'insert-subscript': 'subscript',
  'remove-colour': 'eraser', 'remove-highlight': 'eraser', 'remove-marks': 'eraser', 'remove-all-styles': 'remove-formatting', 'highlighter': 'highlighter', 'cross-out': 'strikethrough',
  'pen-circle': 'circle', 'pen-box': 'square', 'pen-underline': 'underline', 'pen-wavy': 'audio-waveform', 'pen-scribble': 'pen-tool',
  'size-small': 'a-arrow-down', 'size-big': 'a-arrow-up', 'size-huge': 'type', 'size-normal': 'case-sensitive', 'subjects': 'library-big', 'subjects-canvas': 'layout-dashboard', 'subjects-contents': 'list-tree',
  'review': 'eye-off', 'review-cards': 'graduation-cap', 'cue-cards': 'printer', 'show-cue-cards': 'panel-right', 'edit-cue-cards': 'pencil', 'folder-cue-cards': 'layers',
  'format-cue-cards': 'library', 'topic-index': 'list-tree', 'set-date': 'calendar', 'whats-new': 'info', 'hotkeys': 'keyboard', 'setup-vault': 'folder-tree',
};
const commandIcon = (id) => COMMAND_ICONS[id] || (/^colour-/.test(id) ? 'palette' : /^highlighter-/.test(id) ? 'highlighter' : /^pen-/.test(id) ? 'pen-tool' : /^insert-/.test(id) ? 'plus' : 'notebook-pen');

function addPaperCommands(plugin) {
  // (each command with its default hotkeys, if it has some: HOTKEYS)
  const app = plugin.app;
  const list = plugin._commands = [];
  const add = (cmd) => {
    let c = HOTKEYS[cmd.id] ? { ...cmd, hotkeys: HOTKEYS[cmd.id] } : { ...cmd };
    if (!c.icon) c.icon = commandIcon(c.id);
    list.push({ id: c.id, name: c.name });
    // (a command for the editor works from reading view too: the note is switched to editing first,
    // instead of the command doing nothing there)
    if (c.editorCallback && OB.MarkdownView && app && app.workspace && app.workspace.getActiveViewOfType) {
      const run = c.editorCallback;
      c = { ...c };
      delete c.editorCallback;
      c.checkCallback = (checking) => {
        const v = app.workspace.getActiveViewOfType(OB.MarkdownView);
        if (!v || !v.editor) return false;
        if (!checking) {
          if (v.getMode && v.getMode() === 'preview') {
            Promise.resolve(v.setState(Object.assign({}, v.getState(), { mode: 'source' }), { history: false }))
              .then(() => window.setTimeout(() => { v.editor.focus(); run(v.editor, v); }, 40));
          } else run(v.editor, v);
        }
        return true;
      };
    }
    return plugin.addCommand(c);
  };
  const setPaper = (kind, label) => (checking) => {
    const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
    if (!file || file.extension !== 'md') return false;
    if (!checking) {
      app.fileManager.processFrontMatter(file, (fm) => {
        const cls = paperClasses(fm, kind);
        delete fm.cssclass;
        if (cls.length) fm.cssclasses = cls; else delete fm.cssclasses;
      }).then(() => new Notice('Lined Paper Pages: ' + label));
    }
    return true;
  };
  add({ id: 'make-lined-paper', name: 'Paper: make this note lined paper', checkCallback: setPaper('lined', 'lined paper') });
  add({ id: 'make-cornell', name: 'Paper: make this note Cornell notes', checkCallback: setPaper('cornell', 'Cornell notes') });
  add({ id: 'make-plain', name: 'Paper: make this note a plain note again', checkCallback: setPaper('off', 'plain note') });

  // light / dark paper: for every note (the setting), or for this note (its cssclasses)
  const activePage = () => {
    const leaf = app && app.workspace && app.workspace.activeLeaf;
    const el = leaf && leaf.view && leaf.view.containerEl;
    return el && el.querySelector('.lined-paper:not(.lined-paper .lined-paper):not(.lp-card-paper)');
  };
  const isDark = () => { const el = activePage(); return el ? plugin.paperTheme(el) === 'dark' : document.body.classList.contains('theme-dark'); };
  plugin.togglePaperTheme = async () => {
    const set = plugin.settings['paper-theme'];
    const dark = !(set === 'dark' || set === 'light' ? set === 'dark' : document.body.classList.contains('theme-dark'));
    await plugin.setSetting('paper-theme', dark ? 'dark' : 'light');
    new Notice('Lined Paper Pages: ' + (dark ? 'dark' : 'light') + ' paper');
  };
  add({ id: 'toggle-paper-theme', name: 'Paper: switch between light and dark', callback: () => plugin.togglePaperTheme() });
  add({ id: 'paper-theme-auto', name: 'Paper: follow Obsidian\'s light / dark theme again', callback: () => plugin.setSetting('paper-theme', undefined) });
  add({
    id: 'toggle-note-paper-theme', name: 'Paper: switch this note between light and dark',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      if (!file || file.extension !== 'md') return false;
      if (!checking) {
        const dark = !isDark();
        app.fileManager.processFrontMatter(file, (fm) => {
          const cls = noteThemeClasses(fm, dark ? 'dark' : 'light');
          delete fm.cssclass;
          if (cls.length) fm.cssclasses = cls; else delete fm.cssclasses;
        }).then(() => new Notice('Lined Paper Pages: ' + (dark ? 'dark' : 'light') + ' paper for this note'));
      }
      return true;
    },
  });
  const withEditor = (f) => ({ editorCallback: (editor, view) => f(editor, (view && view.file) || (app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile())) });
  // maths and science
  add({ id: 'insert-math', name: 'Insert: maths ($…$, around the selection)', ...withEditor((e) => {
    const sel = e.getSelection();
    if (sel) { e.replaceSelection('$' + sel.trim() + '$'); return; }
    const c = e.getCursor();
    e.replaceRange('$$', c);
    e.setCursor({ line: c.line, ch: c.ch + 1 });
  }) });
  add({ id: 'insert-math-block', name: 'Insert: maths on lines of its own ($$ … $$)', ...withEditor((e) => {
    const c = e.getCursor('to'), line = e.getLine(c.line);
    const pre = (/^\s*((?:>\s?)*)/.exec(line) || ['', ''])[1];
    const sel = e.getSelection();
    const body = sel ? sel.split('\n').map((l) => l.replace(/^\s*(?:>\s?)*/, '')).join('\n' + pre) : '';
    if (sel) { e.replaceSelection(`$$\n${pre}${body}\n${pre}$$`); return; }
    const empty = !line.replace(/^\s*(?:>\s?)*/, '').trim();
    const at = empty ? { line: c.line, ch: 0 } : { line: c.line, ch: line.length };
    e.replaceRange((empty ? '' : '\n') + `${pre}$$\n${pre}\n${pre}$$`, at, empty ? { line: c.line, ch: line.length } : at);
    e.setCursor({ line: c.line + (empty ? 1 : 2), ch: pre.length });
  }) });
  add({ id: 'insert-symbol', name: 'Insert: maths or science symbol (π, ±, ≤, →, ⇌, Δ, μ, a fraction …)', ...withEditor((e) => plugin.symbolPicker(e)) });
  add({ id: 'insert-chem', name: 'Insert: chemical formula (H2O becomes H₂O, SO4^2- becomes SO₄²⁻)', ...withEditor((e) => {
    let sel = e.getSelection();
    if (!sel) {
      // (nothing selected: the formula the cursor is in)
      const c = e.getCursor(), line = e.getLine(c.line);
      let a = c.ch, b = c.ch;
      while (a > 0 && /[A-Za-z0-9()^+\-]/.test(line[a - 1])) a--;
      while (b < line.length && /[A-Za-z0-9()^+\-]/.test(line[b])) b++;
      if (a === b) return;
      e.setSelection({ line: c.line, ch: a }, { line: c.line, ch: b });
      sel = line.slice(a, b);
    }
    e.replaceSelection(chemFormula(sel));
  }) });
  for (const [id, up] of [['insert-superscript', true], ['insert-subscript', false]]) {
    add({ id, name: up ? 'Insert: superscript (the selection raised: x²)' : 'Insert: subscript (the selection lowered: H₂)', ...withEditor((e) => {
      const sel = e.getSelection();
      const c = e.getCursor('from');
      if (inMath(e.getLine(c.line), c.ch)) { e.replaceSelection((up ? '^{' : '_{') + sel + '}'); return; }
      if (sel) e.replaceSelection(scriptText(sel, up));
    }) });
  }
  add({ id: 'setup-vault', name: 'Paper: set up a study vault (folders, your subjects, a home page, a Cornell template)', callback: () => plugin.setupVault() });
  add({ id: 'hotkeys', name: 'Paper: hotkeys (all of them, by family)', callback: () => plugin.showHotkeys() });
  add({ id: 'insert-diagram', name: 'Insert: diagram from the selected list (mind map, flow, cycle, tree, timeline, table)', ...withEditor((e) => plugin.insertDiagram(e)) });
  add({ id: 'ask-ai', name: 'Insert: diagram, answer or practice questions from AI (Gemini, or copied for NotebookLM)', ...withEditor((e, f) => plugin.askAI(e, f)) });
  add({ id: 'insert-cue-from-selection', name: 'Insert: cue for the selected notes (a question drafted)', ...withEditor((e) => plugin.cueFromSelection(e)) });
  add({ id: 'diagrams-to-pages', name: 'Note: put this note\'s diagrams on pages of their own (embedded)', ...withEditor((e, f) => plugin.diagramsToPages(e, f)) });
  add({ id: 'insert-summary-from-cues', name: 'Insert: summary from the cues and highlights', ...withEditor((e) => plugin.summaryFromCues(e)) });
  add({ id: 'review-cards', name: 'Note: review cue cards (spaced: the ones due today)', callback: () => plugin.reviewCards('note') });
  add({ id: 'topic-index', name: 'Note: make an index of this folder (notes, definitions, quotes)', callback: () => plugin.makeTopicIndex(app.workspace.getActiveFile()) });
  add({ id: 'folder-cue-cards', name: 'Note: cue cards for every note in this folder (one page)', callback: () => plugin.folderCueCards(app.workspace.getActiveFile()) });
  add({ id: 'whats-new', name: 'Paper: what\'s new in Lined Paper Pages', callback: () => plugin.whatsNew(true) });
  add({ id: 'format-cue-cards', name: 'Note: cue cards for all definitions and quotes', callback: () => plugin.makeFormatCards() });
  add({ id: 'show-cue-cards', name: 'Note: show cue cards beside the note (as you write)', callback: () => plugin.showCardPanel() });
  add({ id: 'subjects', name: 'Paper: subjects (everything in the subjects folder, beside the files)', callback: () => plugin.showSubjects() });
  add({ id: 'subjects-contents', name: 'Paper: subjects contents pages (make them again now, and open the master)', callback: async () => { const p = await plugin.writeSubjectContents(); const f = app.vault.getAbstractFileByPath(p); if (f) app.workspace.getLeaf(false).openFile(f); } });
  add({
    id: 'move-to-unit', name: 'Note: move to a subject\'s unit (pick the folder: English › Sem 1 › Unit 1 - Born a Crime)',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      if (!file) return false;
      if (!checking) plugin.askUnit(file);
      return true;
    },
  });
  add({ id: 'subjects-canvas', name: 'Paper: subjects canvas (a page for each subject, quick links to its notes)', callback: () => plugin.openSubjectsCanvas() });
  add({
    id: 'edit-cue-cards', name: 'Note: edit cue cards (change, add, take out, move)',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      const fm = file && app.metadataCache && (app.metadataCache.getFileCache(file) || {}).frontmatter;
      if (!fm || fm.format !== 'cuecards') return false;
      if (!checking) plugin.editCueCards(file);
      return true;
    },
  });
  add({
    id: 'cue-cards', name: 'Note: make cue cards (a printable page, from the cues that are questions)',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      if (!file || file.extension !== 'md') return false;
      if (!checking) plugin.makeCueCards(file);
      return true;
    },
  });
  add({
    id: 'review', name: 'Note: review (cover the notes, answer the cues, click to reveal)',
    checkCallback: (checking) => {
      const v = app && app.workspace && app.workspace.activeLeaf && app.workspace.activeLeaf.view;
      if (!v || !v.containerEl || !v.containerEl.querySelector('.cornell')) return false;
      if (!checking) plugin.toggleReview();
      return true;
    },
  });
  add({
    id: 'set-date', name: 'Note: set the date',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      if (!file || file.extension !== 'md') return false;
      if (!checking) {
        const page = activePage();
        const at = page && (page.querySelector('.lp-prop-date') || page.querySelector('h1') || page.querySelector('.metadata-container'));
        plugin.editDate(page || document.body, at);
      }
      return true;
    },
  });
  if (plugin.addRibbonIcon) plugin.addRibbonIcon('sun-moon', 'Lined Paper: light / dark paper', () => plugin.togglePaperTheme());
  if (plugin.addRibbonIcon) plugin.addRibbonIcon('library-big', 'Lined Paper: subjects', () => plugin.showSubjects());

  const insert = (id, name, key) => add({
    id, name,
    editorCallback: (editor, view) => {
      // (a title's date goes in the note's date property, shown in the title bar's corner)
      if (key === 'title' || key === 'cornell') { setDateProperty(editor); addPageDate(editor); }
      insertBlock(editor, TEMPLATES[key]((view && view.file && view.file.basename) || 'Title'));
    },
  });
  insert('insert-title', 'Insert: title (today\'s date in the date property)', 'title');
  insert('insert-cornell-page', 'Insert: Cornell page (title, question, cue + notes, summary)', 'cornell');
  insert('insert-cue-notes', 'Insert: cue + notes', 'group');
  insert('insert-question', 'Insert: essential question', 'question');
  insert('insert-summary', 'Insert: summary', 'summary');
  insert('insert-wide', 'Insert: full-width lines ([!wide])', 'wide');
  insert('insert-divider', 'Insert: divider line', 'divider');
  insert('insert-nextpage', 'Insert: page break', 'nextpage');

  const wrap = wrapSelection;

  // (a new colour, highlighter or mark takes the place of the one there: never one inside another)
  for (const [name, hex] of COLOURS) {
    add({
      id: 'colour-' + name, name: `Pen: ${name}`,
      editorCallback: (editor) => restyleSelection(editor, ['colour'], { open: `<font color="${hex}">`, close: '</font>' }),
    });
  }
  add({ id: 'highlighter', name: 'Highlight: your highlighter (==, Settings → Highlighter)', editorCallback: (editor) => restyleSelection(editor, ['highlight'], { open: '==', close: '==' }) });
  // highlighters of other colours, in the same note
  for (const c of HIGHLIGHTERS) {
    add({ id: 'highlighter-' + c, name: 'Highlight: ' + c, editorCallback: (editor) => restyleSelection(editor, ['highlight'], { open: `<mark class="hl-${c}">`, close: '</mark>' }) });
  }
  // marks drawn over the writing with the marking pen (lined-paper.css "PEN AND PAPER")
  for (const [id, name] of PEN_MARKS) {
    add({ id: 'pen-' + id, name: 'Mark: ' + name, editorCallback: (editor) => restyleSelection(editor, ['mark'], { open: `<span class="pen-${id}">`, close: '</span>' }) });
  }
  // arrows (drawn by the plugin: Settings → Pen and paper → Arrows)
  for (const [id, name, text] of [['insert-arrow', 'Insert: arrow (->)', '->'], ['insert-arrow-double', 'Insert: double arrow (=>)', '=>'], ['insert-arrow-wavy', 'Insert: wavy arrow (~>)', '~>']]) {
    add({ id, name, editorCallback: (editor) => {
      const cur = editor.getCursor();
      const line = editor.getLine(cur.line);
      const before = cur.ch > 0 && !/\s/.test(line[cur.ch - 1]) ? ' ' : '';
      const ins = before + text + ' ';
      editor.replaceRange(ins, cur);
      editor.setCursor({ line: cur.line, ch: cur.ch + ins.length });
    } });
  }
  // definitions and quotes: a page of their own, embedded where you write
  add({ id: 'insert-definition', name: 'Insert: definition (on a page of its own, embedded here)', callback: () => plugin.newFormatNote('def') });
  add({ id: 'insert-definition-link', name: 'Insert: definition (on a page of its own, linked here)', callback: () => plugin.newFormatNote('def', 'link') });
  add({ id: 'insert-quote', name: 'Insert: quote (on a page of its own, embedded here)', callback: () => plugin.newFormatNote('quote') });
  add({ id: 'insert-quote-link', name: 'Insert: quote (on a page of its own, linked here)', callback: () => plugin.newFormatNote('quote', 'link') });
  add({
    id: 'add-revised', name: 'Insert: revised version (of this definition or quote)',
    checkCallback: (checking) => {
      const file = app && app.workspace && app.workspace.getActiveFile && app.workspace.getActiveFile();
      const fm = file && app.metadataCache && (app.metadataCache.getFileCache(file) || {}).frontmatter;
      if (!fm || !FORMATS[fm.format]) return false;
      if (!checking) plugin.addRevisedVersion(file);
      return true;
    },
  });
  // taking them off again: of the selection, or of the run the cursor is in
  add({ id: 'remove-colour', name: 'Pen: remove colour', editorCallback: (editor) => restyleSelection(editor, ['colour'], null) });
  add({ id: 'remove-highlight', name: 'Highlight: remove', editorCallback: (editor) => restyleSelection(editor, ['highlight'], null) });
  add({ id: 'remove-marks', name: 'Mark: remove marks (circle, box, underline …)', editorCallback: (editor) => restyleSelection(editor, ['mark'], null) });
  add({ id: 'remove-all-styles', name: 'Mark: remove all colours, highlights, marks and sizes', editorCallback: (editor) => restyleSelection(editor, ['colour', 'highlight', 'mark', 'size'], null) });
  // a size for a few words (Settings → Text sizes for a kind of writing)
  for (const [id, name] of TEXT_SIZES) {
    add({ id: 'size-' + id, name: 'Mark: text ' + name, editorCallback: (editor) => restyleSelection(editor, ['size'], { open: `<span class="lp-${id}">`, close: '</span>' }) });
  }
  add({ id: 'size-normal', name: 'Mark: text normal size', editorCallback: (editor) => restyleSelection(editor, ['size'], null) });
  add({ id: 'cross-out', name: 'Mark: cross out (~~)', editorCallback: (editor) => wrap(editor, '~~', '~~') });
  add({ id: 'insert-task', name: 'Insert: checkbox (task)', editorCallback: (editor) => {
    const cur = editor.getCursor();
    const line = editor.getLine(cur.line);
    if (/^\s*[-*+] \[.\] /.test(line)) return;
    const m = /^(\s*(?:>+\s*)*)(?:[-*+] )?/.exec(line);
    editor.replaceRange(m[1] + '- [ ] ', { line: cur.line, ch: 0 }, { line: cur.line, ch: m[0].length });
    editor.setCursor({ line: cur.line, ch: editor.getLine(cur.line).length });
  } });
}

// ---------- maths and science ----------
// Obsidian writes maths between dollar signs, in LaTeX ($x^2$, $$…$$ on lines of its own), drawn
// with MathJax. The symbols: typed as they are (× ÷ ± ≤ π …) in writing, as LaTeX inside $…$.
const SYMBOLS = [
  // [group, symbol, LaTeX, words to find it by]
  ['Maths', '×', '\\times', 'times multiply'], ['Maths', '÷', '\\div', 'divide'], ['Maths', '±', '\\pm', 'plus minus'],
  ['Maths', '≠', '\\neq', 'not equal'], ['Maths', '≈', '\\approx', 'approximately about'], ['Maths', '≡', '\\equiv', 'identical congruent'],
  ['Maths', '≤', '\\leq', 'less or equal'], ['Maths', '≥', '\\geq', 'greater or equal'], ['Maths', '<', '<', 'less than'], ['Maths', '>', '>', 'greater than'],
  ['Maths', '√', '\\sqrt{}', 'square root'], ['Maths', '∛', '\\sqrt[3]{}', 'cube root'], ['Maths', '∞', '\\infty', 'infinity'],
  ['Maths', 'π', '\\pi', 'pi'], ['Maths', '°', '^\\circ', 'degrees angle'], ['Maths', '∠', '\\angle', 'angle'], ['Maths', '⊥', '\\perp', 'perpendicular'],
  ['Maths', '∥', '\\parallel', 'parallel'], ['Maths', '∝', '\\propto', 'proportional to'], ['Maths', '∑', '\\sum', 'sum sigma'],
  ['Maths', '∫', '\\int', 'integral'], ['Maths', '∂', '\\partial', 'partial'], ['Maths', '∴', '\\therefore', 'therefore'], ['Maths', '∵', '\\because', 'because'],
  ['Maths', '∈', '\\in', 'element of in set'], ['Maths', '∪', '\\cup', 'union'], ['Maths', '∩', '\\cap', 'intersection'], ['Maths', '∅', '\\emptyset', 'empty set'],
  ['Greek', 'α', '\\alpha', 'alpha'], ['Greek', 'β', '\\beta', 'beta'], ['Greek', 'γ', '\\gamma', 'gamma'], ['Greek', 'δ', '\\delta', 'delta small'],
  ['Greek', 'Δ', '\\Delta', 'delta change'], ['Greek', 'ε', '\\epsilon', 'epsilon'], ['Greek', 'θ', '\\theta', 'theta angle'], ['Greek', 'λ', '\\lambda', 'lambda wavelength'],
  ['Greek', 'μ', '\\mu', 'mu micro'], ['Greek', 'ρ', '\\rho', 'rho density'], ['Greek', 'σ', '\\sigma', 'sigma'], ['Greek', 'Σ', '\\Sigma', 'sigma sum'],
  ['Greek', 'φ', '\\phi', 'phi'], ['Greek', 'ω', '\\omega', 'omega'], ['Greek', 'Ω', '\\Omega', 'omega ohm'],
  ['Science', '→', '\\rightarrow', 'arrow yields reaction'], ['Science', '⇌', '\\rightleftharpoons', 'reversible equilibrium'], ['Science', '↑', '\\uparrow', 'gas up increase'],
  ['Science', '↓', '\\downarrow', 'precipitate down decrease'], ['Science', '°C', '^\\circ\\mathrm{C}', 'degrees celsius temperature'], ['Science', 'Ω', '\\Omega', 'ohm resistance'],
  ['Science', 'μm', '\\mu\\mathrm{m}', 'micrometre'], ['Science', 'm/s²', '\\mathrm{m/s^2}', 'acceleration'], ['Science', 'Å', '\\mathring{A}', 'angstrom'],
  ['Science', '·', '\\cdot', 'dot multiply'], ['Science', '⁺', '^+', 'plus charge ion'], ['Science', '⁻', '^-', 'minus charge ion'],
];
// LaTeX templates: the cursor (or the selection) goes where | is
const MATH_TEMPLATES = [
  ['Fraction', '\\frac{|}{}', 'a over b'], ['Power', '^{|}', 'squared cubed exponent'], ['Subscript', '_{|}', 'index'],
  ['Square root', '\\sqrt{|}', 'root'], ['Vector', '\\vec{|}', 'arrow vector'], ['Bar / mean', '\\bar{|}', 'mean average'],
  ['Brackets', '\\left( | \\right)', 'parentheses'], ['Units', '\\,\\mathrm{|}', 'unit text'], ['Text', '\\text{|}', 'words in maths'],
];
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', n: 'ₙ', m: 'ₘ' };
// text raised or lowered: in small characters where every one has one (x², H₂), else <sup> / <sub>
function scriptText(text, up) {
  const map = up ? SUP : SUB, chars = [...String(text)];
  return chars.every((c) => map[c] || map[c.toLowerCase()]) ? chars.map((c) => map[c] || map[c.toLowerCase()]).join('') : (up ? `<sup>${text}</sup>` : `<sub>${text}</sub>`);
}
// a chemical formula written properly: H2O → H₂O, CO2 → CO₂, Ca(OH)2 → Ca(OH)₂, SO4^2- → SO₄²⁻,
// Na+ → Na⁺, 2H2 + O2 -> 2H2O → 2H₂ + O₂ → 2H₂O (a number at the start of a formula stays)
function chemFormula(text) {
  return String(text)
    .replace(/\^?(\d*[+\-−])(?=\s|$|[)\],.;])/g, (m, c, off, all) => (/[A-Za-z)\]\d]/.test(all[off - 1] || '') ? scriptText(c.replace(/^(\d*)([+\-−])$/, '$1$2'), true) : m))
    .replace(/([A-Za-z)\]])(\d+)/g, (m, a, n) => a + scriptText(n, false))
    .replace(/\s?(->|-->)\s?/g, ' → ').replace(/\s?<=>\s?/g, ' ⇌ ');
}
// is the cursor inside $…$ on its line (maths: LaTeX, not symbols)
const inMath = (line, ch) => ((line.slice(0, ch).replace(/\\\$/g, '').match(/\$/g) || []).length % 2 === 1);

// ---------- a study vault (Paper: set up a study vault) ----------
// the example note the study vault made up to 1.39 (Subjects/Example): no longer made; taken away
// where it is still as it was (removeExample)
const EXAMPLE_PATH = 'Subjects/Example/Beginning of Life (example).md';
const EXAMPLE_NOTE = `---
cssclasses:
  - lined-paper
  - cornell
date: 2026-11-19
---
# Beginning of Life

>> [!question] Question
>> When does life begin, and why does it matter?

>> [!cue]
>> When does Judaism hold life begins?
>
>> [!notes]
>> - <font color="#1e4fbf">Rabbinic scholars</font> hold that the foetus is special, but life begins <mark class="hl-blue">at birth</mark>.
>> - Until 40 days the foetus is "water" -> it is not yet a person.

>> [!cue]
>> When does the Catholic Church hold life begins?
>
>> [!notes]
>> - <font color="#c62828">Catholics</font> hold that life begins ==at conception==.
>> - Sanctity of life: life is holy because God made it.

>> [!cue]
>> What happens at fertilisation?
>
>> [!notes]
>> - Sperm meets egg -> a zygote (one cell) -> an embryo -> a foetus (from 8 weeks).
>> - Cells divide: 1 -> 2 -> 4 -> 8, that is $2^n$ cells after $n$ divisions.
>> - Respiration in every cell: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O

>> [!summary] Summary
>> Judaism: life at birth; Catholics: at conception. Biology: a new organism from fertilisation.
`;
const STUDY_VAULT = {
  folders: [
    ['Subjects', 'a folder for each subject, a folder for each topic in it (Subjects/RS/Beginning of Life)'],
    ['Definitions', 'Insert: definition makes a page here for each word (Alt+F)'],
    ['Quotes', 'Insert: quote makes a page here for each quote (Alt+O)'],
    ['Diagrams', 'every diagram\'s page (Alt+M, Alt+I)'],
    ['Cue cards', 'the cue card pages to print'],
    ['Templates', 'Obsidian\'s templates (a Cornell note)'],
    ['Attachments', 'pictures you paste in'],
  ],
  files: () => [
    ['Home.md', `---
cssclasses:
  - lined-paper
---
# Home

## Before a lesson
- Open the subject's folder (Subjects/…) and the topic's folder in it. Make one if it is new.
- New note, named after the lesson. **Insert: Cornell page** (Alt+L) puts in the title (today's date in
  its properties), the essential question, a cue + notes group and the summary.

## In the lesson
- Write in the **notes** column. A new point: **Alt+N** (cue + notes).
- A word to learn: **Alt+F** (a definition, on a page of its own, embedded). A quote: **Alt+O**.
- Colours: pens **Ctrl+Alt+letter** (B blue, R red, G green …), highlighters **Alt+Shift+letter**.
- Maths and science: **Alt+=** for maths ($E = mc^2$), **Alt+S** for symbols (π ± ≤ → ⇌ Δ μ),
  *Insert: chemical formula* for H₂O.
- A list that is a process, a cycle or a comparison: select it, **Alt+M** (a diagram).

## After the lesson (10 minutes)
1. Each line that matters: put the cursor on it, **Alt+U** (a question in the cue beside it).
2. *Insert: summary from the cues and highlights*, then the summary in your own words.
3. **Ask AI** (Alt+I): a diagram of the topic, or 5 practice questions (they become cue cards).

## Revise
- Every day: **Study** (Ctrl+Shift+S): the cue cards due today, from this note, its folder or all.
- **Review** (Ctrl+Shift+R): the notes covered, answer the cues.
- Before a test: *Note: cue cards for every note in this folder*, print (Export to PDF, A4, margin
  none, double-sided).
- Each topic folder: *Note: make an index of this folder* (its notes, definitions and quotes).

## Hotkeys
| Family | Keys | For |
| --- | --- | --- |
| Insert | Alt + … | cues, titles, pages, definitions, quotes, arrows, diagrams, maths |
| Pen | Ctrl + Alt + … | colours (first letter of the colour) |
| Highlight | Alt + Shift + … | highlighters (first letter of the colour) |
| Mark | Ctrl + Alt + Shift + … | circle, box, underline, wavy, cross out |
| Study | Ctrl + Shift + … | R review, S study, K make cue cards, B cards beside the note |

All of them: *Paper: hotkeys*, or **?** on the toolbar. (Mac: ⌘ for Ctrl, ⌥ for Alt.)

## The workspace
- **Left:** the file list (Subjects, Definitions, Quotes …) and search.
- **Middle:** the note, in Live Preview while you write, reading view to read and print.
- **Right:** the **cue cards beside the note** (Ctrl+Shift+B), the **outline** of the note, and
  backlinks (where a definition or quote is used).
- **Paper: subjects** (the bookshelf icon): everything in Subjects, a section for each subject.
  **Canvas** (at its top) for a page of quick links for each subject.
- Pin this page (right-click its tab → Pin) to come back to it.
`],
    ['Templates/Cornell note.md', `---
cssclasses:
  - lined-paper
  - cornell
date: {{date:YYYY-MM-DD}}
---
# {{title}}

>> [!question] Question
>> 

>> [!cue]
>> 
>
>> [!notes]
>> 

>> [!summary] Summary
>> 
`],
  ],
};

// what's new in this version (shown once, after an update)
const WHATS_NEW = {
  '1.53.0': [
    ['Calendar', 'every date given to a page is linked from that day\'s daily note, to the page\'s title; a date taken away or changed, and the link goes with it (an empty daily note made for it, too). A click on a date changes it again.'],
  ],
  '1.52.0': [
    ['Subjects', 'Settings → Subjects: a checkbox for each thing the master page, the canvas, the bases and the list show. No dates in any; notes still in date order.'],
    ['Move to a unit', 'Note: move to a subject\'s unit (or right-click a note): type a few letters of the unit, Enter.'],
    ['Calendar', 'click the date in a title bar: that day\'s daily note (as the Calendar plugin opens it). Shift + click: change the date.'],
  ],
  '1.51.0': [
    ['Bases', 'each subject has a base in place of its contents page: a live table of its notes by unit, a view for each semester (Bases on in Core plugins). The master page stays.'],
  ],
  '1.50.0': [
    ['Page dates', 'shown in Properties as a list (What is life? — 10 Dec), not {"What is life?": …}.'],
    ['Alt+F', 'select a word first: it is the word defined, and its definition goes in its place (a link reading as the word), not on a new line. Alt+O: the selected text is the quote.'],
  ],
  '1.49.2': [
    ['Notes', 'lines typed one under another in the cues and notes are on the next ruled line again, not every other one.'],
  ],
  '1.49.1': [
    ['Canvas', 'no date beside a subject\'s name on the subjects canvas.'],
  ],
  '1.49.0': [
    ['Canvas', 'a semester is a box named after it (Sem 1), each of its units a card of its own, as big as any other.'],
    ['Updates', 'the plugin no longer downloads new versions itself: install them by hand (or BRAT).'],
  ],
  '1.48.2': [
    ['Quieter', 'no more "modified externally, merging changes" on a contents page you are editing: it is brought up to date once you leave it.'],
  ],
  '1.48.1': [
    ['Semesters', 'with All shown, each semester\'s units are on the contents pages, the master and the canvas (not "Nothing here yet").'],
  ],
  '1.48.0': [
    ['In step', 'the contents pages and the canvas show what Subjects shows: the semester, a folder shown only, what is hidden.'],
    ['Colours', 'a folder\'s folders in its colour, a little darker at each level down.'],
  ],
  '1.47.0': [
    ['Semesters', 'show only Sem 1 (or Sem 2 …): each subject\'s units straight under it, in Subjects and on the master page. Switch at the top of the master page, or Settings → Subjects.'],
  ],
  '1.46.0': [
    ['Subjects', 'hide any file or folder (the eye shows them again); show only one folder of a subject (English: only Sem 1\'s units); the contents pages listed first.'],
    ['Contents pages', 'type a unit\'s heading (or a subject\'s name in the master) and that folder takes it as its title, everywhere.'],
  ],
  '1.45.0': [
    ['Titles', 'a folder called Unit 1 shown as "Unit 1 - Born a Crime" on the contents pages and the canvas: Title on its menu, or type it on the canvas.'],
    ['Tidier', 'empty folders stay closed in Subjects; contents pages list every unit, and no longer repeat their name.'],
  ],
  '1.44.0': [
    ['Contents pages', 'one in each subject (its topics, their notes in date order, questions) and a master, Subjects/Subjects, over them; with the canvas, kept up to date by themselves.'],
  ],
  '1.43.0': [
    ['Subjects canvas', 'the master of the colours: a subject\'s page coloured on the canvas colours its arrow in Subjects, and the other way round.'],
  ],
  '1.42.0': [
    ['Subjects', 'each folder\'s arrow (>) in a colour of your choice: right-click it, Arrow colour.'],
  ],
  '1.41.2': [
    ['Subjects', 'works like the file list: drag a note into a pane, Ctrl-hover to preview it; one canvas, a page for each subject.'],
  ],
  '1.41.1': [
    ['Subjects', 'shows your subjects wherever they are: a Subjects folder written any way (subjects), in another folder (School/Subjects), or your vault\'s own folders when there is none.'],
  ],
  '1.41.0': [
    ['Subjects', 'everything in the Subjects folder, beside the files, drawn as your theme draws the file list: a section for each subject (AnuPpuccin\'s rainbow folders too).'],
  ],
  '1.40.0': [
    ['Subjects', 'a new look: a sign for each subject, the notes you wrote last, New note in a topic; only the subjects in the sidebar (Paper: subjects in the sidebar).'],
    ['Canvas', 'quick links to your subjects: a page for each subject, or for each topic of one (Canvas on the shelf).'],
    ['Study vault', 'the subjects you pick (English, History, Science …), no example note.'],
  ],
  '1.39.1': [
    ['Cue cards', 'printed double-sided, the backs are exactly behind the fronts again; a page break in the notes is not on a card.'],
  ],
  '1.39.0': [
    ['Text sizes', 'each kind of writing its own size (Settings → Text sizes), and a few words small, big or huge (Aa on the toolbar), still on their lines.'],
    ['Subjects', 'every subject\'s folder as a notebook on a shelf, in your theme\'s colours (Paper: subjects, the bookshelf icon).'],
  ],
  '1.38.3': [
    ['Toolbar', 'at the bottom of a note with Editing Toolbar it is one row again, not stretched down the whole note.'],
  ],
  '1.38.2': [
    ['Toolbar', 'one row in any note and any corner, the same space from the edges; its menus open clear of it.'],
  ],
  '1.38.1': [
    ['Quieter', 'what is new is said once after an update, then never again (Settings → Updates to have it each time).'],
    ['Editing Toolbar', 'its bar is not covered any more, and its highlight colours are kept, as the highlighter.'],
    ['Icons', 'every command has one, for Commander, Editing Toolbar and the mobile toolbar.'],
  ],
  '1.38.0': [
    ['Page dates by title', 'each page\'s date is kept with its title in the properties (page-dates: Title: date); a title taken out takes its date with it.'],
    ['Update notes', 'once, the first time after an update: what is new, in a short note (What\'s new for the whole list).'],
    ['A new toolbar', 'Cornell ▾, Insert ▾, ✦ AI, ∑ maths, the pens and highlighters, Mark ▾, Review, Study, Cards ▾, and ? for the hotkeys. Every menu shows each command\'s hotkey.'],
    ['Maths and science', 'Alt+= maths in the line ($E = mc^2$), Alt+S every symbol (π ± ≤ → ⇌ Δ μ, fractions, powers), chemical formulas (H2O becomes H₂O), superscript and subscript.'],
    ['Hotkeys in families', 'Alt: Insert · Ctrl+Alt: Pen · Alt+Shift: Highlight · Ctrl+Alt+Shift: Mark · Ctrl+Shift: Study (R review, S study, K cue cards, B cards beside the note). Paper: hotkeys lists them all.'],
    ['Commands from reading view', 'an Insert command switches the note to editing first, instead of doing nothing.'],
    ['Settings', 'sections fold away, a search finds any setting; Set up a study vault makes the folders, a Home page, a Cornell template and an example.'],
  ],
  '1.37.0': [
    ['Alt+U', 'drafts proper questions ("Why do Catholics oppose abortion?", "When does life begin?"); with nothing selected, from the line the cursor is on; with a Gemini key, Gemini improves it.'],
    ['Printing', 'see-through colours print as they look (callout tints no longer vanish in dark theme), and the soft-ink writing prints crisp.'],
    ['Embedded diagrams', 'look exactly as one typed on the page: no frame; arrows and their words clear on any paper.'],
  ],
  '1.36.0': [
    ['Diagrams on pages of their own', '(the Diagrams folder): embedded where you put them, so they are drawn well in the notes column too. Note: put this note\'s diagrams on pages of their own moves the ones already in a note.'],
    ['Diagrams in colour', 'each branch in a pen colour, dark writing on light boxes; points you wrote in a pen or highlighted keep their colour.'],
    ['No more cut-off words', 'in diagrams on lined paper; diagrams take less room, so they are shrunk less.'],
  ],
  '1.35.0': [
    ['Review cue cards', '(Note: review cue cards, or Study on the toolbar): one card at a time, Show the answer, then Knew it / Didn\'t know. Cards you know come back after 1, 2, 4, 8 … days; the ones you don\'t, the same day. A note, its folder or every note. Quotes can be shown with words left out.'],
    ['Ask AI', '(Alt+I, or ✦ on the toolbar): a mind map, flowchart, cycle, timeline, tree or comparison table of something, drawn as a Mermaid diagram (text Obsidian draws, not a picture); an answer to a question; or 5 practice questions, added as cues. With a free Gemini key (Settings → Revision and AI), or copied into NotebookLM / Gemini and the answer pasted back.'],
    ['Diagram from a list', '(Alt+M, or ◇ on the toolbar): select a list and draw it as a mind map, flow, cycle, tree, timeline or table. No AI, no internet.'],
    ['Cue for the selection', '(Alt+U): select some notes; a question is drafted in the cue beside them.'],
    ['Summary from the cues', '(Insert: summary from the cues and highlights): a summary to start from.'],
    ['Review: fill the gaps', '(Settings → Revision and AI → Review shows): your highlighted words blanked out on the page, a click shows each.'],
    ['A topic\'s index', '(Note: make an index of this folder): its notes, definitions and quotes on one page, kept up to date.'],
    ['Cue cards of a whole folder', '(Note: cue cards for every note in this folder): one page, the cards sharing the sheets.'],
  ],
};

// A highlight in a colour of its own (Editing Toolbar's background colour: <mark style="background:
// #FFB8EBA6">): drawn as the highlighter, in that colour (it was the yellow one). The colour is
// handed to the highlighter's look (--pen-highlight-rgb / -a); an element done is marked.
function tintMarks(root) {
  if (!root || !root.querySelectorAll) return;
  const marks = root.matches && root.matches('mark[style*="background"]') ? [root] : Array.from(root.querySelectorAll('mark[style*="background"]'));
  for (const m of marks) {
    const css = m.style.backgroundColor || m.style.background || '';
    if (m.dataset.lpTint === css) continue;
    const c = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?/.exec(css);
    if (!c) continue;
    let a = c[4] === undefined ? 0.5 : c[4].endsWith('%') ? parseFloat(c[4]) / 100 : parseFloat(c[4]);
    a = Math.max(0.3, Math.min(0.7, a));   // (as see-through as a highlighter: never a solid block, never too faint)
    m.style.setProperty('--pen-highlight-rgb', `${c[1]} ${c[2]} ${c[3]}`);
    m.style.setProperty('--pen-highlight-a', String(Math.round(a * 100) / 100));
    m.dataset.lpTint = css;
  }
}

// ---------- revision: spaced repetition, quote gaps, questions drafted from notes ----------
// Each card has a box (Leitner): known, it moves up a box and comes back after longer (the days
// below); not known, it goes back to box 0 and comes back the same day.
const BOX_DAYS = [0, 1, 2, 4, 8, 16, 32, 64];
const plainText = (md) => String(md || '')
  .replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, '')
  .replace(/!\[\[[^\]]*\]\]/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/(\*\*|__|==|~~|`)/g, '')
  .replace(/^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+/gm, '')
  .replace(/[ \t]+/g, ' ')
  .trim();
// a card's name in the review record: its question, in plain words (the same card in a note and on
// its cue card page is one card)
function cardId(card) {
  const s = plainText(card.q).toLowerCase().replace(/\s+/g, ' ');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return 'c' + h.toString(36);
}
const dayString = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return dayString(d); };
// is a card due on this day (never seen: yes)
const cardDue = (rec, today) => !rec || !rec.due || rec.due <= today;
// a card's next record, after it was known or not
function nextReview(rec, known, today) {
  const box = known ? Math.min(((rec && rec.box) || 0) + 1, BOX_DAYS.length - 1) : 0;
  return { box, due: addDays(today, known ? BOX_DAYS[box] : 0), seen: ((rec && rec.seen) || 0) + 1, last: today };
}
// a quote with some of its words left out (every third word of 4 letters or more), to fill in
function gapQuote(text) {
  let n = 0;
  return plainText(text).replace(/[A-Za-zÀ-ÿ'’-]{4,}/g, (w) => (n++ % 3 === 1 ? '\\_'.repeat(Math.max(4, Math.min(w.length, 8))) : w));
}
// a question drafted from a piece of notes, to be changed as needed. Grammar, not AI: the statement
// turned round ("Catholics oppose abortion because …" → "Why do Catholics oppose abortion?",
// "Life begins at birth" → "When does life begin?", "IVF: fertilisation outside the body" → "What is
// IVF?"); a highlighted or bold term asked about; failing those, what the line is about.
const Q_VERBS = 'hold|believe|say|think|argue|teach|claim|state|feel|accept|reject|oppose|support|allow|ban|agree|disagree|see|view|consider|want|use|need|begin|start|end|happen|cause|lead|make|give|take|become|have|help|protect|kill|destroy|permit|forbid|prohibit|value|respect|mean|show|prove|suggest|explain|describe|live|die|grow|develop|form|contain|produce|create|follow|worship|pray|celebrate|remember|keep|break|save|lose|win|change|affect|increase|decrease|reduce|allow|stop|prevent|occur|exist|come|go|leave|enter|emerge|arrive|teach|forgive|judge|condemn|permit|encourage|discourage|vary|differ|disapprove|approve|regard|treat|choose|decide|require|involve|include';
const IRREG = { has: 'have', does: 'do', goes: 'go', says: 'say', is: 'be', was: 'be' };
// a verb's plain form (holds → hold, teaches → teach, carries → carry), or null if it is not one
function verbBase(w) {
  const l = w.toLowerCase();
  if (IRREG[l]) return IRREG[l];
  const forms = [[/ies$/, 'y'], [/(ch|sh|ss|x|z|o)es$/, '$1'], [/s$/, '']];
  for (const [re, to] of forms) if (re.test(l)) { const b = l.replace(re, to); if (new RegExp('^(' + Q_VERBS + ')$').test(b)) return b; }
  return null;
}
// "Catholics oppose abortion" → ["do", "Catholics", "oppose abortion"]; "Life begins at birth" →
// ["does", "life", "begin at birth"]; "Abortion is wrong" → ["is", "abortion", "wrong"]; null if not found
function clauseParts(s) {
  const w = s.split(/\s+/);
  for (let i = 1; i < Math.min(w.length, 7); i++) {
    const subj = w.slice(0, i).join(' '), rest = w.slice(i + 1).join(' ');
    if (/[,;]/.test(subj) || /^(at|after|before|until|from|during|when|in|on|if|so|and|but|or)$/i.test(w[0])) return null;
    if (/^(is|are|was|were|can|could|should|must|will|would|may|might|has|have|had)$/i.test(w[i])) return [w[i].toLowerCase(), subj, rest];
    const l = w[i].toLowerCase();
    if (new RegExp('^(' + Q_VERBS + ')$').test(l)) return ['do', subj, l + (rest ? ' ' + rest : '')];
    const base = verbBase(w[i]);
    if (base && l !== base) return ['does', subj, base + (rest ? ' ' + rest : '')];
    if (/ed$/.test(l) && new RegExp('^(' + Q_VERBS + ')$').test(l.replace(/ied$/, 'y').replace(/ed$/, '').replace(/([^aeiou])\1$/, '$1')) ) return ['did', subj, l.replace(/ied$/, 'y').replace(/ed$/, '') + (rest ? ' ' + rest : '')];
  }
  return null;
}
// the start of a sentence written small, unless it is a name: a people or faith (Catholics, Muslims,
// Christians, Jews, Hindus, Buddhists, Judaism, Christianity), a short form (IVF, UK), God …
const NAME_WORD = /^(?:[A-Z]{2,}s?|[A-Z][a-z]*(?:ism|ists?|ians?|ics?|ims|ews|ish|anity|us|hs)|God|Allah|Jesus|Christ|Bible|Quran|Qur'an|Torah|Talmud|Church|Pope|Muhammad|Buddha|Guru)$/;
const small = (s) => s.replace(/^(The|A|An|This|These|That|Those|It|They|Some|Many|Most|All)\b/, (x) => x.toLowerCase())
  .replace(/^([A-Z][a-z]+)\b/, (w) => (NAME_WORD.test(w) ? w : w.toLowerCase()));
function draftQuestion(text) {
  const raw = String(text || '').split('\n').map((l) => l.replace(/^\s*(?:>\s?)*(?:[-*+]|\d+[.)])?\s*/, '')).filter((l) => l.trim()).join(' ');
  const s = plainText(raw).replace(/^["“'‘]|["”'’]$/g, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/[.!;:,]+$/, '').trim();
  if (!s) return 'What …?';
  let m;
  // a term on its own (Utilitarianism, Sanctity of life): what it is
  if (s.split(/\s+/).length <= 4 && !/[,;]/.test(s) && !clauseParts(s)) return `What is ${s}?`;
  // a piece of an answer (at birth, when …): what happens then
  m = /^((?:at|after|before|until|from|during|when|in|on)\s+[^,;]{2,40})/i.exec(s);
  if (m && !/^in\s+\d/i.test(m[1])) return `What happens ${m[1].charAt(0).toLowerCase() + m[1].slice(1)}?`;
  // Term: meaning / Term – meaning / Term = meaning
  m = /^([^:–—=]{2,50}?)\s*(?::|\s[–—-]\s|=)\s*(.+)$/.exec(s);
  if (m && m[1].split(/\s+/).length <= 6 && !/\b(is|are|was|were)\b/i.test(m[1])) return `What is ${small(m[1].trim())}?`;
  m = /^(.{2,60}?)\s+(means|refers to|is defined as|is called)\s+/i.exec(s);
  if (m) return `What does ${small(m[1])} mean?`;
  // … because …: why
  m = /^(.{2,90}?),?\s+because\s+/i.exec(s);
  if (m) {
    const c = clauseParts(m[1]);
    if (c) return c[0] === 'do' || c[0] === 'does' || c[0] === 'did' ? `Why ${c[0]} ${small(c[1])} ${c[2]}?` : `Why ${c[0]} ${small(c[1])}${c[2] ? ' ' + c[2] : ''}?`;
    return `Why ${small(m[1])}?`;
  }
  // in 1967 …: what happened
  m = /^(?:in\s+)?(\d{3,4}s?)\b[,\s]+(.+)$/i.exec(s);
  if (m) return `What happened in ${m[1]}?`;
  // what someone holds, believes, teaches …
  m = /^(.{2,50}?)\s+(hold|believe|say|think|argue|teach|claim|state|feel|accept|reject|oppose|support|disapprove|approve)(e?s)?\s+(?:that\s+)?/i.exec(s);
  if (m && m[1].split(/\s+/).length <= 6) return `What ${m[3] ? 'does' : 'do'} ${small(m[1])} ${m[2].toLowerCase()}?`;
  const c = clauseParts(s);
  if (c) {
    const [aux, subj, rest] = c;
    // a time (at birth, after 24 weeks, until 40 days, from conception): when
    const when = /^(.*?)\s*\b(at|after|before|until|from|by|during|in|up to)\s+(birth|conception|fertili[sz]ation|\d+\s*(weeks?|days?|months?|years?)|the\s+(start|end|moment|point)\b.*)/i.exec(rest);
    if (when && /^(do|does|did)$/.test(aux)) return `When ${aux} ${small(subj)} ${when[1].trim()}?`.replace(/\s+\?$/, '?');
    if (/^(is|are|was|were)$/.test(aux)) {
      if (when) return `When ${aux} ${small(subj)} ${when[1].trim()}?`.replace(/\s+\?$/, '?');
      if (subj.split(/\s+/).length <= 5 && !/^(it|this|they|that|he|she)$/i.test(subj)) return `What ${aux} ${small(subj)}?`;
    }
    if (/^(can|could|should|must|will|would|may|might)$/.test(aux)) return `Why ${aux} ${small(subj)} ${rest}?`;
    if (/^(do|does|did)$/.test(aux)) return `What ${aux} ${small(subj)} ${rest.split(/\s+/)[0]}?`;
  }
  // a highlighted or bold term: what it is
  const key = /==([^=]{2,60})==|<mark\b[^>]*>([\s\S]{2,60}?)<\/mark>|\*\*([^*]{2,60})\*\*/i.exec(raw);
  if (key) return `What is ${plainText(key[1] || key[2] || key[3])}?`;
  const words = s.split(/\s+/);
  return `What do you know about ${words.slice(0, Math.min(5, words.length)).join(' ')}${words.length > 5 ? ' …' : ''}?`;
}

// ---------- diagrams: a list drawn as a diagram (Mermaid, which Obsidian draws: text, not a picture) ----------
// From the lines of a list (- points, indented for sub-points; "date: event" for a timeline).
const DIAGRAMS = {
  mindmap: 'Mind map (a topic and its branches)',
  flow: 'Flow (steps, one after another)',
  cycle: 'Cycle (steps that go round)',
  tree: 'Tree (a hierarchy, top down)',
  timeline: 'Timeline (dates and what happened)',
  table: 'Comparison table (each point a column, its sub-points the rows)',
};
// the outline of some lines: [{ text, kids: [...] }]
function outline(text) {
  const root = { kids: [], ind: -1 };
  const stack = [root];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/^\s*(?:>\s?)+/, '');
    if (!line.trim() || /^\s*(```|~~~|\[!)/.test(line) || /^\s*>?\s*\[!/.test(raw.replace(/^\s*(?:>\s?)+/, ''))) continue;
    const m = /^(\s*)(?:[-*+]|\d+[.)])?\s*(.*)$/.exec(line);
    const ind = m[1].replace(/\t/g, '    ').length;
    const said = m[2];
    const pen = /<font\b[^>]*color\s*=\s*["']?(#[0-9a-f]{3,6})/i.exec(said) || /<span\b[^>]*style\s*=\s*["'][^"']*color\s*:\s*(#[0-9a-f]{3,6})/i.exec(said);
    const hl = /<mark\b[^>]*class\s*=\s*["']?hl-(\w+)/i.exec(said) || (/==[^=]+==|<mark\b/i.test(said) ? [0, 'yellow'] : null);
    const node = { text: plainText(said), raw: said.trim(), kids: [], ind, color: pen ? pen[1].toLowerCase() : null, hl: hl ? hl[1].toLowerCase() : null };
    if (!node.text) continue;
    while (stack.length > 1 && ind <= stack[stack.length - 1].ind) stack.pop();
    stack[stack.length - 1].kids.push(node);
    stack.push(node);
  }
  return root.kids;
}
// colours: a branch in one of the pens (its boxes a light tint of it), or the colour its words were
// written in; a highlighted point filled with its highlighter. Light boxes, dark writing: easy to
// read on light and dark paper, and in the PDF.
const PEN_HEX = Object.fromEntries(COLOURS.map(([n, h]) => [h, n]));
const HL_FILL = { yellow: '#fff38c', green: '#c9f1bd', pink: '#ffd4ea', blue: '#c7e8ff', orange: '#ffd9a8' };
const tint = (hex, k = 0.16) => { const n = parseInt(hex.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(255 - (255 - v) * k)); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
// a flowchart's spacing: its boxes close together, long labels wrapped a little sooner, so it is not
// shrunk as much to fit a column (Mermaid's own setting, at its top: the same wherever it is drawn)
const MM_FLOW = '%%{init: {"flowchart": {"nodeSpacing": 22, "rankSpacing": 34, "padding": 8, "wrappingWidth": 140}}}%%';
const mmText = (s) => String(s).replace(/["`]/g, "'").replace(/[[\]{}()<>|#;]/g, ' ').replace(/\s+/g, ' ').trim() || '…';
function diagramFrom(text, kind, title = '') {
  let items = outline(text);
  if (!items.length) return null;
  if (kind === 'table') {
    const cols = items.length === 1 && items[0].kids.length ? items[0].kids : items;
    const rows = Math.max(1, ...cols.map((c) => c.kids.length));
    // (a cell keeps its writing as it is: pens, highlighters, links, bold)
    const cell = (n) => (n ? String(n.raw || n.text).replace(/\|/g, '/') : '');
    const out = ['| ' + cols.map((c) => cell(c)).join(' | ') + ' |', '|' + cols.map(() => ' --- |').join('')];
    for (let r = 0; r < rows; r++) out.push('| ' + cols.map((c) => cell(c.kids[r])).join(' | ') + ' |');
    return { kind, lang: null, text: out.join('\n') };
  }
  if (kind === 'timeline') {
    const out = ['timeline'];
    if (title) out.push('    title ' + mmText(title));
    for (const it of items) {
      const m = /^([^:–—-]{1,40}?)\s*(?::|–|—| - )\s*(.+)$/.exec(it.text);
      const when = m ? m[1] : it.text, what = (m ? [m[2]] : []).concat(it.kids.map((k) => k.text));
      out.push('    ' + mmText(when).replace(/:/g, ' ') + (what.length ? ' : ' + what.map((w) => mmText(w).replace(/:/g, ' ')).join(' : ') : ''));
    }
    return { kind, lang: 'mermaid', text: out.join('\n') };
  }
  if (kind === 'mindmap') {
    if (items.length > 1 || !items[0].kids.length) items = [{ text: title || 'Topic', kids: items }];
    const out = ['mindmap'];
    let n = 0;
    // (a mind map's colours are classes, lp-pen-… and lp-hl-…, coloured by the plugin's CSS)
    const walk = (node, depth, pen) => {
      const id = 'n' + (n++);
      const ind = '  '.repeat(depth + 1);
      out.push(ind + (depth === 0 ? `${id}(("${mmText(node.text)}"))` : `${id}["${mmText(node.text)}"]`));
      const own = node.color && PEN_HEX[node.color] ? PEN_HEX[node.color] : pen;
      const cls = depth === 0 ? ['lp-root'] : ['lp-pen-' + own].concat(node.hl && HL_FILL[node.hl] ? ['lp-hl-' + node.hl] : []);
      out.push(ind + ':::' + cls.join(' '));
      node.kids.forEach((k, i) => walk(k, depth + 1, depth === 0 ? COLOURS[i % COLOURS.length][0] : own));
    };
    walk(items[0], 0, 'blue');
    return { kind, lang: 'mermaid', text: out.join('\n') };
  }
  // flow, cycle, tree: a flowchart (its colours: style lines, so it looks the same anywhere)
  const out = [MM_FLOW, kind === 'tree' ? 'flowchart TD' : 'flowchart LR'];
  const styles = [];
  let n = 0;
  let branch = 0;
  const node = (t, shape, it, pen) => {
    const id = 'n' + (n++);
    out.push(`    ${id}${shape === 'round' ? '(' : '['}"${mmText(t)}"${shape === 'round' ? ')' : ']'}`);
    const hex = (it && it.color) || pen;
    if (!hex) styles.push(`    style ${id} fill:#ffffff,stroke:#1f2937,color:#1f2937,stroke-width:1.5px`);   // (the top: white)
    else styles.push(`    style ${id} fill:${it && it.hl && HL_FILL[it.hl] ? HL_FILL[it.hl] : tint(hex)},stroke:${hex},color:#1f2937,stroke-width:1.5px`);
    return id;
  };
  const penOf = () => COLOURS[(branch++) % COLOURS.length][1];
  if (kind === 'tree') {
    const walk = (it, parent, pen) => { const own = it.color || pen; const id = node(it.text, parent ? 'box' : 'round', it, own); if (parent) out.push(`    ${parent} --> ${id}`); for (const k of it.kids) walk(k, id, own); };
    if (items.length > 1 && title) { const top = node(title, 'round'); for (const it of items) { const pen = it.color || penOf(); const id = node(it.text, 'box', it, pen); out.push(`    ${top} --> ${id}`); for (const k of it.kids) walk(k, id, pen); } }
    else for (const it of items) walk(it, null, it.color || penOf());
  } else {
    const ids = items.map((it) => { const pen = it.color || penOf(); const id = node(it.text, 'round', it, pen); for (const k of it.kids) { const kid = node(k.text, 'box', k, k.color || pen); out.push(`    ${id} -.- ${kid}`); } return id; });
    for (let i = 1; i < ids.length; i++) out.push(`    ${ids[i - 1]} --> ${ids[i]}`);
    if (kind === 'cycle' && ids.length > 1) out.push(`    ${ids[ids.length - 1]} --> ${ids[0]}`);
  }
  return { kind, lang: 'mermaid', text: out.concat(styles).join('\n') };
}
// a block of lines written inside the callout (or list) the selection is in: each line with its "> " prefix
const blockLines = (text, prefix) => text.split('\n').map((l) => prefix + l).join('\n');

// ---------- asking an AI: a diagram, an answer, practice questions ----------
// With a Gemini API key (free from Google AI Studio): asked from here. Without one (or on a network
// that blocks it): the question is copied, to paste into NotebookLM, Gemini or any chat, and the
// answer pasted back. Either way the answer comes back as text: Mermaid, a table, Cornell cues.
const AI_KINDS = {
  mindmap: 'Diagram: mind map',
  flow: 'Diagram: flowchart (a process, cause and effect)',
  cycle: 'Diagram: cycle',
  timeline: 'Diagram: timeline',
  tree: 'Diagram: hierarchy / tree',
  compare: 'Diagram: comparison table',
  answer: 'Answer a question',
  questions: 'Practice questions (as cues, for cue cards)',
};
function aiPrompt(kind, topic, context) {
  const about = `Topic: ${String(topic || '').trim() || '(the notes below)'}`;
  const ctx = context ? `\n\nMy notes (use them; keep to what they say where you can):\n"""\n${String(context).slice(0, 12000)}\n"""` : '';
  const rules = 'Keep labels short (2 to 6 words). Use plain words a 14-year-old student understands. No classDef, no comments, no HTML, no init directives.';
  const pens = COLOURS.map(([nm, hx]) => `${nm} ${hx} (fill ${tint(hx)})`).join(', ');
  const colourFlow = `Colour each group or branch with "style id fill:<fill>,stroke:<colour>,color:#1f2937" lines at the end, one colour per group, from: ${pens}.`;
  const colourMind = `Colour each branch: under every node line, on its own line indented like it, write :::lp-pen-NAME (NAME: ${COLOURS.map(([nm]) => nm).join(', ')}), one colour per main branch, its children the same; under the root write :::lp-root.`;
  const want = {
    mindmap: `Draw a Mermaid mindmap. Reply with ONLY one fenced code block: \`\`\`mermaid ... \`\`\`. Start with "mindmap", then a root node written root(("...")) and up to 5 branches with up to 4 children each, every label in double quotes as id["..."]. ${colourMind} ${rules}`,
    flow: `Draw a Mermaid flowchart of the steps or causes and effects. Reply with ONLY one fenced code block: \`\`\`mermaid ... \`\`\`. Start with "flowchart TD"; every node as id["label"]; arrows -->, with a short label -->|label| only where it helps. At most 12 nodes. ${colourFlow} ${rules}`,
    cycle: `Draw a Mermaid flowchart of a cycle: steps in a loop, the last step leading back to the first. Reply with ONLY one fenced code block: \`\`\`mermaid ... \`\`\`. Start with "flowchart LR"; every node as id["label"]. At most 8 steps. ${colourFlow} ${rules}`,
    timeline: `Draw a Mermaid timeline. Reply with ONLY one fenced code block: \`\`\`mermaid ... \`\`\`. Start with "timeline", then "title ...", then lines "period : event". No colons inside labels. ${rules}`,
    tree: `Draw a Mermaid flowchart as a hierarchy (tree, top down). Reply with ONLY one fenced code block: \`\`\`mermaid ... \`\`\`. Start with "flowchart TD"; every node as id["label"]. At most 15 nodes. ${colourFlow} ${rules}`,
    compare: `Make a comparison table in Markdown (not Mermaid): the things compared as columns, the points of comparison as rows, the first column naming the point. Reply with ONLY the table. Short cells. ${rules}`,
    answer: 'Answer the question clearly and briefly (at most 120 words), as a student would write it in their notes: short sentences or "- " points. Reply with only the answer.',
    questions: 'Write 5 exam-style practice questions on this, each with a short model answer (one to three sentences or "- " points). Reply ONLY in this form, nothing else:\nQ: question?\nA: answer\n\nQ: question?\nA: answer',
  }[kind];
  return `${want}\n\n${about}${ctx}`;
}
// the part of an AI's reply to put in the note, or null
function aiAnswer(kind, reply) {
  const text = String(reply || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return null;
  if (['mindmap', 'flow', 'cycle', 'timeline', 'tree'].includes(kind)) {
    const fence = /```\s*mermaid\s*\n([\s\S]*?)```/i.exec(text) || /```[a-z]*\s*\n((?:mindmap|flowchart|graph|timeline)[\s\S]*?)```/i.exec(text);
    const code = (fence ? fence[1] : text).trim();
    const body = code.replace(/^\s*%%.*$/gm, '').replace(/\n{2,}/g, '\n').trim();
    if (!/^(mindmap|flowchart|graph|timeline)\b/.test(body)) return null;
    return { lang: 'mermaid', text: (/^(flowchart|graph)\b/.test(body) ? MM_FLOW + '\n' : '') + body };
  }
  if (kind === 'compare') {
    const lines = text.replace(/```[a-z]*\n?|```/g, '').split('\n').filter((l) => /^\s*\|/.test(l));
    return lines.length >= 3 ? { lang: null, text: lines.map((l) => l.trim()).join('\n') } : null;
  }
  if (kind === 'questions') {
    const cards = [];
    for (const m of text.matchAll(/(?:^|\n)\s*\**Q\**\s*[:.)]\s*(.+?)\s*\n\s*\**A\**\s*[:.)]\s*([\s\S]*?)(?=\n\s*\**Q\**\s*[:.)]|(?![\s\S]))/gi)) {
      const q = m[1].trim().replace(/\*\*/g, ''), a = m[2].trim();
      if (q && a) cards.push({ q: /\?$/.test(q) ? q : q + '?', a });
    }
    return cards.length ? { lang: null, cards } : null;
  }
  return { lang: null, text: text.replace(/^```[a-z]*\n|```$/g, '').trim() };
}
// Cornell cue / notes groups, as Insert: cue + notes writes them
const cueGroups = (cards) => cards.map((c) => `>> [!cue]\n${c.q.split('\n').map((l) => '>> ' + l).join('\n')}\n>\n>> [!notes]\n${c.a.split('\n').map((l) => '>> ' + l).join('\n')}`).join('\n\n');

// a diagram's page: its properties, the diagram, its block id (embedded as ![[Name#^diagram]])
const diagramPageText = (md, date = isoToday()) => `---\nformat: diagram\ndate: ${date}\n---\n${String(md).trim()}\n\n^diagram\n`;
// the ```mermaid blocks of a note's source, anywhere (in callouts too): { start, end (lines), prefix, code }
function mermaidBlocks(md) {
  const lines = String(md || '').split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*(?:>\s?)*)(```+|~~~+)\s*mermaid\s*$/i.exec(lines[i]);
    if (!m) continue;
    const pre = m[1], fence = m[2];
    let j = i + 1;
    const strip = (l) => l.slice(0, pre.length).replace(/\s+$/, '') === pre.replace(/\s+$/, '') ? l.slice(pre.length) : l.replace(/^\s*(?:>\s?)*/, '');
    for (; j < lines.length; j++) if (strip(lines[j]).trim().startsWith(fence) && strip(lines[j]).trim().replace(/[`~]/g, '') === '') break;
    if (j >= lines.length) break;
    out.push({ start: i, end: j, prefix: pre, code: lines.slice(i + 1, j).map(strip).join('\n') });
    i = j;
  }
  return out;
}

// ---------- a topic's index: its notes, definitions and quotes, on one page ----------
function topicIndex(folder, notes) {
  const link = (f) => `[[${f.path.replace(/\.md$/, '')}|${f.basename}]]`;
  const out = ['---', 'format: index', 'cssclasses:', '  - lp-index', '---', `# ${folder || 'All notes'}`, ''];
  const by = (k) => notes.filter((n) => n.kind === k).sort((a, b) => a.file.basename.localeCompare(b.file.basename));
  const sect = (name, list, line) => { if (!list.length) return; out.push(`## ${name}`, ''); for (const n of list) out.push(line(n)); out.push(''); };
  sect('Notes', by('note'), (n) => `- ${link(n.file)}${n.cues ? ` · ${n.cues} question${n.cues === 1 ? '' : 's'}` : ''}${n.date ? ` · ${n.date}` : ''}`);
  sect('Definitions', by('def'), (n) => `- **${link(n.file)}**${n.said ? ': ' + n.said : ''}`);
  sect('Quotes', by('quote'), (n) => `- ${link(n.file)}${n.said ? ': "' + n.said.replace(/^["“]|["”]$/g, '') + '"' : ''}`);
  sect('Diagrams', by('diagram'), (n) => `- ${link(n.file)}`);
  sect('Cue cards', by('cards'), (n) => `- ${link(n.file)}`);
  return out.join('\n').replace(/\n+$/, '\n');
}

// ---------- the card editor's fields: written in as in Live Preview ----------
// Obsidian's own editor (the one in a note, Live Preview: highlights, pens, bold, lists and embeds
// shown as you write, the markdown under the cursor) made inside the card editor. Obsidian has no
// public way to make one, so it is found the way other plugins do it, through an embedded note's
// editor; if that is not there (another Obsidian version), a plain text box. Either way the same
// small editor API (getCursor, getLine, getSelection, replaceSelection, replaceRange, setCursor,
// setSelection), so the pens, highlighters and marks work on both.
let LiveEditor = null;
function liveEditorClass(app) {
  if (LiveEditor !== null) return LiveEditor;
  LiveEditor = false;
  try {
    const make = app && app.embedRegistry && app.embedRegistry.embedByExtension && app.embedRegistry.embedByExtension.md;
    if (typeof make !== 'function') return LiveEditor;
    const probe = make({ app, containerEl: document.createElement('div') }, null, '');
    probe.editable = true;
    probe.showEditor();
    const Base = Object.getPrototypeOf(Object.getPrototypeOf(probe.editMode)).constructor;
    probe.unload();
    if (typeof Base !== 'function') return LiveEditor;
    LiveEditor = class extends Base {
      onUpdate(update, changed) { super.onUpdate(update, changed); if (changed && this.lpChange && !this.lpQuiet) this.lpChange(); }
    };
  } catch (e) { LiveEditor = false; }
  return LiveEditor;
}
// a text box with the editor API
function textareaEditor(ta) {
  const pos = (o) => { const b = ta.value.slice(0, o).split('\n'); return { line: b.length - 1, ch: b[b.length - 1].length }; };
  const off = (p) => { const ls = ta.value.split('\n'); let o = 0; for (let i = 0; i < p.line && i < ls.length; i++) o += ls[i].length + 1; return o + Math.min(p.ch, (ls[p.line] || '').length); };
  const changed = () => ta.dispatchEvent(new Event('input'));
  return {
    getCursor: (w) => pos(w === 'from' ? Math.min(ta.selectionStart, ta.selectionEnd) : w === 'to' ? Math.max(ta.selectionStart, ta.selectionEnd) : ta.selectionEnd),
    getLine: (l) => ta.value.split('\n')[l] || '',
    getSelection: () => ta.value.slice(ta.selectionStart, ta.selectionEnd),
    replaceSelection: (t) => { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); changed(); },
    replaceRange: (t, from, to) => { ta.setRangeText(t, off(from), off(to || from), 'preserve'); changed(); },
    setCursor: (p) => { const o = off(p); ta.setSelectionRange(o, o); },
    setSelection: (a, h) => { const x = off(a), y = off(h || a); ta.setSelectionRange(Math.min(x, y), Math.max(x, y)); },
    getValue: () => ta.value,
    focus: () => ta.focus(),
  };
}
// a field of the card editor: { editor, get, set, focus, destroy, live }
function cardField(app, host, value, onChange, placeholder, onFocus) {
  const Live = liveEditorClass(app);
  if (Live) {
    try {
      const owner = { app, onMarkdownScroll: () => {}, getMode: () => 'source' };
      const ed = new Live(app, host, owner);
      owner.editMode = ed;
      owner.editor = ed.editor;
      ed.lpQuiet = true;
      ed.set(value || '', false);
      ed.lpQuiet = false;
      if (ed.load) ed.load();
      ed.lpChange = () => onChange(ed.editor.getValue());
      const cm = ed.editor && ed.editor.cm;
      if (cm && cm.contentDOM) {
        cm.contentDOM.addEventListener('focusin', () => { if (onFocus) onFocus(); });
        if (placeholder) cm.contentDOM.setAttribute('aria-placeholder', placeholder);
      }
      host.classList.add('lp-ce-is-live');
      return {
        live: true, editor: ed.editor, host,
        get: () => ed.editor.getValue(),
        set: (v) => { ed.lpQuiet = true; ed.set(v || '', false); ed.lpQuiet = false; },
        focus: () => ed.editor.focus(),
        destroy: () => { try { ed.unload(); } catch (e) { /* */ } host.replaceChildren(); },
      };
    } catch (e) { host.replaceChildren(); }
  }
  const ta = document.createElement('textarea');
  ta.value = value || '';
  if (placeholder) ta.placeholder = placeholder;
  ta.addEventListener('input', () => onChange(ta.value));
  ta.addEventListener('focus', () => { if (onFocus) onFocus(); });
  host.appendChild(ta);
  return { live: false, host, editor: textareaEditor(ta), get: () => ta.value, set: (v) => { ta.value = v || ''; }, focus: () => ta.focus(), destroy: () => ta.remove(), textarea: ta };
}
// what the format bar and the hotkeys do in a card editor field (the commands of the same name)
function cardAction(id, editor) {
  const colour = COLOURS.find(([n]) => 'colour-' + n === id);
  if (colour) return restyleSelection(editor, ['colour'], { open: `<font color="${colour[1]}">`, close: '</font>' });
  if (id === 'highlighter') return restyleSelection(editor, ['highlight'], { open: '==', close: '==' });
  if (id.startsWith('highlighter-')) return restyleSelection(editor, ['highlight'], { open: `<mark class="hl-${id.slice(12)}">`, close: '</mark>' });
  const mark = PEN_MARKS.find(([m]) => 'pen-' + m === id);
  if (mark) return restyleSelection(editor, ['mark'], { open: `<span class="pen-${mark[0]}">`, close: '</span>' });
  const size = TEXT_SIZES.find(([z]) => 'size-' + z === id);
  if (size) return restyleSelection(editor, ['size'], { open: `<span class="lp-${size[0]}">`, close: '</span>' });
  const remove = { 'remove-colour': ['colour'], 'remove-highlight': ['highlight'], 'remove-marks': ['mark'], 'remove-all-styles': ['colour', 'highlight', 'mark', 'size'], 'size-normal': ['size'] }[id];
  if (remove) return restyleSelection(editor, remove, null);
  if (id === 'cross-out') return wrapSelection(editor, '~~', '~~');
  if (id === 'bold') return wrapSelection(editor, '**', '**');
  const arrow = { 'insert-arrow': '->', 'insert-arrow-double': '=>', 'insert-arrow-wavy': '~>' }[id];
  if (arrow) { const t = editor.getSelection() ? arrow + ' ' + editor.getSelection() : arrow + ' '; editor.replaceSelection(t); return; }
  if (id === 'bullet') {
    const c = editor.getCursor(), line = editor.getLine(c.line), m = /^(\s*)([-*+] )?/.exec(line);
    if (m[2]) editor.replaceRange('', { line: c.line, ch: m[1].length }, { line: c.line, ch: m[1].length + 2 });
    else editor.replaceRange('- ', { line: c.line, ch: m[1].length });
  }
}
// Enter in a card editor field: a new line (a list goes on: "- " again, the next number; Enter on an
// empty point ends the list). Shift+Enter: just a new line.
function cardNewLine(editor, plain) {
  const c = editor.getCursor(), line = editor.getLine(c.line);
  const m = plain ? null : /^(\s*)([-*+]|\d+[.)])(\s+)(\[.\]\s+)?/.exec(line);
  if (m && !line.slice(m[0].length).trim() && c.ch >= line.length) { editor.replaceRange('', { line: c.line, ch: 0 }, { line: c.line, ch: line.length }); return; }
  let next = '';
  if (m) { const num = /^\d+/.exec(m[2]); next = m[1] + (num ? (+num[0] + 1) + m[2].slice(num[0].length) : m[2]) + m[3] + (m[4] ? '[ ] ' : ''); }
  editor.replaceSelection('\n' + next);
}
// every line of a card's writing a line of its own on the card (as Obsidian shows it, also with
// "Strict line breaks" on): a line followed by another in the same paragraph ends in a line break
function hardBreaks(md) {
  const ls = String(md || '').split('\n');
  let fence = false;
  return ls.map((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return l; }
    const n = ls[i + 1];
    if (fence || n === undefined || !l.trim() || !n.trim() || / {2}$|\\$/.test(l) || /^\s*\|/.test(l) || /^\s*\|/.test(n) || /^\s*(?:>\s*)*\[!/.test(l) || /^\s*(```|~~~)/.test(n)) return l;
    return l + '  ';
  }).join('\n');
}
// the command a key press is the hotkey of (the plugin's hotkeys: Settings → Hotkeys can change them,
// these are the defaults)
function hotkeyCommand(e) {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
  const key = /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3).toLowerCase() : String(e.key || '').toLowerCase();
  for (const [id, list] of Object.entries(HOTKEYS)) {
    for (const h of list) {
      const want = { alt: h.modifiers.includes('Alt'), shift: h.modifiers.includes('Shift'), ctrl: h.modifiers.includes('Ctrl') || (!mac && h.modifiers.includes('Mod')), meta: h.modifiers.includes('Meta') || (mac && h.modifiers.includes('Mod')) };
      if (h.key === key && e.altKey === want.alt && e.shiftKey === want.shift && e.ctrlKey === want.ctrl && e.metaKey === want.meta) return id;
    }
  }
  if ((mac ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey && key === 'b') return 'bold';
  return null;
}

// the side panel: the cue cards of the note you are in
const CueCardsView = class extends (ItemView || class {}) {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; }
  getViewType() { return 'lp-cue-cards'; }
  getDisplayText() { return 'Cue cards'; }
  getIcon() { return 'layers'; }
  async onOpen() { this.plugin.refreshCardPanel().catch(() => {}); }
};

// ---------- subjects: everything in the subjects folder, as the file list ----------
// The subjects folder (Settings: Folder of your subjects): a folder in it for each subject, a folder in
// a subject for each topic. With no such folder, the vault's own folders, but the study vault's others.
const NOT_SUBJECTS = ['Definitions', 'Quotes', 'Diagrams', 'Cue cards', 'Templates', 'Attachments'];
const FIRST_SUBJECTS = 'English, History, Science, Maths';
// the colours a folder's arrow (>) can have: the theme's own (AnuPpuccin's, or any theme's)
const ARROW_COLOURS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'];
// A canvas colour ("1" … "6": the theme's red, orange, yellow, green, cyan, purple; or "#rrggbb") as
// an arrow colour, and back. (The theme's blue and pink have no canvas preset: their colour now.)
const CANVAS_PRESETS = ['red', 'orange', 'yellow', 'green', 'cyan', 'purple'];
const arrowOfCanvas = (c) => (CANVAS_PRESETS[+c - 1] ? `var(--color-${CANVAS_PRESETS[+c - 1]})` : /^#[0-9a-f]{6}$/i.test(c || '') ? c : '');
function canvasOfArrow(a) {
  const m = /^var\(--color-(\w+)\)$/.exec(a || '');
  if (!m) return /^#[0-9a-f]{6}$/i.test(a || '') ? a : '';
  if (CANVAS_PRESETS.includes(m[1])) return String(CANVAS_PRESETS.indexOf(m[1]) + 1);
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--color-' + m[1]).trim() || '#000';
    return /^#[0-9a-f]{6}$/i.test(ctx.fillStyle) ? ctx.fillStyle : '';
  } catch (e) { return ''; }
}
// Everything under `root` ('' : the vault's top folders): { children: [{ name, path, folder, depth,
// children } | { name, path, ext }] }, folders first, then by name, as Obsidian's file list sorts them.
function folderTree(entries, root) {
  const pre = root ? root + '/' : '';
  if (!root) entries = entries.filter((e) => { const top = e.path.split('/')[0]; return (e.folder || e.path.includes('/')) && !NOT_SUBJECTS.includes(top) && !top.startsWith('.'); });
  const tree = { children: [] };
  const folders = new Map([[root, tree]]);
  const parentOf = (path) => (path.includes('/') ? path.replace(/\/[^/]*$/, '') : '');
  const folderOf = (path) => {
    if (!folders.has(path)) {
      const node = { name: path.replace(/^.*\//, ''), path, folder: true, depth: path.slice(pre.length).split('/').length - 1, children: [] };
      folderOf(parentOf(path)).children.push(node);
      folders.set(path, node);
    }
    return folders.get(path);
  };
  for (const e of entries.filter((x) => x.path.startsWith(pre) && x.path !== root)) {
    if (e.folder) { folderOf(e.path); continue; }
    const name = e.path.replace(/^.*\//, ''), dot = name.lastIndexOf('.');
    folderOf(parentOf(e.path)).children.push({ name: dot > 0 ? name.slice(0, dot) : name, path: e.path, ext: dot > 0 ? name.slice(dot + 1).toLowerCase() : '' });
  }
  const byName = (a, b) => (!!b.folder - !!a.folder) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  const sort = (n) => { n.children.sort(byName); n.children.forEach((c) => c.folder && sort(c)); };
  sort(tree);
  return tree;
}
// The canvas of the subjects: a page (a group) for each subject, side by side, with a card of links for
// each of its topics. Your own cards and arrows (anything not lp-…) are kept when it is made again.
// colourOf(subject): its page's colour (its arrow's), or none for the next of the theme's colours
// A folder's name with the title given to it: "Unit 1 - Born a Crime" (Title on its menu, or its
// heading typed on the canvas). titleFrom: what was typed, as the title ("Unit 1 - Born a Crime",
// "Unit 1: Born a Crime" and "Born a Crime" all give "Born a Crime"; "Unit 1" or nothing, none).
const titled = (name, title) => (title ? `${name} - ${title}` : name);
function titleFrom(name, typed) {
  const t = String(typed || '').trim();
  if (!t || t === name) return '';
  const m = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[-–—:]\\s*(.*)$').exec(t);
  return m ? m[1].trim() : t;
}
// pageOf(subject): its contents page, linked from its title on the canvas; labelOf(folder): its name
// as shown (with its title)
function subjectsCanvas(tree, old, colourOf = () => '', pageOf = () => '', labelOf = (n) => n.name, o = {}) {
  const on = (k) => o[k] !== false;
  const W = 640, GAP = 120, files = (n) => (n.folder ? n.children.flatMap(files) : [n]);
  const link = (f) => `- [[${f.ext === 'md' ? f.path.slice(0, -3) : f.path}|${f.name.replace(/[|\]]/g, '')}]]`;
  const nodes = [];
  tree.children.filter((s) => s.folder).forEach((s, i) => {
    const x = i * (W + GAP), id = 'lp-page-' + i;
    let y = on('titleCard') ? 150 : 40;
    // a card: a heading and its notes (or the heading only), every card the same width
    const card = (cid, head, list) => {
      if (!list.length && !on('empty')) return null;
      const height = on('notes') ? 56 + Math.max(1, list.length) * 32 : 70;
      const c = { id: cid, type: 'text', x: x + 40, y, width: W - 80, height, text: `## ${head}` + (on('notes') ? '\n' + (list.map(link).join('\n') || '*Nothing here yet*') : '') };
      y += height + 24;
      return c;
    };
    const cards = [];
    s.children.filter((t) => t.folder).forEach((t, k) => {
      const units = t.children.filter((c) => c.folder);
      if (!units.length) { cards.push(card(`${id}-box-${k}`, labelOf(t), files(t))); return; }
      if (!on('semBoxes')) {
        // (no box: the semester's units one under the other, each named "Sem 1 › Unit 1")
        units.forEach((u, j) => cards.push(card(`${id}-box-${k}-${j}`, `${labelOf(t)} › ${labelOf(u)}`, files(u))));
        const own = t.children.filter((c) => !c.folder);
        if (own.length) cards.push(card(`${id}-box-${k}-notes`, labelOf(t), own));
        return;
      }
      // (a folder of units, a semester: a box of its own named after it, each unit its card in it, as
      // big as any other; the semester's own notes a card of their own)
      const gy = y;
      y += 24;
      const own = t.children.filter((c) => !c.folder);
      const inner = units.map((u, j) => card(`${id}-box-${k}-${j}`, labelOf(u), files(u)));
      if (own.length) inner.push(card(`${id}-box-${k}-notes`, 'Notes', own));
      if (!inner.some(Boolean)) { y = gy; return; }
      cards.push({ id: `${id}-sem-${k}`, type: 'group', x: x + 20, y: gy, width: W - 40, height: y - gy, label: labelOf(t) }, ...inner);
      y += 24;
    });
    const loose = s.children.filter((t) => !t.folder);
    if (loose.length) cards.push(card(`${id}-box-${cards.length}`, cards.length ? 'Other notes' : 'Notes', loose));
    nodes.push({ id, type: 'group', x, y: 0, width: W, height: Math.max(900, y + 16), label: labelOf(s), color: colourOf(s) || String((i % 6) + 1) },
      ...(on('titleCard') ? [{ id: id + '-title', type: 'text', x: x + 40, y: 40, width: W - 80, height: 86, text: `# ${pageOf(s) ? wikilink(pageOf(s), labelOf(s)) : labelOf(s)}` }] : []), ...cards.filter(Boolean));
  });
  let data = {};
  try { data = old ? JSON.parse(old) : {}; } catch (e) { data = {}; }
  const all = nodes.concat((data.nodes || []).filter((n) => !String(n.id).startsWith('lp-')));
  const ids = new Set(all.map((n) => n.id));
  return JSON.stringify({ ...data, nodes: all, edges: (data.edges || []).filter((e) => ids.has(e.fromNode) && ids.has(e.toNode)) }, null, '\t');
}
// ---------- contents pages: one in each subject (Subjects/English/English.md), and the master
// (Subjects/Subjects.md) over them all. Made from the folders, kept up to date as they change. ----------
const OWN_PAGE = 'contents';   // (their format: so they are known, and never listed in themselves)
const wikilink = (path, name, inTable) => `[[${/\.md$/i.test(path) ? path.slice(0, -3) : path}${inTable ? '\\|' : '|'}${String(name).replace(/[|\]]/g, '')}]]`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// A subject's base (Obsidian's Bases: a live table of its notes, made again by Obsidian as they
// change). s: { path, name }; folders: every folder in it [{ path, label: "Sem 1 › Unit 1 - Born a
// Crime" }]; semesters: [{ name, path }]; show: the semester shown first; hidden: paths left out.
function subjectBase(s, folders = [], semesters = [], show = '', hidden = [], o = {}) {
  const on = (k) => o[k] !== false;
  const q = (x) => JSON.stringify(String(x));
  // (a note's unit: the folders it is in, with their titles; none: "Not in a unit")
  let unit = `if(file.folder == ${q(s.path)}, "Not in a unit", file.folder.replace(${q(s.path + '/')}, "").split("/").join(" › "))`;
  for (const f of [...folders].sort((a, b) => a.path.length - b.path.length)) unit = `if(file.inFolder(${q(f.path)}), ${q(f.label)}, ${unit})`;
  const out = ['filters:', '  and:', `    - file.inFolder(${q(s.path)})`, '    - file.ext == "md"'];
  if (hidden.length) { out.push('    - not:'); for (const h of hidden) out.push(`        - ${/\.\w+$/.test(h) ? q('file.path == ' + q(h)) : `file.inFolder(${q(h)})`}`); }
  out.push('formulas:', `  unit: ${q(unit)}`,
    'properties:', '  file.name:', '    displayName: Note', '  formula.unit:', '    displayName: Unit',
    'views:');
  const view = (name, filter) => {
    out.push('  - type: table', `    name: ${q(name)}`);
    if (filter) out.push('    filters:', '      and:', `        - file.inFolder(${q(filter)})`);
    out.push('    groupBy:', '      property: formula.unit', '      direction: ASC',
      // (no dates shown: the notes in the order of their dates, then by name)
      '    order:', '      - file.name',
      '    sort:', '      - property: note.date', '        direction: ASC', '      - property: file.name', '        direction: ASC');
  };
  const first = show && semesters.find((x) => samePeriod(x.name, show));
  if (first && on('semViews')) view(first.name, first.path);
  view('All');
  if (on('semViews')) for (const x of semesters) if (x !== first) view(x.name, x.path);
  // (the newest first, without their dates)
  if (on('recent')) out.push('  - type: table', '    name: "Written lately"', '    limit: 15', '    order:', '      - file.name', '      - formula.unit',
    '    sort:', '      - property: file.mtime', '        direction: DESC');
  return out.join('\n') + '\n';
}
// the master page: every subject (a row each), and the notes written last
// A folder for a part of the year in a subject: Sem 1, Semester 2, Term 3, Trimester 1.
const PERIOD_RE = /^(sem(ester)?|term|trimester)\s*\d+/i;
// ("Sem 1", "Semester 1" and "sem1" are the same semester)
const periodKey = (a) => String(a).trim().toLowerCase().replace(/^semester/, 'sem').replace(/\s+/g, '');
const samePeriod = (a, b) => periodKey(a) === periodKey(b);
// The master page. show: the semester shown ('' all); periods: the semesters there are (for the
// switch at its top: Show: All · Sem 1 · Sem 2, each a link that switches to it).
// o: what it shows (Settings → Subjects); no dates anywhere on it
function subjectsMasterPage(subjects, recent, canvas, file = 'Subjects', show = '', periods = [], o = {}) {
  const on = (k) => o[k] !== false;
  const link = (t) => `[${t || 'All'}](obsidian://lined-paper-subjects?show=${encodeURIComponent(t)})`;
  const switcher = periods.length && on('switch') ? 'Show: ' + ['', ...periods].map((t) => (samePeriod(t, show) ? `**${t || 'All'}**` : link(t))).join(' · ') : '';
  const out = ['---', `format: ${OWN_PAGE}`, ...(periods.length ? [`show: ${show || 'All'}`] : []), '---', ...(file !== 'Subjects' ? ['# Subjects', ''] : []), ...(switcher ? [switcher, ''] : [])];
  if (show) {
    // (one semester: each subject, its units in it)
    for (const s of subjects) out.push(`## ${wikilink(s.page, s.name)}`, '', ...(on('units') ? [s.units.length ? s.units.map((u) => `- ${u}`).join('\n') : '*Nothing in ' + show + '*', ''] : []));
    if (!subjects.length) out.push('*No subjects yet: a folder in this folder for each one.*', '');
    return out.join('\n').replace(/\n+$/, '\n');
  }
  if (on('summary')) out.push([canvas ? wikilink(canvas, 'Subjects canvas') : '', plural(subjects.length, 'subject'), plural(subjects.reduce((n, s) => n + s.notes, 0), 'note')].filter(Boolean).join(' · '), '');
  if (subjects.length) {
    if (on('table')) {
      const counts = on('tableCounts');
      out.push(counts ? '| Subject | Topics | Notes | Questions |' : '| Subject |', counts ? '| --- | --- | --- | --- |' : '| --- |');
      for (const s of subjects) out.push(`| ${wikilink(s.page, s.name, true)} |` + (counts ? ` ${s.topics.length} | ${s.notes} | ${s.cues} |` : ''));
      out.push('');
    }
    if (on('units')) for (const s of subjects) {
      if (!s.topics.length) continue;
      const count = (t) => t.notes.length + (t.subs || []).reduce((n, u) => n + u.notes.length, 0);
      const n = (k) => (on('unitCounts') ? ` (${k})` : '');
      out.push(`## ${s.name}`, '', s.topics.map((t) => [`- ${t.name}${n(count(t))}`, ...(t.subs || []).map((u) => `  - ${u.name}${n(u.notes.length)}`)].join('\n')).join('\n'), '');
    }
  } else out.push('*No subjects yet: a folder in this folder for each one.*', '');
  if (recent.length && on('recent')) out.push('## Written last', '', ...recent.map((n) => `- ${wikilink(n.path, n.name)} · ${n.subject}${n.topic ? ' › ' + n.topic : ''}`), '');
  return out.join('\n').replace(/\n+$/, '\n');
}

const SubjectsView = class extends (ItemView || class {}) {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; }
  getViewType() { return 'lp-subjects'; }
  getDisplayText() { return 'Subjects'; }
  getIcon() { return 'library-big'; }
  async onOpen() {
    const again = () => { window.clearTimeout(this._t); this._t = window.setTimeout(() => this.draw(), 300); };
    if (this.registerEvent) {
      for (const e of ['create', 'delete', 'rename']) this.registerEvent(this.plugin.app.vault.on(e, again));
      this.registerEvent(this.plugin.app.workspace.on('file-open', again));
    }
    this.draw();
  }
  async onClose() { window.clearTimeout(this._t); }
  draw() { this.plugin.drawSubjects(this.contentEl, this); }
};

module.exports = class LinedPaperPages extends Plugin {
  onload() {
    this.states = new WeakMap();
    this.patchedRenderers = [];
    this.scan = this.scan.bind(this);
    this.settings = {};
    this.ownClasses = new Set();
    this.loadData().then((d) => {
      this.settings = d || {};
      this.applySettings();
      const ws = this.app.workspace;
      if (ws.onLayoutReady) ws.onLayoutReady(() => {
        this.hintOldSnippets().catch(() => {});
      });
    });
    this.addSettingTab(new LinedPaperSettingTab(this.app, this));

    const again = () => this.scheduleScan(true);
    this.registerEvent(this.app.workspace.on('layout-change', again));
    this.registerEvent(this.app.workspace.on('active-leaf-change', again));
    this.registerEvent(this.app.workspace.on('file-open', again));
    this.registerEvent(this.app.workspace.on('css-change', () => { this.applyPaperThemes(); again(); }));
    // (the date property changed: the date in the title bar follows)
    if (this.app.metadataCache && this.app.metadataCache.on) this.registerEvent(this.app.metadataCache.on('changed', again));
    // coloured text with links: editing view
    const colourExt = colourEditorExtension(this);
    if (colourExt && this.registerEditorExtension) this.registerEditorExtension(colourExt);
    const bulletExt = bulletEditorExtension();
    if (bulletExt && this.registerEditorExtension) this.registerEditorExtension(bulletExt);
    const arrowExt = arrowEditorExtension();
    if (arrowExt && this.registerEditorExtension) this.registerEditorExtension(arrowExt);
    // (cue cards: their writing, and the block of them, are not a lined page: none of the page's
    // layout (embeds unwrapped and lined up, title bars, page breaks …) is done to them)
    const onCards = (el) => !!(el && el.closest && (el.closest('.lp-card-src, .lp-card-paper, .lp-cuecards-block, .block-language-cuecards') || el.querySelector('.lp-cuecards-block, .block-language-cuecards, code.language-cuecards')));
    this.registerMarkdownPostProcessor((el, ctx) => {
      // coloured text with links: reading view and PDF
      const openLink = (href, e) => this.app.workspace.openLinkText(href, (ctx && ctx.sourcePath) || '', !!(e && (e.ctrlKey || e.metaKey)));
      fixColouredLinks(el, ctx, openLink);
      window.setTimeout(() => fixColouredLinks(el, ctx, openLink), 0);
      tintMarks(el);
      if (onCards(el)) return;
      // (a diagram is drawn a moment later: the pages are laid out again once it is)
      if (el.querySelector('.block-language-mermaid, pre.mermaid, code.language-mermaid, .math-block, mjx-container')) for (const t of [600, 1500, 3500]) window.setTimeout(() => this.scheduleScan(true), t);
      // (also runs for PDF export; the callout may only be built after this, so look again shortly)
      // (reading view unwraps embeds in layout(), where it can be undone when the note changes)
      // a definition's / quote's page: under its last version, a button to add a revised one
      try { this.reviseButton(el, ctx); } catch (e) { /* */ }
      // (the PDF export: the date in each title bar, from the note's properties)
      if (ctx && ctx.frontmatter) this.exportFm = ctx.frontmatter;
      // (not on a canvas: its cards are not a note's pages, and have no date)
      const onCanvas = (ctx && /\.canvas$/i.test(ctx.sourcePath || '')) || el.closest('.canvas-node, .canvas-wrapper');
      // (a note's own properties; a note printed before's only in that print: a card on a canvas, or a
      // title anywhere else without properties of its own, is drawn before it is put anywhere, with none)
      const datesFrom = (ctx && ctx.frontmatter) || (el.closest('.print') ? this.exportFm : null);
      if (!onCanvas && !el.closest('.markdown-reading-view')) sectionDates(el, ctx, datesFrom);
      const prep = () => { if (onCards(el)) return; if (el.querySelector('.lp-cards')) { layoutCards(el, this.settings); fitCards(el); } drawArrows(el); markBullets(el, ctx); dropBlankLines(el); try { this.reviseButton(el, ctx); } catch (e) { /* */ } if (!el.closest('.markdown-reading-view')) { unwrapQuotedBlocks(el); liftSummaries(el); unwrapCalloutEmbeds(el); tidyEmbedLines(el); markEmptyHeads(el); evenRows(el); roundTables(el); roundDiagrams(el); alignEmbeds(el); alignEmbedCopies(el); fitTitles(el); } addSummarySizer(el); const v = el.closest('.print, .markdown-preview-view'); if (v && !el.closest('.markdown-reading-view')) { autoBreaks(v); anchorMidSummaries(v); } };
      prep();
      // (embeds fill in later still: look again whenever something inside changes, for a while)
      window.setTimeout(prep, 0);
      const obs = new MutationObserver(() => { obs.disconnect(); prep(); obs.observe(el, { childList: true, subtree: true }); });
      obs.observe(el, { childList: true, subtree: true });
      window.setTimeout(() => obs.disconnect(), 20000);
      this.scheduleScan(false);
    });
    // the screen's pixel ratio (display scaling x zoom): the CSS makes every row whole screen pixels
    this.setDpr = () => {
      const r = String(window.devicePixelRatio || 1);
      if (document.body.style.getPropertyValue('--lp-dpr') !== r) { document.body.style.setProperty('--lp-dpr', r); return true; }
      return false;
    };
    this.setDpr();
    this.registerDomEvent(window, 'resize', () => { this.setDpr(); again(); });
    // the handwriting fonts load from the web: once they are in, titles are measured again
    if (document.fonts && document.fonts.addEventListener) {
      const fonts = () => { for (const pr of document.querySelectorAll('.print')) fitTitles(pr); again(); };
      document.fonts.addEventListener('loadingdone', fonts);
      this.register(() => document.fonts.removeEventListener('loadingdone', fonts));
    }
    // a picture's size is only known once it has loaded: lay the pages out again then
    // folding a heading in reading view (its arrow in the margin): the pages are laid out again for
    // what is left (Obsidian takes the folded blocks away, or hides them)
    this.registerDomEvent(document, 'click', (e) => {
      const arrow = e.target && e.target.closest && e.target.closest('.heading-collapse-indicator');
      const view = arrow && arrow.closest(SEL_VIEW);
      const st = view && this.states.get(view);
      if (st) window.setTimeout(() => this.queue(view, st), 30);
    }, true);
    // the date in the title bar (reading view): click it to change it
    this.registerDomEvent(document, 'click', (e) => this.onDateClick(e), true);
    // (a note's menu, in the files and in Subjects: Move to a subject's unit)
    if (this.app.workspace && this.app.workspace.on) this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!file || file.children || !menu || !menu.addItem) return;
      menu.addItem((i) => i.setTitle('Move to a subject\'s unit').setIcon('folder-input').onClick(() => this.askUnit(file)));
    }));
    // (highlights in a colour of their own, as they appear while you write: drawn in that colour)
    if (typeof MutationObserver !== 'undefined' && document.body) {
      const mo = new MutationObserver((list) => {
        for (const r of list) for (const n of r.addedNodes) if (n.nodeType === 1 && (n.matches('mark[style*="background"]') || n.querySelector('mark[style*="background"]')) && n.closest('.lined-paper')) tintMarks(n);
      });
      mo.observe(document.body, { childList: true, subtree: true });
      this.register(() => mo.disconnect());
      tintMarks(document.body);
    }
    // (a toolbar menu closes on a click anywhere else, or Escape)
    this.registerDomEvent(document, 'mousedown', (e) => { for (const w of document.querySelectorAll('.lp-tb-menuwrap.lp-open')) if (!w.contains(e.target)) w.classList.remove('lp-open'); }, true);
    this.registerDomEvent(document, 'keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.lp-tb-menuwrap.lp-open').forEach((w) => w.classList.remove('lp-open')); });
    // the "Definitions and quotes" cue cards kept up to date; print-only cue card pages removed once closed
    if (this.app.vault && this.app.vault.on && this.app.metadataCache && this.app.metadataCache.on) {
      const touched = (f) => { const fm = f && this.app.metadataCache.getFileCache && (this.app.metadataCache.getFileCache(f) || {}).frontmatter; if (!f || (fm && (fm.format === 'def' || fm.format === 'quote')) || this._formatPaths && this._formatPaths.has(f.path)) this.scheduleFormatDeck(f); };
      this.registerEvent(this.app.metadataCache.on('changed', (f) => { this.schedulePageDates(f); if (this._cardCache && (!f || !this.cardSource || f.path !== this.cardSource.path)) this._cardCache.clear(); touched(f); this.scheduleIndexes(f); }));
      this.registerEvent(this.app.vault.on('delete', (f) => touched(f)));
      this.registerEvent(this.app.vault.on('rename', (f, old) => { touched(f); this.renameArrowColours(f, old); }));
      this.registerEvent(this.app.vault.on('modify', (f) => { if (f && /\.canvas$/.test(f.path)) this.canvasColoursChanged(f).catch(() => {}); }));
      // (the contents pages and the canvas kept up to date with the subjects)
      for (const ev of ['create', 'delete']) this.registerEvent(this.app.vault.on(ev, (f) => f && this.scheduleSubjects(f.path)));
      this.registerEvent(this.app.vault.on('rename', (f, old) => { if (f) { this.scheduleSubjects(f.path); this.scheduleSubjects(old); } }));
      this.registerEvent(this.app.metadataCache.on('changed', (f) => f && this.scheduleSubjects(f.path)));
      // (dates on the calendar: a date given, changed or taken away; a note moved or deleted)
      this.registerEvent(this.app.metadataCache.on('changed', (f) => { if (f && !(this.settings._calendarMade || {})[f.path]) this.scheduleCalendar(); }));
      for (const ev of ['rename', 'delete']) this.registerEvent(this.app.vault.on(ev, () => this.scheduleCalendar()));
      this.registerEvent(this.app.workspace.on('layout-change', () => { window.clearTimeout(this._sweepT); this._sweepT = window.setTimeout(() => this.sweepPrintOnly().catch(() => {}), 1500); }));
      if (this.app.workspace.onLayoutReady) this.app.workspace.onLayoutReady(() => { this.sweepPrintOnly().catch(() => {}); this.removeExample().catch(() => {}); this.scheduleSubjects(); this.scheduleCalendar(); this.scheduleFormatDeck(null); window.setTimeout(() => this.loadNotice(), 2500); });
    }
    // cue cards: a ```cuecards block drawn as cards; the cards beside a note (a side panel)
    if (this.registerMarkdownCodeBlockProcessor) this.registerMarkdownCodeBlockProcessor('cuecards', (src, el, ctx) => this.renderCueBlock(src, el, ctx && ctx.sourcePath));
    if (this.registerView && ItemView) this.registerView('lp-cue-cards', (leaf) => new CueCardsView(leaf, this));
    if (this.registerView && ItemView) this.registerView('lp-subjects', (leaf) => new SubjectsView(leaf, this));
    // (the master page's switch: Show: All · Sem 1 · Sem 2, links to obsidian://lined-paper-subjects?show=…)
    if (this.registerObsidianProtocolHandler) this.registerObsidianProtocolHandler('lined-paper-subjects', (p) => { this.setSubjectsShow(p.show || '').catch(() => {}); });
    const panel = (follow = false) => { window.clearTimeout(this._panelT); this._panelT = window.setTimeout(() => this.refreshCardPanel(follow).catch(() => {}), 500); };
    this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => { const v = leaf && leaf.view; if (v && v.file && v.getViewType && v.getViewType() === 'markdown') { this.cardSource = v.file; panel(); } }));
    // (a contents page held back while you were editing it: written now that you may have left it)
    for (const ev of ['active-leaf-change', 'layout-change']) this.registerEvent(this.app.workspace.on(ev, () => { if (this._pagesWaiting) { this._pagesWaiting = false; this.scheduleSubjects(); } }));
    if (this.app.workspace.on) this.registerEvent(this.app.workspace.on('editor-change', (ed, info) => { if (info && info.file && info.file === this.cardSource) panel(true); }));
    // review mode: a click on a covered notes column shows it (and hides it again)
    this.registerDomEvent(document, 'click', (e) => this.onReviewClick(e), true);
    // the toolbar on each lined-paper note
    const bars = () => this.syncToolbars();
    this.registerEvent(this.app.workspace.on('layout-change', bars));
    this.registerEvent(this.app.workspace.on('active-leaf-change', bars));
    this.registerEvent(this.app.workspace.on('file-open', bars));
    this.register(() => document.querySelectorAll('.lp-toolbar').forEach((t) => t.remove()));
    this.registerDomEvent(document, 'load', (e) => {
      const view = e.target && e.target.tagName === 'IMG' && e.target.closest(SEL_VIEW);
      const st = view && this.states.get(view);
      if (st) this.queue(view, st);
    }, true);
    // PDF export: make sure every summary has its copy before the page is printed
    this.registerDomEvent(window, 'beforeprint', () => { this.applyPaperThemes(); for (const pr of document.querySelectorAll('.print')) { autoBreaks(pr); this.showNoteDates(pr); } unwrapQuotedBlocks(document.body); liftSummaries(document.body); unwrapCalloutEmbeds(document.body); fitTitles(document.body); addSummarySizer(document.body); for (const pr of document.querySelectorAll('.print')) { autoBreaks(pr); anchorMidSummaries(pr); } });
    this.registerInterval(window.setInterval(() => {
      if (this.setDpr()) again(); // (moved to a screen with other display scaling)
      this.scan(false);
      // PDF export: an embed that filled in late
      this.applyPaperThemes(); for (const pr of document.querySelectorAll('.print')) { layoutCards(pr, this.settings); fitCards(pr); drawArrows(pr); dropBlankLines(pr); autoBreaks(pr); this.showNoteDates(pr); unwrapQuotedBlocks(pr); liftSummaries(pr); unwrapCalloutEmbeds(pr); tidyEmbedLines(pr); markEmptyHeads(pr); evenRows(pr); roundTables(pr); alignEmbeds(pr); alignEmbedCopies(pr); fitTitles(pr); addSummarySizer(pr); autoBreaks(pr); anchorMidSummaries(pr); }
    }, 1500));

    // Style Settings / snippets change CSS variables without touching the note's DOM
    // (only stylesheets: not the window title and such, which change all the time)
    const isStyle = (n) => n && (n.nodeName === 'STYLE' || (n.nodeName === 'LINK' && /stylesheet/i.test(n.rel || '')) ||
      (n.nodeType === 3 && n.parentNode && n.parentNode.nodeName === 'STYLE'));
    this.headObs = new MutationObserver((recs) => {
      if (recs.some((r) => isStyle(r.target) || Array.from(r.addedNodes).some(isStyle) || Array.from(r.removedNodes).some(isStyle))) again();
    });
    this.headObs.observe(document.head, { childList: true, subtree: true, characterData: true });
    const watched = /(^|\s)(lp-no-pages|cn-hide-page-labels|theme-dark|theme-light|css-settings-manager)(\s|$)/g;
    const sig = () => (document.body.className.match(watched) || []).join(' ');
    this.bodySig = sig();
    this.bodyObs = new MutationObserver(() => {
      const s = sig();
      if (s !== this.bodySig) { this.bodySig = s; again(); }
    });
    this.bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    this.addCommand({
      id: 'repaginate',
      name: 'Re-paginate reading view',
      callback: () => { this.scheduleScan(true); new Notice('Lined Paper Pages: re-paginating'); },
    });
    // a report of how the open note is laid out, to send when something looks wrong (nothing is changed)
    this.addCommand({
      id: 'copy-layout-report',
      name: 'Copy layout report (to send when the pages look wrong)',
      callback: async () => {
        const report = this.layoutReport();
        try { report.snippets = await this.oldSnippets(); } catch (e) { /* the list without the check */ }
        const text = JSON.stringify(report, null, 1);
        const done = () => new Notice('Lined Paper Pages: layout report copied. Paste it into your message.');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => console.log(text));
        else console.log(text);
      },
    });
    addPaperCommands(this);
    console.log('[lined-paper-pages] loaded, version ' + ((this.manifest && this.manifest.version) || '?'));

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    this.errorShown = false;
    this.scheduleScan(true);
  }

  // put every stored setting on <body> (and take off the ones that were reset)
  // The two CSS snippets are now part of the plugin (styles.css). Snippets left switched on from an
  // earlier install do no harm (every rule is just there twice), but they can go: say so, once.
  // the switched-on CSS snippets, and which of them are old copies of the plugin's styles
  async oldSnippets() {
    const css = this.app.customCss;
    const on = css && css.enabledSnippets;
    const enabled = !on ? [] : on.has ? Array.from(on) : Array.isArray(on) ? on : [];
    const adapter = this.app.vault && this.app.vault.adapter;
    const dir = ((this.app.vault && this.app.vault.configDir) || '.obsidian') + '/snippets/';
    const out = [];
    for (const n of enabled) {
      if (n === 'lined-paper' || n === 'cornell-notes') { out.push({ name: n, old: true }); continue; }
      try {
        const text = adapter && typeof adapter.read === 'function' ? await adapter.read(dir + n + '.css') : '';
        out.push({ name: n, old: /\.lined-paper\b|\.cornell\b|data-callout="(?:cue|notes)"/.test(text), size: text.length });
      } catch (e) { out.push({ name: n, old: false, error: String(e && e.message || e) }); }
    }
    return out;
  }

  async hintOldSnippets() {
    // Old copies of the plugin's styles, kept as CSS snippets (the lined-paper / cornell-notes
    // snippets from before 1.9, under any name: "cornell", "lined-paper-print-a4", ...), load after the
    // plugin's styles, so their older rules win: an empty row under the question, the title's old
    // place, pages not laid out at all. Every switched-on snippet whose CSS is for lined paper is
    // switched off, and said so. (The files stay: switch them on again in Appearance → CSS snippets.)
    const css = this.app.customCss;
    const on = css && css.enabledSnippets;
    if (!on) return;
    const names = (await this.oldSnippets()).filter((x) => x.old).map((x) => x.name);
    if (!names.length) return;
    const list = names.map((n) => `"${n}"`).join(', ');
    if (typeof css.setCssEnabledStatus === 'function') {
      for (const n of names) css.setCssEnabledStatus(n, false);
      new Notice(`Lined Paper Pages: switched off the CSS snippet${names.length > 1 ? 's' : ''} ${list}: ${names.length > 1 ? 'they are' : 'it is'} an older copy of the plugin's own styles and ` +
        `overrode them. (The file${names.length > 1 ? 's are' : ' is'} kept: Settings → Appearance → CSS snippets.)`, 15000);
      this.scheduleScan(true);
    } else if (!this.settings.oldSnippetsHinted) {
      new Notice(`Lined Paper Pages now includes its own styles. Switch off the snippet${names.length > 1 ? 's' : ''} ` +
        `${list} in Settings → Appearance → CSS snippets.`, 20000);
      this.settings.oldSnippetsHinted = true;
      this.saveData(this.settings);
    }
  }



  applySettings() {
    const b = document.body;
    for (const def of SETTINGS) {
      if (!def.key) continue;
      const v = this.settings[def.key];
      if (def.type === 'path') continue;   // (a folder: no look of its own)
      if (def.type === 'select') {
        // one class per choice (lp-ink-pencil, ...); none at the default (and, as for a toggle, a
        // class it did not add itself is left alone)
        const want = v !== undefined && v !== def.def && def.options[v] ? def.cls + v : null;
        for (const o of Object.keys(def.options)) {
          const c = def.cls + o;
          if (c !== want && this.ownClasses.has(c)) { b.classList.remove(c); this.ownClasses.delete(c); }
        }
        if (want) { b.classList.add(want); this.ownClasses.add(want); }
      } else if (def.type === 'toggle') {
        // (at its default it leaves the class alone, so a Style Settings toggle still works)
        if (v !== undefined) { b.classList.toggle(def.cls, def.invert ? !v : v); this.ownClasses.add(def.cls); }
        else if (this.ownClasses.has(def.cls)) { b.classList.remove(def.cls); this.ownClasses.delete(def.cls); }
      } else if (v === undefined || v === '') {
        b.style.removeProperty('--' + def.key);
      } else {
        b.style.setProperty('--' + def.key, cssValue(def, v));
      }
    }
    this.applyPaperThemes();
    try { this.syncToolbars(); } catch (e) { /* */ }
    // (a setting changed: the subjects' pages made again too, once the vault is there)
    if (this._settingsApplied && this.app.vault && this.app.vault.getAbstractFileByPath) { this.scheduleSubjects(); this.scheduleCalendar(); }
    this._settingsApplied = true;
    // (cue card pages: laid out again for the size / the way of printing, their text fitted again)
    try { layoutCards(document.body, this.settings); this.redrawCueBlocks(); document.querySelectorAll('.lp-card-face').forEach((f) => { delete f.dataset.fit; }); window.setTimeout(() => fitCards(document.body), 50); } catch (e) { /* */ }
    // (editors redraw their arrows: drawn, or as typed)
    try { if (this.app && this.app.workspace && this.app.workspace.updateOptions) this.app.workspace.updateOptions(); } catch (e) { /* */ }
    this.scheduleScan(true);
  }

  // light or dark paper, for one page (a reading view, an editor, the PDF): the note's own choice
  // (cssclasses: dark-paper / light-paper), else the setting, else Obsidian's theme
  paperTheme(el) {
    if (el.classList.contains('dark-paper')) return 'dark';
    if (el.classList.contains('light-paper')) return 'light';
    const s = this.settings['paper-theme'];
    if (s === 'dark' || s === 'light') return s;
    return document.body.classList.contains('theme-dark') ? 'dark' : 'light';
  }
  // each page marked lp-dark or lp-light (lined-paper.css), and, when that differs from Obsidian's
  // theme, given that theme's class too, so Obsidian's own colours inside it (callouts, tables,
  // properties) match the paper
  applyPaperThemes() {
    const bodyDark = document.body.classList.contains('theme-dark');
    for (const el of document.querySelectorAll('.lined-paper:not(.lp-card-paper)')) {
      if (el.parentElement && el.parentElement.closest('.lined-paper')) continue;
      const dark = this.paperTheme(el) === 'dark';
      const set = (cls, on) => { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };
      set('lp-dark', dark);
      set('lp-light', !dark);
      set('theme-dark', dark && !bodyDark);
      set('theme-light', !dark && bodyDark);
    }
  }

  async setSetting(key, v) {
    if (v === undefined) delete this.settings[key]; else this.settings[key] = v;
    await this.saveData(this.settings);
    this.applySettings();
  }

  onunload() {
    document.querySelectorAll('.lp-pending').forEach((v) => v.classList.remove('lp-pending'));
    for (const def of SETTINGS) {
      if (!def.key || this.settings[def.key] === undefined) continue;
      if (def.type === 'path') continue;
      if (def.type === 'toggle') { if (this.ownClasses.has(def.cls)) document.body.classList.remove(def.cls); }
      else if (def.type === 'select') { for (const o of Object.keys(def.options)) if (this.ownClasses.has(def.cls + o)) document.body.classList.remove(def.cls + o); }
      else document.body.style.removeProperty('--' + def.key);
    }
    document.body.style.removeProperty('--lp-dpr');
    for (const el of document.querySelectorAll('.lp-dark, .lp-light')) el.classList.remove('lp-dark', 'lp-light', ...(el.classList.contains('lined-paper') && el.classList.contains('theme-dark') !== document.body.classList.contains('theme-dark') ? ['theme-dark', 'theme-light'] : []));
    if (this.headObs) this.headObs.disconnect();
    if (this.bodyObs) this.bodyObs.disconnect();
    for (const r of this.patchedRenderers || []) { r.updateVirtualDisplay = r._lpAll; delete r._lpAll; }
    document.querySelectorAll(SEL_VIEW).forEach((view) => {
      const st = this.states.get(view);
      if (!st) return;
      st.busy = true;
      st.obs.disconnect();
      if (st.onScroll) view.removeEventListener('scroll', st.onScroll);
      if (st.sheetRo) st.sheetRo.disconnect();
      view.querySelectorAll('.lp-sheet, .lp-hdr').forEach((e) => e.remove());
      if (st.ro) st.ro.disconnect();
      this.undoAll(st);
    });
  }

  scheduleScan(force) {
    window.clearTimeout(this._t);
    this._t = window.setTimeout(() => this.scan(force), 30);
  }

  // Obsidian builds a long note in reading view "virtually": only the sections near the screen are
  // on the page, the others are taken out as you scroll (a spacer keeps their room). The pages can't
  // be laid out from part of a note, and every section taken out or put back moved the pages while
  // scrolling. So on lined paper the whole note is kept on the page: while Obsidian works out what
  // to show, it is told the screen is very tall (so it shows everything below), the sections it
  // still takes out above are put straight back, and whatever is on screen is kept exactly where
  // it was. The scroll position Obsidian is given is always the real one. (Obsidian internals: if
  // they are not there, nothing is changed.)
  keepAllSections() {
    const leaves = (this.app.workspace.getLeavesOfType && this.app.workspace.getLeavesOfType('markdown')) || [];
    for (const leaf of leaves) {
      const r = leaf.view && leaf.view.previewMode && leaf.view.previewMode.renderer;
      if (!r || r._lpAll || typeof r.updateVirtualDisplay !== 'function' || !r.previewEl) continue;
      const orig = r.updateVirtualDisplay;
      r.updateVirtualDisplay = function (...args) {
        const el = this.previewEl;
        if (!el || !el.classList.contains('lined-paper') || document.body.classList.contains('lp-no-pages')) return orig.apply(this, args);
        const top = el.scrollTop;
        const anchor = screenAnchor(el);
        const anchorTop = anchor && anchor.getBoundingClientRect().top;
        // while Obsidian works out what to show: the screen is very tall and at the top of the note,
        // so it keeps everything; a scroll back to that pretend top is ignored (any other scroll
        // Obsidian asks for still happens)
        const tall = 1e7;
        const proto = Element.prototype;
        const real = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
        const props = {
          clientHeight: { configurable: true, get: () => tall },
          offsetHeight: { configurable: true, get: () => tall },
          getBoundingClientRect: { configurable: true, value: () => { const b = proto.getBoundingClientRect.call(el); return { x: b.x, y: b.y, left: b.left, right: b.right, width: b.width, top: b.top, bottom: b.top + tall, height: tall, toJSON() { return this; } }; } },
          scrollTop: { configurable: true, get: () => 0, set: (v) => { if (Math.abs(v) > 0.5) real.set.call(el, v); } },
          scrollTo: { configurable: true, value: (...a) => { const y = typeof a[0] === 'object' ? a[0] && a[0].top : a[1]; if (y && Math.abs(y) > 0.5) proto.scrollTo.apply(el, a); } },
        };
        let res;
        try {
          Object.defineProperties(el, props);
          res = orig.call(this, 0);
        } finally {
          for (const k of Object.keys(props)) delete el[k];
          if (typeof this.lastScroll === 'number') this.lastScroll = el.scrollTop;
        }
        putSectionsBack(this);
        keepOrder(el);   // (the rest of a continued block back after it, before measuring what moved)
        // nothing on screen moves
        if (anchor && anchor.isConnected) {
          const d = anchor.getBoundingClientRect().top - anchorTop;
          if (Math.abs(d) > 0.5) el.scrollTop += d;
        }
        return res;
      };
      r._lpAll = orig;
      this.patchedRenderers.push(r);
      try { r.updateVirtualDisplay(); } catch (e) { /* the next scroll will do it */ }
    }
  }

  scan(force) {
    try { this.keepAllSections(); } catch (e) { /* Obsidian internals changed: leave them */ }
    this.applyPaperThemes();
    try { this.syncToolbars(); } catch (e) { /* */ }
    try { fitCards(document.body); } catch (e) { /* */ }
    document.querySelectorAll(SEL_VIEW).forEach((view) => {
      let st = this.states.get(view);
      if (!st) {
        st = { undo: [], busy: false, timer: 0, scrollAt: 0 };
        // lay the pages out again only when the note really changed: not when Obsidian just moves
        // a block that is already there, takes one off and puts it straight back, etc.
        st.obs = new MutationObserver((recs) => {
          if (st.busy) return;
          keepOrder(view);
          // the note changed (also: opened, or shown again in reading view after editing): until it
          // is laid out again, only the paper shows, not its blocks half in their old places
          if (changedNote(recs)) { view.classList.add('lp-pending'); this.queue(view, st); }
        });
        // (and never while scrolling: see queue())
        st.onScroll = () => { st.scrollAt = performance.now(); };
        view.addEventListener('scroll', st.onScroll, { passive: true });
        st.obs.observe(view, { childList: true, subtree: true });
        st.ro = new ResizeObserver(() => { if (!st.busy) this.queue(view, st); });
        st.ro.observe(view);
        // (the page shadows and labels follow the note's height at once, without waiting for a layout)
        const sizer = view.querySelector('.markdown-preview-sizer');
        st.sheetRo = new ResizeObserver(() => this.syncSheets(view));
        if (sizer) st.sheetRo.observe(sizer);
        this.states.set(view, st);
        view.classList.add('lp-pending');
        this.queue(view, st);
      } else if (force) {
        this.queue(view, st);
      }
    });
  }

  queue(view, st) {
    window.clearTimeout(st.timer);
    // a layout takes a moment on a long note: wait until scrolling has stopped, so it never
    // interrupts it
    const run = () => {
      if (performance.now() - st.scrollAt < 300) { st.timer = window.setTimeout(run, 150); return; }
      this.layout(view, st);
    };
    // a note just opened or changed (only its paper shows meanwhile): laid out at once, on the next
    // frame (the changes Obsidian makes together are in by then); anything else after a short pause
    if (view.classList.contains('lp-pending') && performance.now() - st.scrollAt >= 300) {
      window.cancelAnimationFrame(st.frame);
      st.frame = window.requestAnimationFrame(() => { window.clearTimeout(st.timer); run(); });
      return;
    }
    st.timer = window.setTimeout(run, 120);
  }

  layout(view, st) {
    if (!view.isConnected || st.busy) return;
    st.busy = true;
    const started = performance.now();   // (how often and how long: the layout report shows it)
    const sc = view.scrollTop;
    // (what is at the top of the screen stays exactly there)
    const anchor = sc > 0 ? screenAnchor(view) : null;
    const anchorTop = anchor && anchor.getBoundingClientRect().top;
    try {
      this.undoAll(st);
      drawArrows(view);   // (the arrows, if a part of the note was not drawn yet: kept, nothing to undo)
      dropBlankLines(view);   // (line breaks between blocks: no empty lines of their own)
      if (document.body.classList.contains('lp-no-pages')) { this.showNoteDates(view); return; }
      // (cue cards are A4 sheets of their own: a page with them is not cut into lined pages, so it shows as it prints)
      if (view.querySelector('.lp-cuecards-block, .lp-cards-wrap')) { this.showNoteDates(view); return; }
      if (!view.offsetParent) return; // hidden
      unwrapQuotedBlocks(view, st.undo);
      liftSummaries(view, st.undo);
      autoBreaks(view, st.undo);
      this.showNoteDates(view);   // (after autoBreaks: it knows which titles start a page)
      unwrapCalloutEmbeds(view, st.undo);
      tidyEmbedLines(view, st.undo);
      markEmptyHeads(view, st.undo);
      evenRows(view, st.undo);
      roundTables(view, st.undo);
      roundDiagrams(view, st.undo);
      alignEmbeds(view, st.undo);
      alignEmbedCopies(view, st.undo);
      fitTitles(view, st.undo);
      addSummarySizer(view);
      anchorMidSummaries(view, st.undo);
      if (this.cssPaged()) {
        // the browser paginates with CSS (lined-paper.css): only add the sheet shadows + labels
        if (this.decorate(view, st) !== false) {
          view.classList.add('lp-paged');
          st.undo.push({ t: 'cls', el: view, name: 'lp-paged' });
        }
      } else if (this.paginate(view, st) !== false) {
        view.classList.add('lp-paged');
        st.undo.push({ t: 'cls', el: view, name: 'lp-paged' });
      }
    } catch (e) {
      console.error('[lined-paper-pages]', e);
      if (!this.errorShown) {
        this.errorShown = true;
        new Notice('Lined Paper Pages could not lay out this note: ' + (e && e.message ? e.message : e) + ' (details in the developer console)');
      }
    } finally {
      this.syncSheets(view);
      view.scrollTop = sc;
      if (anchor && anchor.isConnected) {
        const d = anchor.getBoundingClientRect().top - anchorTop;
        if (Math.abs(d) > 0.5) view.scrollTop += d;
      }
      st.obs.takeRecords();
      st.busy = false;
      st.layouts = (st.layouts || 0) + 1;
      st.lastMs = Math.round(performance.now() - started);
      // laid out (or nothing to lay out): the note shows again (see lp-pending in lined-paper.css)
      if (view.offsetParent || document.body.classList.contains('lp-no-pages')) view.classList.remove('lp-pending');
    }
  }

  undoAll(st) {
    for (let i = st.undo.length - 1; i >= 0; i--) {
      const u = st.undo[i];
      try {
        switch (u.t) {
          case 'style':
            u.block.style.removeProperty('padding-top');
            u.v.style.removeProperty('margin-top');
            u.block._lpStyled = false;
            u.block._lpTopWide = false;
            break;
          case 'p':
            u.orig.append(...Array.from(u.np.childNodes));
            u.np.remove();
            u.orig.normalize();
            break;
          case 'l':
            u.orig.append(...Array.from(u.nl.children));
            u.nl.remove();
            break;
          case 'move': u.to.append(...u.nodes); break;
          case 'cont': u.w.remove(); break;
          case 'el': u.el.remove(); break;
          case 'grp':
            if (u.cue) u.cb.append(u.cue);
            if (u.notes) { u.nb.append(u.notes); if (u.nb !== u.cb) u.nb.style.removeProperty('display'); }
            u.bq.remove();
            break;
          case 'prop': u.el.style.removeProperty(u.name); break;
          case 'cls': u.el.classList.remove(u.name); break;
          case 'attr': u.el.removeAttribute(u.name); break;
          case 'unq': u.c.replaceWith(u.bq); u.bq.append(u.c); break;
          case 'lift': if (u.mark.isConnected) u.mark.replaceWith(u.sum); break;
          case 'text': u.node.data = u.data; break;
        }
      } catch (e) { /* node was re-rendered by Obsidian: nothing to undo */ }
    }
    st.undo = [];
  }

  // newer Chromium can split the note into page-sized columns itself (column-height + column-wrap);
  // lined-paper.css then does the pagination and this plugin must not move anything
  // the date property of the note shown in `el` (a reading view, or the PDF export: the open note)
  reviseButton(el, ctx) {
    if (!ctx || el.closest('.print, .internal-embed, .markdown-embed') || el.querySelector(':scope > .lp-revise')) return;
    let fm = ctx.frontmatter;
    if (!fm && ctx.sourcePath && this.app.metadataCache) {
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      fm = file && (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    }
    const f = fm && FORMATS[fm.format];
    if (!f) return;
    // (by the note's text, not the page: Obsidian makes the callout from > [!info] after this has run;
    // only under the last version: nothing written after it but block ids)
    const info = ctx.getSectionInfo && ctx.getSectionInfo(el);
    if (info) {
      const lines = info.text.split('\n');
      if (!/^\s*>\s*\[!(info|quote)\]/i.test(lines[info.lineStart] || '')) return;
      if (lines.slice(info.lineEnd + 1).some((l) => l.trim() && !/^\^[\w-]+\s*$/.test(l.trim()))) return;
    } else if (!el.querySelector(':scope > .callout[data-callout="info"], :scope > .callout[data-callout="quote"], :scope > blockquote')) return;
    const wrap = document.createElement('div');
    wrap.className = 'lp-revise';
    const b = document.createElement('button');
    b.textContent = 'Add a revised ' + f.label;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      this.addRevisedVersion(file);
    });
    wrap.appendChild(b);
    el.appendChild(wrap);
  }

  // ---------- updates without BRAT ----------
  // Note: make cue cards: the note's question cues with their notes, on a cue card page of their own
  async makeCueCards(file) {
    const app = this.app;
    if (!file || file.extension !== 'md') return;
    const md = await app.vault.cachedRead(file);
    const cards = cornellCards(md).concat(this.settings['cards-defs'] === false ? [] : await this.formatCardsFor(md, file.path));
    if (!cards.length) { new Notice('Lined Paper Pages: no cue ends with a question mark, so no cue cards were made.'); return; }
    await this.writeCardPage(file.basename + ' cue cards', cueCardsNote(cards, file.basename), cards.length);
  }
  // a card for each definition and quote a note links or embeds
  async formatCardsFor(md, sourcePath) {
    const app = this.app, out = [], seen = new Set();
    for (const { link, block } of linkedPages(md)) {
      const f = app.metadataCache.getFirstLinkpathDest && app.metadataCache.getFirstLinkpathDest(link, sourcePath || '');
      if (!f || f.extension !== 'md' || seen.has(f.path + '#' + block)) continue;
      const fm = (app.metadataCache.getFileCache(f) || {}).frontmatter;
      const kind = fm && (fm.format === 'def' || fm.format === 'quote') ? fm.format : null;
      if (!kind) continue;
      seen.add(f.path + '#' + block);
      const c = formatCard(await app.vault.cachedRead(f), kind, { block, name: f.basename, front: this.settings['cards-quote-front'] });
      if (c) out.push(c);
    }
    return out;
  }
  // a card for every definition and quote in the vault: the definitions (A to Z), then the quotes
  async allFormatCards() {
    const app = this.app, found = [];
    for (const f of app.vault.getMarkdownFiles()) {
      const fm = (app.metadataCache.getFileCache(f) || {}).frontmatter;
      if (fm && (fm.format === 'def' || fm.format === 'quote')) found.push({ f, kind: fm.format });
    }
    this._formatPaths = new Set(found.map((x) => x.f.path));
    found.sort((x, y) => (x.kind === y.kind ? x.f.basename.localeCompare(y.f.basename) : x.kind === 'def' ? -1 : 1));
    const out = [];
    for (const { f, kind } of found) {
      const c = formatCard(await app.vault.cachedRead(f), kind, { name: f.basename, front: this.settings['cards-quote-front'] });
      if (c) out.push(c);
    }
    return out;
  }
  // Note: cue cards for all definitions and quotes
  async makeFormatCards() {
    const cards = await this.allFormatCards();
    if (!cards.length) { new Notice('Lined Paper Pages: no definitions or quotes yet (Insert: definition, Insert: quote).'); return; }
    await this.writeCardPage(FORMAT_DECK, cueCardsNote(cards, ''), cards.length);
  }
  // the "Definitions and quotes" page kept up to date (pages kept, and the setting on): a while after a
  // definition or quote is made, changed, renamed or taken out
  scheduleFormatDeck(file) {
    if (this.settings['cards-defs'] === false || this.settings['cards-keep'] === 'print') return;
    if (file && file.path && !/\.md$/.test(file.path)) return;
    if (file && file.path && file.path.endsWith(FORMAT_DECK + '.md')) return;
    window.clearTimeout(this._deckT);
    this._deckT = window.setTimeout(() => this.updateFormatDeck().catch(() => {}), 3000);
  }
  async updateFormatDeck() {
    const app = this.app;
    const cards = await this.allFormatCards();
    const path = this.cardPath(FORMAT_DECK);
    const old = app.vault.getAbstractFileByPath(path);
    if (!cards.length && !old) return;
    const text = cueCardsNote(cards, '');
    if (old) { if ((await app.vault.read(old)) !== text) await app.vault.modify(old, text); return; }
    await this.ensureCardFolder();
    await app.vault.create(path, text);
  }
  cardPath(name) {
    const set = this.settings['cards-folder'];
    const folder = String(set === undefined ? 'Cue cards' : set).trim().replace(/^\/+|\/+$/g, '');
    return (folder ? folder + '/' : '') + fileName(name) + '.md';
  }
  async ensureCardFolder() {
    const folder = this.cardPath('x').replace(/\/?[^/]*$/, '');
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder).catch(() => {});
  }
  // a cue card page written and opened: kept, or (Cue card pages: only for printing) removed once closed
  async writeCardPage(name, text, n) {
    const app = this.app;
    try {
      const print = this.settings['cards-keep'] === 'print';
      if (print) text = text.replace(/^---\n/, '---\nprint-only: true\n');
      await this.ensureCardFolder();
      const path = this.cardPath(name);
      let out = app.vault.getAbstractFileByPath(path);
      if (out) await app.vault.modify(out, text); else out = await app.vault.create(path, text);
      const leaf = app.workspace.getLeaf('tab');
      await leaf.openFile(out, { state: { mode: 'preview' } });
      if (print) this.addPrintOnly(out.path);
      new Notice(`Lined Paper Pages: ${n} cue card${n === 1 ? '' : 's'}. ` + (print ? 'Print with Export to PDF (A4, margin: none); the page is removed when you close it.' : 'Change them with Edit cards; print with Export to PDF (A4, margin: none).'));
    } catch (e) {
      new Notice('Lined Paper Pages: could not make the cue cards: ' + (e && e.message ? e.message : e));
    }
  }
  // the print-only pages: removed once no tab shows them (also those left from last time)
  addPrintOnly(path) {
    const list = new Set(this.settings._printOnly || []);
    list.add(path);
    this.settings._printOnly = [...list];
    this.saveData(this.settings).catch(() => {});
  }
  async sweepPrintOnly() {
    const list = this.settings._printOnly || [];
    if (!list.length) return;
    const ws = this.app.workspace;
    const open = new Set(ws.getLeavesOfType ? ws.getLeavesOfType('markdown').map((l) => l.view && l.view.file && l.view.file.path).filter(Boolean) : []);
    const keep = [];
    for (const path of list) {
      if (open.has(path)) { keep.push(path); continue; }
      const f = this.app.vault.getAbstractFileByPath(path);
      const fm = f && (this.app.metadataCache.getFileCache(f) || {}).frontmatter;
      if (f && fm && fm['print-only']) { try { await (this.app.vault.trash ? this.app.vault.trash(f, true) : this.app.vault.delete(f)); } catch (e) { keep.push(path); } }
    }
    if (keep.length !== list.length) { this.settings._printOnly = keep; this.saveData(this.settings).catch(() => {}); }
  }

  // a card's writing (markdown) as it shows: highlights, pens, bold, links, arrows
  async renderCardText(text, sourcePath) {
    // (each card's writing is kept once drawn, while it is the same: the cards beside the note are
    // drawn again as you write, and most of them have not changed. Any change to a note clears it.)
    const key = (sourcePath || '') + '\u0000' + text;
    const cache = this._cardCache || (this._cardCache = new Map());
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); return hit.cloneNode(true); }
    const d = document.createElement('div');
    d.className = 'lp-card-src';             // (the page's own layout leaves it alone: see the post-processor)
    const src = text;
    text = hardBreaks(text);
    try {
      if (MarkdownRenderer && MarkdownRenderer.render) await MarkdownRenderer.render(this.app, text, d, sourcePath || '', this);
      else if (MarkdownRenderer && MarkdownRenderer.renderMarkdown) await MarkdownRenderer.renderMarkdown(text, d, sourcePath || '', this);
      else d.textContent = text;
    } catch (e) { d.textContent = text; }
    // (bullets typed with * and + get their own look, as on the page)
    try { markBullets(d, { getSectionInfo: () => ({ text: src, lineStart: 0, lineEnd: src.split('\n').length - 1 }) }); } catch (e) { /* */ }
    drawArrows(d);
    // (an embed, ![[Page#^quote]], fills in a moment after: the card is made from it once it has)
    for (let i = 0; i < 30 && Array.from(d.querySelectorAll('.internal-embed')).some((e) => !e.classList.contains('is-loaded') && !e.childElementCount); i++) await new Promise((ok) => window.setTimeout(ok, 50));
    if (!Array.from(d.querySelectorAll('.internal-embed')).some((e) => !e.childElementCount)) {
      cache.set(key, d.cloneNode(true));
      if (cache.size > 400) cache.delete(cache.keys().next().value);
    }
    return d;
  }
  // a ```cuecards block drawn as cards (reading view, editing view, the PDF)
  async renderCueBlock(src, el, sourcePath) {
    el._lpCue = { src, sourcePath };
    const { opts, cards } = parseCueBlock(src);
    const o = { size: opts.size || this.settings['cards-size'], back: opts.back || this.settings['cards-back'], title: opts.title || '', text: opts.text };
    el.classList.add('lp-cuecards-block');
    if (!cards.length) { el.replaceChildren(); return; }
    const els = await Promise.all(cards.map(async (c) => ({ q: await this.renderCardText(c.q, sourcePath), a: await this.renderCardText(c.a, sourcePath), h: c.h })));
    const view = el.querySelector('.lp-cards-wrap') ? el.querySelector('.lp-cards-wrap').dataset.view : 'sheets';
    const file = sourcePath && this.app.vault.getAbstractFileByPath(sourcePath);
    const wrap = buildCardWrap(els, { ...o, view }, file ? (at) => this.editCueCards(file, at) : null);
    // (fitted before it is placed: the PDF export draws the page off screen, where it can't be measured)
    await fitOffscreen(wrap);
    el.replaceChildren(wrap);
    el.classList.add('lp-cuecards-block');
    // (its writing fitted once it is on the page)
    let tries = 0;
    const fit = () => { if (el.isConnected && el.offsetParent) fitCards(el); else if (tries++ < 40) window.setTimeout(fit, 100); };
    fit();
  }
  // draw every cue card block again (a setting changed)
  redrawCueBlocks() {
    for (const el of document.querySelectorAll('.lp-cuecards-block')) if (el._lpCue) this.renderCueBlock(el._lpCue.src, el, el._lpCue.sourcePath);
    this.refreshCardPanel();
  }

  // ---------- the card editor: one card at a time (flip through ‹ ›), as it will look; change, add, take
  // out and move cards, and the page's options ----------
  async editCueCards(file, at = 0) {
    const app = this.app;
    if (!Modal) { new Notice('Lined Paper Pages: this needs a newer Obsidian'); return; }
    const text = await app.vault.read(file);
    const m = /```cuecards[^\n]*\n([\s\S]*?)\n```/.exec(text);
    if (!m) { new Notice('Lined Paper Pages: no cue cards in this note (make them with Note: make cue cards)'); return; }
    const { opts, cards } = parseCueBlock(m[1]);
    const rows = cards.map((c) => ({ q: c.q, a: c.a, h: c.h || '' }));
    if (!rows.length) rows.push({ q: '', a: '', h: '' });
    let k = Math.max(0, Math.min(rows.length - 1, at | 0)), dirty = false;
    const modal = new Modal(app);
    modal.titleEl.setText('Edit cue cards');
    modal.modalEl.addClass('lp-card-editor');
    const root = modal.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const button = (parent, label, title, f, cls) => { const b = mk(parent, 'button', cls || '', label); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', (e) => { e.preventDefault(); f(); }); return b; };

    // the page's options (folded away)
    const more = mk(root, 'details', 'lp-ce-page');
    mk(more, 'summary', '', 'Page options (size, answers, text size)');
    const page = mk(more, 'div', 'lp-ce-options');
    const opt = (name, el) => { const r = mk(page, 'label', 'lp-ce-opt'); mk(r, 'span', '', name); r.appendChild(el); el.addEventListener('change', () => { dirty = true; preview(); }); return el; };
    const input = (v, ph) => { const i = document.createElement('input'); i.type = 'text'; i.value = v || ''; if (ph) i.placeholder = ph; return i; };
    const select = (v, options) => { const sel = document.createElement('select'); for (const [key, l] of Object.entries(options)) { const o = document.createElement('option'); o.value = key; o.textContent = l; sel.appendChild(o); } sel.value = v; return sel; };
    const fTitle = opt('Title, for cards with no heading', input(opts.title, file.basename.replace(/ cue cards$/, '')));
    const fSize = opt('Card size', select(opts.size || '', { '': 'As in the settings', small: 'Small (18 a page)', standard: 'Standard (8 a page)', large: 'Large (6 a page)', big: 'Big (4 a page)' }));
    const fBack = opt('Answers', select(opts.back || '', { '': 'As in the settings', mirror: 'On the back (double-sided)', fold: 'Beside the question (fold)', separate: 'On their own pages' }));
    const fText = opt('Text size', input(opts.text, '100%'));

    // flip through: ‹  [3. When does life begin?  ▾]  ›
    const nav = mk(root, 'div', 'lp-ce-nav');
    const prev = button(nav, '‹', 'The card before (Page Up)', () => show(k - 1), 'lp-ce-flip');
    const pick = mk(nav, 'select', 'lp-ce-pick');
    const next = button(nav, '›', 'The next card (Page Down)', () => show(k + 1), 'lp-ce-flip');
    pick.addEventListener('change', () => show(+pick.value));

    // the format bar: pens, highlighters, marks, as on the toolbar (or their hotkeys), on the field you are in
    const bar = mk(root, 'div', 'lp-ce-format');
    let current = null;
    const act = (id) => { const f = current || fields.a; if (f) { cardAction(id, f.editor); if (!f.live) f.focus(); } };
    const fmt = (g, label, title, id, cls, style) => { const b = mk(g, 'button', 'lp-ce-fmt ' + (cls || ''), label); b.type = 'button'; b.title = title; if (style) b.setAttribute('style', style); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', (e) => { e.preventDefault(); act(id); }); return b; };
    const grp = (name) => { const g = mk(bar, 'div', 'lp-ce-fgroup'); g.setAttribute('aria-label', name); return g; };
    const g0 = grp('Write');
    fmt(g0, 'B', 'Bold (Ctrl/Cmd+B)', 'bold', 'lp-ce-bold');
    fmt(g0, '•', 'Bullet point (on / off)', 'bullet');
    fmt(g0, '→', 'Arrow (Alt+A)', 'insert-arrow');
    const g1 = grp('Pen');
    for (const [name, hex] of COLOURS) fmt(g1, '●', `Pen: ${name} (Mod+Alt+${name[0].toUpperCase()})`, 'colour-' + name, 'lp-ce-swatch', `color: ${hex}`);
    fmt(g1, '⌫', 'Pen: remove colour (Mod+Alt+X)', 'remove-colour');
    const g2 = grp('Highlight');
    for (const c of ['yellow', 'orange', 'blue', 'green', 'pink']) fmt(g2, '▬', `Highlight: ${c} (Alt+Shift+${c[0].toUpperCase()})`, 'highlighter-' + c, 'lp-ce-swatch lp-tb-hl hl-' + c);
    fmt(g2, '⌫', 'Highlight: remove (Alt+Shift+X)', 'remove-highlight');
    const g3 = grp('Mark');
    for (const [l, t, c] of [['◯', 'Mark: circle (Mod+Alt+Shift+C)', 'pen-circle'], ['▢', 'Mark: box (Mod+Alt+Shift+B)', 'pen-box'], ['U̲', 'Mark: underline (Mod+Alt+Shift+U)', 'pen-underline'], ['〰', 'Mark: wavy underline (Mod+Alt+Shift+W)', 'pen-wavy'], ['S̶', 'Mark: cross out (Mod+Alt+Shift+K)', 'cross-out'], ['⌫', 'Mark: remove marks (Mod+Alt+Shift+X)', 'remove-marks']]) fmt(g3, l, t, c);

    // the card: its heading, question and answer, written in as in Live Preview, and how it looks (front, back)
    const card = mk(root, 'div', 'lp-ce-card');
    const fH = input('', 'the # heading it was under');
    { const r = mk(card, 'label', 'lp-ce-field'); mk(r, 'span', '', 'Heading (top of the card)'); r.appendChild(fH); }
    const fields = {};
    const area = (name, key, ph) => {
      const r = mk(card, 'div', 'lp-ce-field');
      mk(r, 'span', '', name);
      const host = mk(r, 'div', 'lp-ce-live lp-ce-' + key + ' lp-card-paper lined-paper light-paper lp-light theme-light');
      fields[key] = cardField(app, host, '', (v) => { if (loading) return; rows[k][key] = v; dirty = true; pickLabel(k); preview(); }, ph, () => { current = fields[key]; });
      return fields[key];
    };
    let loading = false;
    area('Question (the front)', 'q', 'Question');
    area('Answer (the back)', 'a', 'Answer: - points, ==highlight==, ![[embed]] …');
    const look = mk(card, 'div', 'lp-ce-preview');
    fH.addEventListener('input', () => { rows[k].h = fH.value; dirty = true; preview(); });
    modal.contentEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
        const f = Object.values(fields).find((x) => x.host && x.host.contains(e.target));
        if (f) { e.preventDefault(); e.stopPropagation(); cardNewLine(f.editor, e.shiftKey); return; }
        if (e.target === fH) { e.preventDefault(); fields.q.focus(); return; }
      }
      const id = hotkeyCommand(e);
      if (!id || !current) return;
      e.preventDefault(); e.stopPropagation();
      act(id);
    }, true);

    // add, take out, move
    const tools = mk(root, 'div', 'lp-ce-tools');
    button(tools, '+ Card after this', 'A new card after this one', () => { rows.splice(k + 1, 0, { q: '', a: '', h: rows[k] ? rows[k].h : '' }); dirty = true; show(k + 1); fields.q.focus(); });
    button(tools, '⇠ Move earlier', 'Swap with the card before', () => { if (k) { [rows[k - 1], rows[k]] = [rows[k], rows[k - 1]]; dirty = true; show(k - 1); } });
    button(tools, 'Move later ⇢', 'Swap with the next card', () => { if (k < rows.length - 1) { [rows[k + 1], rows[k]] = [rows[k], rows[k + 1]]; dirty = true; show(k + 1); } });
    button(tools, '✕ Take out', 'Take this card out', () => { rows.splice(k, 1); if (!rows.length) rows.push({ q: '', a: '', h: '' }); dirty = true; show(Math.min(k, rows.length - 1)); }, 'mod-warning');
    const foot = mk(root, 'div', 'lp-ce-foot');
    button(foot, 'Cancel', '', () => { dirty = false; modal.close(); });
    const save = button(foot, 'Save', 'Save (Ctrl/Cmd + Enter)', async () => {
      const o = { title: fTitle.value.trim(), size: fSize.value, back: fBack.value, text: fText.value.trim() };
      const block = cueBlockText(rows.filter((r) => r.q.trim() || r.a.trim()), o);
      await app.vault.process(file, (data) => data.replace(/```cuecards[^\n]*\n[\s\S]*?\n```/, () => block));
      dirty = false;
      modal.close();
      new Notice('Lined Paper Pages: cue cards saved');
    }, 'mod-cta');

    const short = (r, i) => `${i + 1}. ${(r.q || '(no question yet)').replace(/%%[\s\S]*?%%|[*_=~`#>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70)}`;
    const pickLabel = (i) => { if (pick.options[i]) pick.options[i].textContent = short(rows[i], i); };
    let pt = 0;
    const preview = () => {
      window.clearTimeout(pt);
      pt = window.setTimeout(async () => {
        const r = rows[k];
        const one = [{ q: await this.renderCardText(r.q, file.path), a: await this.renderCardText(r.a, file.path), h: r.h }];
        const wrap = buildCardWrap(one, { size: fSize.value || this.settings['cards-size'], back: 'mirror', title: fTitle.value.trim() || fTitle.placeholder, text: fText.value.trim(), view: 'deck' });
        const front = wrap.querySelector('.lp-deck-card');
        const back = front.cloneNode(true);
        back.classList.add('lp-flip');
        wrap.querySelector('.lp-card-deck').appendChild(back);
        for (const c of wrap.querySelectorAll('.lp-card-no')) c.textContent = c.textContent.replace(/^\d+/, String(k + 1));
        look.replaceChildren(wrap);
        window.setTimeout(() => fitCards(look), 0);
      }, 150);
    };
    const show = (i) => {
      k = Math.max(0, Math.min(rows.length - 1, i));
      pick.replaceChildren(...rows.map((r, n) => { const o = document.createElement('option'); o.value = n; o.textContent = short(r, n); return o; }));
      pick.value = String(k);
      const r = rows[k];
      loading = true;
      fH.value = r.h; fields.q.set(r.q); fields.a.set(r.a);
      loading = false;
      prev.disabled = k === 0; next.disabled = k === rows.length - 1;
      preview();
    };
    modal.contentEl.addEventListener('keydown', (e) => {
      if (e.key === 'PageUp') { e.preventDefault(); show(k - 1); } else if (e.key === 'PageDown') { e.preventDefault(); show(k + 1); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save.click(); }
    });
    const close = modal.onClose ? modal.onClose.bind(modal) : null;
    modal.onClose = () => {
      if (close) close();
      for (const f of Object.values(fields)) f.destroy();
      if (dirty) new Notice('Lined Paper Pages: cue card changes not saved');
    };
    this._editor = { modal, show, rows, root, fields };
    show(k);
    modal.open();
  }

  // ---------- the cue cards beside a note (a side panel): the cards of the note you are in, as you write ----------
  // ---------- subjects ----------
  // ---------- contents pages ----------
  // is this one of the plugin's own pages (a contents page, a topic index)?
  isOwnPage(path) {
    const f = this.app.vault.getAbstractFileByPath(path);
    const fm = f && ((this.app.metadataCache.getFileCache(f) || {}).frontmatter || {});
    return !!(fm && (fm.format === OWN_PAGE || fm.format === 'index'));
  }
  // where a page of the plugin's goes: the name asked for, or "… contents" when a note of yours has it
  // (a contents page already there, renamed or not, is the one: never a second)
  ownPagePath(dir, name) {
    const there = this.app.vault.getMarkdownFiles().find((f) => (f.parent ? f.parent.path : '').replace(/^\/$/, '') === dir && ((this.app.metadataCache.getFileCache(f) || {}).frontmatter || {}).format === OWN_PAGE);
    if (there) return there.path;
    const p = (dir ? dir + '/' : '') + name + '.md';
    return !this.app.vault.getAbstractFileByPath(p) || this.isOwnPage(p) ? p : (dir ? dir + '/' : '') + name + ' contents.md';
  }
  // A contents page changed by you: a topic's heading ("## Unit 1 - Born a Crime"), or a subject's name
  // in the master's table, typed differently is that folder's title, and everything follows. (A few
  // seconds after you stop typing, so the page is not written under your cursor.)
  schedulePageEdit(path) {
    window.clearTimeout(this._pageEditT);
    this._pageEditT = window.setTimeout(() => this.pageEdited(path).catch(() => {}), 3000);
  }
  // the semester shown ('' everything): Settings → Subjects → Show only, the master's switch
  // what each part of the subjects shows (Settings → Subjects: a checkbox each, all on to start with)
  subjectsDesign() {
    const on = (k) => this.settings[k] !== false;
    return {
      master: { switch: on('sj-switch'), summary: on('sj-summary'), table: on('sj-table'), tableCounts: on('sj-table-counts'), units: on('sj-units'), unitCounts: on('sj-unit-counts'), recent: on('sj-recent') },
      canvas: { titleCard: on('sj-cv-title'), notes: on('sj-cv-notes'), semBoxes: on('sj-cv-sems'), empty: on('sj-cv-empty') },
      bases: { semViews: on('sj-base-sems'), recent: on('sj-base-recent') },
      list: { own: on('sj-list-own'), ownFirst: on('sj-list-first') },
    };
  }
  subjectsShow() { return String(this.settings['subjects-show'] || '').trim().replace(/^all$/i, ''); }
  async setSubjectsShow(t) {
    t = String(t || '').trim().replace(/^all$/i, '');
    if (t === this.subjectsShow()) return false;
    if (t) this.settings['subjects-show'] = t; else delete this.settings['subjects-show'];
    await this.saveData(this.settings);
    for (const leaf of this.app.workspace.getLeavesOfType('lp-subjects')) if (leaf.view && leaf.view.draw) leaf.view.draw();
    if (this.settings['contents-pages'] !== false) await this.writeSubjectContents().catch(() => {});
    await this.openSubjectsCanvas(false).catch(() => {});
    return true;
  }
  async pageEdited(path) {
    const map = (this.settings._pages || {})[path], f = this.app.vault.getAbstractFileByPath(path);
    if (!map || !f) return false;
    const text = await this.app.vault.read(f);
    // (the master's "show" property typed: the semester shown)
    const shown = map.subjects && /^---\n[\s\S]*?^show:\s*(.*?)\s*$[\s\S]*?^---/m.exec(text);
    if (shown && await this.setSubjectsShow(shown[1].replace(/^["']|["']$/g, ''))) return true;
    const titles = this.settings._folderTitles || (this.settings._folderTitles = {});
    let named = false;
    const take = (folder, typed) => {
      const name = folder.replace(/^.*\//, ''), t = titleFrom(name, typed);
      if (String(typed).trim() === titled(name, titles[folder]) || (t || '') === (titles[folder] || '')) return;
      if (t) titles[folder] = t; else delete titles[folder];
      named = true;
    };
    if (map.subjects) {
      // (the master's table: a row for each subject, its name the link's text)
      const rows = [...text.matchAll(/^\|\s*\[\[[^\]|]*?\\?\|([^\]]*)\]\]\s*\|/gm)].map((m) => m[1]);
      if (rows.length === map.subjects.length) map.subjects.forEach((p, i) => take(p, rows[i]));
    }
    if (!named) return false;
    await this.saveData(this.settings);
    this.scheduleSubjects();
    return true;
  }
  // The master page, and each subject's base, written where they differ (Settings: Master page and a
  // base for each subject). The notes are counted by topic, in date order (the date in their properties
  // or name, else when last written), with how many questions each has.
  async writeSubjectContents() {
    const app = this.app, v = app.vault;
    const entries = this.vaultEntries(), root = this.subjectsRoot(entries);
    const tree = this.subjectsTree(entries, root);
    const subjects = tree.children.filter((s) => s.folder);
    const masterPath = this.ownPagePath(root, root ? root.replace(/^.*\//, '') : 'Subjects');
    const canvasPath = this.subjectsCanvasPath(entries);
    const recent = [], label = (n) => this.folderLabel(n), pages = {}, show = this.subjectsShow();
    // (the semesters there are, for the master's switch: every subject's semester folders)
    const periods = [], rawTree = folderTree(entries, root);
    for (const s of rawTree.children) for (const c of s.children || []) if (c.folder && PERIOD_RE.test(c.name) && !periods.some((p) => samePeriod(p, c.name))) periods.push(c.name);
    const write = async (path, text) => {
      const f = v.getAbstractFileByPath(path);
      if (!f) await v.create(path, text);
      else if ((await v.read(f)) !== text) {
        // (a page open in editing mode is not written under your cursor: Obsidian would merge it and
        // say "modified externally". It is written once you are no longer editing it.)
        if (this.beingEdited(path)) { this._pagesWaiting = true; return; }
        await v.modify(f, text);
      }
    };
    const rows = [];
    for (const s of subjects) {
      const page = this.subjectBasePath(s);
      const note = async (n, where, topic = '') => {
        const f = v.getAbstractFileByPath(n.path);
        const fm = (f && (app.metadataCache.getFileCache(f) || {}).frontmatter) || {};
        const md = f ? await v.cachedRead(f) : '';
        const mtime = (f && f.stat && f.stat.mtime) || 0;
        const day = (fm.date ? String(fm.date).slice(0, 10) : '') || (/^\d{4}-\d{2}-\d{2}/.exec(n.name) || [''])[0];
        const kind = fm.format === 'def' || fm.format === 'quote' || fm.format === 'diagram' ? fm.format : fm.format === 'cuecards' || /```cuecards/.test(md) ? 'cards' : 'note';
        const x = { path: n.path, name: n.name, date: day, cues: kind === 'note' ? cornellCards(md).length : 0, kind, where, mtime };
        recent.push({ path: n.path, name: n.name, subject: label(s), topic, day: mtime ? dayString(new Date(mtime)) : day, mtime });
        return x;
      };
      // a folder's notes and files, the folders in it with them (their place, "Characters › Lady Macbeth")
      const gather = async (folder, where, topic) => {
        const out = { notes: [], files: [] };
        for (const c of folder.children) {
          if (c.folder) { const g = await gather(c, (where ? where + ' › ' : '') + label(c), topic); out.notes.push(...g.notes); out.files.push(...g.files); }
          else if (c.ext === 'md') out.notes.push(await note(c, where, topic));
          else out.files.push(c);
        }
        return out;
      };
      const order = (l) => l.notes.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.name.localeCompare(b.name, undefined, { numeric: true }));
      const topics = [];
      for (const t of s.children.filter((c) => c.folder)) {
        const direct = { notes: [], files: [] }, subs = [];
        for (const c of t.children) {
          if (c.folder) { const g = await gather(c, '', label(t)); order(g); subs.push({ name: label(c), path: c.path, ...g }); }
          else if (c.ext === 'md') direct.notes.push(await note(c, '', label(t)));
          else direct.files.push(c);
        }
        order(direct);
        topics.push({ name: label(t), ...direct, subs });
      }
      const loose = { notes: [], files: [] };
      for (const c of s.children.filter((x) => !x.folder)) { if (c.ext === 'md') loose.notes.push(await note(c, '')); else loose.files.push(c); }
      order(loose);
      // (its base: every folder in it with its title, its semesters, what is hidden)
      const raw = rawTree.children.find((x) => x.path === s.path) || s;
      const folders = [];
      (function walk(n, chain) { for (const c of n.children) if (c.folder) { const l = chain.concat(label(c)); folders.push({ path: c.path, label: l.join(' › ') }); walk(c, l); } })(raw, []);
      const semesters = raw.children.filter((c) => c.folder && PERIOD_RE.test(c.name)).map((c) => ({ name: c.name, path: c.path }));
      const hid = (this.settings._hidden || []).filter((h) => h.startsWith(s.path + '/'));
      await this.writeBase(page, subjectBase(s, folders, semesters, show, hid, this.subjectsDesign().bases));
      await this.dropOldContents(s);
      const all = [...topics.flatMap((t) => [...t.notes, ...t.subs.flatMap((u) => u.notes)]), ...loose.notes];
      const last = all.reduce((m, n) => Math.max(m, n.mtime || 0), 0);
      // (the units of the semester shown: in its folder, or the subject's own if it has no semesters)
      // (the units: its folders as shown, the semester's when one is shown)
      const units = s.children.filter((c) => c.folder).map(label);
      rows.push({ name: label(s), page, topics, units, notes: all.length, cues: all.reduce((n, x) => n + x.cues, 0), last: last ? dayString(new Date(last)) : '' });
    }
    recent.sort((a, b) => b.mtime - a.mtime);
    pages[masterPath] = { subjects: subjects.map((x) => x.path) };
    this.settings._pages = pages;
    await write(masterPath, subjectsMasterPage(rows, recent.filter((n) => n.mtime).slice(0, 10), v.getAbstractFileByPath(canvasPath) ? canvasPath : '', masterPath.replace(/^.*\//, '').replace(/\.md$/, ''), show, periods.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), this.subjectsDesign().master));
    return masterPath;
  }
  // a subject's base: Subjects/English/English.base
  subjectBasePath(s) { return `${s.path}/${s.name}.base`; }
  // A base written where it is not there yet, or is still as the plugin last wrote it: one you have
  // changed in Obsidian (columns, sorts, views) is yours, and left as it is.
  async writeBase(path, text) {
    const v = this.app.vault, f = v.getAbstractFileByPath(path);
    const mine = this.settings._bases || (this.settings._bases = {});
    if (!f) { await v.create(path, text); mine[path] = text; return; }
    const now = await v.read(f);
    if (now === text) { mine[path] = text; return; }
    if (mine[path] !== undefined && now !== mine[path]) return;
    await v.modify(f, text);
    mine[path] = text;
  }
  // a subject's contents page from before (a base in its place now): to the trash
  async dropOldContents(s) {
    const v = this.app.vault;
    for (const f of v.getMarkdownFiles()) {
      if ((f.parent ? f.parent.path : '') !== s.path) continue;
      if (((this.app.metadataCache.getFileCache(f) || {}).frontmatter || {}).format !== OWN_PAGE) continue;
      await (v.trash ? v.trash(f, true) : v.delete(f)).catch(() => {});
    }
  }
  // is this page open in a note's editing mode (source or Live Preview)?
  beingEdited(path) {
    return this.app.workspace.getLeavesOfType('markdown').some((l) => l.view && l.view.file && l.view.file.path === path && l.view.getMode && l.view.getMode() === 'source');
  }
  // everything kept up to date: a little after a change in the subjects (a note, a folder, a
  // setting), the contents pages, the canvas (when there is one) and the Subjects list made again
  scheduleSubjects(path) {
    if (path !== undefined) {
      const root = this.subjectsRoot();
      if (root && !(path === root || path.startsWith(root + '/'))) return;
      if (path && /\.md$/.test(path) && this.isOwnPage(path)) { if ((this.settings._pages || {})[path]) this.schedulePageEdit(path); return; }
    }
    window.clearTimeout(this._subjectsT);
    this._subjectsT = window.setTimeout(async () => {
      try {
        if (this.settings['contents-pages'] !== false) await this.writeSubjectContents();
        await this.openSubjectsCanvas(false);
        for (const leaf of this.app.workspace.getLeavesOfType('lp-subjects')) if (leaf.view && leaf.view.draw) leaf.view.draw();
      } catch (e) { console.error('Lined Paper Pages: subjects', e); }
    }, 2500);
  }
  // the subjects folder, in the left sidebar beside the files
  async showSubjects() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType('lp-subjects')[0];
    if (!leaf) { leaf = (ws.getLeftLeaf && ws.getLeftLeaf(false)) || ws.getLeaf('tab'); await leaf.setViewState({ type: 'lp-subjects', active: true }); }
    if (ws.revealLeaf) ws.revealLeaf(leaf);
  }
  // The subjects as they are shown, the same in Subjects, on the contents pages and on the canvas:
  // the semester shown (each subject its units, the semester's folder left out); a folder set to show
  // only one of its folders (that one's things in its place); what you hid left out (in the list,
  // faded while "Show hidden" is on); the contents pages first (in the list; elsewhere, left out).
  subjectsTree(entries, root, { list = false, showHidden = false } = {}) {
    const hidden = new Set(this.settings._hidden || []), only = this.settings._only || {}, show = this.subjectsShow();
    const own = (c) => !c.folder && (this.isOwnPage(c.path) || (c.ext === 'base' && /\.base$/.test(c.path) && c.path === `${c.path.replace(/\/[^/]*$/, '')}/${c.path.replace(/\/[^/]*$/, '').replace(/^.*\//, '')}.base`));
    const shape = (n) => {
      let kids = n.children;
      const sem = show && n.depth === 0 && !only[n.path] && kids.some((c) => c.folder && PERIOD_RE.test(c.name)) ? kids.find((c) => c.folder && samePeriod(c.name, show)) || { children: [] } : null;
      if (sem) kids = kids.filter((c) => !(c.folder && PERIOD_RE.test(c.name))).concat(sem.children);
      const one = only[n.path] && kids.find((c) => c.folder && c.path === only[n.path]);
      if (one) kids = kids.filter(own).concat(one.children);
      kids = kids.filter((c) => (list && showHidden) || !hidden.has(c.path));
      const d = this.subjectsDesign().list;
      kids = !list || !d.own ? kids.filter((c) => !own(c)) : d.ownFirst ? kids.filter(own).concat(kids.filter((c) => !own(c))) : kids;
      return kids.map((c) => (c.folder ? { ...c, children: shape(c), shownIn: n.path } : { ...c, shownIn: n.path }));
    };
    const tree = { ...folderTree(entries, root), path: root };
    tree.children = shape(tree);
    return tree;
  }
  // every file and folder of the vault: [{ path, folder }]
  vaultEntries() {
    const v = this.app.vault;
    if (v.getAllLoadedFiles) return v.getAllLoadedFiles().filter((f) => f.path && f.path !== '/').map((f) => ({ path: f.path, folder: !!f.children }));
    const out = new Map();
    for (const f of v.getMarkdownFiles()) {
      const parts = f.path.split('/');
      for (let i = 1; i < parts.length; i++) out.set(parts.slice(0, i).join('/'), true);
      out.set(f.path, false);
    }
    return [...out].map(([path, folder]) => ({ path, folder }));
  }
  // The subjects folder as it is in the vault: the one set (Subjects) in any case, at the top or in a
  // folder (School/Subjects: the one nearest the top). None: '' (the vault's own folders).
  subjectsRoot(entries = this.vaultEntries()) {
    const want = String(this.settings['subjects-folder'] || 'Subjects').replace(/^\/+|\/+$/g, '').toLowerCase();
    const name = want.replace(/^.*\//, '');
    const folders = entries.filter((e) => e.folder).map((e) => e.path).sort((a, b) => a.split('/').length - b.split('/').length);
    return folders.find((p) => p.toLowerCase() === want) || folders.find((p) => p.replace(/^.*\//, '').toLowerCase() === name) || '';
  }
  // the subjects canvas (Subjects/Subjects.canvas), made again from the folders, then opened
  // The canvas is the master of the subjects' colours: a page's colour changed there is its folder's
  // arrow colour (and Arrow colour changes the page). What it last wrote is kept, to see a change.
  subjectsCanvasPath(entries = this.vaultEntries()) {
    const root = this.subjectsRoot(entries);
    return (root ? root + '/' : '') + 'Subjects.canvas';
  }
  async openSubjectsCanvas(open = true) {
    const app = this.app, v = app.vault;
    const entries = this.vaultEntries(), root = this.subjectsRoot(entries), path = this.subjectsCanvasPath(entries);
    let file = v.getAbstractFileByPath(path);
    if (!file && !open) return null;
    const old = file ? await v.read(file) : '';
    const arrows = this.settings._arrowColours || {};
    const tree = this.subjectsTree(entries, root);
    const text = subjectsCanvas(tree, old, (s) => canvasOfArrow(arrows[s.path]), (s) => (this.settings['contents-pages'] !== false ? this.subjectBasePath(s) : ''), (n) => this.folderLabel(n), this.subjectsDesign().canvas);
    // (which page and which card is which folder, and each page's colour as written)
    const written = this.settings._canvasColours = {}, ids = this.settings._canvasIds = {};
    tree.children.filter((x) => x.folder).forEach((x, i) => {
      ids['lp-page-' + i] = x.path;
      x.children.filter((t) => t.folder).forEach((t, k) => {
        const units = t.children.filter((c) => c.folder);
        if (!units.length) { ids[`lp-page-${i}-box-${k}`] = t.path; return; }
        ids[`lp-page-${i}-sem-${k}`] = t.path;
        units.forEach((u, j) => { ids[`lp-page-${i}-box-${k}-${j}`] = u.path; });
      });
    });
    try { for (const n of JSON.parse(text).nodes) if (n.type === 'group' && ids[n.id]) written[ids[n.id]] = n.color || ''; } catch (e) { /* */ }
    this.saveData(this.settings).catch(() => {});
    if (!file) file = await v.create(path, text);
    else if (text !== old) await v.modify(file, text);
    if (open) await app.workspace.getLeaf(false).openFile(file);
    return file;
  }
  // the canvas changed (by you, on it): each page whose colour is not what was written gives its
  // colour to its subject's arrow
  // A folder's name as shown on the contents pages and the canvas: with its title, if it has one.
  folderLabel(n) { return titled(n.name, (this.settings._folderTitles || {})[n.path]); }
  // The canvas changed (by you, on it). A page whose colour is not what was written gives its colour
  // to its subject's arrow; a page's name, or a card's heading, typed differently is its folder's
  // title ("Unit 1 - Born a Crime"), and the contents pages and the canvas follow.
  async canvasColoursChanged(file) {
    const entries = this.vaultEntries();
    const ids = this.settings._canvasIds;
    if (!file || file.path !== this.subjectsCanvasPath(entries) || !this.settings._canvasColours || !ids) return false;
    let data;
    try { data = JSON.parse(await this.app.vault.read(file)); } catch (e) { return false; }
    const written = this.settings._canvasColours, arrows = this.settings._arrowColours || (this.settings._arrowColours = {});
    const titles = this.settings._folderTitles || (this.settings._folderTitles = {});
    let colours = false, named = false;
    for (const n of data.nodes || []) {
      const path = ids[n.id];
      if (!path) continue;
      const name = path.replace(/^.*\//, '');
      // (what it is called on the canvas: a page's name, a card's first line "## …")
      const typed = n.type === 'group' ? n.label : n.type === 'text' ? (/^#+\s*(.*)$/m.exec(String(n.text || '').split('\n')[0]) || [])[1] : undefined;
      if (typed !== undefined && typed.trim() !== titled(name, titles[path])) {
        const t = titleFrom(name, typed);
        if (t) titles[path] = t; else delete titles[path];
        named = true;
      }
      if (n.type === 'group' && (n.color || '') !== (written[path] || '')) {
        written[path] = n.color || '';
        const a = arrowOfCanvas(n.color);
        if (a) arrows[path] = a; else delete arrows[path];
        colours = true;
      }
    }
    if (!colours && !named) return false;
    await this.saveData(this.settings);
    for (const leaf of this.app.workspace.getLeavesOfType('lp-subjects')) if (leaf.view && leaf.view.draw) leaf.view.draw();
    if (named) this.scheduleSubjects();
    return true;
  }
  // A folder's title, typed in a box ("Born a Crime": shown as "Unit 1 - Born a Crime"); empty: none.
  askTitle(node, then = () => {}) {
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText('Title: ' + node.name);
    const inp = m.contentEl.appendChild(document.createElement('input'));
    inp.type = 'text'; inp.style.width = '100%';
    inp.placeholder = 'e.g. Born a Crime (shown as "' + node.name + ' - Born a Crime")';
    inp.value = (this.settings._folderTitles || {})[node.path] || '';
    inp.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const titles = this.settings._folderTitles || (this.settings._folderTitles = {});
      const t = titleFrom(node.name, inp.value);
      if (t) titles[node.path] = t; else delete titles[node.path];
      this.saveData(this.settings).catch(() => {});
      m.close();
      then();
      this.scheduleSubjects();
    });
    m.open();
    window.setTimeout(() => inp.focus(), 30);
  }
  // a new Cornell note in a folder (your template, today's date), opened to write in
  async newNoteIn(folder) {
    const app = this.app, v = app.vault;
    const today = dayString(new Date());
    let name = `${today} New note`, k = 2;
    while (v.getAbstractFileByPath(`${folder}/${name}.md`)) name = `${today} New note ${k++}`;
    const own = v.getAbstractFileByPath('Templates/Cornell note.md');
    const text = (own ? await v.read(own) : STUDY_VAULT.files().find(([p]) => p === 'Templates/Cornell note.md')[1])
      .replace(/\{\{date(?::[^}]*)?\}\}/g, today).replace(/\{\{title\}\}/g, name);
    const f = await v.create(`${folder}/${name}.md`, text);
    await app.workspace.getLeaf(false).openFile(f);
    return f;
  }
  // A folder's arrow (>) colour: one of the theme's colours, any colour, or the theme's own again.
  // Kept by the folder's path (and moved with it when it is renamed).
  askArrowColour(node, then) {
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText('Arrow colour: ' + node.name);
    const all = this.settings._arrowColours || (this.settings._arrowColours = {});
    const set = (col) => {
      if (col) all[node.path] = col; else delete all[node.path];
      this.saveData(this.settings).catch(() => {});
      m.close(); then();
      this.openSubjectsCanvas(false).catch(() => {});   // (its page on the canvas too, if there is one)
    };
    const row = m.contentEl.appendChild(document.createElement('div'));
    row.className = 'lp-arrow-colours';
    for (const c of ARROW_COLOURS) {
      const b = row.appendChild(document.createElement('button'));
      b.className = 'lp-arrow-swatch'; b.type = 'button';
      b.style.setProperty('--lp-arrow', `var(--color-${c})`);
      b.setAttribute('aria-label', c); b.title = c;
      if (all[node.path] === `var(--color-${c})`) b.classList.add('is-chosen');
      b.addEventListener('click', () => set(`var(--color-${c})`));
    }
    const pick = row.appendChild(document.createElement('input'));
    pick.type = 'color'; pick.title = 'Any colour';
    if (/^#[0-9a-f]{6}$/i.test(all[node.path] || '')) pick.value = all[node.path];
    pick.addEventListener('change', () => set(pick.value));
    const reset = m.contentEl.appendChild(document.createElement('button'));
    reset.type = 'button'; reset.textContent = 'The theme\'s colour';
    reset.addEventListener('click', () => set(null));
    m.open();
  }
  renameArrowColours(file, oldPath) {
    if (!oldPath) return;
    let moved = false;
    // (the arrow colours, and the canvas's own colours as written, by the folder's path)
    for (const all of [this.settings._arrowColours, this.settings._canvasColours, this.settings._folderTitles]) {
      if (!all) continue;
      for (const p of Object.keys(all)) if (p === oldPath || p.startsWith(oldPath + '/')) { all[file.path + p.slice(oldPath.length)] = all[p]; delete all[p]; moved = true; }
    }
    // (what is hidden, and which folder a folder shows only, by path too)
    const re = (p) => (p === oldPath || p.startsWith(oldPath + '/') ? file.path + p.slice(oldPath.length) : p);
    if (this.settings._hidden) { const h = this.settings._hidden.map(re); if (h.join('\n') !== this.settings._hidden.join('\n')) { this.settings._hidden = h; moved = true; } }
    if (this.settings._only) { const o = {}; for (const [k, x] of Object.entries(this.settings._only)) o[re(k)] = re(x); if (JSON.stringify(o) !== JSON.stringify(this.settings._only)) { this.settings._only = o; moved = true; } }
    if (moved) this.saveData(this.settings).catch(() => {});
  }
  // a box asking for a new folder's name, made in `parent`
  // Every folder in the subjects, to move a note into: [{ path, label: "English › Sem 1 › Unit 1 -
  // Born a Crime" }] (with their titles; what is hidden left out), in the order of the folders.
  subjectFolders() {
    const entries = this.vaultEntries(), root = this.subjectsRoot(entries);
    const hidden = new Set(this.settings._hidden || []), out = [];
    const walk = (n, trail) => {
      for (const c of n.children) {
        if (!c.folder || hidden.has(c.path)) continue;
        const label = [...trail, this.folderLabel(c)];
        out.push({ path: c.path, label: label.join(' › '), units: !c.children.some((x) => x.folder) });
        walk(c, label);
      }
    };
    walk(folderTree(entries, root), []);
    return out;
  }
  // move a note into a folder (its links kept: Obsidian's own move); a note there by that name: "… 2"
  async moveNoteTo(file, folder) {
    const v = this.app.vault, dot = file.name.lastIndexOf('.');
    const base = dot > 0 ? file.name.slice(0, dot) : file.name, ext = dot > 0 ? file.name.slice(dot) : '';
    if (file.parent && file.parent.path === folder) return file.path;
    let path = `${folder}/${base}${ext}`;
    for (let i = 2; v.getAbstractFileByPath(path); i++) path = `${folder}/${base} ${i}${ext}`;
    if (this.app.fileManager && this.app.fileManager.renameFile) await this.app.fileManager.renameFile(file, path);
    else await v.rename(file, path);
    new Notice(`Moved to ${folder}`);
    return path;
  }
  // Note: move to a subject's unit: type a few letters of the unit (or subject, or semester), Enter
  askUnit(file) {
    const folders = this.subjectFolders();
    if (!folders.length) { new Notice('Lined Paper Pages: no subjects yet (Paper: subjects, New subject)'); return null; }
    const plugin = this;
    if (OB.FuzzySuggestModal) {
      const m = new (class extends OB.FuzzySuggestModal {
        getItems() { return folders; }
        getItemText(f) { return f.label; }
        onChooseItem(f) { plugin.moveNoteTo(file, f.path).catch((e) => new Notice('Lined Paper Pages: ' + (e && e.message ? e.message : e))); }
      })(this.app);
      m.setPlaceholder(`Move "${file.basename || file.name}" to …`);
      m.open();
      return m;
    }
    // (without Obsidian's picker: a box to type in, the folders that match under it)
    if (!Modal) return null;
    const m = new Modal(this.app);
    m.titleEl.setText(`Move "${file.basename || file.name}" to …`);
    const inp = m.contentEl.appendChild(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Unit, subject or semester' }));
    inp.style.width = '100%';
    const list = m.contentEl.appendChild(document.createElement('div'));
    list.className = 'lp-unit-list';
    const pick = async (f) => { m.close(); await this.moveNoteTo(file, f.path); };
    const draw = () => {
      const words = inp.value.toLowerCase().split(/\s+/).filter(Boolean);
      const shown = folders.filter((f) => words.every((w) => f.label.toLowerCase().includes(w)));
      list.replaceChildren(...shown.map((f) => { const d = document.createElement('div'); d.className = 'suggestion-item'; d.textContent = f.label; d.addEventListener('click', () => pick(f)); return d; }));
      return shown;
    };
    inp.addEventListener('input', draw);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const f = draw()[0]; if (f) pick(f); } });
    draw();
    m.open();
    window.setTimeout(() => inp.focus(), 30);
    return m;
  }
  askFolder(title, parent, then) {
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText(title);
    const inp = m.contentEl.createEl ? m.contentEl.createEl('input', { type: 'text', placeholder: 'Name' }) : m.contentEl.appendChild(Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Name' }));
    inp.style.width = '100%';
    inp.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') return;
      const name = inp.value.trim().replace(/[\\/:*?"<>|#^[\]]/g, '');
      if (!name) return;
      await this.app.vault.createFolder((parent ? parent + '/' : '') + name).catch(() => {});
      m.close();
      then();
    });
    m.open();
    window.setTimeout(() => inp.focus(), 30);
  }
  // Everything in the subjects folder, in Obsidian's own file-list markup, so the theme draws it as it
  // draws the files (AnuPpuccin's rainbow folders: a coloured section for each subject). Click: open
  // (Ctrl: in a new tab); drag into a pane; Ctrl-hover: preview; right-click: Obsidian's own menu, and
  // New note / New folder on a folder. A folder opens and closes. Never an empty pane: an error is said.
  drawSubjects(el, view = {}) {
    try { this.drawSubjectsList(el, view); } catch (e) {
      console.error('Lined Paper Pages: subjects', e);
      el.replaceChildren();
      const d = el.appendChild(document.createElement('div'));
      d.className = 'pane-empty';
      d.textContent = 'Subjects could not be shown: ' + (e && e.message ? e.message : e);
    }
  }
  drawSubjectsList(el, view) {
    const app = this.app, v = app.vault;
    const mk = (parent, cls, text) => { const e = document.createElement('div'); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const icon = (e, name) => { try { if (OB.setIcon) OB.setIcon(e, name); } catch (err) { /* */ } return e; };
    const closed = this._sjClosed || (this._sjClosed = new Set());
    const entries = this.vaultEntries(), root = this.subjectsRoot(entries);
    const hidden = new Set(this.settings._hidden || []), only = this.settings._only || {};
    const showHidden = !!this._sjShowHidden;
    const parentOf = (p) => p.replace(/\/[^/]*$/, '');
    const tree = this.subjectsTree(entries, root, { list: true, showHidden });
    const redraw = () => this.drawSubjects(el, view);
    const save = () => { this.saveData(this.settings).catch(() => {}); redraw(); this.scheduleSubjects(); };
    const active = app.workspace.getActiveFile && app.workspace.getActiveFile();
    const old = el.querySelector('.nav-files-container');
    const scroll = old ? old.scrollTop : 0;
    el.replaceChildren();
    el.classList.add('lp-subjects');
    // the buttons at the top, as on the file list
    const buttons = mk(mk(el, 'nav-header'), 'nav-buttons-container');
    const button = (ic, label, f) => { const b = icon(mk(buttons, 'clickable-icon nav-action-button'), ic); b.setAttribute('aria-label', label); b.addEventListener('click', f); };
    const into = root || (tree.children.length ? '' : 'Subjects');
    button('folder-plus', 'New subject', () => this.askFolder('New subject', into, redraw));
    button('layout-dashboard', 'Subjects canvas (a page for each subject)', () => this.openSubjectsCanvas());
    const all = [];
    (function walk(n) { for (const c of n.children) if (c.folder) { all.push(c.path); walk(c); } })(tree);
    const open = all.some((p) => !closed.has(p));
    button(open ? 'chevrons-down-up' : 'chevrons-up-down', open ? 'Collapse all' : 'Expand all', () => { if (open) all.forEach((p) => closed.add(p)); else closed.clear(); redraw(); });
    if (hidden.size) button(showHidden ? 'eye-off' : 'eye', showHidden ? 'Leave out what is hidden' : `Show hidden (${hidden.size})`, () => { this._sjShowHidden = !showHidden; redraw(); });
    const box = mk(el, 'nav-files-container node-insert-event');
    if (!tree.children.length) {
      mk(box, 'pane-empty', `No subjects yet: New subject (above) makes a folder in "${into}" for one (${FIRST_SUBJECTS} …), and a folder in it for each topic.`);
      return;
    }
    // (Obsidian's markup: a spacer first in each list, then the items; the theme counts on it)
    const spacer = (p) => { mk(p).style.cssText = 'width: 1px; height: 0.1px; margin-bottom: 0px;'; };
    const menu = (e, node) => {
      const f = v.getAbstractFileByPath(node.path);
      if (!OB.Menu || !f) return;
      e.preventDefault();
      const m = new OB.Menu();
      if (node.folder) {
        m.addItem((i) => i.setTitle('New note').setIcon('file-plus').onClick(() => this.newNoteIn(node.path)));
        m.addItem((i) => i.setTitle('New folder').setIcon('folder-plus').onClick(() => this.askFolder('New folder in ' + node.name, node.path, redraw)));
        m.addItem((i) => i.setTitle('Title').setIcon('heading').onClick(() => this.askTitle(node, redraw)));
        m.addItem((i) => i.setTitle('Arrow colour').setIcon('palette').onClick(() => this.askArrowColour(node, redraw)));
        const up = parentOf(node.path), upName = up.replace(/^.*\//, '');
        // (only this folder in the one it is in: English lists Sem 1's units, not Sem 1 and Sem 2)
        if (node.depth > 0 && node.shownIn === up && only[up] !== node.path) m.addItem((i) => i.setTitle(`Show only ${node.name} in ${upName}`).setIcon('focus').onClick(() => { only[up] = node.path; this.settings._only = only; save(); }));
        if (only[node.path]) m.addItem((i) => i.setTitle(`Show all of ${node.name}`).setIcon('list').onClick(() => { delete only[node.path]; save(); }));
        if (node.shownIn !== up && only[node.shownIn]) m.addItem((i) => i.setTitle(`Show all of ${node.shownIn.replace(/^.*\//, '')}`).setIcon('list').onClick(() => { delete only[node.shownIn]; save(); }));
      }
      // (hidden: not listed here; the eye at the top shows it again)
      if (hidden.has(node.path)) m.addItem((i) => i.setTitle('Show here again').setIcon('eye').onClick(() => { this.settings._hidden = [...hidden].filter((p) => p !== node.path); save(); }));
      else m.addItem((i) => i.setTitle('Hide from Subjects').setIcon('eye-off').onClick(() => { this.settings._hidden = [...hidden, node.path]; save(); }));
      m.addSeparator();
      app.workspace.trigger('file-menu', m, f, 'file-explorer');
      m.showAtMouseEvent(e);
    };
    const draw = (parent, node) => {
      spacer(parent);
      for (const c of node.children) {
        // (a folder with nothing in it stays closed: no empty list under an open arrow)
        const empty = c.folder && !c.children.length;
        const shut = c.folder && (empty || closed.has(c.path));
        const item = mk(parent, 'tree-item ' + (c.folder ? 'nav-folder' : 'nav-file') + (shut ? ' is-collapsed' : '') + (hidden.has(c.path) ? ' lp-hidden' : ''));
        const self = mk(item, 'tree-item-self is-clickable ' + (c.folder ? 'nav-folder-title mod-collapsible' : 'nav-file-title tappable' + (active && active.path === c.path ? ' is-active' : '')));
        self.dataset.path = c.path;
        self.draggable = true;
        if (c.folder) {
          const arrow = icon(mk(self, 'tree-item-icon collapse-icon nav-folder-collapse-indicator' + (shut ? ' is-collapsed' : '')), 'right-triangle');
          // (the colour chosen for this folder's arrow: Arrow colour on its menu)
          const col = (this.settings._arrowColours || {})[c.path];
          if (col) { arrow.classList.add('lp-arrow'); arrow.dataset.own = '1'; arrow.style.setProperty('--lp-arrow', col); }
        }
        mk(self, 'tree-item-inner ' + (c.folder ? 'nav-folder-title-content' : 'nav-file-title-content'), c.name);
        if (c.ext && c.ext !== 'md') mk(self, 'nav-file-tag', c.ext);
        self.addEventListener('contextmenu', (e) => menu(e, c));
        self.addEventListener('dragstart', (e) => {
          const f = v.getAbstractFileByPath(c.path), dm = app.dragManager;
          if (f && dm) dm.onDragStart(e, c.folder ? dm.dragFolder(e, f) : dm.dragFile(e, f));
        });
        if (c.folder) {
          if (!empty) self.addEventListener('click', () => { if (shut) closed.delete(c.path); else closed.add(c.path); redraw(); });
          if (!shut) draw(mk(item, 'tree-item-children nav-folder-children'), c);
        } else {
          self.addEventListener('click', (e) => { const f = v.getAbstractFileByPath(c.path); if (f) app.workspace.getLeaf(e.ctrlKey || e.metaKey ? 'tab' : false).openFile(f); });
          self.addEventListener('mouseover', (e) => app.workspace.trigger('hover-link', { event: e, source: 'file-explorer', hoverParent: view, targetEl: self, linktext: c.path }));
        }
      }
    };
    draw(mk(box), tree);
    this.shadeChildren(box);
    box.scrollTop = scroll;
  }
  // A folder's folders in its colour, a little darker at each level down: the theme's colour for it
  // (AnuPpuccin's rainbow folders: its --rainbow-folder-color) and the colour of its arrow. A colour
  // chosen for a folder inside starts again from that one.
  shadeChildren(box) {
    // (no fading from the theme's own colour to the shade: shown in it at once)
    box.classList.add('lp-shading');
    window.setTimeout(() => box.classList.remove('lp-shading'), 600);
    const rgb = (css) => { const m = /(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/.exec(css || ''); return m ? [+m[1], +m[2], +m[3]] : null; };
    const darker = (c, d) => c.map((x) => Math.round(x * Math.pow(0.86, d)));
    // (rain: the theme's colour, rd its level; arrow: the arrow's colour, ad its level)
    const walk = (folder, rain, rd, arrow, ad) => {
      for (const child of folder.querySelectorAll(':scope > .nav-folder-children > .nav-folder')) {
        const a = child.querySelector(':scope > .nav-folder-title > .nav-folder-collapse-indicator');
        if (rain) child.style.setProperty('--rainbow-folder-color', darker(rain, rd).join(', '));
        let ar = arrow, an = ad + 1;
        if (a && a.dataset.own) { ar = rgb(getComputedStyle(a).color); an = 1; }
        else if (a && arrow) { a.classList.add('lp-arrow'); a.style.setProperty('--lp-arrow', `rgb(${darker(arrow, ad).join(', ')})`); }
        walk(child, rain, rd + 1, ar, an);
      }
    };
    for (const top of box.querySelectorAll(':scope > div > .nav-folder')) {
      const a = top.querySelector(':scope > .nav-folder-title > .nav-folder-collapse-indicator');
      const rain = rgb(getComputedStyle(top).getPropertyValue('--rainbow-folder-color'));
      const arrow = a && a.dataset.own ? rgb(getComputedStyle(a).color) : null;
      walk(top, rain, 1, arrow, 1);
    }
  }
  // The example note an earlier version's study vault made (Subjects/Example): taken away, to the
  // trash, if it is still as it was made (a note you changed is yours, and stays).
  async removeExample() {
    const v = this.app.vault;
    const f = v.getAbstractFileByPath(EXAMPLE_PATH);
    if (!f || f.children) return false;
    const text = await v.read(f);
    if (text.replace(/\s+$/, '') !== EXAMPLE_NOTE.replace(/\s+$/, '')) return false;
    const trash = (x) => (v.trash ? v.trash(x, true) : v.delete(x));
    await trash(f);
    const dir = v.getAbstractFileByPath(EXAMPLE_PATH.replace(/\/[^/]*$/, ''));
    if (dir && dir.children && !dir.children.length) await trash(dir);
    return true;
  }

  async showCardPanel() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType('lp-cue-cards')[0];
    if (!leaf) { leaf = ws.getRightLeaf(false); await leaf.setViewState({ type: 'lp-cue-cards', active: true }); }
    ws.revealLeaf(leaf);
    this.refreshCardPanel();
  }
  async refreshCardPanel(follow = false) {
    const ws = this.app.workspace;
    if (!ws.getLeavesOfType) return;
    const leaves = ws.getLeavesOfType('lp-cue-cards');
    if (!leaves.length) return;
    const file = this.cardSource;
    let text = '', cursor = -1;
    if (file) {
      const md = ws.getLeavesOfType('markdown').map((l) => l.view).find((v) => v.file === file && v.editor);
      text = md ? md.editor.getValue() : await this.app.vault.cachedRead(file);
      if (md && md.editor.getCursor) cursor = md.editor.getCursor().line;
    }
    const blk = /```cuecards[^\n]*\n([\s\S]*?)\n```/.exec(text);
    const { opts, cards } = blk ? parseCueBlock(blk[1]) : { opts: {}, cards: cornellCards(text, { lines: true }) };
    if (!blk && file && this.settings['cards-defs'] !== false) cards.push(...await this.formatCardsFor(text, file.path));
    // (while you write in a cue or its notes: that card)
    if (follow && cursor >= 0 && !blk) {
      let k = -1;
      cards.forEach((c, i) => { if (c.line <= cursor) k = i; });
      if (k >= 0) this._panelAt = k;
    }
    if (file !== this._panelFile) { this._panelFile = file; if (!follow) this._panelAt = 0; }
    const els = await Promise.all(cards.map(async (c) => ({ q: await this.renderCardText(c.q, file ? file.path : ''), a: await this.renderCardText(c.a, file ? file.path : ''), h: c.h })));
    for (const leaf of leaves) {
      const host = leaf.view.contentEl;
      host.replaceChildren();
      host.classList.add('lp-card-panel');
      if (!cards.length) continue;            // (no cue cards: nothing)
      const wrap = buildCardWrap(els, {
        size: opts.size || this.settings['cards-size'], back: opts.back || this.settings['cards-back'], title: opts.title || '', text: opts.text,
        flip: true, at: this._panelAt || 0, onShow: (k) => { this._panelAt = k; },
      }, blk && file ? (at) => this.editCueCards(file, at) : null);
      host.appendChild(wrap);
      // (Study: the cards due today)
      const due = this.dueCount(cards);
      const bar = wrap.querySelector('.lp-cards-controls');
      if (bar && file) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'lp-cards-btn lp-cards-study' + (due ? ' mod-cta' : '');
        b.textContent = due ? `Study (${due} due)` : 'Study';
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.reviewCards('note', file); });
        bar.appendChild(b);
      }
      window.setTimeout(() => fitCards(host), 30);
    }
  }

  // ---------- a study vault: folders, a home page, a template, an example (Paper: set up a study vault) ----------
  // Only what is not there yet is made; nothing of yours is changed.
  setupVault() {
    if (!Modal) return;
    const app = this.app;
    const m = new Modal(app);
    m.titleEl.setText('Set up a study vault');
    m.modalEl.addClass('lp-setup-modal');
    const root = m.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    mk(root, 'p', '', 'Made only where they are not there yet (nothing of yours is changed or moved):');
    const ul = mk(root, 'ul', 'lp-setup-list');
    for (const [what, why] of STUDY_VAULT.folders) { const li = mk(ul, 'li'); mk(li, 'b', '', what + '/'); li.appendChild(document.createTextNode(' ' + why)); }
    for (const [what, why] of [['Home', 'your start page: the way to take a lesson\'s notes, revise, and the hotkeys'], ['Templates/Cornell note', 'a new Cornell note (Templates → Insert template)']]) { const li = mk(ul, 'li'); mk(li, 'b', '', what); li.appendChild(document.createTextNode(' ' + why)); }
    // (the subjects to start with: a folder each in Subjects)
    mk(root, 'p', '', 'Your subjects, a folder each in Subjects (more any time: Paper: subjects → New subject):');
    const subj = mk(root, 'input', 'lp-setup-subjects'); subj.type = 'text'; subj.value = FIRST_SUBJECTS; subj.style.width = '100%';
    const optL = mk(root, 'label', 'lp-setup-opt');
    const opt = mk(optL, 'input'); opt.type = 'checkbox'; opt.checked = true;
    optL.appendChild(document.createTextNode(' Also set Obsidian\'s Templates folder (Templates) and where pasted pictures go (Attachments)'));
    const foot = mk(root, 'div', 'lp-setup-foot');
    const go = mk(foot, 'button', 'mod-cta', 'Set up');
    go.addEventListener('click', async () => { go.disabled = true; const made = await this.makeStudyVault(opt.checked, subj.value.split(',').map((x) => x.trim()).filter(Boolean)); m.close(); new Notice(`Lined Paper Pages: study vault ready (${made} made). Home is open.`); });
    m.open();
  }
  async makeStudyVault(settings = true, subjects = FIRST_SUBJECTS.split(', ')) {
    const app = this.app, v = app.vault;
    let made = 0;
    for (const [f] of STUDY_VAULT.folders) if (!v.getAbstractFileByPath(f)) { await v.createFolder(f).catch(() => {}); made++; }
    for (const name of subjects) { const f = 'Subjects/' + name; if (!v.getAbstractFileByPath(f)) { await v.createFolder(f).catch(() => {}); made++; } }
    for (const [path, text] of STUDY_VAULT.files()) {
      if (v.getAbstractFileByPath(path)) continue;
      const dir = path.replace(/\/[^/]*$/, '');
      if (dir !== path && !v.getAbstractFileByPath(dir)) await v.createFolder(dir).catch(() => {});
      await v.create(path, text);
      made++;
    }
    if (settings) {
      try { if (v.getConfig && v.setConfig && (!v.getConfig('attachmentFolderPath') || v.getConfig('attachmentFolderPath') === '/')) v.setConfig('attachmentFolderPath', 'Attachments'); } catch (e) { /* */ }
      try {
        const t = app.internalPlugins && app.internalPlugins.getPluginById && app.internalPlugins.getPluginById('templates');
        if (t && t.instance && t.instance.options && !t.instance.options.folder) { t.instance.options.folder = 'Templates'; if (t.instance.saveData) t.instance.saveData(t.instance.options); }
        if (t && !t.enabled && app.internalPlugins.enablePluginAndSave) await app.internalPlugins.enablePluginAndSave('templates');
      } catch (e) { /* (Obsidian's own settings: set them by hand, Home says how) */ }
    }
    const home = v.getAbstractFileByPath('Home.md');
    if (home && app.workspace.getLeaf) await app.workspace.getLeaf(false).openFile(home);
    try { await this.showCardPanel(); } catch (e) { /* */ }
    return made;
  }

  // ---------- page dates kept with their titles ----------
  // A note's page-dates, a little after it changes: each later page's title with its date; a title
  // taken out, its date with it; a title renamed, its date kept (the list of older versions turned
  // into this). Only when something differs: nothing is written otherwise.
  schedulePageDates(file) {
    if (!file || !file.path) return;
    const t = this._pdT || (this._pdT = {});
    window.clearTimeout(t[file.path]);
    t[file.path] = window.setTimeout(() => { delete t[file.path]; this.syncPageDates(file).catch(() => {}); }, 1500);
  }
  async syncPageDates(file) {
    const app = this.app;
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache && cache.frontmatter;
    if (!fm || fm['page-dates'] === undefined || !app.fileManager || !app.fileManager.processFrontMatter) return false;
    const titles = (cache.headings || []).filter((h) => h.level === 1).map((h) => h.heading);
    const want = pageDatesList(pageDatesMap(titles, fm['page-dates']));
    if (JSON.stringify(want) === JSON.stringify(fm['page-dates']) || (!want && (fm['page-dates'] === null || fm['page-dates'] === ''))) return false;
    await app.fileManager.processFrontMatter(file, (f) => { if (want) f['page-dates'] = want; else delete f['page-dates']; });
    return true;
  }

  // ---------- hotkeys: as set (Settings → Hotkeys can change them), shown everywhere ----------
  // a command's hotkey as it reads here (yours, if you changed it; else the plugin's), or ''
  hotkeyLabel(id) {
    const full = ((this.manifest && this.manifest.id) || 'lined-paper-pages') + ':' + id;
    let keys = null;
    try {
      const hm = this.app && this.app.hotkeyManager;
      if (hm) keys = (hm.getHotkeys && hm.getHotkeys(full)) || (hm.getDefaultHotkeys && hm.getDefaultHotkeys(full));
    } catch (e) { keys = null; }
    if (!keys) keys = HOTKEYS[id] || [];
    return keys.length ? hotkeyText(keys[0]) : '';
  }
  // Paper: hotkeys: every command, by family, with its keys
  showHotkeys() {
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText('Lined Paper Pages: hotkeys');
    m.modalEl.addClass('lp-hotkeys-modal');
    const root = m.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    mk(root, 'p', 'lp-hk-intro', 'One family of keys for each kind of command. Change any of them in Settings → Hotkeys (search "Lined Paper").');
    const cmds = this._commands || [];
    for (const fam of HOTKEY_FAMILIES) {
      const rows = cmds.filter((c) => c.name.startsWith(fam.prefix)).map((c) => ({ c, key: this.hotkeyLabel(c.id) }));
      if (!rows.length) continue;
      const sec = mk(root, 'div', 'lp-hk-family');
      const head = mk(sec, 'div', 'lp-hk-head');
      mk(head, 'b', '', fam.name);
      mk(head, 'span', 'lp-hk-mods', hotkeyText({ modifiers: fam.mods.split('+'), key: '…' }));
      mk(head, 'span', 'lp-hk-what', fam.what);
      const table = mk(sec, 'div', 'lp-hk-rows');
      rows.sort((a, b) => (!a.key - !b.key) || a.key.localeCompare(b.key));
      for (const { c, key } of rows) {
        const r = mk(table, 'div', 'lp-hk-row' + (key ? '' : ' lp-hk-none'));
        mk(r, 'kbd', '', key || '—');
        mk(r, 'span', '', c.name.slice(fam.prefix.length));
      }
    }
    m.open();
  }

  // ---------- maths and science: the symbol picker ----------
  // A search box and the symbols by group. Outside $…$ a symbol is typed as it is (π, ≤, →); inside,
  // as LaTeX (\pi, \leq, \rightarrow). A template (fraction, power …) is maths: put in $…$ if needed,
  // the selection (or the cursor) in its place.
  symbolPicker(editor) {
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText('Maths and science');
    m.modalEl.addClass('lp-symbols-modal');
    const root = m.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const from = editor.getCursor('from');
    const math = inMath(editor.getLine(from.line), from.ch);
    const search = mk(root, 'input', 'lp-sym-search');
    search.type = 'search';
    search.placeholder = math ? 'Find a symbol (inside $…$: written as LaTeX)' : 'Find a symbol: pi, less, arrow, delta, degrees, fraction …';
    const body = mk(root, 'div', 'lp-sym-body');
    const insertText = (text) => {
      const sel = editor.getSelection();
      const at = editor.getCursor('from');
      const bar = text.indexOf('|');
      const out = bar >= 0 ? text.slice(0, bar) + sel + text.slice(bar + 1) : text;
      editor.replaceSelection(out);
      if (bar >= 0 && !sel) editor.setCursor({ line: at.line, ch: at.ch + bar });
      m.close();
      if (editor.focus) editor.focus();
    };
    const pick = (item) => {
      if (item.template) insertText(math ? item.tex : '$' + item.tex + '$');
      else insertText(math ? item.tex + (/[a-z]$/i.test(item.tex) ? ' ' : '') : item.sym);
    };
    const items = MATH_TEMPLATES.map(([name, tex, words]) => ({ group: 'Templates (maths)', sym: name, tex, words: name + ' ' + words, template: true }))
      .concat(SYMBOLS.map(([group, sym, tex, words]) => ({ group, sym, tex, words })));
    let shown = [];
    const draw = () => {
      body.replaceChildren();
      const q = search.value.trim().toLowerCase();
      shown = items.filter((it) => !q || (it.words + ' ' + it.sym + ' ' + it.tex).toLowerCase().includes(q));
      for (const group of [...new Set(shown.map((it) => it.group))]) {
        mk(body, 'div', 'lp-sym-group', group);
        const grid = mk(body, 'div', 'lp-sym-grid' + (group.startsWith('Templates') ? ' lp-sym-wide' : ''));
        for (const it of shown.filter((x) => x.group === group)) {
          const b = mk(grid, 'button', 'lp-sym', it.sym);
          b.type = 'button';
          b.title = `${it.words} · ${it.tex.replace(/\|/g, '…')}`;
          b.addEventListener('click', (e) => { e.preventDefault(); pick(it); });
        }
      }
      if (!shown.length) mk(body, 'div', 'lp-sym-none', 'Nothing found. Inside $…$ you can type any LaTeX.');
    };
    search.addEventListener('input', draw);
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter' && shown[0]) { e.preventDefault(); pick(shown[0]); } });
    const foot = mk(root, 'div', 'lp-sym-foot');
    const tip = (label, title, f) => { const b = mk(foot, 'button', '', label); b.type = 'button'; b.title = title; b.addEventListener('click', (e) => { e.preventDefault(); f(); }); };
    tip('$ maths $', 'Maths in the line (Alt+=)', () => insertText(editor.getSelection() ? '$' + editor.getSelection() + '$' : '$|$'));
    tip('H₂O', 'The selection as a chemical formula', () => { const s2 = editor.getSelection(); if (s2) insertText(chemFormula(s2)); });
    tip('x²', 'The selection raised', () => { const s2 = editor.getSelection(); insertText(math ? '^{' + s2 + '}' : s2 ? scriptText(s2, true) : '²'); });
    tip('x₂', 'The selection lowered', () => { const s2 = editor.getSelection(); insertText(math ? '_{' + s2 + '}' : s2 ? scriptText(s2, false) : '₂'); });
    draw();
    m.open();
    window.setTimeout(() => search.focus(), 30);
    this._symbols = { modal: m, search, pick, items };
  }

  // ---------- revision: the cards of a note, a folder or every note, reviewed (spaced repetition) ----------
  // the cards of one file: its cue card block; its question cues (and the definitions and quotes it
  // uses); or, a definition's or quote's page, its own card
  async cardsOfFile(f) {
    const app = this.app;
    const md = await app.vault.cachedRead(f);
    const blk = /```cuecards[^\n]*\n([\s\S]*?)\n```/.exec(md);
    if (blk) return parseCueBlock(blk[1]).cards.map((c) => ({ ...c, src: f.path }));
    const fm = (app.metadataCache.getFileCache(f) || {}).frontmatter;
    if (fm && (fm.format === 'def' || fm.format === 'quote')) {
      const c = formatCard(md, fm.format, { name: f.basename, front: this.settings['cards-quote-front'] });
      return c ? [{ ...c, src: f.path }] : [];
    }
    const cards = cornellCards(md).map((c) => ({ ...c, h: c.h || f.basename }));
    if (cards.length && this.settings['cards-defs'] !== false) cards.push(...await this.formatCardsFor(md, f.path));
    return cards.map((c) => ({ ...c, src: c.src || f.path }));
  }
  // the md files of a folder (and the folders in it)
  folderFiles(folder) {
    const pre = folder ? folder.replace(/\/+$/, '') + '/' : '';
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(pre));
  }
  // the cards of a note, its folder, or every note: each card once (by its question)
  async cardsIn(scope, file) {
    let files;
    if (scope === 'note') files = file ? [file] : [];
    else if (scope === 'folder') files = this.folderFiles(file && file.parent ? file.parent.path : '');
    else files = this.app.vault.getMarkdownFiles();
    const out = [], seen = new Set();
    for (const f of files) {
      let cards = [];
      try { cards = await this.cardsOfFile(f); } catch (e) { cards = []; }
      for (const c of cards) { const id = cardId(c); if (!seen.has(id) && plainText(c.q)) { seen.add(id); out.push(c); } }
    }
    return out;
  }
  dueCount(cards) {
    const srs = this.settings._srs || {}, today = dayString(new Date());
    return cards.filter((c) => cardDue(srs[cardId(c)], today)).length;
  }
  async reviewCards(scope = 'note', fileIn = null) {
    const app = this.app;
    if (!Modal) { new Notice('Lined Paper Pages: this needs a newer Obsidian'); return; }
    const file = fileIn || this.cardSource || (app.workspace.getActiveFile && app.workspace.getActiveFile());
    const srs = this.settings._srs || (this.settings._srs = {});
    const today = dayString(new Date());
    const modal = new Modal(app);
    modal.modalEl.addClass('lp-review-modal');
    modal.titleEl.setText('Review cue cards');
    const root = modal.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const opts = mk(root, 'div', 'lp-rv-options');
    const sel = mk(opts, 'select', 'lp-rv-scope');
    for (const [k, l] of [['note', 'This note'], ['folder', 'This folder'], ['all', 'All notes']]) { const o = mk(sel, 'option', '', l); o.value = k; }
    sel.value = scope;
    const check = (label, on, title) => { const l = mk(opts, 'label', 'lp-rv-check'); const c = mk(l, 'input'); c.type = 'checkbox'; c.checked = on; l.appendChild(document.createTextNode(' ' + label)); if (title) l.title = title; return c; };
    const fDue = check('Only the ones due', true, 'Cards come back after 1, 2, 4, 8 … days when you know them; the same day when you don\'t');
    const fMix = check('Shuffle', true);
    const fGaps = check('Quotes: fill the gaps', false, 'A quote\'s card shows the quote with words left out, to say in full');
    const info = mk(root, 'div', 'lp-rv-info');
    const stage = mk(root, 'div', 'lp-rv-stage');
    const controls = mk(root, 'div', 'lp-rv-controls');
    let queue = [], i = 0, known = 0, missed = 0, total = 0, revealed = false, card = null;
    const button = (label, title, f, cls) => { const b = mk(controls, 'button', cls || '', label); b.type = 'button'; b.title = title; b.addEventListener('click', (e) => { e.preventDefault(); f(); }); return b; };
    const progress = () => { info.textContent = queue.length ? `Card ${Math.min(i + 1, queue.length)} of ${queue.length} · knew ${known}, again ${missed}` : ''; };
    const show = async () => {
      controls.replaceChildren();
      progress();
      if (i >= queue.length) {
        stage.replaceChildren();
        const end = mk(stage, 'div', 'lp-rv-done');
        end.textContent = total ? `Done: you knew ${known} of ${known + missed}.` : (fDue.checked ? 'Nothing due here today. (Untick "Only the ones due" to go through them all.)' : 'No cue cards here yet: a cue that ends with ? is a card.');
        if (total) {
          const next = Object.values(srs).map((r) => r.due).filter((d) => d > today).sort()[0];
          if (next) mk(end, 'div', 'lp-rv-next', `Next cards due: ${next}.`);
        }
        button('Close', '', () => modal.close(), 'mod-cta');
        return;
      }
      card = queue[i];
      revealed = false;
      let q = card.q;
      if (fGaps.checked && card.h === 'Quotes' && this.settings['cards-quote-front'] !== 'quote') q = card.q + '\n\n' + gapQuote(card.a);
      const els = [{ q: await this.renderCardText(q, card.src), a: await this.renderCardText(card.a, card.src), h: card.h }];
      const wrap = buildCardWrap(els, { size: this.settings['cards-size'], back: 'mirror', title: card.src ? card.src.replace(/^.*\//, '').replace(/\.md$/, '') : '', view: 'deck' });
      for (const n of wrap.querySelectorAll('.lp-card-no')) n.textContent = n.textContent.replace(/^\d+/, String(i + 1));
      const deck = wrap.querySelector('.lp-deck-card');
      deck.addEventListener('click', () => { if (!revealed) reveal(); }, true);
      await fitOffscreen(wrap);
      stage.replaceChildren(wrap);
      window.setTimeout(() => fitCards(stage), 0);
      button('Show the answer', 'Space', reveal, 'mod-cta');
    };
    const reveal = () => {
      if (revealed || !card) return;
      revealed = true;
      const deck = stage.querySelector('.lp-deck-card');
      if (deck) deck.classList.add('lp-flip');
      fitCards(stage);
      controls.replaceChildren();
      button('✗ Didn\'t know', '1', () => answer(false), 'lp-rv-no');
      button('✓ Knew it', '2', () => answer(true), 'lp-rv-yes mod-cta');
    };
    const answer = (ok) => {
      if (!revealed || !card) return;
      const id = cardId(card);
      srs[id] = nextReview(srs[id], ok, today);
      if (ok) known++; else { missed++; queue.push(card); }   // (not known: once more at the end)
      this.saveData(this.settings).catch(() => {});
      i++;
      show();
      this.refreshCardPanel().catch(() => {});
    };
    const load = async () => {
      stage.replaceChildren(); controls.replaceChildren();
      info.textContent = 'Finding the cards …';
      const all = await this.cardsIn(sel.value, file);
      let list = fDue.checked ? all.filter((c) => cardDue(srs[cardId(c)], today)) : all.slice();
      if (fMix.checked) for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
      queue = list; i = 0; known = 0; missed = 0; total = list.length;
      show();
    };
    for (const c of [sel, fDue, fMix]) c.addEventListener('change', load);
    fGaps.addEventListener('change', () => { if (!revealed) show(); });
    modal.contentEl.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.key !== ' ') return;
      if ((e.key === ' ' || e.key === 'Enter') && !revealed && card) { e.preventDefault(); reveal(); }
      else if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); answer(false); }
      else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); answer(true); }
    });
    modal.contentEl.tabIndex = -1;
    modal.contentEl.style.outline = 'none';   // (it takes the keys: 1, 2, Space; no ring round it)
    this._review = { modal, load, reveal, answer, queue: () => queue };
    modal.open();
    window.setTimeout(() => modal.contentEl.focus(), 30);
    await load();
  }

  // ---------- writing helpers: a cue for what you selected; a summary from the cues ----------
  // A question drafted for the selected notes, put in the cue beside them: the notes from the
  // selection on go into a group of their own (cue + notes), under the question. In the first lines
  // of a group's notes: the question goes in that group's cue.
  cueFromSelection(editor) {
    // (nothing selected: the line the cursor is on; part of a line: the whole line)
    let from = editor.getCursor('from'), to = editor.getCursor('to');
    const lines = editor.getValue().split('\n');
    const said = (a, b) => lines.slice(a, b + 1).map((l) => l.replace(/^\s*(?:>\s?)*/, '')).join('\n');
    if (!said(from.line, to.line).trim() || /^\s*(?:>\s?)*\[!/.test(lines[from.line])) { new Notice('Lined Paper Pages: put the cursor on a line of your notes (or select some)'); return; }
    if (from.line === to.line && from.ch === to.ch) { from = { line: from.line, ch: 0 }; to = { line: to.line, ch: lines[to.line].length }; }
    const sel = said(from.line, to.line);
    const q = draftQuestion(sel);
    const isQ = (l) => /^\s*>/.test(l || '');
    let h = -1;
    for (let l = from.line; l >= 0 && isQ(lines[l]); l--) {
      if (/^\s*(?:>\s?)+\[!notes\]/i.test(lines[l])) { h = l; break; }
      if (/^\s*(?:>\s?)+\[!cue\]/i.test(lines[l])) break;
    }
    let g = to.line;
    while (g + 1 < lines.length && isQ(lines[g + 1])) g++;
    let qLine;
    if (h < 0) {
      // (not in a group's notes: a new group after the block the selection is in, its notes the selection)
      let end = to.line;
      while (end + 1 < lines.length && lines[end + 1].trim()) end++;
      const group = cueGroups([{ q, a: plainText(sel) }]);
      editor.replaceRange('\n\n' + group, { line: end, ch: lines[end].length });
      qLine = end + 3;
    } else {
      const pre = /^\s*((?:>\s?)+)/.exec(lines[h])[1].replace(/\s*$/, ' ');
      const start = from.line;
      const before = lines.slice(h + 1, start).filter((l) => l.replace(/^\s*(?:>\s?)*/, '').trim());
      if (!before.length) {
        // (the first lines of the notes: the question goes in this group's cue)
        let c = -1;
        for (let l = h - 1; l >= 0 && isQ(lines[l]); l--) if (/^\s*(?:>\s?)+\[!cue\]/i.test(lines[l])) { c = l; break; }
        if (c < 0) { new Notice('Lined Paper Pages: no cue beside these notes'); return; }
        let last = c, empty = true;
        for (let l = c + 1; l < h && new RegExp('^\\s*' + pre.trim().replace(/>/g, '>\\s?')).test(lines[l]) && !/\[!/.test(lines[l]); l++) {
          if (lines[l].replace(/^\s*(?:>\s?)*/, '').trim()) empty = false;
          last = l;
        }
        if (empty && last > c) { editor.replaceRange(pre + q, { line: c + 1, ch: 0 }, { line: c + 1, ch: lines[c + 1].length }); qLine = c + 1; }
        else { editor.replaceRange('\n' + pre + q, { line: last, ch: lines[last].length }); qLine = last + 1; }
      } else {
        // (later in the notes: a group of its own from the selection on, the question in its cue)
        const moved = lines.slice(start, g + 1);
        const group = ['', '', pre + '[!cue]', pre + q, '>', pre + '[!notes]', ...moved];
        editor.replaceRange(group.join('\n'), { line: start - 1, ch: lines[start - 1].length }, { line: g, ch: lines[g].length });
        // (the line before the new group ends the old one: no blank line inside the group)
        qLine = start + 2;
      }
    }
    // (the question selected, to change it)
    const text = editor.getLine(qLine) || '';
    const at = text.indexOf(q);
    if (at >= 0 && editor.setSelection) editor.setSelection({ line: qLine, ch: at }, { line: qLine, ch: at + q.length });
    // (with a Gemini key: a better question asked for meanwhile; put in only if the drafted one is
    // still there as it was, unchanged)
    if (String(this.settings['ai-key'] || '').trim()) this.betterQuestion(editor, qLine, q, sel).catch(() => {});
  }
  async betterQuestion(editor, line, drafted, notes) {
    const reply = await this.gemini('Write ONE short exam-style revision question (at most 14 words) whose answer is exactly these notes. British English, for a 14-year-old student. Reply with only the question, ending with a question mark.\n\nNotes:\n' + plainText(notes).slice(0, 1500));
    const q = String(reply || '').split('\n').map((l) => l.replace(/^\s*(?:Q\s*[:.)]|[-*]|\d+[.)])\s*/i, '').replace(/^["“]|["”]$/g, '').replace(/\*\*/g, '').trim()).find((l) => /\?$/.test(l) && l.length <= 160);
    if (!q || q === drafted) return;
    const now = editor.getLine(line) || '';
    const at = now.indexOf(drafted);
    if (at < 0) return;   // (changed meanwhile: left as you have it)
    editor.replaceRange(q, { line, ch: at }, { line, ch: at + drafted.length });
    if (editor.setSelection) editor.setSelection({ line, ch: at }, { line, ch: at + q.length });
  }
  // A summary from the note's cues and the words highlighted in their notes, to start from
  summaryFromCues(editor) {
    const groups = cornellCards(editor.getValue(), { all: true });
    if (!groups.length) { new Notice('Lined Paper Pages: no cues in this note yet'); return; }
    const hl = (t) => Array.from(String(t).matchAll(/==(?![=\s])([^\n]*?[^\s=])==|<mark\b[^>]*>([\s\S]*?)<\/mark>/gi), (m) => plainText(m[1] || m[2])).filter(Boolean);
    const lines = groups.map((g) => { const h = hl(g.a); return `- **${plainText(g.q)}**${h.length ? ': ' + h.join('; ') : ''}`; });
    insertBlock(editor, '>> [!summary] Summary\n' + lines.map((l) => '>> ' + l).join('\n') + '\n>> In my own words: |\n');
  }

  // ---------- diagrams from a list, and asking an AI ----------
  // the markdown of a diagram or table
  diagramMarkdown(ans) { return ans.lang ? '```' + ans.lang + '\n' + ans.text + '\n```' : ans.text; }
  // written after the selection (inside the callout it is in, if it is in one)
  insertAfterSelection(editor, md) {
    const to = editor.getCursor('to');
    const line = editor.getLine(to.line);
    const pre = (/^\s*((?:>\s?)*)/.exec(line) || ['', ''])[1];
    const blank = pre.replace(/\s+$/, '');
    const text = '\n' + blank + '\n' + blockLines(md, pre ? pre.replace(/\s*$/, ' ') : '') + '\n';
    editor.replaceRange(text.replace(/\n$/, ''), { line: to.line, ch: line.length });
  }
  // a diagram on a page of its own (Settings → Embeds: Folder for diagrams); the embed to put in the note
  async diagramPage(title, md, sourcePath = '') {
    const app = this.app;
    const set = this.settings['diagram-folder'];
    const folder = String(set === undefined ? 'Diagrams' : set).trim().replace(/^\/+|\/+$/g, '');
    if (folder && !app.vault.getAbstractFileByPath(folder)) await app.vault.createFolder(folder).catch(() => {});
    const base = fileName((plainText(title) || 'A') + ' diagram').replace(/^A diagram$/, 'Diagram');
    let name = base, k = 2;
    while (app.vault.getAbstractFileByPath((folder ? folder + '/' : '') + name + '.md')) name = `${base} ${k++}`;
    const f = await app.vault.create((folder ? folder + '/' : '') + name + '.md', diagramPageText(md));
    // (by its name, or by its path when another note has the same name)
    const same = app.vault.getMarkdownFiles ? app.vault.getMarkdownFiles().filter((x) => x.basename === f.basename).length : 1;
    const link = same > 1 ? f.path.replace(/\.md$/, '') : f.basename;
    return { file: f, embed: `![[${link}#^diagram]]` };
  }
  // a diagram put in the note: on its own page, embedded after the selection
  async insertDiagramPage(editor, ans, title, file) {
    if (ans.lang !== 'mermaid') { this.insertAfterSelection(editor, this.diagramMarkdown(ans)); return; }
    try {
      const { embed } = await this.diagramPage(title || this.headingAbove(editor) || (file && file.basename) || 'Diagram', this.diagramMarkdown(ans), file ? file.path : '');
      this.insertAfterSelection(editor, embed);
    } catch (e) {
      new Notice('Lined Paper Pages: could not make the diagram\'s page (' + (e && e.message ? e.message : e) + '); put in the note instead');
      this.insertAfterSelection(editor, this.diagramMarkdown(ans));
    }
  }
  // Note: put this note's diagrams on pages of their own (each ```mermaid block: a page, embedded in its place)
  async diagramsToPages(editor, file) {
    const blocks = mermaidBlocks(editor.getValue());
    if (!blocks.length) { new Notice('Lined Paper Pages: no diagrams (```mermaid) in this note'); return; }
    for (const b of blocks.reverse()) {
      let title = '';
      for (let l = b.start; l >= 0 && !title; l--) { const h = /^\s*(?:>\s?)*#{1,6}\s+(.+)$/.exec(editor.getLine(l)); if (h) title = plainText(h[1]); }
      const { embed } = await this.diagramPage(title || (file && file.basename) || 'Diagram', '```mermaid\n' + b.code + '\n```', file ? file.path : '');
      editor.replaceRange(b.prefix + embed, { line: b.start, ch: 0 }, { line: b.end, ch: editor.getLine(b.end).length });
    }
    new Notice(`Lined Paper Pages: ${blocks.length} diagram${blocks.length === 1 ? '' : 's'} on pages of their own, embedded`);
  }
  // the nearest heading above the cursor, to name a diagram by
  headingAbove(editor) {
    for (let l = editor.getCursor('from').line; l >= 0; l--) { const m = /^\s*(?:>\s?)*#{1,6}\s+(.+)$/.exec(editor.getLine(l)); if (m) return plainText(m[1]); }
    return '';
  }
  // a Mermaid diagram checked by Obsidian's own Mermaid (null: fine; else what is wrong)
  async mermaidError(code) {
    try {
      const load = OB.loadMermaid;
      if (!load) return null;
      const mm = await load();
      if (!mm || !mm.parse) return null;
      await mm.parse(code);
      return null;
    } catch (e) { return (e && (e.message || e.str)) || String(e); }
  }
  // a preview of some markdown (a diagram drawn as it will be)
  async previewInto(el, md) {
    el.replaceChildren();
    try {
      if (MarkdownRenderer && MarkdownRenderer.render) await MarkdownRenderer.render(this.app, md, el, '', this);
      else el.textContent = md;
    } catch (e) { el.textContent = md; }
  }
  insertDiagram(editor) {
    const app = this.app;
    const sel = editor.getSelection();
    if (!outline(sel).length) { new Notice('Lined Paper Pages: select a list first (- points, indented for sub-points)'); return; }
    const m = new Modal(app);
    m.modalEl.addClass('lp-diagram-modal');
    m.titleEl.setText('Draw the list as a diagram');
    const root = m.contentEl;
    const row = root.appendChild(document.createElement('div'));
    row.className = 'lp-dg-row';
    const kind = document.createElement('select');
    for (const [k, l] of Object.entries(DIAGRAMS)) { const o = document.createElement('option'); o.value = k; o.textContent = l; kind.appendChild(o); }
    const title = document.createElement('input');
    title.type = 'text'; title.placeholder = 'Title (the middle of a mind map, the top of a tree)'; title.value = this.headingAbove(editor);
    row.append(kind, title);
    const look = document.createElement('div'); look.className = 'lp-dg-preview'; root.appendChild(look);
    let ans = null;
    const draw = async () => { ans = diagramFrom(sel, kind.value, title.value.trim()); await this.previewInto(look, ans ? this.diagramMarkdown(ans) : ''); };
    kind.addEventListener('change', draw); title.addEventListener('input', draw);
    const foot = document.createElement('div'); foot.className = 'lp-dg-foot'; root.appendChild(foot);
    const ok = document.createElement('button'); ok.textContent = 'Insert under the list'; ok.className = 'mod-cta';
    ok.addEventListener('click', async () => { if (ans) await this.insertDiagramPage(editor, ans, title.value.trim(), this.app.workspace.getActiveFile && this.app.workspace.getActiveFile()); m.close(); });
    foot.appendChild(ok);
    m.open();
    draw();
  }
  // Gemini (Google): the reply to a prompt. The model in the settings; if Google has retired it, the
  // newest Flash model this key can use.
  async gemini(prompt) {
    const key = String(this.settings['ai-key'] || '').trim();
    if (!key) throw new Error('no Gemini API key (Settings → Revision and AI)');
    if (!requestUrl) throw new Error('this needs a newer Obsidian');
    const base = 'https://generativelanguage.googleapis.com/v1beta/models';
    const json = (r) => { try { return r.json; } catch (e) { return null; } };
    const call = (model) => requestUrl({ url: `${base}/${encodeURIComponent(model)}:generateContent`, method: 'POST', contentType: 'application/json', headers: { 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3 } }), throw: false });
    // (no answer in a minute: given up, said why)
    const timed = (p) => Promise.race([p, new Promise((ok, no) => window.setTimeout(() => no(new Error('no answer in a minute: the network may be slow or blocking Google (Copy for NotebookLM works without it)')), 60000))]);
    const call0 = call;
    const callT = (model) => timed(call0(model)).catch((e) => { throw /Failed to fetch|net::|ENOTFOUND|ECONN|network/i.test(String(e && e.message)) ? new Error('Google could not be reached: this network may block it (Copy for NotebookLM works without it)') : e; });
    let r = await callT(this._aiModel || String(this.settings['ai-model'] || '').trim() || 'gemini-2.5-flash');
    if (r.status === 404) {
      const list = json(await requestUrl({ url: base + '?pageSize=200', headers: { 'x-goog-api-key': key }, throw: false })) || {};
      const names = (list.models || []).filter((x) => (x.supportedGenerationMethods || []).includes('generateContent')).map((x) => String(x.name).replace(/^models\//, ''));
      const pick = names.filter((n) => /flash/.test(n) && !/lite|image|tts|live|audio|thinking|exp|preview/.test(n)).sort().reverse()[0] || names.filter((n) => /flash/.test(n)).sort().reverse()[0] || names[0];
      if (pick) { this._aiModel = pick; r = await callT(pick); }
    }
    const body = json(r) || {};
    if (r.status >= 400) {
      const said = (body.error && body.error.message) || '';
      const why = r.status === 400 && /api key/i.test(said) ? 'the API key is not right (copy it again from Google AI Studio into Settings → Revision and AI)'
        : r.status === 403 ? 'this key may not use Gemini (make a new one in Google AI Studio)'
          : r.status === 429 ? 'the free limit for now is used up: try again in a minute'
            : r.status >= 500 ? 'Google\'s side had a problem: try again in a moment'
              : said || 'HTTP ' + r.status;
      throw new Error(why);
    }
    const parts = (((body.candidates || [])[0] || {}).content || {}).parts || [];
    const text = parts.map((p) => p.text || '').join('');
    if (!text) throw new Error('no answer came back' + (body.promptFeedback && body.promptFeedback.blockReason ? ' (' + body.promptFeedback.blockReason + ')' : ''));
    return text;
  }
  askAI(editor, file) {
    const app = this.app;
    if (!Modal) { new Notice('Lined Paper Pages: this needs a newer Obsidian'); return; }
    const sel = editor.getSelection();
    const note = editor.getValue().replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```cuecards[\s\S]*?```/g, '');
    const m = new Modal(app);
    m.modalEl.addClass('lp-ai-modal');
    m.titleEl.setText('Ask AI: a diagram, an answer or practice questions');
    const root = m.contentEl;
    const mk = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const kind = mk(root, 'select', 'lp-ai-kind');
    for (const [k, l] of Object.entries(AI_KINDS)) { const o = mk(kind, 'option', '', l); o.value = k; }
    const topic = mk(root, 'textarea', 'lp-ai-topic');
    topic.rows = 3;
    topic.value = plainText(sel) || '';
    topic.placeholder = 'What to draw or ask, e.g. "the views on when life begins" or "Why do Catholics oppose IVF?"';
    const ctxL = mk(root, 'label', 'lp-ai-check'); const ctx = mk(ctxL, 'input'); ctx.type = 'checkbox'; ctx.checked = true;
    ctxL.appendChild(document.createTextNode(` Send this note (${file ? file.basename : 'the note'}) with it, so the answer keeps to your notes`));
    const btns = mk(root, 'div', 'lp-ai-buttons');
    const hasKey = !!String(this.settings['ai-key'] || '').trim();
    const ask = mk(btns, 'button', hasKey ? 'mod-cta' : '', 'Ask Gemini');
    if (!hasKey) ask.title = 'Add a free Gemini API key in Settings → Revision and AI';
    const copyNb = mk(btns, 'button', hasKey ? '' : 'mod-cta', 'Copy for NotebookLM ↗');
    const copyGm = mk(btns, 'button', '', 'Copy for Gemini ↗');
    const status = mk(root, 'div', 'lp-ai-status');
    const paste = mk(root, 'textarea', 'lp-ai-paste');
    paste.rows = 5; paste.placeholder = 'Paste the answer here'; paste.style.display = 'none';
    const look = mk(root, 'div', 'lp-ai-preview');
    const foot = mk(root, 'div', 'lp-ai-foot');
    const insert = mk(foot, 'button', 'mod-cta', 'Insert'); insert.disabled = true;
    let ans = null;
    const prompt = () => aiPrompt(kind.value, topic.value, ctx.checked ? note : '');
    const blockFor = () => {
      if (!ans) return '';
      if (kind.value === 'questions') return cueGroups(ans.cards);
      if (kind.value === 'answer') return `> [!tip] ${plainText(topic.value).split('\n')[0] || 'Answer'}\n` + ans.text.split('\n').map((l) => '> ' + l).join('\n');
      return this.diagramMarkdown(ans);
    };
    const take = async (reply, retry) => {
      ans = aiAnswer(kind.value, reply);
      if (!ans) { status.textContent = 'That answer was not in the form asked for. Try again (or another kind).'; insert.disabled = true; look.replaceChildren(); return; }
      if (ans.lang === 'mermaid') {
        const err = await this.mermaidError(ans.text);
        if (err && retry) { status.textContent = 'The diagram had a mistake; asking Gemini to fix it …'; try { return take(await this.gemini(prompt() + '\n\nYour diagram had this error: ' + err + '\nReply with only the corrected code block.\n\n```mermaid\n' + ans.text + '\n```'), false); } catch (e) { /* (shown as it is) */ } }
        status.textContent = err ? 'Obsidian can\'t draw this diagram: ' + err : 'Here it is. Insert puts it under what you selected.';
      } else status.textContent = kind.value === 'questions' ? `${ans.cards.length} questions, as cues (they become cue cards).` : 'Here it is.';
      insert.disabled = false;
      await this.previewInto(look, blockFor());
    };
    ask.addEventListener('click', async () => {
      if (!hasKey) { new Notice('Lined Paper Pages: add a free Gemini API key in Settings → Revision and AI (or use Copy for NotebookLM)'); return; }
      ask.disabled = true; status.textContent = 'Asking Gemini …';
      try { await take(await this.gemini(prompt()), true); } catch (e) { status.textContent = 'Gemini did not answer: ' + (e && e.message ? e.message : e) + '. (Copy for NotebookLM works without a key.)'; }
      ask.disabled = false;
    });
    const copy = async (url, name) => {
      try { await navigator.clipboard.writeText(prompt()); } catch (e) { paste.value = prompt(); }
      paste.style.display = '';
      status.textContent = `Copied. Paste it into ${name} (in a notebook with your sources, for NotebookLM), then paste the answer below.`;
      try { window.open(url); } catch (e) { /* */ }
      paste.focus();
    };
    copyNb.addEventListener('click', () => copy('https://notebooklm.google.com/', 'NotebookLM'));
    copyGm.addEventListener('click', () => copy('https://gemini.google.com/app', 'Gemini'));
    paste.addEventListener('input', () => { if (paste.value.trim()) take(paste.value, false); });
    kind.addEventListener('change', () => { if (paste.value.trim()) take(paste.value, false); });
    insert.addEventListener('click', async () => {
      const md = blockFor();
      if (!md) return;
      if (kind.value === 'questions') {
        // (new cue groups after the group the cursor is in)
        let g = editor.getCursor('to').line;
        const n = editor.lineCount ? editor.lineCount() : editor.getValue().split('\n').length;
        while (g + 1 < n && /^\s*>/.test(editor.getLine(g + 1))) g++;
        editor.replaceRange('\n\n' + md, { line: g, ch: editor.getLine(g).length });
      } else if (ans && ans.lang === 'mermaid') await this.insertDiagramPage(editor, ans, plainText(topic.value).split('\n')[0].slice(0, 60), file);
      else this.insertAfterSelection(editor, md);
      m.close();
    });
    this._ai = { modal: m, take, kind, topic, paste, insert, status, look };
    m.open();
  }

  // ---------- a topic's index page, and the cue cards of a whole folder ----------
  async topicNotes(folder) {
    const app = this.app, notes = [], seenLinked = new Set();
    const said = (md, kind) => { const c = formatCard(md, kind, { front: 'source' }); const t = c ? plainText(c.a).replace(/\s+/g, ' ') : ''; return t.length > 140 ? t.slice(0, 137) + '…' : t; };
    for (const f of this.folderFiles(folder)) {
      const fm = (app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      if (fm.format === 'index') continue;
      const md = await app.vault.cachedRead(f);
      if (fm.format === 'def' || fm.format === 'quote') { seenLinked.add(f.path); notes.push({ kind: fm.format, file: f, said: said(md, fm.format) }); continue; }
      if (fm.format === 'cuecards' || /```cuecards/.test(md)) { notes.push({ kind: 'cards', file: f }); continue; }
      if (fm.format === 'diagram') { notes.push({ kind: 'diagram', file: f }); continue; }
      const cues = cornellCards(md).length;
      notes.push({ kind: 'note', file: f, cues, date: fm.date ? String(fm.date).slice(0, 10) : '' });
      // (the definitions and quotes it uses, wherever they are)
      for (const { link } of linkedPages(md)) {
        const d = app.metadataCache.getFirstLinkpathDest && app.metadataCache.getFirstLinkpathDest(link, f.path);
        if (!d || seenLinked.has(d.path)) continue;
        const dfm = (app.metadataCache.getFileCache(d) || {}).frontmatter || {};
        if (dfm.format !== 'def' && dfm.format !== 'quote') continue;
        seenLinked.add(d.path);
        notes.push({ kind: dfm.format, file: d, said: said(await app.vault.cachedRead(d), dfm.format) });
      }
    }
    return notes;
  }
  indexPath(folder) {
    const name = folder ? folder.replace(/^.*\//, '') : 'All notes';
    return (folder ? folder + '/' : '') + fileName(name + ' index') + '.md';
  }
  async writeTopicIndex(folder, open = false) {
    const app = this.app;
    const text = topicIndex(folder, await this.topicNotes(folder));
    const path = this.indexPath(folder);
    let f = app.vault.getAbstractFileByPath(path);
    if (f) { if ((await app.vault.read(f)) !== text) await app.vault.modify(f, text); } else f = await app.vault.create(path, text);
    if (open) await app.workspace.getLeaf('tab').openFile(f, { state: { mode: 'preview' } });
    return f;
  }
  async makeTopicIndex(file) {
    const folder = file && file.parent ? file.parent.path.replace(/^\/$/, '') : '';
    try { await this.writeTopicIndex(folder, true); new Notice('Lined Paper Pages: index made; it keeps itself up to date as you write'); } catch (e) { new Notice('Lined Paper Pages: could not make the index: ' + (e && e.message ? e.message : e)); }
  }
  // the index pages of the folders a changed note is in: made again a little later
  scheduleIndexes(file) {
    if (!file || !file.path || !/\.md$/.test(file.path)) return;
    const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    if (fm && fm.format === 'index') return;
    (this._indexTouched || (this._indexTouched = new Set())).add(file.path);
    window.clearTimeout(this._indexT);
    this._indexT = window.setTimeout(async () => {
      const touched = [...this._indexTouched]; this._indexTouched.clear();
      for (const f of this.app.vault.getMarkdownFiles()) {
        const ifm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter;
        if (!ifm || ifm.format !== 'index') continue;
        const folder = f.parent && f.parent.path !== '/' ? f.parent.path : '';
        if (f.path !== this.indexPath(folder)) continue;
        if (touched.some((p) => !folder || p.startsWith(folder + '/'))) await this.writeTopicIndex(folder).catch(() => {});
      }
    }, 4000);
  }
  async folderCueCards(file) {
    const folder = file && file.parent ? file.parent.path.replace(/^\/$/, '') : '';
    const name = folder ? folder.replace(/^.*\//, '') : 'All notes';
    const cards = [], seen = new Set();
    for (const f of this.folderFiles(folder)) {
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      if (fm.format) continue;   // (notes only: not the definitions, quotes, card pages or index)
      for (const c of await this.cardsOfFile(f)) { const id = cardId(c); if (!seen.has(id)) { seen.add(id); cards.push(c); } }
    }
    if (!cards.length) { new Notice('Lined Paper Pages: no cue in this folder ends with a question mark yet'); return; }
    await this.writeCardPage(name + ' cue cards', cueCardsNote(cards.map(({ q, a, h }) => ({ q, a, h })), name), cards.length);
  }

  // ---------- what's new, once after an update ----------
  // a short note: which version is running and what is new in it (What's new: the whole list).
  // Once, the first time after an update; each time Obsidian starts only if the setting says so.
  loadNotice() {
    const v = (this.manifest && this.manifest.version) || '';
    console.log(`[lined-paper-pages] ${v} loaded`);
    const updated = this.settings._seenVersion !== v;
    if (updated) { this.settings._seenVersion = v; this.saveData(this.settings).catch(() => {}); }
    if (!updated && this.settings['load-notice'] !== true) return;
    const items = WHATS_NEW[v];
    const frag = document.createDocumentFragment();
    const b = document.createElement('b');
    b.textContent = `Lined Paper Pages ${v}`;
    frag.append(b, updated ? (items ? ` (updated) · new: ${items.map(([t]) => t).join(', ')}. ` : ' (updated). ') : (items ? ` · new: ${items.map(([t]) => t).join(', ')}. ` : ' loaded. '));
    let n = null;
    if (items) {
      const btn = document.createElement('button');
      btn.textContent = 'What\'s new';
      btn.style.marginLeft = '6px';
      btn.addEventListener('click', (e) => { e.stopPropagation(); try { if (n) n.hide(); } catch (err) { /* */ } this.whatsNew(true); });
      frag.append(btn);
    }
    n = new Notice(frag, updated ? 12000 : 6000);
  }
  // Paper: what's new: the whole list of what is new in this version
  whatsNew(always = true) {
    if (!always) return;
    const v = (this.manifest && this.manifest.version) || '';
    const items = WHATS_NEW[v];
    if (!Modal) return;
    const m = new Modal(this.app);
    m.titleEl.setText(`What's new in Lined Paper Pages ${v}`);
    m.modalEl.addClass('lp-whatsnew');
    const ul = document.createElement('ul');
    for (const [title, text] of items || [['', 'See CHANGELOG.md.']]) { const li = document.createElement('li'); const bb = document.createElement('b'); bb.textContent = title; li.append(bb, title ? ' ' : '', text); ul.appendChild(li); }
    m.contentEl.appendChild(ul);
    m.open();
  }


  // Insert: definition / quote: a page of its own, made in its folder, and embedded where you write
  newFormatNote(kind, mode = 'embed') {
    const app = this.app, f = FORMATS[kind];
    const editor = app.workspace.activeEditor && app.workspace.activeEditor.editor;
    // (text selected: the word (a definition) or the quote, and where the page goes in)
    const from = editor && editor.getCursor('from'), to = editor && editor.getCursor('to');
    const picked = editor && editor.getSelection ? plainText(editor.getSelection()).replace(/\s+/g, ' ').trim() : '';
    const fields = kind === 'def'
      ? [{ key: 'name', name: 'Word or name', required: true, placeholder: 'In vitro fertilisation (IVF)' }, { key: 'aliases', name: 'Abbreviations or other names', placeholder: 'IVF, test-tube conception (optional)', desc: 'Separated by commas. Added as aliases, with the name in other capitals.' }, { key: 'text', name: 'Definition', long: true }]
      : [{ key: 'author', name: 'Author or source', required: true, desc: 'The quote\'s title.' }, { key: 'link', name: 'Link to the source', placeholder: 'https://… (optional)', desc: 'Makes the title a link.' }, { key: 'aliases', name: 'Abbreviations or other names', placeholder: 'CCC (optional)', desc: 'Separated by commas. Added as aliases.' }, { key: 'text', name: 'Quote', long: true }];
    if (picked) fields.find((x) => x.key === (kind === 'def' ? 'name' : 'text')).value = picked;
    askFields(app, kind === 'def' ? 'New definition' : 'New quote', fields, async (v) => {
      try {
        const set = this.settings[kind === 'def' ? 'def-folder' : 'quote-folder'];
        const folder = String(set === undefined ? (kind === 'def' ? 'Definitions' : 'Quotes') : set).trim().replace(/^\/+|\/+$/g, '');
        if (folder && !app.vault.getAbstractFileByPath(folder)) await app.vault.createFolder(folder).catch(() => {});
        const at = (b) => (folder ? folder + '/' : '') + b + '.md';
        let base = fileName(nameAndAliases(kind === 'def' ? v.name : v.author, '', { small: kind === 'def' }).name) || f.label;
        let file = app.vault.getAbstractFileByPath(at(base));
        if (file && kind === 'quote') { let i = 2; while (app.vault.getAbstractFileByPath(at(`${base} ${i}`))) i++; base = `${base} ${i}`; file = null; }
        if (file) new Notice(`Lined Paper Pages: "${base}" already has a page: it is embedded as it is`);
        else file = await app.vault.create(at(base), formatNoteText(kind, v));
        // (once Obsidian knows its block: an embed of a note it has not read yet shows the whole note,
        // its properties too, until it has)
        await this.blockKnown(file, f.id);
        const embed = mode === 'link' ? `[[${file.basename}#^${f.id}|${file.basename}]]` : `![[${file.basename}#^${f.id}]]`;
        if (editor) {
          // Where the selection was (or the cursor), never on a new line: a line of its own (or all of
          // it selected) takes the page embedded; part of a line, a link to it reading as what was there.
          const line = editor.getLine(from.line), lead = (/^(\s*(?:>\s?)*)/.exec(line) || [''])[0];
          const whole = from.line === to.line && !line.slice(lead.length, Math.max(lead.length, from.ch)).trim() && !line.slice(to.ch).trim();
          const shown = (from.line === to.line && editor.getSelection().trim()) || (kind === 'def' ? v.name : v.author);
          const put = whole ? embed : `[[${file.basename}#^${f.id}|${String(shown).replace(/[|\]]/g, '')}]]`;
          const a = whole ? { line: from.line, ch: lead.length } : from, b = whole ? { line: from.line, ch: line.length } : to;
          editor.replaceRange(put, a, b);
          if (editor.setCursor) editor.setCursor({ line: a.line, ch: a.ch + put.length });
        } else {
          try { await navigator.clipboard.writeText(embed); } catch (e) { /* */ }
          new Notice(`Lined Paper Pages: ${f.label} page made. Its ${mode === 'link' ? 'link' : 'embed'} (copied): ${embed}`);
        }
      } catch (e) {
        new Notice('Lined Paper Pages: could not make the page: ' + (e && e.message ? e.message : e));
      }
    });
  }

  // wait (up to 3 s) until Obsidian has read a note and knows its block ^id
  blockKnown(file, id) {
    const mc = this.app.metadataCache;
    const known = () => { try { const c = mc.getFileCache(file); return !!(c && c.blocks && c.blocks[id]); } catch (e) { return true; } };
    if (!mc || !mc.on || known()) return Promise.resolve();
    return new Promise((res) => {
      let ref = null;
      const end = () => { if (ref) mc.offref(ref); window.clearTimeout(t); res(); };
      const t = window.setTimeout(end, 3000);
      ref = mc.on('changed', (f) => { if (f === file && known()) end(); });
    });
  }

  // a revised version under a definition / quote (the same title, the next ^revised id), opened to write in
  async addRevisedVersion(file) {
    const app = this.app;
    if (!file) return;
    let r = null;
    await app.vault.process(file, (data) => { r = addRevised(data); return r.text; });
    const embed = `![[${file.basename}#^${r.id}]]`;
    try { await navigator.clipboard.writeText(embed); } catch (e) { /* */ }
    new Notice(`Lined Paper Pages: revised version added. Its embed (copied): ${embed}`);
    try {
      const leaf = app.workspace.getLeaf(false);
      await leaf.openFile(file, { state: { mode: 'source' } });
      const ed = leaf.view && leaf.view.editor;
      if (ed) { ed.setCursor({ line: r.line, ch: ed.getLine(r.line).length }); ed.focus(); }
    } catch (e) { /* */ }
  }

  noteDate(el) {
    const info = this.noteDateInfo(el);
    return info ? formatDate(info.value) : '';
  }
  // the dates in the title bars of the note in `root`: page 1 and every later page with a # title
  showNoteDates(root) {
    const info = this.noteDateInfo(root);
    let fm = info ? info.fm : null;
    if (root.closest('.print') || root.matches('.print')) fm = fm || this.exportFm || null;
    // (no note found, as can happen while a PDF is made: the dates already there stay)
    if (!info && !fm) return;
    // the note's format (format: def, quote, img …): a class for its look, lp-format-…
    if (root.matches && root.matches('.markdown-preview-view, .print')) {
      const want = fm && fm.format ? 'lp-format-' + String(fm.format).toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
      for (const c of Array.from(root.classList)) if (c.startsWith('lp-format-') && c !== want) root.classList.remove(c);
      if (want && !root.classList.contains(want)) root.classList.add(want);
    }
    const titles = noteTitles(root).map((h) => { const c = h.cloneNode(true); c.querySelectorAll('.paper-date, .lp-prop-date').forEach((d) => d.remove()); return c.textContent; });
    showDates(root, info ? this.noteDate(root) : frontmatterDate(fm), pageDatesFor(titles, fm && fm['page-dates']).slice(1));
  }
  // the note shown in `el` (a reading view, or the PDF export: the open note), and its date property:
  // { file, key (null: none yet), value }
  noteDateInfo(el) {
    try {
      const app = this.app, ws = app && app.workspace;
      if (!ws || !app.metadataCache) return null;
      let file = null;
      if (el && !el.closest('.print') && ws.getLeavesOfType) {
        const leaf = ws.getLeavesOfType('markdown').find((l) => l.view && l.view.containerEl && l.view.containerEl.contains(el));
        file = leaf && leaf.view.file;
      }
      if (!file && ws.getActiveFile) file = ws.getActiveFile();
      if (!file) return null;
      const cache = app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter;
      const key = dateKey(fm);
      return { file, key, value: key ? fm[key] : '', fm: fm || null };
    } catch (e) { return null; }
  }

  // ---------- review mode: the notes covered, the cues to answer from memory ----------
  // (reading view of a Cornell note: the view gets lp-review; a click on a notes column shows it,
  // lp-revealed, and a second click covers it again. Covering takes no room: nothing moves.)
  reviewView() {
    const leaf = this.app.workspace.activeLeaf;
    const v = leaf && leaf.view;
    return { leaf, v, page: v && v.containerEl && v.containerEl.querySelector('.markdown-reading-view .markdown-preview-view') };
  }
  async toggleReview() {
    const { v } = this.reviewView();
    if (!v) return;
    // (from editing view: to reading view, where the pages are)
    if (v.getMode && v.getMode() === 'source') {
      try { await v.setState(Object.assign({}, v.getState(), { mode: 'preview' }), { history: false }); } catch (e) { /* */ }
    }
    const page = this.reviewView().page;
    if (!page) return;
    const on = !page.classList.contains('lp-review');
    page.classList.toggle('lp-review', on);
    if (!on) page.querySelectorAll('.lp-revealed').forEach((c) => c.classList.remove('lp-revealed'));
    if (!on) page.querySelectorAll('mark.lp-shown').forEach((x) => x.classList.remove('lp-shown'));
    new Notice(on ? (document.body.classList.contains('lp-review-blanks') ? 'Lined Paper Pages: review. Say each highlighted word, then click it to check.' : 'Lined Paper Pages: review. Answer each cue, then click its notes to check.') : 'Lined Paper Pages: review off');
    this.syncToolbars();
  }
  onReviewClick(e) {
    // (Review shows: the highlighted words blanked out: a click shows one, another hides it again)
    const mk = document.body.classList.contains('lp-review-blanks') && e.target && e.target.closest && e.target.closest('.lp-review mark');
    if (mk) { e.preventDefault(); e.stopPropagation(); mk.classList.toggle('lp-shown'); return; }
    const c = e.target && e.target.closest && e.target.closest('.lp-review .callout[data-callout="notes"]');
    if (!c || (e.target.closest('a') && c.classList.contains('lp-revealed'))) return;
    e.preventDefault();
    e.stopPropagation();
    c.classList.toggle('lp-revealed');
  }

  // ---------- the toolbar ----------
  // A small bar at the top right of each lined-paper note: buttons that run the commands (the same as
  // the hotkeys). It floats over the page (takes no room). Editing view: insert, pens, highlighters,
  // marks and Review; reading view: Review.
  toolbarFor(v) {
    const id = (x) => (this.manifest && this.manifest.id ? this.manifest.id : 'lined-paper-pages') + ':' + x;
    const run = (cmd) => {
      if (cmd === 'review') { this.toggleReview(); return; }
      const c = this.app.commands;
      if (c && c.executeCommandById) c.executeCommandById(id(cmd));
    };
    const bar = document.createElement('div');
    bar.className = 'lp-toolbar';
    const el = (parent, tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
    const group = (name, cls) => { const g = el(bar, 'div', 'lp-tb-group ' + (cls || '')); g.setAttribute('aria-label', name); return g; };
    const keep = (b) => b.addEventListener('mousedown', (e) => e.preventDefault());   // (keeps the cursor and the selection in the note)
    const tip = (title, cmd) => { const k = cmd ? this.hotkeyLabel(cmd) : ''; return k ? `${title} (${k})` : title; };
    // a button that runs a command
    const button = (g, label, title, cmd, extra) => {
      const b = el(g, 'button', 'lp-tb-btn' + (extra && extra.cls ? ' ' + extra.cls : ''));
      labelled(b, label, extra && extra.short);
      b.type = 'button';
      b.title = tip(title, cmd);
      b.dataset.cmd = cmd;
      if (extra && extra.style) b.setAttribute('style', extra.style);
      keep(b);
      b.addEventListener('click', (e) => { e.preventDefault(); run(cmd); });
      return b;
    };
    // A menu opens clear of the bar (not over its own buttons), on the side of the note with more room
    // (under a bar at the top, over one at the bottom), never taller than that room, and inside the
    // note left and right.
    const placeMenu = (wrap, list) => {
      const host = bar.parentElement || document.body;
      const H = host.getBoundingClientRect(), B = bar.getBoundingClientRect(), W = wrap.getBoundingClientRect();
      const below = H.bottom - B.bottom - 8, above = B.top - H.top - 8;
      list.style.maxHeight = '';
      list.style.top = list.style.bottom = list.style.left = list.style.right = '';
      list.style.maxWidth = Math.max(160, H.width - 16) + 'px';   // (never wider than the note)
      list.style.minWidth = Math.min(240, Math.max(160, H.width - 16)) + 'px';
      const need = Math.min(list.scrollHeight || 300, 420);
      const down = below >= need || below >= above;
      if (down) { list.style.top = (B.bottom - W.top + 4) + 'px'; list.style.maxHeight = Math.max(120, below - 4) + 'px'; }
      else { list.style.bottom = (W.bottom - B.top + 4) + 'px'; list.style.maxHeight = Math.max(120, above - 4) + 'px'; }
      const width = list.getBoundingClientRect().width;
      if (W.left + width > H.right - 8) list.style.left = Math.max(H.left + 8 - W.left, H.right - 8 - width - W.left) + 'px';
      else list.style.left = '0px';
    };
    // a menu: its button, and a list of commands (each with its hotkey); '-' a line between
    // (a label in full, and short for a narrow pane: "Cornell ▾" / "▤ ▾")
    // (the short one: Obsidian's own icon where there is one, with ▾ for a menu; else the text given)
    const labelled = (b, label, short) => {
      if (!short) { b.textContent = label; return; }
      b.replaceChildren();
      el(b, 'span', 'lp-tb-full', label);
      const sh = el(b, 'span', 'lp-tb-short');
      const [text, icon] = Array.isArray(short) ? short : [short, null];
      if (icon && OB.setIcon) {
        const i = el(sh, 'span', 'lp-tb-icon');
        try { OB.setIcon(i, icon); } catch (e) { i.remove(); }
        if (sh.querySelector('svg')) { if (/▾$/.test(label)) sh.appendChild(document.createTextNode(' ▾')); return; }
        sh.replaceChildren();
      }
      sh.textContent = text;
    };
    const menu = (g, label, title, items, extra) => {
      const wrap = el(g, 'div', 'lp-tb-menuwrap' + (extra && extra.wrapCls ? ' ' + extra.wrapCls : ''));
      const b = el(wrap, 'button', 'lp-tb-btn lp-tb-menubtn' + (extra && extra.cls ? ' ' + extra.cls : ''));
      labelled(b, label, extra && extra.short);
      b.type = 'button';
      b.title = title;
      b.setAttribute('aria-haspopup', 'true');
      keep(b);
      const list = el(wrap, 'div', 'lp-tb-menu');
      list.setAttribute('role', 'menu');
      if (extra && extra.before) extra.before(list);
      for (const it of items) {
        if (it === '-') { el(list, 'div', 'lp-tb-sep'); continue; }
        const [cmd, text] = it;
        const row = el(list, 'button', 'lp-tb-item');
        row.type = 'button';
        row.dataset.cmd = cmd;
        row.setAttribute('role', 'menuitem');
        el(row, 'span', 'lp-tb-label', text);
        const k = this.hotkeyLabel(cmd);
        if (k) el(row, 'kbd', 'lp-tb-key', k);
        keep(row);
        row.addEventListener('click', (e) => { e.preventDefault(); wrap.classList.remove('lp-open'); run(cmd); });
      }
      b.addEventListener('click', (e) => {
        e.preventDefault();
        const open = !wrap.classList.contains('lp-open');
        bar.querySelectorAll('.lp-tb-menuwrap.lp-open').forEach((w) => w.classList.remove('lp-open'));
        wrap.classList.toggle('lp-open', open);
        if (open) placeMenu(wrap, list);
      });
      return wrap;
    };

    // Write: Cornell, Insert (definitions, quotes, arrows, diagrams), AI
    const ins = group('Insert', 'lp-tb-edit');
    menu(ins, 'Cornell ▾', 'Cornell notes: cues, question, summary, title, pages', [
      ['insert-cue-notes', 'Cue + notes'], ['insert-question', 'Essential question'], ['insert-summary', 'Summary'],
      ['insert-title', 'Title (with today\'s date)'], ['insert-cornell-page', 'A whole Cornell page'], '-',
      ['insert-wide', 'Full-width lines'], ['insert-divider', 'Divider line'], ['insert-nextpage', 'Page break'], '-',
      ['insert-cue-from-selection', 'Cue for this line (a question drafted)'], ['insert-summary-from-cues', 'Summary from the cues'],
    ], { short: ['▤ ▾', 'columns-2'] });
    menu(ins, 'Insert ▾', 'Definitions, quotes, arrows, checkbox, diagrams', [
      ['insert-definition', 'Definition (embedded)'], ['insert-definition-link', 'Definition (linked)'], ['insert-quote', 'Quote'], ['add-revised', 'Revised version'], '-',
      ['insert-arrow', 'Arrow →'], ['insert-arrow-double', 'Double arrow ⇒'], ['insert-arrow-wavy', 'Wavy arrow ⇝'], ['insert-task', 'Checkbox'], '-',
      ['insert-diagram', 'Diagram from the selected list'], ['diagrams-to-pages', 'This note\'s diagrams on pages of their own'],
    ], { short: ['＋ ▾', 'plus'] });
    button(ins, '✦ AI', 'Ask AI: a diagram, an answer or practice questions', 'ask-ai', { cls: 'lp-tb-ai', short: ['✦', 'sparkles'] });
    // Maths and science: a few symbols straight away, the rest in the picker
    const maths = group('Maths', 'lp-tb-edit');
    menu(maths, '∑ ▾', 'Maths and science', [
      ['insert-math', 'Maths in the line  $x$'], ['insert-math-block', 'Maths on its own lines  $$'], ['insert-symbol', 'All symbols and templates …'], '-',
      ['insert-chem', 'Chemical formula  H2O → H₂O'], ['insert-superscript', 'Superscript  x²'], ['insert-subscript', 'Subscript  x₂'],
    ], {
      before: (list) => {
        const grid = el(list, 'div', 'lp-tb-quick');
        for (const sym of ['π', '±', '×', '÷', '≤', '≥', '≈', '≠', '√', '°', '²', '³', '→', '⇌', 'Δ', 'μ', 'θ', '∞']) {
          const q = el(grid, 'button', 'lp-tb-q', sym);
          q.type = 'button';
          const item = SYMBOLS.find((x) => x[1] === sym);
          q.title = item ? item[3] : sym;
          keep(q);
          q.addEventListener('click', (e) => { e.preventDefault(); grid.closest('.lp-tb-menuwrap').classList.remove('lp-open'); this.typeSymbol(sym); });
        }
        el(list, 'div', 'lp-tb-sep');
      },
    });
    // Pens and highlighters: one click each
    // (in a narrow pane each set folds into one button: ● ▾, ▬ ▾)
    const swatches = (g, name, items, remove, folded) => {
      const inline = el(g, 'div', 'lp-tb-inline');
      for (const [label, title, cmd, extra] of items) button(inline, label, title, cmd, extra);
      button(inline, '⌫', remove[0], remove[1], { cls: 'lp-tb-remove' });
      menu(g, folded, name, [], {
        wrapCls: 'lp-tb-folded',
        before: (list) => {
          const grid = el(list, 'div', 'lp-tb-quick lp-tb-swatches');
          for (const [label, title, cmd, extra] of items.concat([['⌫', remove[0], remove[1], { cls: 'lp-tb-remove' }]])) {
            const q = button(grid, label, title, cmd, extra);
            q.classList.add('lp-tb-q');
            q.addEventListener('click', () => grid.closest('.lp-tb-menuwrap').classList.remove('lp-open'));
          }
        },
      });
    };
    const pen = group('Pen', 'lp-tb-edit');
    swatches(pen, 'Pens', COLOURS.map(([name, hex]) => ['●', `Pen: ${name}`, 'colour-' + name, { cls: 'lp-tb-swatch', style: `color: var(--pen-${name}, ${hex})` }]), ['Pen: remove colour', 'remove-colour'], '● ▾');
    const hl = group('Highlight', 'lp-tb-edit');
    swatches(hl, 'Highlighters', ['yellow', 'orange', 'blue', 'green', 'pink'].map((c) => ['▬', `Highlight: ${c}`, 'highlighter-' + c, { cls: 'lp-tb-swatch lp-tb-hl hl-' + c }]), ['Highlight: remove', 'remove-highlight'], '▬ ▾');
    const mark = group('Mark', 'lp-tb-edit');
    menu(mark, '◯ ▾', 'Mark: circle, box, underline …', [
      ['pen-circle', '◯ Circle'], ['pen-box', '▢ Box'], ['pen-underline', 'U̲ Underline'], ['pen-wavy', '〰 Wavy underline'], ['pen-scribble', '▒ Scribble out'], ['cross-out', 'S̶ Cross out'], '-',
      ['remove-marks', 'Remove marks'], ['remove-all-styles', 'Remove all colours, highlights, marks and sizes'],
    ]);
    menu(mark, 'Aa ▾', 'Text size: small, big, huge (Settings → Text sizes for each kind of writing)', [
      ['size-small', 'Small'], ['size-big', 'Big'], ['size-huge', 'Huge'], '-', ['size-normal', 'Normal size'],
    ], { cls: 'lp-tb-size' });
    // Study (in reading view too)
    const rev = group('Study', 'lp-tb-review');
    button(rev, 'Review', 'Review: cover the notes, answer the cues, click to check', 'review', { cls: 'lp-tb-reviewbtn', short: ['Rev', 'eye-off'] });
    button(rev, 'Study', 'Study the cue cards due today', 'review-cards', { cls: 'lp-tb-study', short: ['Study', 'graduation-cap'] });
    menu(rev, 'Cards ▾', 'Cue cards', [
      ['cue-cards', 'Make cue cards (to print)'], ['show-cue-cards', 'Cards beside the note'], ['edit-cue-cards', 'Edit cue cards'], '-',
      ['folder-cue-cards', 'Cue cards for this folder'], ['format-cue-cards', 'Definitions and quotes cards'], ['topic-index', 'Index of this folder'],
    ], { short: ['Cards ▾', 'layers'] });
    // (in the narrowest note: all of Study in one menu)
    menu(rev, 'Study ▾', 'Review, study and cue cards', [
      ['review', 'Review: cover the notes'], ['review-cards', 'Study the cards due today'], '-',
      ['cue-cards', 'Make cue cards (to print)'], ['show-cue-cards', 'Cards beside the note'], ['edit-cue-cards', 'Edit cue cards'], '-',
      ['folder-cue-cards', 'Cue cards for this folder'], ['format-cue-cards', 'Definitions and quotes cards'], ['topic-index', 'Index of this folder'],
    ], { wrapCls: 'lp-tb-foldstudy', short: ['Study ▾', 'graduation-cap'] });
    const help = group('Help', 'lp-tb-help');
    button(help, '?', 'Hotkeys (every one, by family)', 'hotkeys', { cls: 'lp-tb-helpbtn' });
    return bar;
  }
  // One row, whatever the width of the note: the labels short ("▤ ▾" for "Cornell ▾") when it is
  // narrower, the pens and highlighters folded into one button each when narrower still. Done again
  // whenever the note's pane changes size.
  fitToolbar(bar) {
    const host = bar.parentElement;
    if (!host) return;
    const fit = () => {
      if (!bar.isConnected) return;
      const levels = ['', 'lp-tb-compact', 'lp-tb-compact lp-tb-tiny', 'lp-tb-compact lp-tb-tiny lp-tb-mini'];
      for (const lv of levels) {
        bar.classList.remove('lp-tb-compact', 'lp-tb-tiny', 'lp-tb-mini');
        if (lv) bar.classList.add(...lv.split(' '));
        const rows = new Set(Array.from(bar.children).filter((g) => g.offsetParent).map((g) => Math.round(g.offsetTop)));
        if (rows.size <= 1) break;
      }
    };
    fit();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => window.requestAnimationFrame(fit));
      ro.observe(host);
      this.register(() => ro.disconnect());
    }
    bar.lpFit = fit;
  }
  // a symbol typed in the note in use (π outside $…$, \pi inside)
  typeSymbol(sym) {
    const ed = this.app.workspace.activeEditor && this.app.workspace.activeEditor.editor;
    if (!ed) return;
    const c = ed.getCursor('from');
    const item = SYMBOLS.find((x) => x[1] === sym);
    const math = inMath(ed.getLine(c.line), c.ch);
    const text = math ? (sym === '²' ? '^2' : sym === '³' ? '^3' : item ? item[2] + (/[a-z]$/i.test(item[2]) ? ' ' : '') : sym) : sym;
    ed.replaceSelection(text);
    if (ed.focus) ed.focus();
  }
  syncToolbars() {
    const ws = this.app && this.app.workspace;
    if (!ws || !ws.getLeavesOfType) return;
    const off = document.body.classList.contains('lp-no-toolbar');
    for (const leaf of ws.getLeavesOfType('markdown')) {
      const v = leaf.view, host = v && v.containerEl && v.containerEl.querySelector('.view-content');
      if (!host) continue;
      const lined = !!v.containerEl.querySelector('.view-content .lined-paper:not(.lp-card-paper)');
      let bar = host.querySelector(':scope > .lp-toolbar');
      if (off || !lined) { if (bar) bar.remove(); continue; }
      if (!bar) { bar = this.toolbarFor(v); host.appendChild(bar); this.fitToolbar(bar); }
      const mode = v.getMode ? v.getMode() : 'source';
      if (bar.dataset.mode !== mode) { bar.dataset.mode = mode; if (bar.lpFit) bar.lpFit(); }
      const page = v.containerEl.querySelector('.markdown-reading-view .markdown-preview-view');
      bar.classList.toggle('lp-tb-reviewing', !!(page && page.classList.contains('lp-review')));
    }
  }

  onDateClick(e) {
    const d = e.target && e.target.closest && e.target.closest('.lp-prop-date');
    const view = d && d.closest(SEL_VIEW);
    if (!view) return;
    e.preventDefault();
    e.stopPropagation();
    this.editDate(view, d, parseInt(d.dataset.lpPage || '0', 10) || 0);
  }
  // The daily notes' settings, as the Calendar plugin reads them: Periodic Notes' (when it is on),
  // else the Daily notes core plugin's. { format, folder, template }
  dailyNoteSettings() {
    const app = this.app;
    try {
      const pn = app.plugins && app.plugins.getPlugin && app.plugins.getPlugin('periodic-notes');
      const d = pn && pn.settings && pn.settings.daily;
      if (d && d.enabled) return { format: d.format || 'YYYY-MM-DD', folder: d.folder || '', template: d.template || '' };
    } catch (e) { /* */ }
    let o = {};
    try { const dn = app.internalPlugins && app.internalPlugins.getPluginById && app.internalPlugins.getPluginById('daily-notes'); o = (dn && dn.instance && dn.instance.options) || {}; } catch (e) { /* */ }
    return { format: o.format || 'YYYY-MM-DD', folder: o.folder || '', template: o.template || '' };
  }
  // the daily note of a day ('2026-12-23'): its path, as the Calendar plugin names it
  dailyNotePath(day) {
    const { format, folder } = this.dailyNoteSettings();
    const m = globalThis.moment ? globalThis.moment(day, 'YYYY-MM-DD', true) : null;
    const name = m && m.isValid() ? m.format(format) : day;
    const dir = String(folder || '').replace(/^\/+|\/+$/g, '');
    return (dir ? dir + '/' : '') + name + '.md';
  }
  // the text a new daily note starts with: the daily notes' template, filled in for that day
  async dailyTemplate(day, path) {
    const v = this.app.vault, { template } = this.dailyNoteSettings();
    const tpl = template && (v.getAbstractFileByPath(template) || v.getAbstractFileByPath(template + '.md'));
    if (!tpl) return '';
    const m = globalThis.moment ? globalThis.moment(day, 'YYYY-MM-DD') : null;
    return (await v.read(tpl))
      .replace(/{{\s*title\s*}}/gi, path.replace(/^.*\//, '').replace(/\.md$/, ''))
      .replace(/{{\s*date\s*(?::([^}]*))?}}/gi, (x, f) => (m ? m.format((f || 'YYYY-MM-DD').trim()) : day))
      .replace(/{{\s*time\s*(?::([^}]*))?}}/gi, (x, f) => (globalThis.moment ? globalThis.moment().format((f || 'HH:mm').trim()) : ''));
  }
  // Dates on the calendar: each dated page linked from its day's daily note (what the Calendar plugin
  // opens for the day), in a part of it the plugin keeps: %% lp-dates %% … %% /lp-dates %%. A date
  // taken away or changed, or a note moved, and its link goes; a daily note made only for the links is
  // deleted once nothing else is in it. What you write in a daily note is never touched.
  scheduleCalendar() {
    window.clearTimeout(this._calendarT);
    this._calendarT = window.setTimeout(() => this.syncCalendar().catch((e) => console.error('Lined Paper Pages: calendar', e)), 3000);
  }
  async syncCalendar() {
    const app = this.app, v = app.vault, mc = app.metadataCache;
    if (!v || !v.getMarkdownFiles || !mc || !mc.getFileCache) return;
    const notes = this.settings['date-calendar'] === false ? [] : v.getMarkdownFiles().map((f) => {
      const c = mc.getFileCache(f) || {}, fm = c.frontmatter;
      if (!fm || ![].concat(fm.cssclasses || [], fm.cssclass || []).join(' ').split(/[\s,]+/).includes('lined-paper')) return null;
      return { path: f.path, name: f.basename || f.path.replace(/^.*\//, '').replace(/\.md$/, ''), fm, titles: (c.headings || []).filter((h) => h.level === 1).map((h) => h.heading) };
    }).filter(Boolean);
    const days = calendarLinks(notes);
    const old = this.settings._calendar || {}, made = { ...(this.settings._calendarMade || {}) };
    const now = {};
    for (const day of new Set([...Object.keys(old), ...Object.keys(days)])) {
      const path = this.dailyNotePath(day), lines = days[day] || [];
      if (old[day] && old[day] !== path) await this.writeDayLinks(old[day], day, [], made);
      await this.writeDayLinks(path, day, lines, made);
      if (lines.length) now[day] = path;
    }
    if (JSON.stringify(now) !== JSON.stringify(old) || JSON.stringify(made) !== JSON.stringify(this.settings._calendarMade || {})) {
      this.settings._calendar = now;
      this.settings._calendarMade = made;
      await this.saveData(this.settings);
    }
    return now;
  }
  // a day's links into its daily note (made if it is not there; deleted again when the links were all
  // it had). made: the daily notes made for the links, with the text each was made with.
  async writeDayLinks(path, day, lines, made) {
    const v = this.app.vault;
    let f = v.getAbstractFileByPath(path);
    if (!f) {
      if (!lines.length) return;
      const dir = path.replace(/\/[^/]*$/, '');
      if (dir !== path && !v.getAbstractFileByPath(dir)) await v.createFolder(dir).catch(() => {});
      const start = await this.dailyTemplate(day, path);
      made[path] = start;
      await v.create(path, withDayLinks(start, lines));
      return;
    }
    const text = await v.read(f), next = withDayLinks(text, lines);
    if (!lines.length && path in made && next.trim() === String(made[path]).trim()) {
      delete made[path];
      if (this.app.fileManager && this.app.fileManager.trashFile) await this.app.fileManager.trashFile(f); else await v.trash(f, true);
      return;
    }
    if (next === text) return;
    if (v.process) await v.process(f, (t) => withDayLinks(t, lines)); else await v.modify(f, next);
  }


  // Change the date: a date picker over the date in the title bar (or, when the note has no date
  // yet, over the title bar's corner); the new date goes into the note's date property
  // (YYYY-MM-DD) on Enter or when the picker is left (Esc: no change). A date property that is not a plain date (free text) is edited as text.
  editDate(el, anchor, page = 0) {
    const info = this.noteDateInfo(el);
    if (!info || !info.file) { new Notice('Lined Paper Pages: open a note first'); return null; }
    document.querySelectorAll('.lp-date-picker').forEach((p) => p.remove());
    // (a later page: its own date in page-dates, else the note's date to start from)
    // (the note's # titles: from Obsidian's cache of the note, or, without it, from the page)
    const titlesNow = () => {
      const cache = this.app.metadataCache && this.app.metadataCache.getFileCache && info.file && this.app.metadataCache.getFileCache(info.file);
      if (cache && cache.headings) return cache.headings.filter((h) => h.level === 1).map((h) => h.heading);
      const root = (el && el.closest && el.closest('.markdown-preview-view, .print')) || document;
      return noteTitles(root).map((h) => { const c = h.cloneNode(true); c.querySelectorAll('.paper-date, .lp-prop-date').forEach((d) => d.remove()); return c.textContent; });
    };
    const own = page > 0 ? (pageDatesFor(titlesNow(), info.fm && info.fm['page-dates'])[page] || '') : null;
    const current = own || info.value;
    const iso = isoDate(current);
    const text = !iso && String(current || '').trim() !== '';
    const input = document.createElement('input');
    input.type = text ? 'text' : 'date';
    input.className = 'lp-date-picker';
    input.value = text ? String(current) : iso;
    input.setAttribute('aria-label', 'Date of this note');
    const r = anchor ? anchor.getBoundingClientRect() : null;
    const w = text ? 200 : 160;
    input.style.cssText = `position:fixed;z-index:1000;width:${w}px;` +
      (r && r.width ? `top:${Math.max(4, r.top - 2)}px;left:${Math.max(4, r.right - w)}px;` : 'top:80px;right:40px;');
    document.body.appendChild(input);
    let done = false;
    const close = (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      input.remove();
      if (!save || v === (text ? String(current) : iso)) return;
      const app = this.app;
      if (!app.fileManager || !app.fileManager.processFrontMatter) return;
      app.fileManager.processFrontMatter(info.file, (fm) => {
        if (page > 0) {
          const titles = titlesNow();
          const map = pageDatesMap(titles, fm['page-dates']) || {};
          const key = titleKeys(titles)[page];
          if (key) { if (v) map[key] = v; else delete map[key]; }
          if (Object.keys(map).length) fm['page-dates'] = pageDatesList(map); else delete fm['page-dates'];
          return;
        }
        const key = dateKey(fm) || 'date';
        if (v) fm[key] = v; else delete fm[key];
      });
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); close(true); }
      else if (e.key === 'Escape') { e.preventDefault(); close(false); }
    });
    input.addEventListener('blur', () => window.setTimeout(() => close(true), 0));
    input.focus();
    try { if (input.type === 'date' && input.showPicker) input.showPicker(); } catch (e) { /* (only from a click) */ }
    return input;
  }

  layoutReport() {
    // (the note on screen: the open tab's reading view)
    const views = Array.from(document.querySelectorAll(SEL_VIEW));
    const view = views.find((v) => v.offsetParent && v.closest('.workspace-leaf.mod-active')) || views.find((v) => v.offsetParent) || views[0];
    const r = {
      plugin: this.manifest && this.manifest.version,
      chrome: (typeof process !== 'undefined' && process.versions && process.versions.chrome) || navigator.userAgent,
      cssPages: this.cssPaged(),
      body: Array.from(document.body.classList).filter((c) => /^(lp-|cn-|theme-)/.test(c)),
      settings: this.settings,
      snippets: (() => { try { return Array.from(this.app.customCss.enabledSnippets); } catch (e) { return null; } })(),
      view: null,
    };
    if (!view) return r;
    const sizer = view.querySelector('.markdown-preview-sizer');
    const top = sizer ? sizer.getBoundingClientRect().top : 0;
    const P = px(view, 'var(--page-h)'), L = px(view, 'var(--line)'), E = px(view, 'var(--body-end)');
    const at = (el) => { const b = el.getBoundingClientRect(); const y = b.top - top; return { page: Math.floor(y / P) + 1, row: +((y - Math.floor(y / P) * P) / L).toFixed(2), rows: +(b.height / L).toFixed(2) }; };
    const st = this.states.get(view);
    r.view = {
      classes: Array.from(view.classList), P, L, bodyEnd: E,
      layouts: st && st.layouts, lastLayoutMs: st && st.lastMs,
      sheets: view.querySelectorAll('.lp-sheet').length,
      sizerHeight: sizer && sizer.getBoundingClientRect().height,
      titles: Array.from(view.querySelectorAll('h1')).map((h) => ({ text: h.textContent.trim().slice(0, 30), block: h.parentElement.className, prev: h.parentElement.previousElementSibling && h.parentElement.previousElementSibling.className, ...at(h) })),
      summaries: Array.from(view.querySelectorAll('.callout[data-callout="summary"]')).map((x) => {
        const brk = breakAfter(topBlock(x));
        const above = brk ? partEnd(brk) : [];
        return {
          text: x.textContent.trim().slice(7, 37), mid: isMidSummary(x), inGroup: !!x.closest('blockquote'), style: x.getAttribute('style'), ...at(x),
          // (where the content above it ends, and the shape of its block: tags and classes, no text)
          above: above.map((a) => ({ cls: (a.getAttribute('data-callout') || a.className || a.tagName).slice(0, 30), bottomRow: +((a.getBoundingClientRect().bottom - top) / L).toFixed(2) })),
          next: brk ? +(((nextPageBlock(brk) ? brk.nextElementSibling : brk).getBoundingClientRect().top - top) / L).toFixed(2) : null,
          shape: (function shape(el, d) { return el.tagName.toLowerCase() + (el.getAttribute('data-callout') ? '[' + el.getAttribute('data-callout') + ']' : el.className ? '.' + String(el.className).split(' ')[0] : '') + (d < 5 && el.children.length ? '(' + Array.from(el.children).slice(0, 8).map((c) => shape(c, d + 1)).join(' ') + ')' : ''); })(topBlock(x), 0),
        };
      }),
      // each block embed: where it is, how far it was pulled up, and the shape of its line (tags,
      // classes and the kind of text: no words of the note)
      embeds: Array.from(view.querySelectorAll('.internal-embed[src*="#^"]')).filter((e) => !e.parentElement.closest('.internal-embed')).slice(0, 20).map((e) => {
        const line = e.parentElement.closest('.callout-content, .markdown-preview-section > div') || e.parentElement;
        const shape = (el, d) => Array.from(el.childNodes).slice(0, 12).map((c) => c.nodeType === 3 ? (VISIBLE.test(c.data) ? 'text' : JSON.stringify(c.data.replace(/[^\s\u200b-\u200d\u2060\ufeff]/g, '')).slice(0, 12)) : c.nodeType !== 1 ? '' :
          c.tagName.toLowerCase() + (c.className && typeof c.className === 'string' ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (getComputedStyle(c).display === 'none' ? '!' : '') + (d < 7 && c.childNodes.length ? '(' + shape(c, d + 1) + ')' : '')).filter(Boolean).join(' ');
        return { pull: e.style.getPropertyValue('--lp-embed-pull') || '0', ...at(e), line: shape(line, 0).slice(0, 1500) };
      }),
      // each table: its rows' heights in lines, and what its cells add (padding, borders)
      tables: Array.from(view.querySelectorAll('table')).slice(0, 10).map((t) => {
        const cell = t.querySelector('td, th');
        const cs = cell ? getComputedStyle(cell) : null;
        return {
          ...at(t), embedded: !!t.closest('.internal-embed'),
          rows: Array.from(t.rows).map((tr) => +(tr.getBoundingClientRect().height / L).toFixed(2)),
          cell: cs && [cs.paddingTop, cs.paddingBottom, cs.borderTopWidth, cs.borderBottomWidth, cs.lineHeight, cs.verticalAlign].join(' '),
          wrap: (function up(el, d) { return d > 4 || !el || el === view ? '' : up(el.parentElement, d + 1) + ' > ' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''); })(t.parentElement, 0),
        };
      }),
      sections: sizer ? Array.from(sizer.children).map((c) => c.className.slice(0, 40)).slice(0, 200) : [],
    };
    return r;
  }

  cssPaged() {
    if (this._css === undefined) {
      this._css = !!(window.CSS && CSS.supports('column-wrap', 'wrap') && CSS.supports('column-height', '1px'));
      console.debug('[lined-paper-pages] ' + (this._css ? 'CSS pagination (column-wrap) available: plugin only adds sheet shadows + labels'
                                                       : 'no CSS pagination in this Obsidian: plugin paginates reading view'));
    }
    return this._css;
  }

  decorate(view, st) {
    const sizer = view.querySelector('.markdown-preview-sizer');
    if (!sizer) return false;
    const L = px(view, 'var(--line)');
    if (!(L > 4)) return false;
    const B = rows(view, '--bar-lines');
    const P = px(view, 'var(--page-h)');
    this.markPageTops(view, sizer, st, P, B, L);
    if (view.classList.contains('cornell')) this.placePartSummaries(view, sizer, st, P, L);
  }

  // The browser's own pages: a summary of a part (before a new # title or [!nextpage]) goes on the
  // bottom lines of the page that part ends on, worked out from where its notes really are on the
  // pages (as the plugin's own pages do it), not from CSS anchors: on screen, where the browser puts
  // the pages, those landed the summary in the footer. (The PDF keeps its anchors: there they work.)
  placePartSummaries(view, sizer, st, P, L) {
    const E = px(view, 'var(--body-end)');
    const sumRows = rows(view, '--summary-rows'), sumMin = rows(view, '--summary-min-rows');
    const T = 2;
    // (all measured, then all placed, then all checked: one layout of the note for each, not one per summary)
    const t0 = sizer.getBoundingClientRect().top;
    const plans = [];
    for (const sum of view.querySelectorAll('.callout[data-callout="summary"]')) {
      if (sum.closest('.markdown-embed:not(.lp-embed-copy)')) continue;
      const brk = breakAfter(topBlock(sum));
      if (!brk) continue;
      // where the part's writing ends (its last group's cue and notes text, or its last block)
      const above = partEnd(brk);
      if (!above.length) continue;
      const usedEnd = Math.max(...above.map((a) => {
        const c = a.querySelector(':scope > .callout-content');
        return (c || a).getBoundingClientRect().bottom - t0;
      }));
      const copy = topBlock(sum).querySelector('.cn-sum-sizer');
      const need = Math.max(sumMin, copy ? Math.round(copy.getBoundingClientRect().height / L) : 0);
      let j = Math.max(0, Math.floor((usedEnd - T) / P));
      const used = usedEnd > j * P + T ? j * P + Math.ceil((usedEnd - j * P - T) / L) * L : 0;
      if (used && j * P + E - (used + L) < need * L - 0.5) j++;     // + the blank line
      const bodyEnd = j * P + E;
      let top = bodyEnd - Math.max(sumRows, need) * L;
      if (used > j * P) top = Math.min(Math.max(top, used + L), bodyEnd - need * L);
      plans.push({ sum, top, height: bodyEnd - top });
    }
    const set = (sum, name, val) => { if (sum.style.getPropertyValue(name) === '') st.undo.push({ t: 'prop', el: sum, name }); sum.style.setProperty(name, val, 'important'); };
    for (const p of plans) { set(p.sum, 'bottom', 'auto'); set(p.sum, 'min-height', '0px'); set(p.sum, 'height', p.height + 'px'); set(p.sum, 'top', p.top + 'px'); }
    // (where the browser's pages put it may differ from the offset given: measured, and corrected)
    if (!plans.length) return;
    const t1 = sizer.getBoundingClientRect().top;
    const offs = plans.map((p) => (p.sum.getBoundingClientRect().top - t1) - p.top);
    plans.forEach((p, k) => { if (Math.abs(offs[k]) > 0.5) set(p.sum, 'top', p.top - offs[k] + 'px'); });
  }

  // a [!wide] block that starts the body of sheet 2, 3 ... has no red line above it
  markPageTops(view, sizer, st, P, B, L) {
    if (view.classList.contains('cornell')) {
      const top0 = sizer.getBoundingClientRect().top;
      for (const w of sizer.querySelectorAll('.callout[data-callout="wide"]')) {
        const y = w.getBoundingClientRect().top - top0;
        const k = Math.floor((y + L / 2) / P);
        if (k > 0 && Math.abs(y - (k * P + (B + 1) * L)) < L / 3) {
          w.classList.add('cn-page-top');
          st.undo.push({ t: 'cls', el: w, name: 'cn-page-top' });
        }
      }
    }
  }

  // The page furniture: a shadow under every sheet and, from sheet 2, the Cues | Notes labels in
  // its header. Kept up to date on its own, as soon as the note's height changes (a ResizeObserver
  // calls this before the page is drawn), so a new page has its labels in the very frame it
  // appears in; a layout never takes them away and puts them back.
  syncSheets(view) {
    const sizer = view.querySelector('.markdown-preview-sizer');
    if (!sizer) return;
    let n = 0, P = 0, G = 0, B = 0, L = 0;
    if (view.isConnected && view.offsetParent && !document.body.classList.contains('lp-no-pages')) {
      L = px(view, 'var(--line)');
      if (L > 4) {
        B = rows(view, '--bar-lines');
        P = px(view, 'var(--page-h)');
        G = px(view, 'var(--sheet-gap, 0px)');
        n = Math.max(1, Math.round((sizer.getBoundingClientRect().height + G) / P));
      }
    }
    const keep = (cls, count, place) => {
      const have = Array.from(sizer.querySelectorAll(':scope > .' + cls));
      while (have.length > count) have.pop().remove();
      while (have.length < count) { const d = document.createElement('div'); d.className = cls; sizer.appendChild(d); have.push(d); }
      have.forEach((d, k) => {
        for (const [prop, value] of Object.entries(place(k))) if (d.style[prop] !== value) d.style[prop] = value;
      });
    };
    keep('lp-sheet', n, (k) => ({ top: k * P + 'px', height: P - G + 'px' }));
    keep('lp-hdr', view.classList.contains('cornell') ? Math.max(0, n - 1) : 0, (k) => ({ top: (k + 1) * P + B * L + 'px' }));
  }

  paginate(view, st) {
    // In Obsidian the sizer IS the section (<div class="markdown-preview-sizer markdown-preview-section">);
    // some versions / themes nest them. Accept both.
    const sizer = view.querySelector('.markdown-preview-sizer');
    const section = sizer && (sizer.matches('.markdown-preview-section') ? sizer : sizer.querySelector('.markdown-preview-section'));
    if (!section) {
      if (!this.warnedStructure) { this.warnedStructure = true; console.warn('[lined-paper-pages] reading view structure not found (no .markdown-preview-sizer / -section)'); }
      return false;
    }

    const cornell = view.classList.contains('cornell');
    const L = px(view, 'var(--line)');
    if (!(L > 4)) {
      if (!this.warnedLine) { this.warnedLine = true; console.warn('[lined-paper-pages] row height not found: is lined-paper.css enabled?'); }
      return false;
    }
    const B = rows(view, '--bar-lines');
    const N = rows(view, '--body-rows');
    const P = px(view, 'var(--page-h)');                     // one sheet + the gap after it
    const G = px(view, 'var(--sheet-gap, 0px)');               // desk between two sheets
    const c = cornell ? 1 : 0;
    const T = L / 3;                                         // tolerance: boxes are whole rows; ignore sub-pixel rounding
    const E0 = (B + N) * L;                                  // where the writing area of sheet 1 ends
    const sumMin = cornell ? rows(view, '--summary-min-rows') : 0;
    const sumRows = cornell ? rows(view, '--summary-rows') : 0;
    const start = (k) => (k === 0 ? 0 : k * P + (B + c) * L); // first body row of sheet k
    const end = (k) => k * P + E0;                             // end of the body of sheet k

    const sizerTop = () => sizer.getBoundingClientRect().top;
    const relTop = (el) => el.getBoundingClientRect().top - sizerTop();
    const vis = (b) => b.querySelector(':scope > :not(.lp-embed-unwrapped)') || b;
    // a `# Title` right after [!nextpage] is the title of the next sheet (laid out, below); the
    // note's own title, on sheet 1, is not
    const afterBreak = (b) => nextPageBlock(b.previousElementSibling) || breaksBefore(b);
    const pageTitle = (b) => !!b.querySelector(':scope > h1') && afterBreak(b);
    const skip = (b) =>
      b.matches('.metadata-container,.frontmatter-container,.mod-header,.mod-footer,.markdown-preview-pusher,.lp-sheet,.lp-hdr') ||
      (b.querySelector(':scope > h1') && !pageTitle(b)) ||
      b.querySelector(':scope > .callout[data-callout="summary"]') ||
      b.querySelector(':scope > .callout[data-callout="question"]');
    // where a block's writing ends: for a cue/notes group the bottom of its cue and notes (a summary
    // written straight under the last group sits in the group's quote, with its invisible copy in a
    // row of its own below them, which is not writing)
    const bottomOf = (v) => {
      const cols = v.tagName === 'BLOCKQUOTE' ? v.querySelectorAll(':scope > .callout:is([data-callout="cue"], [data-callout="notes"])') : [];
      if (!cols.length) return v.getBoundingClientRect().bottom;
      return Math.max(...Array.from(cols, (c) => c.getBoundingClientRect().bottom));
    };

    const place = (block, v, target) => {
      if (!block._lpStyled) { block._lpStyled = true; st.undo.push({ t: 'style', block, v }); }
      block.style.setProperty('padding-top', '0px', 'important');
      v.style.setProperty('margin-top', '0px', 'important');
      const t = relTop(v);
      block.style.setProperty('padding-top', Math.max(0, target - t) + 'px', 'important');
    };

    // the bottom of the ruled row a glyph box sits in
    const rowBottom = (rc) => (rc.top + rc.bottom) / 2 + L / 2;

    // First character whose row ends below `limit` (document coordinates), or null when all of
    // `el` fits. Works line by line, whether the lines come from <br>, from Enter (pre-line text)
    // or from soft wrapping. `first` = nothing of `el` fits.
    const findBreak = (el, limit) => {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const r = document.createRange();
      const charRect = (n, i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getClientRects()[0] || null; };
      let seen = false;
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const s = n.data;
        // whole text node fits? (its last visible character is above the limit)
        let last = s.length - 1;
        while (last >= 0 && /\s/.test(s[last])) last--;
        if (last < 0) continue;
        const lr = charRect(n, last);
        if (lr && rowBottom(lr) <= limit + T) { seen = true; continue; }
        for (let i = 0; i <= last; i++) {
          if (/\s/.test(s[i])) continue;
          const rc = charRect(n, i);
          if (!rc) continue;
          if (rowBottom(rc) > limit + T) return { node: n, offset: i, first: !seen, row: rowBottom(rc) };
          seen = true;
        }
      }
      return null;
    };

    // Split one block of text (a paragraph, a list item) between two lines at `limit`, the way the
    // PDF (Chromium) breaks it with orphans / widows 2 (lined-paper.css section 9): at least 2 lines
    // stay on this sheet, and at least 2 go to the next one, but only when the text has 4 lines or
    // more (with 3 lines Chromium drops the widows rule and moves just the last line). Returns the
    // moved part (a copy of `el` holding the lines that don't fit), or null when `el` moves whole.
    const splitText = (el, limit) => {
      if (el.matches('h1, h2, h3, h4, h5, h6')) return null;
      const top = el.getBoundingClientRect().top;
      const lines = Math.round(el.getBoundingClientRect().height / L);
      const above = (br) => Math.round((br.row - top) / L) - 1;     // whole lines above the break
      let br = findBreak(el, limit);
      if (!br || br.first) return null;
      if (lines >= 4 && lines - above(br) < 2) {                     // keep 2 lines together on the next sheet
        br = findBreak(el, limit - (2 - (lines - above(br))) * L);
        if (!br || br.first) return null;
      }
      if (above(br) < 2) return null;                                // and 2 on this one
      const rg = document.createRange();
      rg.setStart(br.node, br.offset);
      rg.setEndAfter(el.lastChild);
      const np = el.cloneNode(false);
      np.append(rg.extractContents());
      // a line break left at the very start of the moved part would print as an empty row
      while (np.firstChild && (np.firstChild.nodeName === 'BR' ||
             (np.firstChild.nodeType === 3 && !np.firstChild.data.trim()))) np.firstChild.remove();
      return np;
    };

    // Where a container (a block, or the content of a cue / notes callout) has to be cut at
    // `limit`. null = all of it fits. `kept` = something stays on this sheet. Only a cut that
    // keeps something touches the DOM (a paragraph / list is split in two), so a caller that
    // gives up when nothing is kept has nothing to undo. `recs` = undo records, in push order.
    const cut = (content, limit) => {
      const kids = Array.from(content.children);
      const idx = kids.findIndex((el) => el.getBoundingClientRect().bottom > limit + T);
      if (idx < 0) return null;
      const el = kids[idx];
      const after = kids.slice(idx + 1);
      let first = null, recs = [], moveNodes = after;

      if (el.tagName === 'UL' || el.tagName === 'OL') {
        const lis = Array.from(el.children);
        const j = lis.findIndex((li) => li.getBoundingClientRect().bottom > limit + T);
        // the item on the break is split between its lines too; its rest has no bullet / number
        const lj = j >= 0 && lis[j].getBoundingClientRect().top < limit - T ? splitText(lis[j], limit) : null;
        if (j > 0 || lj) {
          const nl = el.cloneNode(false);
          if (el.tagName === 'OL') {
            // (the continued item still takes its number, so the next item keeps the right one)
            nl.setAttribute('start', String((parseInt(el.getAttribute('start') || '1', 10) || 1) + j));
          }
          if (lj) lj.style.setProperty('list-style-type', 'none');
          nl.append(...(lj ? [lj] : []), ...lis.slice(lj ? j + 1 : j));
          recs.push({ t: 'l', orig: el, nl });
          if (lj) recs.push({ t: 'p', orig: lis[j], np: lj });
          first = nl;
        }
      } else if (!el.matches('table, pre, .image-embed, p:has(> img), .callout, blockquote')) {
        const np = splitText(el, limit);
        if (np) { recs.push({ t: 'p', orig: el, np }); first = np; }
      }
      if (!first) {                       // this element moves whole
        first = el;
        moveNodes = [el, ...after];
      }
      return { kept: idx > 0 || recs.length > 0, first, after, moveNodes, recs };
    };
    // undo records for a cut whose moved part now lives in another container
    const pushCut = (k, content) => {
      st.undo.push({ t: 'move', nodes: k.moveNodes.filter((n) => n !== k.first || !k.recs.length), to: content });
      st.undo.push(...k.recs);
    };

    // Split a too-tall cue/notes group at `limit`. Each column is cut on its own: the notes that
    // don't fit continue in the notes column of a copy of the group, and a cue that doesn't fit
    // continues in its cue column (otherwise the continuation's cue is blank). The caller places
    // the copy at the top of the next sheet's body. A group may have no cue (notes on their own).
    const split = (block, v, limit) => {
      const cols = [];
      for (const c of v.querySelectorAll(':scope > .callout:is([data-callout="cue"], [data-callout="notes"])')) {
        const content = c.querySelector(':scope > .callout-content');
        if (content) cols.push({ c, content, k: null });
      }
      if (!cols.some((x) => x.c.dataset.callout === 'notes')) return null;

      for (const x of cols) x.k = cut(x.content, limit);
      if (cols.every((x) => !x.k)) return null;
      // nothing would stay behind: the caller moves the whole group instead
      if (!cols.some((x) => (x.k ? x.k.kept : x.content.children.length > 0))) return null;
      // a column none of which stays (e.g. two lines of notes with only room for one: a paragraph
      // keeps at least 2 lines together) moves whole, and in the PDF it takes the group's row with
      // it: the whole group starts on the next sheet, its cue too
      if (cols.some((x) => x.k && !x.k.kept)) return null;

      const wrapper = block.cloneNode(false);
      wrapper.classList.add('lp-cont');                         // (the rest of a block, on the next sheet)
      wrapper.classList.remove('lp-break-before');
      wrapper._lpAfter = block;                                    // (kept right after it: keepOrder)
      wrapper.style.removeProperty('padding-top');                 // (a pushed block's padding is copied too)
      const g = v.cloneNode(false);
      g.style.removeProperty('margin-top');                        // starts right on the first body row
      for (const x of cols) {
        const cc = x.c.cloneNode(true);
        const ccContent = cc.querySelector(':scope > .callout-content');
        ccContent.replaceChildren(...(x.k ? [x.k.first, ...x.k.after] : []));   // blank column when all of it fits
        g.append(cc);
      }
      wrapper.append(g);
      block.after(wrapper);

      st.undo.push({ t: 'cont', w: wrapper });
      for (const x of cols) if (x.k) pushCut(x.k, x.content);
      return wrapper;
    };

    // ---------- separate [!cue] / [!notes] callouts -> treat each pair as one grouped block ----------
    // A [!notes] callout without a cue in front of it becomes a group of its own (notes only), so it
    // too stays in the notes column and continues there on the next sheet.
    if (cornell) {
      const bl = Array.from(section.children).filter((b) => !b.matches('.lp-sheet, .lp-hdr'));   // (the page furniture isn't a block)
      let prevGroup = false;
      for (let i = 0; i < bl.length; i++) {
        const cb = bl[i];
        const cue = cb.querySelector(':scope > .callout[data-callout="cue"]');
        const lone = !cue && cb.querySelector(':scope > .callout[data-callout="notes"]');
        if (!cue && !lone) { if (cb.getBoundingClientRect().height) prevGroup = false; continue; }
        const bq = document.createElement('blockquote');
        cb.append(bq);
        let notes = lone, nb = null;
        if (cue) {
          bq.append(cue);
          nb = bl[i + 1];
          notes = nb && nb.querySelector(':scope > .callout[data-callout="notes"]');
        }
        if (notes) bq.append(notes);
        if (notes && nb) {
          nb.style.setProperty('display', 'none', 'important');
          i++;
        }
        if (prevGroup) bq.style.setProperty('margin-top', L + 'px', 'important');
        st.undo.push({ t: 'grp', cb, bq, cue, notes, nb: nb || cb });
        prevGroup = true;
      }
    }

    // ---------- walk the blocks ----------
    // A heading is never left at the bottom of a sheet with its text on the next one (the PDF has
    // break-after: avoid on h2-h6): when the block after it starts a new sheet, the heading moves too.
    const keepWithHeading = (prev, k) => {
      if (!prev) return false;
      const pv = vis(prev.block);
      if (!pv.matches('h2, h3, h4, h5, h6')) return false;
      const pt = relTop(pv);
      if (Math.max(0, Math.floor((pt + 0.5) / P)) !== k || pt <= start(k) + 0.5) return false;
      place(prev.block, pv, start(k + 1));
      return true;
    };
    let prev = null;
    const gaps = new Map();
    // > [!nextpage]: what follows starts on the next sheet (lastForced = the last sheet it opened)
    let forceNext = null, lastForced = 0;
    for (let idx = 0; idx < section.children.length; idx++) {
      const block = section.children[idx];
      // (a `# Title` marked to start a new page breaks right where it is, like a [!nextpage] above it)
      const autoBreak = breaksBefore(block);
      if (autoBreak || block.querySelector(':scope > .callout[data-callout="nextpage"]')) {
        const y = block.getBoundingClientRect().top - sizerTop();
        const k = Math.max(0, Math.floor((y + 0.5) / P));
        // (already in the gap before sheet k's body, with nothing of sheet k above it: sheet k is next)
        forceNext = k > 0 && y <= start(k) + 0.5 ? k : k + 1;
        // a summary just before it: on the bottom rows of the sheet the part above ends on (the same
        // rule as the summary at the end of the note), and the next part starts on the sheet after it
        // (the summary of the part this break ends: the last one since the part began, in a block of
        // its own or written inside the part's last group)
        let ms = null;
        if (cornell) {
          for (let p = block.previousElementSibling; p && !nextPageBlock(p); p = p.previousElementSibling) {
            const found = Array.from(p.querySelectorAll('.callout[data-callout="summary"]')).filter((x) => !x.closest('.markdown-embed:not(.lp-embed-copy)')).pop();
            if (found) { ms = found; break; }
            if (breaksBefore(p)) break;
          }
        }
        if (ms) {
          let usedEnd = 0;
          for (let p = block.previousElementSibling; p; p = p.previousElementSibling) {
            if (p.matches('.lp-sheet, .lp-hdr, .markdown-preview-pusher, .mod-header, .metadata-container') || p.querySelector(':scope > .callout[data-callout="summary"]')) continue;
            const v = vis(p);
            if (v.getBoundingClientRect().height) { usedEnd = bottomOf(v) - sizerTop(); break; }
          }
          const copy = ms.parentElement.querySelector(':scope > .cn-sum-sizer');
          const need = Math.max(sumMin, copy ? Math.round(copy.getBoundingClientRect().height / L) : 0);
          let j = Math.max(0, Math.floor((usedEnd - T) / P));
          const used = usedEnd > j * P + T ? j * P + Math.ceil((usedEnd - j * P - T) / L) * L : 0;
          if (used && j * P + E0 - (used + L) < need * L - 0.5) j++;     // + the blank line
          const bodyEnd = j * P + E0;
          let top = bodyEnd - Math.max(sumRows, need) * L;
          if (used > j * P) top = Math.min(Math.max(top, used + L), bodyEnd - need * L);
          for (const [name, val] of [['top', top + 'px'], ['bottom', 'auto'], ['height', bodyEnd - top + 'px'], ['min-height', '0px']]) {
            ms.style.setProperty(name, val, 'important');
            st.undo.push({ t: 'prop', el: ms, name });
          }
          forceNext = j + 1;
        }
        lastForced = Math.max(lastForced, forceNext);
        prev = null;
        if (!autoBreak) continue;
      }
      if (skip(block)) continue;
      if (forceNext != null && vis(block).getBoundingClientRect().height) { block._lpForce = forceNext; forceNext = null; }
      // a [!wide] straight under a sheet's `# Title` sits on the header's Cues | Notes row, as under
      // the note's title on sheet 1
      if (vis(block).matches('.callout[data-callout="wide"]') && block.previousElementSibling && pageTitle(block.previousElementSibling)) block._lpTopWide = true;
      let guard = 0, back = false;
      // (measured once per layout: place() sets the margin to 0, and a block can be placed twice)
      if (!gaps.has(block)) gaps.set(block, parseFloat(getComputedStyle(vis(block)).marginTop) || 0);
      const gap = gaps.get(block);
      const toNext = (v, k, target) => {                     // start `block` on sheet k + 1
        if (keepWithHeading(prev, k)) { back = true; return; }
        place(block, v, target);
      };
      while (guard++ < 40 && !back) {
        const v = vis(block);
        const r = v.getBoundingClientRect();
        if (!r.height) break;
        const t = r.top - sizerTop();
        const b = bottomOf(v) - sizerTop();

        if (block._lpForce != null) {
          // a [!wide] block that starts the page after [!nextpage] sits one row higher, on the header's
          // Cues | Notes row (it draws its own under its red line, like the essential question)
          const topWide = v.matches('.callout[data-callout="wide"]') && afterBreak(block);
          // a `# Title` after [!nextpage] goes in the sheet's title bar, at the very top of the sheet
          // (cornell-notes.css / lined-paper.css draw it there: it is moved up with `top`)
          const title = pageTitle(block);
          const target = title ? block._lpForce * P : start(block._lpForce) - (topWide ? L : 0);
          block._lpTopWide = !!(topWide || title);
          block._lpForce = null;
          place(block, v, target);
          continue;
        }
        const k = Math.max(0, Math.floor((t + 0.5) / P));
        if (k > 0 && t < start(k) - 0.5 && !block._lpTopWide) { place(block, v, start(k)); continue; }   // inside the header band
        // The blank line above a group belongs to the group (in the PDF it is padding on the group's
        // block, and a page never breaks between that padding and the group): a group that starts a
        // new sheet takes its blank line along, so it starts one row below the first body row.
        const next = start(k + 1) + (gap > T && !v.matches('.callout[data-callout="wide"]') ? L : 0);
        if (t >= end(k) - 0.5) { toNext(v, k, next); continue; }                     // inside the footer
        if (b <= end(k) + T) break;                                                  // fits

        // crosses the end of the body
        const isGroup = cornell && v.tagName === 'BLOCKQUOTE' && v.querySelector(':scope > .callout[data-callout="notes"]');
        if (isGroup) {
          const w = split(block, v, sizerTop() + end(k));
          if (w) { w._lpForce = k + 1; continue; }
        } else {
          // any other block (paragraph, list) breaks between its lines, like in the PDF: the lines
          // that don't fit continue at the top of the next sheet's body
          const c = cut(block, sizerTop() + end(k));
          if (c && c.kept) {
            const w = block.cloneNode(false);
            w.classList.add('lp-cont');
            w.classList.remove('lp-break-before');
            w._lpAfter = block;
            w.style.removeProperty('padding-top');
            w.append(c.first, ...c.after);
            block.after(w);
            st.undo.push({ t: 'cont', w });
            pushCut(c, block);
            w._lpForce = k + 1;
            continue;
          }
        }
        // can't be split here: start it on the next sheet. A group is moved even when it is taller
        // than a whole body, because at the top of a sheet it can be split (its notes then fill the
        // rest of that sheet and continue on the next one instead of running into the footer).
        if ((isGroup || b - t <= end(k) - start(k)) && t > start(k) + 0.5) { toNext(v, k, next); continue; }
        break; // taller than a whole body and can't be split: let it run
      }
      if (back) { idx = prev.idx - 1; prev = null; continue; }   // lay out again from the heading
      if (vis(block).getBoundingClientRect().height) prev = { idx, block };
    }

    // ---------- sheet count, summary, header labels ----------
    let maxB = 0;
    for (const block of Array.from(section.children)) {
      if (skip(block)) continue;
      const v = vis(block);
      if (v.getBoundingClientRect().height) maxB = Math.max(maxB, bottomOf(v) - sizerTop());
    }
    let n = Math.max(1, Math.floor((maxB - T) / P) + 1, lastForced + 1);
    // (the summary at the end of the note: not one written before a [!nextpage], placed above)
    const sum = Array.from(sizer.querySelectorAll('.callout[data-callout="summary"]')).filter((x) => !isMidSummary(x)).pop();

    // SUMMARY: always the last rows of the body of the last sheet.
    //   it needs its label row + every line of its text, and never less than --summary-min-rows (3);
    //   always at least ONE blank ruled line between the last notes and the summary;
    //   enough room   -> the full --summary-rows (5) rows at the bottom (more if its text needs them);
    //   a bit less    -> it shrinks to the rows that are left, down to what it needs;
    //   less than that-> a new sheet, where it takes its full rows at the bottom again.
    let sumTop = 0, sumH = 0;
    if (sum) {
      const copy = sum.parentElement && sum.parentElement.querySelector(':scope > .cn-sum-sizer');
      const textRows = copy ? Math.round(copy.getBoundingClientRect().height / L) : 0;
      const need = Math.max(sumMin, textRows);
      const sheetTop = (n - 1) * P;
      const used = maxB > sheetTop + T ? sheetTop + Math.ceil((maxB - sheetTop - T) / L) * L : 0;
      if (used && (n - 1) * P + E0 - (used + L) < need * L - 0.5) n++;     // + the blank line
      const bodyEnd = (n - 1) * P + E0;
      sumTop = bodyEnd - Math.max(sumRows, need) * L;
      if (used > (n - 1) * P) sumTop = Math.min(Math.max(sumTop, used + L), bodyEnd - need * L);
      sumH = bodyEnd - sumTop;
    }

    sizer.style.setProperty('min-height', n * P - G + 'px', 'important');   // no gap after the last sheet
    sizer.style.setProperty('height', n * P - G + 'px', 'important');
    st.undo.push({ t: 'prop', el: sizer, name: 'min-height' });
    st.undo.push({ t: 'prop', el: sizer, name: 'height' });

    if (sum) {
      for (const [name, val] of [['top', sumTop + 'px'], ['bottom', 'auto'], ['height', sumH + 'px'], ['min-height', '0px']]) {
        sum.style.setProperty(name, val, 'important');
        st.undo.push({ t: 'prop', el: sum, name });
      }
    }

    this.markPageTops(view, sizer, st, P, B, L);
  }
};
module.exports.paperClasses = paperClasses;   // (for the tests)
module.exports.insertBlock = insertBlock;
module.exports.TEMPLATES = TEMPLATES;
module.exports.colourRuns = colourRuns;
module.exports.setDateProperty = setDateProperty;
module.exports.formatDate = formatDate;
module.exports.isoDate = isoDate;
module.exports.addPageDate = addPageDate;
Object.assign(module.exports, { pageDatesFor, pageDatesMap, titleKeys });
module.exports.sectionDates = sectionDates;
module.exports.wrapSelection = wrapSelection;
module.exports.restyleLine = restyleLine;
module.exports.HOTKEYS = HOTKEYS;
module.exports.addPaperCommands = addPaperCommands;
module.exports.formatNoteText = formatNoteText;
module.exports.addRevised = addRevised;
module.exports.nameAndAliases = nameAndAliases;
module.exports.cornellCards = cornellCards;
module.exports.cueBlockText = cueBlockText;
module.exports.parseCueBlock = parseCueBlock;
module.exports.buildCardWrap = buildCardWrap;
module.exports.cueCardsNote = cueCardsNote;
module.exports.formatCard = formatCard;
module.exports.linkedPages = linkedPages;
module.exports.hardBreaks = hardBreaks;
Object.assign(module.exports, { subjectBase, folderTree, titled, titleFrom, subjectsCanvas, subjectsMasterPage, arrowOfCanvas, canvasOfArrow, EXAMPLE_NOTE, TEXT_SIZES, tintMarks, COMMAND_ICONS, commandIcon, STUDY_VAULT, hotkeyText, HOTKEY_FAMILIES, SYMBOLS, MATH_TEMPLATES, scriptText, chemFormula, inMath, diagramPageText, mermaidBlocks, cardId, nextReview, cardDue, gapQuote, draftQuestion, outline, diagramFrom, aiPrompt, aiAnswer, cueGroups, topicIndex, plainText, BOX_DAYS });
module.exports.fitOffscreen = fitOffscreen;
module.exports.cardNewLine = cardNewLine;
module.exports.textareaEditor = textareaEditor;
module.exports.sheetOrder = sheetOrder;
module.exports.layoutCards = layoutCards;
module.exports.fitCards = fitCards;
module.exports.drawArrows = drawArrows;
module.exports.markBullets = markBullets;
module.exports.noteThemeClasses = noteThemeClasses;
module.exports.frontmatterDate = frontmatterDate;
// ---------- the settings page: Settings → Lined Paper Pages ----------
class LinedPaperSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.showAdvanced = false;
  }

  display() {
    const { containerEl } = this;
    const pl = this.plugin;
    containerEl.empty();
    containerEl.createEl('p', {
      text: 'Lined Paper Pages ' + ((pl.manifest && pl.manifest.version) || '') + '. Changes show straight away. Use the ↺ button next to a setting to put it back to its default. '
        + 'Add  cssclasses: [lined-paper, cornell]  to a note\'s properties to use it.',
      cls: 'setting-item-description',
    });
    new Setting(containerEl)
      .setName('Reset everything')
      .setDesc('Put every setting on this page back to its default.')
      .addButton((b) => b.setButtonText('Reset all').setWarning().onClick(async () => {
        pl.settings = {};
        await pl.saveData(pl.settings);
        pl.applySettings();
        this.display();
      }));

    // (a few things to do from here)
    new Setting(containerEl)
      .setName('Hotkeys and a study vault')
      .setDesc('Every hotkey, by family; or make the folders, home page and template of a study vault (nothing of yours is changed).')
      .addButton((b) => b.setButtonText('Hotkeys').onClick(() => pl.showHotkeys()))
      .addButton((b) => b.setButtonText('Set up a study vault').onClick(() => pl.setupVault()));
    // the sections fold away (click a heading); a search finds a setting in any of them
    const open = this.openSections || (this.openSections = new Set(['Pages']));
    const rows = [];   // { el, sec, text }
    const heads = [];  // { el, sec }
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'lp-set-search';
    search.placeholder = 'Find a setting …';
    search.value = this.query || '';
    containerEl.appendChild(search);
    const refresh = () => {
      const q = (this.query || '').trim().toLowerCase();
      for (const r of rows) r.el.style.display = (q ? r.text.includes(q) : open.has(r.sec)) ? '' : 'none';
      for (const h of heads) {
        const any = rows.some((r) => r.sec === h.sec && r.text.includes(q));
        h.el.style.display = !q || any ? '' : 'none';
        h.el.classList.toggle('lp-set-open', q ? any : open.has(h.sec));
      }
    };
    search.addEventListener('input', () => { this.query = search.value; refresh(); });
    let inAdvanced = false, sec = '';
    for (const def of SETTINGS) {
      if (def.section) {
        inAdvanced = !!def.advanced;
        sec = def.section;
        const head = new Setting(containerEl).setHeading().setName(def.section);
        head.settingEl.classList.add('lp-set-heading');
        const name = def.section;
        head.settingEl.addEventListener('click', () => { if (open.has(name)) open.delete(name); else open.add(name); refresh(); });
        heads.push({ el: head.settingEl, sec: name });
        if (inAdvanced) {
          const adv = new Setting(containerEl)
            .setName('Show advanced settings')
            .setDesc(def.desc)
            .addToggle((t) => t.setValue(this.showAdvanced).onChange((on) => { this.showAdvanced = on; this.display(); }));
          rows.push({ el: adv.settingEl, sec, text: 'show advanced settings ' + String(def.desc || '').toLowerCase() });
        } else if (def.desc) head.setDesc(def.desc);
        continue;
      }
      if (inAdvanced && !this.showAdvanced) continue;
      const stored = pl.settings[def.key];
      const value = stored === undefined ? def.def : stored;
      const row = new Setting(containerEl).setName(def.name);
      if (def.desc) row.setDesc(def.desc);
      rows.push({ el: row.settingEl, sec, text: (def.name + ' ' + (def.desc || '') + ' ' + sec).toLowerCase() });
      if (def.type === 'toggle') {
        row.addToggle((t) => t.setValue(value).onChange((on) => pl.setSetting(def.key, on === def.def ? undefined : on)));
      } else if (def.type === 'slider') {
        const show = (v) => (def.pct ? Math.round(v * 100) + '%' : v + (def.unit || ''));
        let label;
        row.addSlider((sl) => sl.setLimits(def.min, def.max, def.step).setValue(value).setDynamicTooltip()
          .onChange((v) => { label.setText(show(v)); pl.setSetting(def.key, v === def.def ? undefined : v); }));
        label = row.controlEl.createSpan({ text: show(value), cls: 'lp-setting-value' });
        row.controlEl.prepend(label);
      } else if (def.type === 'color') {
        row.addColorPicker((c) => c.setValue(value).onChange((v) => pl.setSetting(def.key, v)));
        if (stored === undefined) row.descEl.createDiv({ text: 'Default (follows the theme)', cls: 'lp-setting-default' });
      } else if (def.type === 'select') {
        row.addDropdown((d) => {
          for (const [o, label] of Object.entries(def.options)) d.addOption(o, label);
          d.setValue(def.options[value] ? value : def.def);
          d.onChange((v) => pl.setSetting(def.key, v === def.def ? undefined : v));
        });
      } else if (def.type === 'font') {
        // a list of fonts, plus any other font installed on the computer
        const other = stored !== undefined && !FONTS.includes(stored);
        row.addDropdown((d) => {
          for (const f of FONTS) d.addOption(f, f + (FONTS.indexOf(f) >= FONTS.length - 3 ? ' (installed)' : ''));
          d.addOption('__other', 'Other (type a name)…');
          d.setValue(other ? '__other' : value);
          d.onChange(async (v) => {
            if (v === '__other') { this.otherFont = def.key; this.display(); return; }
            this.otherFont = null;
            await pl.setSetting(def.key, v === def.def ? undefined : v);
          });
        });
        if (other || this.otherFont === def.key) {
          row.addText((t) => t.setPlaceholder('Font name').setValue(other ? stored : '')
            .onChange((v) => pl.setSetting(def.key, v.trim() ? v.trim() : undefined)));
        }
      } else {   // text
        row.addText((t) => {
          t.setPlaceholder(def.def).setValue(stored || '').onChange((v) => pl.setSetting(def.key, v.trim() ? v.trim() : undefined));
          if (def.secret && t.inputEl) t.inputEl.type = 'password';
        });
        if (def.key === 'ai-key') {
          row.addButton((b) => b.setButtonText('Check').onClick(async () => {
            try { await pl.gemini('Reply with the word OK.'); new Notice('Lined Paper Pages: the Gemini key works'); } catch (e) { new Notice('Lined Paper Pages: Gemini: ' + (e && e.message ? e.message : e)); }
          }));
        }
      }
      row.addExtraButton((b) => b.setIcon('rotate-ccw').setTooltip('Back to default').onClick(async () => {
        await pl.setSetting(def.key, undefined);
        this.display();
      }));
    }
    refresh();
  }
}
