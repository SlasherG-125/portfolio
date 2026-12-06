# VYUNOX® · portfolio + toolbox

A static portfolio site with working in-browser products. No build step, no server, no uploads, no AI.

```
.
├── index.html              home
├── work.html               work archive
├── products.html           product / tool index
├── product.html            one product page, generated from content
├── about.html              about + contact
├── studio.html             hidden editor (passphrase)
├── script.html             screenplay writer (standalone app)
├── captions.html           offline subtitles (self-contained app)
├── halftone.html           older tool page
├── dither.html             older tool page
├── palette.html            older tool page
├── content.js              editable site content
├── style.css               the whole design system
├── studio.css              styles for the hidden Studio
├── main.js                 ticker, mobile nav, reveal, year
├── tools.js                canvas tools for the older tool pages
├── barcode.js              renders the real Code 128 barcodes
├── site.js                 content store + renderer
├── studio.js               Studio logic (gate, editors, import/export)
├── layout-edit.js          drag / resize / recolour the landing page
├── jsbarcode.min.js        barcode encoder (MIT, vendored)
├── favicon.svg
├── me.png                  your portrait
├── face-placeholder.svg    fallback portrait
├── theme-info.html         printable theme sheet
├── theme-info.pdf
└── README.md
```

The tools never upload anything. Images are read with `URL.createObjectURL`, processed on a `<canvas>`, and forgotten when the tab closes.

---

## Make it yours

### 1. Name, email, links
The brand is **VYUNOX** right now. Search & replace it if you want something else.

- Email placeholder: `hello@vyunox.com` (in every footer, `about.html`, and the contact section)
- Social links: `#` placeholders in `about.html` and the footers (`IG` etc.)

### 2. Your photo
In `about.html` (and `work.html` feature band), replace:

```html
<div class="ph-img"><span>Your portrait</span></div>
```

with:

```html
<img src="portrait.jpg" alt="Portrait of ..." style="width:100%;height:100%;object-fit:cover;">
```

Drop the image next to the other files.

### 3. Work items
Work cards live in `index.html` (3 featured) and `work.html` (archive). To use a real image inside a card, replace the decorative thumb content:

```html
<div class="thumb">
  <img src="poster-01.jpg" alt="Poster for ..." style="width:100%;height:100%;object-fit:cover;">
</div>
```

Keep the `.thumb` wrapper: it supplies the frame, shadow and hover. The colored variants (`.thumb--orange`, `.thumb--red`, `.thumb--paper`, `.thumb--blue`, `.thumb--ink`) are CSS-only placeholders you can keep or delete.

Point each card's `href` at a project page or an external link.

### 4. Products
Products are listed in `content.js` and rendered on `products.html`. Each has its own page (`script.html`, `captions.html`, …); new products added in the Studio get an automatic page at `product.html#<id>`.

---

## The hidden Studio

`studio.html` is an unlisted editor. Open it with **Ctrl + Shift + V** on any page, or go to `studio.html` directly.

- Passphrase: set by the owner (change it under Settings once inside).
- It edits the profile (name, role, location, status, skills, email, links, bio, facts), manages products and lets you add new ones.
- The **Text** tab renames headings, labels and footer copy across the site. Elements are wired with `data-text="key"`; add that attribute anywhere (and a default in `content.js`) to make more text editable.
- New products automatically get a page at `product.html#<id>` - no file needed.
- Products and the portrait can carry images: upload them in the Studio. Images are downscaled in the browser and embedded in the content file as data URLs, so keep them modest (a few hundred KB each). The accent colour under Profile re-themes the site instantly.

### Direct layout editing (landing page)

On the home page press **Ctrl + Alt + L** (or open `index.html#edit`) and enter the same passphrase. Every tagged element gets a dashed outline:

- **Drag** anything to move it.
- **Click** an element to select it - a corner handle appears to resize it, and the inspector below offers a size slider, an **Opposite colour** toggle (inverts the element against its background) and **Reset this**.
- Positions, sizes and colour flips save automatically into the content file under `layout`, so they survive reloads and are included when you export `content.js`. The bottom bar has **Reset all** and **Done**.

The editor is owner-only and only loaded on `index.html`. It uses the same passphrase hash as the Studio (`vyunox.studio.hash` in localStorage), so changing the passphrase in one place changes it for both.
- Edits are stored in your browser (`localStorage`). To publish them: Settings → **Export content.js**, replace `content.js` in the repo, and push. GitHub Pages then serves the new content to everyone.
- Import puts an exported file back. Reset returns to the defaults.

Products listed in `products.html` are rendered from the same data, and each card's barcode is a real Code 128 of its ID.

**Honest note on "private":** this is a static site, so the passphrase check runs in the browser - it keeps the editor out of sight and out of casual reach, but it is not server-grade security. Anyone who digs through the JS could bypass it. That only affects *their own* browser copy though: nothing an outsider does can change what's deployed unless they can push to your repo. Don't put real secrets in the content file.

**Preview caveat:** in the OpenCode in-app preview each HTML file gets an isolated origin, so Studio edits won't appear on other pages there. On GitHub Pages (or a local server / plain `file://`) all pages share storage and it works as expected.

---

## Preview locally

Just open `index.html` in a browser. Everything works from `file://`.

If you prefer a local server:

```sh
python -m http.server 8000
# then open http://localhost:8000
```

---

## Deploy on GitHub Pages

From a machine with git:

```sh
git init -b main
git add .
git commit -m "VYUNOX portfolio"
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Then:

1. Repo → **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Save. Your site appears at `https://<username>.github.io/<repo>/`.

All links and asset paths are relative, so it works both at a domain root and in a repo subfolder. A `.nojekyll` file is included so GitHub serves the files as-is. The project is about 2.4 MB in total, well under GitHub's limits.

Fonts come from Google Fonts; if that's blocked, the CSS falls back to system fonts and the layout still holds.

---

## Notes

- Everything is plain HTML/CSS/JS with no build step. The only vendored dependency is JsBarcode (MIT) in `jsbarcode.min.js`, used to draw real scannable Code 128 barcodes.
- The design language (paper, stamps, barcodes, pass cards, halftones) is inspired by zine / editorial / fashion-archive references.
- Add a new tool by copying one of the tool pages (`halftone.html` etc.) or registering it in the Studio with the `root` path of its page.
