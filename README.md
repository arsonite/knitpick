<a name="readme-top"></a>

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/arsonite/knitpick">
    <img src="public/favicon.svg" alt="project icon" width="80" height="80">
  </a>

<h1 align="center">knitpick</h3>

  <p align="center">
    A digital wardrobe: every piece of clothing with its own data, outfits made of slotted clothing, dressing by drag and drop and outfit suggestions that know the weather and your style.
    <br />
    ·
    <a href="https://github.com/arsonite/knitpick/issues">Report Bug</a>
    ·
    <a href="https://github.com/arsonite/knitpick/issues">Request Feature</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<summary>Table of Contents</summary>
<ol>
  <li><a href="#about">About</a></li>
  <li><a href="#roadmap">Roadmap</a></li>
  <li><a href="#data-model">Data model</a></li>
  <li><a href="#getting-started">Getting started</a></li>
  <li><a href="#contributing">Contributing</a></li>
  <li><a href="#license">License</a></li>
  <li><a href="#contact">Contact</a></li>
</ol>

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

-   [![React][React.js]][React-url]
-   [![TypeScript][TypeScript]][TypeScript-url]
-   [![Vite][Vite]][Vite-url]
-   [teatype](https://github.com/arsonite/teatype) components and its HSDB (Python) as server

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ABOUT -->

## About

> **Status: built, except the ChatGPT integration** (deferred, see the [roadmap](#roadmap)). Tested in desktop Chromium against a real HSDB server; not yet on an iPhone.

knitpick is a phone-first wardrobe app. You keep what you own, dress yourself by dragging clothing into an outfit, and let the app suggest what to wear today. It follows the same architecture as [tickfit](https://github.com/arsonite/tickfit): an offline-first PWA (IndexedDB on the device, `@teatype/sync` to the server), a Python HSDB server for the data and [homepie](https://github.com/arsonite/homepie) in front of it.

-   **Clothing owns its data**: name, brand, colour, material, pictures and a self-described **worn state** (e.g. clean, worn once, in the laundry) that is counted every time it changes
-   **Outfits are slots, not text**: an outfit has slots (head, top, outerwear, bottom, socks, shoes, accessories) and each slot holds a piece of clothing, so a change to a piece shows in every outfit that uses it
-   **Dress by touch**: drag clothing from the wardrobe onto a silhouette to build or try an outfit, and take a picture of what you wear to file it under one of your outfits
-   **Phone first**: no sidebar, a floating **dock** at the bottom (Today, Wardrobe, camera, Outfits, More) that unfolds into Scan, Laundry, Log, Stats and Settings. All components are knitpick's own and made for a thumb (44 px targets, bottom sheets, no zoom in fields); a desktop gets the same with more room
-   **One tap to the camera**: the round button in the dock opens the live camera inside the app (no native camera app). Take pictures back to back, go through **all cameras** of the phone (wide, ultra wide, telephoto, front; the last one used is kept), and each shot is **saved at once** and analysed by CLIP while you keep shooting
-   **Hold the camera button** to choose what the pictures are for: **new clothing**, the **outfit of the day** (logged at once, add its pieces afterwards) or a **scan in a shop**. The mode can also be switched in the camera
-   **iPhone home screen app**: the status bar is translucent (`black-translucent`), so the app fills the whole screen, under the status bar and down to the edge, and keeps its content clear of the notch and the home bar with safe-area padding. This is read when the app is added to the home screen, so **remove the icon, add it again and fully close and reopen it** after an update. Settings > Data > This screen shows what the browser reports
-   **Keyboard on iPhone**: while the keyboard is open the app follows the visible part of the screen, and the focused field is scrolled to the middle of it. Toasts sit below the status bar
-   **Reloads in development**: a page reload comes from the dev server when a file without a hot-reload boundary is edited (tools, shared sync files), not from a bug; the socket-drop reload that tickfit had is patched (`steadyHmr` in `vite.config.ts`), and the heavy dependencies are pre-bundled at start (`optimizeDeps.include`) so none is found late
-   **Camera permission**: Safari asks for the camera again for every launch of a home screen app and every reload of a page, unless the site is set to *Allow* (Safari > aA > Website Settings > Camera, or Settings > Apps > Safari > Camera). The app asks once per opening of the camera
-   **Suggestions that explain themselves**: outfits are generated from the weather forecast, fashion style, trends, colour and style best practices and your own style, and sliders let you steer the algorithm
-   **Digitalising is fast**: take a picture of a piece and a CLIP model **running in the browser** suggests the type, colour, material, pattern, fit, season and style (as tags), and the database of all your clothing builds itself. The heavy work stays on the device (about 150 MB model, downloaded once and cached by the browser), the server only stores them

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROADMAP -->

## Roadmap

Everything works without any key. The one thing that calls a paid service (Google Vision) is optional.

### 1. Wardrobe

-   [x] Wardrobe as a **picture grid** with search and filters by type and state
-   [x] Clothing with its own data: **name, brand, colour, material** and a **worn state** that is described by yourself and counted
-   [x] Types and care states used to be in Settings > Wardrobe; they are now in Settings > Templates (see below)
-   [x] **Vault** instead of delete: pieces in storage leave the wardrobe and suggestions, keep their history, and can be taken out again; deleting a piece removes it from outfits and the log
-   [x] **Select** several pieces to mark them washed, put them in the laundry or the vault, or take them out of it
-   [x] **Laundry** under More: every piece in a not-clean state, split into loads (whites, lights, colours, darks, denim, delicates, hand wash) with a programme and tips. A suggestion, the care label decides
-   [x] **Type picker** with search, group filters, small icons and recent types, also used to **filter** the wardrobe; brand, material and **tag** autocomplete from what you already own (typed once, reused, written the same way); tags are **boxes** of their own; an **x** on every field to reset it
-   [x] **Settings > Templates**: one tab for the lists the app starts with: types, care states, tags, brands and materials. Each has **Add the usual ...** (adds only what is missing, nothing is overwritten) next to adding your own, renaming (on every piece at once, the name of another merges them), deleting and, for types and materials, picking the **icon**. About 90 types in groups (tops, dresses, outerwear, bottoms, shoes, head, accessories and **Jewelry**), about 50 materials, 30 tags and 60 brands. What a piece has is added to the lists automatically. The data model did not change, so nothing needs to be migrated
-   [x] Pictures are files: a small thumbnail for the lists, the full picture loaded only when needed
-   [x] **Picture gallery**: tap the picture of a piece to swipe through all of its pictures full screen, **make one the main picture** (its thumbnail follows) or remove a picture
-   [x] **Crop**: a **Cut out** button on the picture cuts the piece out of its background in the browser, in a worker so the page stays usable. Three **methods**: **Fast** (U²-Netp segmentation model, about 5 MB, a couple of seconds), **Precise** (RMBG-1.4, about 44 MB, cleaner edges, slower; its licence is non-commercial) and **Classic** (OpenCV GrabCut, about 10 MB, works without a model). The models are loaded on first use and cached. A piece photo with several pieces cuts out **the main piece** or **everything found**. You see before and after, and nothing is cut until you press **Cut out**, so the parameters can be set first (the crop opens with them unfolded); nothing is saved until you press **Use this**. The parameters (method, cut-off, background white, transparent or kept, rounds, border, specks, soft edge, air around the piece, working size) unfold under **Parameters** and can be **saved as the default** for all crops. It is in the gallery, the piece editor and the log photo. Switching the background (white, transparent) is instant and also works on a piece that was already cut out; a transparent piece shows the app behind it in the wardrobe

### 2. Outfits and dressing

-   [x] Outfits that include **slotted clothing**
-   [x] **Build an outfit** by dragging, or by tapping, pieces into layers
-   [x] **Wear log**: what was worn on which day, with an optional photo, which feeds the worn state and the statistics
-   [ ] **Take a picture of an outfit** and file it under the closest existing outfit (outfits have no photo UI yet)

### 3. Statistics

-   [x] **Wear statistics**: most and least worn pieces, wears per type, cost per wear once a price is known (prices in €), outfits by use

### 4. Faster digitalization

-   [x] **Quick add**: the three types used last are offered first, in the editor, the filter and the camera
-   [x] **Instant camera** in the dock: live preview, the selected camera shown at the top (tap to go through the cameras of that side, the switch button toggles front and back, and the last one used on each side is kept), shutter, instant save, instant CLIP analysis (type, colour, material, pattern, fit, season, style) filling the piece without overwriting what you typed
-   [x] **Hold the camera button**: new clothing, outfit of the day, scan in a shop
-   [x] **New clothing** (one camera mode): every picture makes a new piece, so digitalizing is a tap per piece. **Hold the shutter** to take the picture and keep taking pictures of that piece (`ClothingPhoto`): CLIP merges what it sees (the embedding becomes the average, tags are merged, and name, size, material, colour and notes are filled where empty). **Next clothing** goes back to one piece per tap; **More pictures** in the editor adds to an existing piece
-   [x] **Type preset** in the camera: choose a type (or one of the last three) and every new piece gets it, for taking a series of bracelets in a row
-   [x] CLIP autofills the **name** ("Dark grey striped t-shirt"), type, colour, notes and, when a size label is in the picture, the **size**
-   [x] **Sizes** are a dropdown from XS to XXL; Settings > Wardrobe can add XXXS, XXS and 3XL to 5XL
-   [x] **CLIP in the browser** (transformers.js, wasm) suggests the type and finds **similar pieces**. A segmentation model first finds the piece, so the **colour is read from the piece only** (a carpet or a bed no longer turns everything orange) and CLIP sees the piece on a plain white square instead of the whole room
-   [x] **Crop for CLIP** (Off, AI fast, AI precise or OpenCV; the **⋮** button next to the camera modes opens it, and it is also in Settings > Smart): before CLIP looks at a new picture the piece is cut out, by the small AI model (fast, about 5 MB, or precise, about 44 MB) or by OpenCV with your crop parameters, or not at all
-   [x] **Pinch to zoom** in the camera: two fingers zoom (the lens does it where the browser allows, on iPhone the picture is zoomed and the shot cropped to what you see), the level is shown on top, a double tap or a tap on the level goes back to 1×. The zoomed picture is what is saved
-   [x] **Works offline**: the app shell is kept by the service worker (also in development), the onnxruntime wasm is part of the app instead of a CDN, and **Settings > Smart > Models** downloads CLIP, the fast cutting model and OpenCV beforehand (about 165 MB, per model or all at once). The browser keeps them
-   [x] **Scan**: take a picture of anything and see which pieces of yours look most like it and what goes with it

### 5. Integrations

-   [x] **Google reverse image search** (Cloud Vision web detection) from Scan, to find the product page and brand
-   [ ] **ChatGPT API** calls, for clothing recognition and for the suggestion texts. Deferred; Settings shows a placeholder
-   [x] Keys are set in the app under Settings > Smart features, kept **as plain text** on the server per user, and never sent back to the browser (it only learns whether one is set)

### 6. Outfit suggestions

-   [x] **Today**: pieces that are clean and fit the **weather** (Open-Meteo, no key, place or location from Settings)
-   [x] Matches by warmth, layer and **colour harmony**
-   [ ] **Sliders** to steer the algorithm (e.g. weather against style, adventurous against safe)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DATA MODEL -->

## Data model

The HSDB models in `server/models`:

| Model        | Holds                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------- |
| `Category`   | the type: name, group, `icon` (emoji, empty = from the name), layer (`slot`), warmth 0 to 5, position |
| `Brand`, `Tag` | a name each: the library, so a name is typed once and offered afterwards. `Clothing` keeps the text, the tables keep what exists |
| `Material`   | name, group (plant, animal, synthetic, jewelry), `icon`                                            |
| `WornState`  | the care states you describe yourself (clean, worn once, in the laundry ...), and whether it is `clean` |
| `Clothing`   | name, brand, colour, material, size, price, tags, notes, archived (the vault), `category`, `worn_state`, `image`, `thumbnail`, CLIP `embedding` |
| `ClothingPhoto` | an extra picture of one `Clothing`: `image`, `thumbnail`, `embedding`                              |
| `Outfit`     | name, notes, archived, `image`, `thumbnail`, `embedding`                                            |
| `OutfitSlot` | one `Clothing` in one layer of an `Outfit`, with its position                                        |
| `WearLog`    | date, notes, weather, `outfit`, `photo`                                                             |
| `WearItem`   | one `Clothing` worn in a `WearLog`                                                                  |

Settings are per device (IndexedDB), the keys per user (`credentials.json`).

Pictures are files, not data, like in tickfit: `HSDBRawFile(image_jpeg, image_png, image_webp)` fields, stored by hash under `rawfiles/`, the row keeps only the path and the file is loaded from `/hsdb/rawfiles/...` when a view needs it (cached by the service worker, immutable).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->

## Getting started

```sh
cp .env.template .env      # optional, the defaults work
scripts/install            # once: venv, pnpm install, homepie credential routes
scripts/start all          # server (8768) and client (8105); also: client | server | build
```

The first start asks the browser to download the CLIP model (about 150 MB, from Hugging Face) and the small segmentation model (about 5 MB) when "Analyze pictures" is on; both are cached afterwards. They run with wasm, WebGPU is not used yet.

| Variable                  | Meaning                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| `KNITPICK_PORT`           | Port of the HSDB server (default `8768`)                                                         |
| `KNITPICK_CLIENT_PORT`    | Port of the Vite client (default `8105`)                                                         |
| `KNITPICK_HOST`           | `127.0.0.1` only through homepie's nginx, `0.0.0.0` also directly, without login                 |
| `KNITPICK_BASE_PATH`      | `/` standalone and on `knitpick.homepie.net`, a path like `/knitpick/` only to serve it below one |
| `KNITPICK_DATA_PATH`      | Where the HSDB data lives, empty for the default                                                 |

API keys are not in `.env`: set them in the app under Settings > Smart features. They are stored as **plain text** in `<data path>/hsdb/knitpick/credentials.json` (mode 600), per user, which is fine for a home server but should be encrypted before this is shared.

Behind homepie the app is registered (tile in the Hub, `knitpick.homepie.net` in `nginx/conf.d/00-homepie-apps.conf`), publish it with `scripts/build/deploy` of homepie. Every user has their own wardrobe: the HSDB server takes the user from the identity assertion that homepie's nginx forwards (requests without one get `401`, other users' rows and pictures answer `404`), the keys are stored per user, and the device keeps one IndexedDB, settings and picture cache per user id. A user who registers on the login screen starts with an empty wardrobe (the usual types are seeded on first start).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->

## Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would make this better, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->

## License

Distributed under GPL-3 license. See `LICENSE` for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTACT -->

## Contact

Project Link: [https://github.com/arsonite/knitpick](https://github.com/arsonite/knitpick)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
<!-- https://www.markdownguide.org/basic-syntax/#reference-style-links -->

[React.js]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://reactjs.org/
[TypeScript]: https://img.shields.io/badge/TypeScript-20232A?style=for-the-badge&logo=typescript&logoColor=3178C6
[TypeScript-url]: https://www.typescriptlang.org/
[Vite]: https://img.shields.io/badge/Vite-20232A?style=for-the-badge&logo=vite&logoColor=646CFF
[Vite-url]: https://vitejs.dev/
