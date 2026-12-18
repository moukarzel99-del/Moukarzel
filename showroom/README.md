# Residence showroom

An immersive 3D website for a property developer: a gallery hall of projects,
a building you can turn around, a "choose your home" view of the facade, a
cut-away floor plan, and a room-by-room walkthrough with a plan beside it.

It is a separate site from the ordering app in the rest of this repository and
shares no code with it.

## Run it

It is plain static files with no build step. Serve this folder with any static
server and open it:

```bash
cd showroom
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. To put it online, upload the folder as it
is to any static host.

## Change the content

Everything you would normally edit is in `content.js`:

- `brand`: the name, the line of text in the entrance hall, and the contact
  details shown under "Arrange a visit".
- `projects`: one entry per building. Each sets its name, place, number of
  floors and homes per floor, the setting around it, and which homes are
  reserved or sold.

The names in there now are placeholders.

## How it is put together

| File | What it does |
| --- | --- |
| `index.html`, `styles.css` | The page and its text overlays |
| `js/app.js` | Routing, transitions between views, buttons and panels |
| `js/engine.js` | Renderer, frame loop, animation and pointer input |
| `js/hall.js` | The entrance corridor and the wall of frames |
| `js/building.js`, `js/exterior.js` | The buildings and their settings |
| `js/plan-a.js` | One floor plan: rooms, walls, furniture, standing points |
| `js/apartment.js`, `js/furnish.js` | The cut-away model and the walkthrough |
| `vendor/` | three.js r170 (MIT licence) |

Every home currently opens the same sample plan (`plan-a.js`). To add another,
copy that file, change the rooms and walls, register it in `plans` at the top
of `js/app.js`, and point a project at it with `plan: 'B'` in `content.js`.

Each view has its own address, for example `#orchard`, `#orchard-homes`,
`#orchard-2` and `#orchard-2-salon`, so any screen can be linked to directly.
