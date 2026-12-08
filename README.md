# Inspirary

Inspirary is a directory of design references and tools for building websites and apps. Explore galleries of real websites and app flows, then find component libraries for your stack, plus fonts, icons, and images.

_Previously named design-inspire._

## Browse the collection

- [Full websites](collections/full-websites.md) - Complete website designs, visual styles, and layouts.
- [Landing pages](collections/landing-pages.md) - Product marketing pages and supporting sections.
- [App interfaces](collections/app-interfaces.md) - Product interfaces, screens, and user flows.
- [Components and patterns](collections/components-and-patterns.md) - Individual website sections and UI patterns.
- [Typography](collections/typography.md) - Font libraries and tools for choosing typefaces and pairings.
- [Icons](collections/icons.md) - Icon libraries and tools for finding and using icons in projects.
- [Images](collections/images.md) - Image galleries and tools for finding backgrounds, illustrations, and other visuals.

Each resource includes a short description and tags. Resources have one primary category, with tags for overlapping topics.

## Contributing

Found a useful resource or a broken link? See the [contribution guide](CONTRIBUTING.md).

## Sponsor slots

The top of the gallery has 5 sponsor slots at $15 a month. Product owners apply through the [sponsor application form](https://github.com/Saikomantisu/inspirary/issues/new?template=sponsor-application.yml) and pay only after approval. Sponsoring never affects which resources are listed or where they appear. Details are on the site's Advertise page.

To publish an approved sponsor, add their logo to `src/assets/sponsors/` and fill their slot in `src/data/sponsors.json`:

```json
{ "name": "Acme UI", "url": "https://acme.dev", "tagline": "Components for React", "logo": "acme.svg" }
```

Leave a slot as `null` to show it as open. The build checks each entry and fails on a missing logo, a non-https link, or a tagline over 50 characters.

## Run the website locally

With Node.js 24, run `npm ci` and `npm run dev`, then open `/inspirary/` at the local address Astro prints. Use `npm run check`, `npm test`, and `npm run build` to run the same checks as CI. The build reads directly from `collections/` and reports invalid entries and duplicate resource URLs.

Pull requests to `master` run the checks. After a successful build on `master`, the workflow publishes to GitHub Pages. For the first deployment, set **Settings → Pages → Source** to **GitHub Actions**.

## Icon credits

Interface icons use [Reicon](https://github.com/dqev/reicon), which credits [Solar Icons by 480 Design](https://solar-icons.vercel.app/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [Zappicon](https://zappicon.com/).
