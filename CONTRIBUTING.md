# Contributing

Suggest resources that help developers find useful design references.

## Add a resource

Each resource is one Markdown file in its category folder, such as `collections/assets/reicon.md`. Adding a site never touches another file, so pull requests don't conflict.

1. Check the collection for an existing entry with the same name or URL.
2. Visit the resource and confirm that the link works and its content fits this collection.
3. Copy [the resource template](.github/resource-template.md) into the most relevant category folder. Give each resource one primary category and use tags for overlapping topics.
4. Name the file after the resource: lowercase, with hyphens for spaces and punctuation, such as `shadcn-studio.md` for shadcn/studio. The build tells you the expected name if it doesn't match.
5. Write a short description in your own words below the front matter. Explain what someone can use it for.

The file looks like this:

```markdown
---
name: Site Name
url: https://example.com/
added: 2026-12-14
summary: a few words for the page title
pricing: Free and paid
license: MIT
works-with: React, Vue
tags: relevant, searchable, topics
---

A short description of the resource.
```

`name`, `url`, `added`, and `tags` are required. Set `added` to the date you add the resource, as YYYY-MM-DD. On the site, the pick of the day comes first, then resources added in the last 14 days with a New label, and the rest are shuffled once a day. Every category with 10 or more resources with screenshots gets its own pick on its tab. Pages built for search engines and browsers without JavaScript list the newest first.

`summary`, `pricing`, `license`, and `works-with` are optional, so delete any line you don't fill. Summary completes the page title, as in "Reicon: open source SVG icons · Inspirary", so keep it short and lowercase. Only fill pricing, license, and works-with after checking them on the resource's own site or source repository, and leave a line out rather than guess. Pricing is `Free`, `Free and paid`, or `Paid`. Works-with lists frameworks or tools, separated by commas. Tags are separated by commas. Any other field fails the build.

Prefer curated, useful resources over long lists of unexplained links. If access requires an account or payment, mention any limits you have verified without including prices that can quickly become outdated.

A gallery screenshot is optional. To add one, save a WebP screenshot of the public site under `src/assets/previews/<category>/<resource>.webp`. Use the same folder and file name as the resource's Markdown file, such as `components-and-patterns/canvas-ui.webp` for `collections/components-and-patterns/canvas-ui.md`. Use a 1320 × 873 desktop viewport at 2× pixel density, then save it 1920 px wide as a lossy WebP at quality 85. Larger or lossless files only make the repository heavier, since the site never shows more than 1920 px. Entries without a screenshot appear in compact rows below the gallery.

To generate missing previews locally, run `npm ci`, install Chromium once with `npx playwright install --only-shell chromium`, then run `npm run previews` from the repository root. Playwright captures the first desktop viewport and saves a 1920 × 1270 WebP at quality 85 for each entry missing an image. Review the files and commit the ones you want to publish.

When you open a PR adding a website, **Capture website previews** takes the desktop screenshot with read-only access, then **Post website previews** saves it and posts it in a PR comment using trusted code from `master`. Review the image and merge when it looks right. Pushing changes updates the same comment. If the capture fails or you prefer a different image, add your own WebP at the path above and push again.

Generated screenshots live on the repository’s `website-previews` branch. The GitHub Pages build uses the reviewed image when the merged entry’s category, slug, and URL match. A WebP committed alongside the entry takes precedence. Astro generates responsive WebP sizes for the gallery and resource detail page from either source during the build. Clicking the detail image opens the resource's website. The original file is not published. To load generated images into a local checkout, run `node --import tsx scripts/preview-catalog.mjs restore` after installing dependencies. Manual runs of **Capture website previews** also provide missing captures as a downloadable artifact.

## Categories and tags

Use one of these five categories:

- [Websites](collections/full-websites/): Galleries of complete website designs, visual styles, and layouts, including product marketing and landing pages.
- [Apps](collections/app-interfaces/): Resources focused on mobile and web app screens, dashboards, and user flows.
- [Sections](collections/section-galleries/): Galleries of individual website sections or UI patterns, such as heroes, footers, and navigation.
- [Components](collections/components-and-patterns/): Code libraries, blocks, and UI kits that you install or copy into a project.
- [Assets](collections/assets/): Images, icons, fonts, and tools for finding them. Use tags such as `icons`, `typography`, or `backgrounds` to tell them apart.

Give each resource exactly one primary category based on its main purpose. When a resource covers several areas, choose its strongest focus and describe the overlap with tags instead of duplicating the entry.

Tags are flexible. Use short, lowercase terms with hyphens between words, such as `typography`, `saas`, `mobile`, and `user-flows`. Reuse existing tags when they fit.

Keep the category list small. Propose a new category only when several resources need it and none of the existing categories fit. Include the proposed scope and example resources. A category is a folder in `collections/` with a `README.md` whose heading names the tab and whose first paragraph introduces it. When adding a category, update this list and the category links in `README.md` together. The order of those links sets the order of the tabs.

## Report a problem

Open an issue or pull request for broken links, duplicate entries, or descriptions that no longer match a resource. Include the affected URL and the correction when possible.

## Check and deploy the gallery

With Node.js 24, run `npm ci`, `npm run check`, `npm test`, and `npm run build`. Pull requests to `master` run the same checks.

For the first deployment, select **GitHub Actions** under **Settings → Pages → Source**. Successful builds on `master` publish the gallery to GitHub Pages.
