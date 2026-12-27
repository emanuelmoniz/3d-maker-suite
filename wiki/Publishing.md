# Publishing

Publishing prepares your projects for model sites such as MakerWorld: each listing holds the texts, images and checklist the platform asks for, next to the project they describe.

**The app never uploads anything.** It builds the listing and checks it; you post it to the site yourself, and mark it published here afterwards.

The module is off by default. An admin turns it on with the **Publishing** switch in [Settings → General](Settings-General.md#general); off, its item and pages are hidden and their data is kept.

## Publishing list

![The Publishing list: every listing with its platform, status and missing checks](../docs/images/publishing.png)

The list shows every listing: the project's number and name, its platform, its status (**Preparing**, **Ready**, **Published** or **Changed since published**), how many required checks are still missing, when it was published, and a link to the page on the site once it has one. Search, filters and the sort are in the bar above the list, as on every list; the **#** column filters a range like the other numbered lists, so project 12 filters with `12..12`. From the project's page, **Publish** starts a listing on the first platform and opens it, and **Publishing** opens this list filtered to that project's listings only.

**Add projects** opens a window with two fields: the **Platform** (one picked) and the **Projects** to publish, searched and picked one by one. It offers only the projects you can change and that have no listing on that platform yet. Saving opens the new listing when you added one project; when you added several, the list stays and says how many were added, such as **3 projects added.**

A row you can change has a trash icon in its corner, which asks first: **Delete the listing of Widget?** The listing's texts, image choices and checklist are deleted. The project, its files and the page on the site stay. Tick rows and **Delete 2** deletes them together, with **Manage** on Projects; the ones a delete can't do stay ticked and are named.

## A listing

Each listing belongs to one project and one platform. Its page holds its texts, images, checklist and the publish steps; opening it from the list shows its title and status, a link back to the list and a link to the project.

### The listing's texts and fields

One form with the one save bar at the bottom, in two cards:

- **Listing**: **Title** and **Description** (the description is markdown, with a preview beside the editor). Under the title and the tag field, the characters used of the platform's limit (**42 / 50**); a longer text still saves and says it is too long. **Tags** are pills you add one by one and take off with the **x**. **Category**, **Licence** and **Visibility** are picked from the platform's lists when it has them, typed when it does not. **Source** is **Original** or **Remix**; Remix asks for the source model's link. **Files** is a file picker (**Pick a file** and **Add**, the same as the print setup): only the files not added yet are offered, and the ones added stand as rows under it, each with its **Remove**. The platform's options are switches (MakerWorld: **Exclusive program**, **Made mainly with AI**).
- **Print profile**: a switch. On, it asks for the **Profile file** (one of the listing's 3MFs), its **Profile title** and **What to know**; beside the file, what the 3MF itself says: its slicer, printer, plates, print time and filament presets.

**Fill from the project** puts the project's description and a short list of its facts (materials, plates, print time, filament in grams) into the description; with text already typed it asks **Replace the description?** first. It needs no AI. Saving changes the listing only — the project itself never changes. Without the right to change it, everything is read-only and there is no save bar.

With AI on and the right to use it, the listing has AI buttons like the project's form: **AI Description** beside **Fill from the project** offers **Write a description** (from the listing's facts) and, with text typed, **Improve**, **Shorten** and **Translate…**; **AI Titles** under the title and **AI Tags** in the tags field suggest names as pills with **Use** or **Add**, and **Dismiss**; **AI Profile** in the print profile writes its text (the title on the first line, then the note). Each opens the prompt window first — **Send** runs it with what it shows — and the answer lands in the form, saved only by the page's Save. A suggested title or tag over the platform's limit is left out. See [AI settings](AI-Settings.md).

### The listing's images

![A listing's page: its texts and fields, its images, its checklist and the publish steps](../docs/images/wiki-listing.png)

![The Images card: one group per role, each with its count against what the platform asks](../docs/images/wiki-listing-images.png)

The **Images** card sorts the listing's pictures into one group per role, each with its count against what the platform asks (MakerWorld: **1 of 1** cover, **3 of 3** real photos):

- **Cover**: the main picture of the listing. MakerWorld asks for one, and its shape rules (4:3 or 3:4) are shown on the tile when the picture doesn't match — the app doesn't crop.
- **Real photos**: photos you took of your own print, the whole object, from different angles. The site counts these, not renders.
- **Profile photos**: only with a print profile (the **With a print profile** switch on). The same picture can be a real photo and the profile photo at once (**Move to…** → **Also use as profile photo**).
- **Renders**: pictures made on the computer. They never count as real photos.

Each tile has the full-screen viewer, **Move to…** (another role), left and right to order, and remove. Remove takes the picture out of the listing only — the file on disk is never deleted or replaced.

**Add images** in a group takes the project's own images (search, several at a time) or **Upload**: uploads land in the project's `photos` folder (`renders` for renders), made when missing; a name that already exists gets a number, never a replace. The picture's size is read in the browser and saved with the listing. SVG and GIF can't be a cover or a photo, so they aren't offered there.

With AI on and a connection that reads images, the cover, real photos and profile photos groups have **Check photos**. It opens the prompt window first (**Send 3 photos to {name}?**, the prompt editable, the same one for every picture), and nothing leaves until **Send**. Then the pictures go one after the other (**Stop** ends it): each is redrawn in your browser as a small JPEG, which drops what the camera wrote in the file, such as the place it was taken, and sent with the file's filament colors. A note on the tile says what the AI found: **Looks like a render**, **Looks blurry or dark**, **Part of the object seems cut off**, **The colors look different from the file**, or **Nothing found**. It is only advice (**AI can be wrong. You decide.**): it never ticks or unticks a checklist line, changes a role or saves anything, and the notes go when you leave the page. Without a connection that reads images (**This model reads images** in [AI settings](AI-Settings.md)) the group says so instead of showing the button.

An image whose file is gone shows a placeholder and its name, with remove. A project on an offline workstation offers only the images the server has, and uploads are off until the device is back. All of it is part of the page's form and the one save bar.

### The listing's checklist

![The Checklist card: the platform's rules on the form's values, by group and level](../docs/images/wiki-listing-checklist.png)

The **Checklist** card runs the platform's rules on the form's current values, so it follows your typing: a line is done, or it says what is missing (**1 of 3 real photos**). It comes right after the **Listing** card at the full width of the form, its lines in two columns on a wide window and one on a narrow one, and starts open while a required rule is missing.

Three groups — **Required**, **Recommended**, **Optional** — each with its count done. A line links to its field or image group and jumps to it. Ticked lines (a `confirm` rule, such as the cover matching the real print) are checkboxes you tick yourself; they save with the page's one save bar. A banned word found in your profile title shows the word and offers **This is fine**, which ticks it too. Icon and text both say the state, never color alone. A rule the site hasn't confirmed says **Not confirmed by the site** and counts as recommended whatever its level.

Under the list: **Rules checked on** the day the platform's rules were last compared with the sources, and the sources themselves as links in a new tab.

#### MakerWorld's rules

| Rule | Level |
| --- | --- |
| Title is filled in and within 50 characters | Required |
| Category, licence and visibility are chosen; description is filled in | Required |
| Tags: each within 100 characters, at most 10 | Required |
| Model files are an accepted format (3MF, STL, STEP, OBJ, …) | Required |
| At least 1 cover and 3 real photos | Required |
| Cover shows the complete model and matches the print *(tick)* | Required |
| Photos are real, of your own print, from different angles *(tick)* | Required |
| Photos are finished, complete and sharp, not cropped *(tick)* | Required |
| With a profile: 3MF profile file, profile photo, title without banned words, photo shows the file's colors *(tick)* | Required |
| Remix: source link and a licence that allows it *(tick)* | Required |
| Made mainly with AI: labelled *(tick)* | Required |
| Exclusive program: its rules *(tick)* | Required |
| Tags filled in; at least one successful print of the model | Recommended |
| Files are your own design | Recommended |
| Cover is 4:3 or 3:4 — not confirmed by the site | Recommended |
| With a profile: cloud slice limits (Bambu presets, under 5 min per plate) *(tick)* | Recommended |
| Extras: bill of materials, assembly guide, video *(tick)* | Optional |

Sources, compared on 2026-12-27; the card links them in a new tab:

- [Model upload guidelines](https://wiki.bambulab.com/en/makerworld/tutorials/model-upload-guidelines)
- [How to upload models](https://wiki.bambulab.com/en/makerworld/tutorials/how-to-upload-models)
- [Print profile upload](https://wiki.bambulab.com/en/makerworld/tutorials/print-profile-upload)
- [Exclusive model guideline](https://wiki.bambulab.com/en/makerworld/tutorials/exclusive-model-guideline)
- [MakerWorld news](https://makerworld.com/en/community/post/1934883)
- [Community guidelines](https://makerworld.com/en/community-guidelines)

### Publish

The **Publish** card under the form is the step you do on the site, in the order of its form:

- A copy button per text comes first: the title, the tags and the description on one line, each button off while its field is empty. The description has **Copy with formatting** (its headings, lists and links as they show) and **Copy as Markdown** (the markdown source). With a print profile, a second line holds its title and its **What to know**.
- **Download files**: the listing's models and images as one zip named after the project, with `listing.md` holding its texts.
- **MakerWorld** opens the site in a new tab.

The card works on the saved listing: with changes you have not saved it says **Save your changes first.** Required checks still open are a note (**3 required items are still open.**) that blocks nothing.

**Mark as published** asks the page's address (you can leave it empty) and marks the listing published now, taking the fingerprints of its files. Published, the card shows the date and a link to the page on the site. When a model file changes after publishing, the status becomes **Changed since published** and the card says the files changed after you published: upload them again, then **Mark this version as published**. **Not published any more** takes the mark away and keeps the address.
