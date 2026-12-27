# Publishing

Publishing prepares your projects for model sites such as MakerWorld: each listing holds the texts, images and checklist the platform asks for, next to the project they describe.

**The app never uploads anything.** It builds the listing and checks it; you post it to the site yourself, and mark it published here afterwards.

The module is off by default. An admin turns it on with the **Publishing** switch in [Settings → General](Settings-General.md#general); off, its item and pages are hidden and their data is kept.

## Publishing list

The list shows every listing: the project's number and name, its platform, its status (**Preparing**, **Ready**, **Published** or **Changed since published**), how many required checks are still missing, when it was published, and a link to the page on the site once it has one. Search, filters and the sort are in the bar above the list, as on every list.

**Add projects** opens a window with two fields: the **Platform** (one picked) and the **Projects** to publish, searched and picked one by one. It offers only the projects you can change and that have no listing on that platform yet. Saving opens the new listing when you added one project; when you added several, the list stays and says how many were added, such as **3 projects added.**

A row you can change has **Remove**, which asks first: **Remove the listing?** The texts, image choices and checklist are deleted. The project, its files and the page on the site stay.

## A listing

Each listing belongs to one project and one platform. Its page holds its texts, images and checklist; opening it from the list shows its title and status, a link back to the list and a link to the project.

### The listing's texts and fields

One form with the one save bar at the bottom, in two cards:

- **Listing**: **Title** and **Description** (the description is markdown, with a preview beside the editor). Under the title and the tag field, the characters used of the platform's limit (**42 / 50**); a longer text still saves and says it is too long. **Tags** are pills you add one by one and take off with the **x**. **Category**, **Licence** and **Visibility** are picked from the platform's lists when it has them, typed when it does not. **Source** is **Original** or **Remix**; Remix asks for the source model's link. **Files** are the project's model files as checkboxes. The platform's options are switches (MakerWorld: **Exclusive program**, **Made mainly with AI**).
- **Print profile**: a switch. On, it asks for the **Profile file** (one of the listing's 3MFs), its **Profile title** and **What to know**; beside the file, what the 3MF itself says: its slicer, printer, plates, print time and filament presets.

**Fill from the project** puts the project's description and a short list of its facts (materials, plates, print time, filament in grams) into the description; with text already typed it asks **Replace the description?** first. It needs no AI. Saving changes the listing only — the project itself never changes. Without the right to change it, everything is read-only and there is no save bar.

### The listing's images

The **Images** card sorts the listing's pictures into one group per role, each with its count against what the platform asks (MakerWorld: **1 of 1** cover, **3 of 3** real photos):

- **Cover**: the main picture of the listing. MakerWorld asks for one, and its shape rules (4:3 or 3:4) are shown on the tile when the picture doesn't match — the app doesn't crop.
- **Real photos**: photos you took of your own print, the whole object, from different angles. The site counts these, not renders.
- **Profile photos**: only with a print profile (the **With a print profile** switch on). The same picture can be a real photo and the profile photo at once (**Move to…** → **Also use as profile photo**).
- **Renders**: pictures made on the computer. They never count as real photos.

Each tile has the full-screen viewer, **Move to…** (another role), left and right to order, and remove. Remove takes the picture out of the listing only — the file on disk is never deleted or replaced.

**Add images** in a group takes the project's own images (search, several at a time) or **Upload**: uploads land in the project's `photos` folder (`renders` for renders), made when missing; a name that already exists gets a number, never a replace. The picture's size is read in the browser and saved with the listing. SVG and GIF can't be a cover or a photo, so they aren't offered there.

An image whose file is gone shows a placeholder and its name, with remove. A project on an offline workstation offers only the images the server has, and uploads are off until the device is back. All of it is part of the page's form and the one save bar.