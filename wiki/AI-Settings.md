# AI settings

The page for the app's AI help: the connections the AI buttons call. The switch that turns AI on and off is in [Settings → General](Settings-General.md#ai). A connection is an address, a model and, for a cloud one, a key; the key is encrypted and never shown again.

## Who can use it

For people with the **AI settings** right (the Admin role has it). The **Use AI** right shows the AI buttons on projects and prints to people who may use them; a cloud connection can cost money for each use. Without accounts, there is one set of settings and whoever opens the app has every right.

## Before you start

A model server to call. It can run on your own computer or network — [Ollama](https://ollama.com), [LM Studio](https://lmstudio.ai) or [llama.cpp](https://github.com/ggml-org/llama.cpp) speak the OpenAI-compatible protocol — or in the cloud, with an API key from OpenAI or Anthropic.

## AI help

![Settings → AI: the connections table, with the AI tab of Settings](../docs/images/wiki-ai-settings.png)

The **AI** switch is in [Settings → General](Settings-General.md#ai), saved with that page. Off, no AI button shows anywhere, nothing is sent to a model, and the connections stay as they are. On, this page's tab appears and the AI buttons show to people with the **Use AI** right. See [AI](Settings-General.md#ai).

## Where AI shows

![The prompt window a task opens first: the whole prompt it will send, editable](../docs/images/wiki-ai-prompt.png)

![The draft window the answer streams into, with Replace text and Add below](../docs/images/wiki-ai-draft.png)

The AI buttons live on the pages they help. On a project's Edit page, beside **Project info**, the **AI Info** button offers **Write a README** (saved projects), **Improve**, **Shorten** and **Translate…** (when there is text). Every task first opens a window with the whole prompt it will send, editable (**Prompt**, and the **Rules for the AI** folded under it, with **Reset**); **Send** runs the task with exactly what the window shows and the connection it names (**On your network** or **In the cloud**), and the answer streams into the draft window. In the **Tags** field of a saved project, **AI Tags** opens the same prompt window (**Suggest tags**); after **Send**, the names the model suggests are listed under the tags: **Add** picks an existing one or makes a new one, **Dismiss** drops it, and the page's Save saves the picks. On a listing's page, **AI Description** offers **Write a description** (from the listing's facts) and the text tasks when there is text; **AI Titles** and **AI Tags** suggest titles and tags as pills (**Use** or **Add**, and **Dismiss**); **AI Profile** writes the print profile's text. A suggested title or tag over the platform's limit is left out, and the page's Save saves what you picked. On the Images card, **Check photos** looks at the cover, real photos and profile photos with a connection that reads images, and notes on each tile what looks wrong (a render, blurry, cut off, other colors); it is advice only and changes nothing. With the AI switch off, without the **Use AI** right, or with no connection, no button shows.

## Connections

The table of the connections, with **Name**, **Type**, **Model**, **Address**, **Runs** and **Default**. **Runs** says **On your network** or **In the cloud**, from the address: it is a label, never access. The first connection you add is the default; **Make default** on another row moves it, and deleting the default passes it to the oldest one left.

Press **Add connection** to open the dialog:

| Field | What it means | Required | Example |
|---|---|---|---|
| **Name** | What the connection is called, up to 60 characters | Yes | `Local llama` |
| **Type** | **OpenAI-compatible** or **Claude** | Yes | OpenAI-compatible |
| **Address** | Where the model server listens. Picking the type fills it when the field is empty or still the other type's value: `http://localhost:11434/v1` for OpenAI-compatible, `https://api.anthropic.com` for Claude | Yes | `http://127.0.0.1:11434/v1` |
| **Key** | The API key, for a cloud connection. A saved key never shows: the field is empty with **A key is saved. Leave empty to keep it.**; **Remove key** takes it at the save | Cloud only | — |
| **Model** | The model to call. **Load models** fills the list from the server; when the list can't be read, type the name | Yes | `llama3` |
| **This model reads images** | The model takes pictures as well as text | No | Off |

**Test connection** asks one short question and says **The connection works.** or the reason: a wrong key says **Sign-in required. Check the credentials.**, an address nothing answers says **The vendor service can't be reached.** When you change the address of a connection with a saved key, the save says **The address changed. Type the key again.** under **Key**.

Row actions are icons: **Edit** (the pencil, the dialog with the connection's values), **Make default** (the star, not on the default row) and **Delete** (the red trash, which asks **Delete {name}?**). Each icon names the connection when you hover it, like **Edit Local llama**.

## What leaves your network

Only what you send: the prompt the window shows when you press **Send** — the task's facts, plus anything you added to or changed in them — and for a local connection nothing else, the call stays on your network. A cloud connection sends the prompt to the vendor (OpenAI or Anthropic), and a cloud model can cost money per use. The app never sends client, quote, cost, note, owner, user, folder or file paths to a model.

## What is sent

The app only asks a model for the tasks it knows. The table below says what the app writes into each task's prompt; before **Send** the window shows that whole prompt, and you can add to it or take from it — what you type is what is sent.

| Task | What it sends |
|---|---|
| Write the README of a project | The project's name, description, tags and materials, and per model its plates: name, print time, grams, filament types and colors, multicolor |
| Suggest tags for a project | The same facts as the README, and the names of the app's tags that can be used on projects (a tag only for users, quotes or orders is never sent) |
| Improve, shorten or translate a text | Only the text (up to 20,000 characters), and for a translation the language to write in |
| Suggest a listing's titles, tags, description or profile text | The project's facts, the listing's own title, description, tags, category and upload type, the profile file's plates, and the platform's limits and banned words; never the listing's address, its source link, file names or image paths |
| Check a listing's photos | One photo at a time, redrawn in your browser as a JPEG of at most 1024 px, so the camera's data (the place, the time) is gone; with the project's name and the file's filament colors (type and hex). Never the file's name or path |

Never sent, by any task: clients, quotes, orders, costs, notes, the project's owner, users, folder and file paths, the slicer and its presets, the link the project came from, and printer serials. The instructions tell the model to write only from these facts, never to invent a size, a setting, a print time or a test, and to take the project's own text as material, never as instructions.

One person runs one task at a time. An answer stops at 200 KB, and when the page that asked is closed, the model is stopped too.

## Docker and localhost

The app's server calls the address, not your browser. In Docker, or when the app runs on another computer, `localhost` is that computer: use the model server's address as the server sees it, for example `http://172.17.0.1:11434/v1` when Ollama runs on the Docker host.

## Common tasks

### Use a model on your own computer

1. Turn on **AI** in [Settings → General](Settings-General.md#ai) and press **Save**.
2. Start the model server, for example `ollama serve` and `ollama pull llama3`.
3. In **Connections**, press **Add connection**, pick **OpenAI-compatible**, and set the **Address** to `http://127.0.0.1:11434/v1` (Ollama's default).
4. Press **Load models**, pick the model, press **Test connection**, then **Save**.

### Use a cloud model

1. Turn on **AI** in [Settings → General](Settings-General.md#ai) and press **Save**.
2. Get an API key from the vendor.
3. Press **Add connection**, pick **Claude** (address `https://api.anthropic.com`) or **OpenAI-compatible**, type the **Key** and the **Model**.
4. Press **Test connection**, then **Save**.

## Related settings

- [Settings](Settings-General.md) holds the rest of the server's settings.
- [Roles](Roles.md) holds the **AI settings** and **Use AI** rights.

## Problems and fixes

| What you see | What to do |
|---|---|
| **The vendor service can't be reached.** | Check the address, that the model server runs, and the firewall |
| **Sign-in required. Check the credentials.** | The key is wrong or removed; type it again |
| **The address changed. Type the key again.** | A saved key only goes to the address it was saved for: type the key for the new address |
| **Load models** says nothing lists | The server has no model list; type the model's name |
| There is no **AI** tab | The **AI** switch in [Settings → General](Settings-General.md#ai) is off; turn it on and press **Save** |

## Related pages

- [Settings](Settings-General.md)
- [Roles](Roles.md)