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

> **Status: planning.** Nothing below is built yet, the [roadmap](#roadmap) is the plan. The project is set up (Vite, React, PWA shell, ports, environment), the app itself (`client/`, `server/`) is still to come.

knitpick is a phone-first wardrobe app. You keep what you own, dress yourself by dragging clothing into an outfit, and let the app suggest what to wear today. It follows the same architecture as [tickfit](https://github.com/arsonite/tickfit): an offline-first PWA (IndexedDB on the device, `@teatype/sync` to the server), a Python HSDB server for the data and [homepie](https://github.com/arsonite/homepie) in front of it.

-   **Clothing owns its data**: name, brand, colour, material, pictures and a self-described **worn state** (e.g. clean, worn once, in the laundry) that is counted every time it changes
-   **Outfits are slots, not text**: an outfit has slots (head, top, outerwear, bottom, socks, shoes, accessories) and each slot holds a piece of clothing, so a change to a piece shows in every outfit that uses it
-   **Dress by touch**: drag clothing from the wardrobe onto a silhouette to build or try an outfit, and take a picture of what you wear to file it under one of your outfits
-   **Suggestions that explain themselves**: outfits are generated from the weather forecast, fashion style, trends, colour and style best practices and your own style, and sliders let you steer the algorithm
-   **Digitalising is fast**: take a picture of a piece, similar ones are looked up to suggest the tags (or a CLIP model does it) and the database of all your clothing builds itself

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROADMAP -->

## Roadmap

The phases are ordered by what depends on what: each one is usable on its own, the ones that call an external service come last so the app works without any key.

### 1. Wardrobe

-   [ ] Wardrobe with **categories**, a **grid view** and a **list view**
-   [ ] Clothing with its own data: **name, brand, colour, material** and a **worn state** that is described by yourself and counted
-   [ ] Categories: jackets, sweaters, t-shirts, generic top, generic bottom, joggers, pants, jeans, shoes, socks, underwear, accessories (rings, necklaces etc.), contact lenses, beanies, gloves
-   [ ] Archive instead of delete, so outfits and statistics keep what they used

### 2. Outfits and dressing

-   [ ] Outfits that include **slotted clothing**
-   [ ] **Dress myself with drag and drop** (works by touch too)
-   [ ] **Wear log**: what was worn on which day, which feeds the worn state and the statistics
-   [ ] **Take a picture of an outfit** and categorize it into the existing outfits

### 3. Statistics

-   [ ] **Wear statistics**: most and least worn pieces, wears per category, cost per wear once a price is known, outfits by use

### 4. Faster digitalization

-   [ ] **Quick add**: the clothing types added last (the last three) are offered first, to add the next piece faster
-   [ ] Take a picture of a piece and **check similar ones** to get suggested tags, or use a **CLIP model**, and create the database of all my clothing from it

### 5. Integrations

-   [ ] **Google reverse image search** to find the product page, brand and material of a picture
-   [ ] **ChatGPT API** calls, for clothing recognition and for the suggestion texts
-   [ ] Every integration is optional and off without its key (see [Getting started](#getting-started)); the server makes the calls, a key never reaches the browser

### 6. Outfit suggestions

-   [ ] **Automatic outfit generation** (German "Outfit-Vorschläge") that considers
    -   **weather** from a weather API call
    -   **fashion style, trends** and best practices for colour matching and style
    -   **my own style**
-   [ ] **Sliders** to adjust the algorithm (e.g. weather against style, adventurous against safe)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DATA MODEL -->

## Data model

First sketch of the HSDB models in `server/models`, to be adjusted while building phase 1 and 2:

| Model        | Holds                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `Category`   | name, group (top, bottom, shoes, accessory ...), the slot its clothing goes into                |
| `Clothing`   | name, brand, colour, material, `category`, `image` (`HSDBRawFile`), worn state, wear count, archived |
| `WornState`  | the states you describe yourself (clean, worn once, in the laundry ...), with whether wearing counts |
| `Outfit`     | name, one `Clothing` per slot, picture, archived                                                |
| `WearLog`    | date, outfit and/or clothing, a picture of what was worn                                        |
| `Settings`   | per device: light mode, accent colour, default view (grid or list), suggestion sliders          |

Pictures are files, not data, like in tickfit: an `HSDBRawFile(image_png, ...)` field, stored by hash, loaded from `/hsdb/rawfiles/...`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->

## Getting started

```sh
cp .env.template .env
pnpm install
pnpm dev          # Vite on KNITPICK_CLIENT_PORT, needs client/KnitpickApp.tsx (phase 1)
```

The server and the `scripts/` of tickfit (`install`, `start all|server|client|build`) are taken over once the first model exists.

| Variable                  | Meaning                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| `KNITPICK_PORT`           | Port of the HSDB server (default `8768`)                                                         |
| `KNITPICK_CLIENT_PORT`    | Port of the Vite client (default `8105`)                                                         |
| `KNITPICK_HOST`           | `127.0.0.1` only through homepie's nginx, `0.0.0.0` also directly, without login                 |
| `KNITPICK_BASE_PATH`      | `/` standalone and on `knitpick.homepie.net`, a path like `/knitpick/` only to serve it below one |
| `KNITPICK_DATA_PATH`      | Where the HSDB data lives, empty for the default                                                 |
| `KNITPICK_OPENAI_API_KEY` | ChatGPT API (phases 4 to 6), empty = off                                                         |
| `KNITPICK_WEATHER_API_KEY`| Weather forecast for the suggestions (phase 6), empty = off                                      |
| `KNITPICK_GOOGLE_API_KEY` | Google reverse image search (phase 5), empty = off                                               |

`.env` is git-ignored, the keys only go there.

To publish it behind homepie, add `knitpick 127.0.0.1:8105;` to the app registry in `homepie/nginx/conf.d/00-homepie-apps.conf` (and its `dist` and HSDB port `8768` to the other two maps), then `deploy nginx`.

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
