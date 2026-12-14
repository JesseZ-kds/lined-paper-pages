# Setting up Obsidian for Lined Paper Pages

A checklist, top to bottom, for a new vault (or one you already use). Everything here is a setting
you change once. Each says where it is and what to set it to; **on** and **off** are switches.

## 1. Install the plugin

1. Close Obsidian.
2. Copy `main.js`, `manifest.json` and `styles.css` into
   `your vault/.obsidian/plugins/lined-paper-pages/` (make the folder if it is not there):
   ```
   cd ~/Downloads
   mkdir -p "/path/to/your vault/.obsidian/plugins/lined-paper-pages"
   cp main.js manifest.json styles.css "/path/to/your vault/.obsidian/plugins/lined-paper-pages/"
   ```
3. Open Obsidian: **Settings → Community plugins → Restricted mode: off** (*Turn on community
   plugins*), then **Lined Paper Pages: on**.
4. A new version later: copy the three files again, then turn **Lined Paper Pages** off and on (or
   restart Obsidian). A short note says what is new.

## 2. Set up the vault (once)

**Ctrl+P → Paper: set up a study vault.** Type your subjects (English, History, Science, Maths …),
leave *Also set Obsidian's Templates folder* ticked, **Set up**. It makes only what is not there:

```
Home                 your start page
Subjects/            a folder for each subject (and in each, a folder for each unit,
                     or Sem 1 / Sem 2 with the units in them)
Definitions/  Quotes/  Diagrams/  Cue cards/  Templates/  Attachments/
```

Then **the bookshelf icon** on the left (*Paper: subjects*) opens your subjects beside the files.

## 3. Obsidian's settings

### Editor

| Setting | Set to | Why |
| --- | --- | --- |
| Default editing mode | **Live Preview** | You see the page as it will look while you write. |
| Strict line breaks | **off** | Each line you type is its own ruled line, as on paper. (On: lines join into one paragraph in reading view and the PDF.) |
| Readable line length | **on** | The page keeps the width of a sheet of paper. |
| Show line numbers | **off** | Not on paper. |
| Show indentation guides | **on** | Bullets under bullets stay easy to follow. |
| Fold heading / Fold indent | **on** | Fold a long topic away while you write. |
| Spellcheck | **on**, with your language (English (UK) / (Australia)) | |
| Auto pair brackets / Markdown syntax | **on** | |
| Properties in document | **Visible** | A note's date and *cssclasses* are its properties. |

### Files and links

| Setting | Set to | Why |
| --- | --- | --- |
| Default location for new notes | **Same folder as current file** | A new lesson goes in the unit you are in. |
| Default location for new attachments | **In the folder specified below → Attachments** | Pasted pictures in one place. |
| New link format | **Shortest path when possible** | |
| Use [[Wikilinks]] | **on** | Definitions, quotes and the master page link with them. |
| Automatically update internal links | **on** | Rename a note or folder and every link (and the master page) follows. |
| Detect all file extensions | **on** | PDFs, slides and other files show in Subjects too. |
| Confirm file deletion | **on** | |
| Deleted files | **Move to system trash** (or Obsidian trash) | Nothing is lost by mistake. |

### Appearance

| Setting | Set to | Why |
| --- | --- | --- |
| Base color scheme | **Adapt to system** (or Dark) | Lined paper follows it (*Settings → Lined Paper Pages → Light or dark paper* to fix one). |
| Themes | **AnuPpuccin** | Its colours are used by Subjects, the arrows and the canvas. |
| Show inline title | **on** | The master page uses it as its title (lined-paper notes hide it: they have their own title bar). |
| Show tab title bar | **on** | |
| CSS snippets | **off** for old *lined-paper* / *cornell-notes* snippets | The plugin has them built in; Obsidian tells you if one is still on. |

### Core plugins

| On | Off (not needed) |
| --- | --- |
| Templates (folder: **Templates**) · Canvas · **Bases** (a table of each subject's notes) · Outline · Backlinks · Bookmarks · Page preview · Workspaces · Command palette · File explorer · Search · Daily notes (folder: **Daily**; with Calendar, a title bar's date opens its day) | Random note · Slides · Publish · Sync (unless you pay for it) |

### Hotkeys

Leave them as they are: the plugin's are grouped (Alt = insert, Ctrl+Alt = pens, Alt+Shift =
highlighters, Ctrl+Alt+Shift = marks, Ctrl+Shift = study). **Paper: hotkeys** (or **?** on the
toolbar) lists them all. If one clashes with another plugin, change it in **Settings → Hotkeys**
(search *Lined Paper*).

## 4. AnuPpuccin (Style Settings)

Install **Style Settings** (Community plugins) to change AnuPpuccin's options, then
**Settings → Style Settings → AnuPpuccin**:

| Option | Set to | Why |
| --- | --- | --- |
| Rainbow Folders → Rainbow style | **Simple** (or Full) | Each subject its own colour in Subjects; its units shades of it. |
| Rainbow Folders → Enable collapse icon recolor | **on** | The arrows take the subject's colour (or the one you chose). |
| Enable file icons | **on** (if you like) | |

## 5. Other community plugins that work with it

- **Editing Toolbar**: its bar stays clear of the Lined Paper toolbar; its highlights are kept.
- **Calendar**: a month in the sidebar; a day opens its daily note. Click the date in a note's title bar and the same day's note opens (Shift + click changes the date). Set the daily notes' folder and template in *Settings → Daily notes*.
- **Commander**: put any *Paper:* / *Insert:* command on a button; each has its own icon.
- **Style Settings**: AnuPpuccin's options, and every Lined Paper option too.
- Not needed: anything that also draws lined paper or Cornell notes (two would fight).

## 6. Lined Paper Pages' own settings

**Settings → Lined Paper Pages** (search at the top). The ones to look at first:

| Section | Setting | Suggested |
| --- | --- | --- |
| Pages | A4 pages in reading view | **on**: reading view is exactly the PDF |
| Pages | Light or dark paper | Follow Obsidian's theme |
| Pen and paper | Pen, paper, bullets | as you like |
| Toolbar | Toolbar · Where | **on** · top right (or a bottom corner) |
| Subjects | Folder of your subjects | **Subjects** |
| Subjects | Show only | empty (all), or **Sem 1** / **Sem 2** for the semester you are in |
| Subjects | Master page and a base for each subject | **on** (and Bases on in Core plugins) |
| Cue cards | Card size · Answers | Standard · on the back (double-sided) |
| Revision and AI | Gemini API key | only if you want Ask AI (free key from Google AI Studio) |
| What's new | Say which version is running each time | **off** (only once after an update) |

## 7. Printing to PDF

**⋯ → Export to PDF**: **Page size A4**, **Margin: None**, **Downscale 100 %**, **Include file name:
off**. Cue cards the same, then print double-sided, flipped on the **long edge**.

## 8. Every day

- **Subjects** (bookshelf icon): your subjects, units and notes; right-click a unit for **New
  note**. **Show: Sem 1 / Sem 2** at the top of the master page (*Subjects*) to see one semester.
- **Alt+L** a Cornell page, **Alt+N** a cue + notes, **Alt+U** a question for the line you are on.
- **Ctrl+Shift+S** study the cue cards due today.
