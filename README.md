# Carception for GitHub Pages

A car journal that runs in the browser. The Pages site starts with an empty garage. Each browser stores its cars, records, photos and documents on the device using IndexedDB. Opening the site on another device opens a separate garage.

## Publish the app

1. Create a GitHub repository and add the contents of this folder to its main branch. Keep `docs/index.html` inside `docs`.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/docs**, and save.
3. When GitHub finishes publishing, open **Visit site** on that settings page. Add a car or import a garage backup.

All files for hosting are in `docs/`, including the logos and the on-device registration document reader. The site works at a repository address such as `https://USERNAME.github.io/REPOSITORY/`. There is no build or server to deploy. [GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Bring over your existing garage

In the Mac app, open **Backup & archive → Download complete backup**. On the Pages site, go to **Backup & archive → Choose backup file**, select the downloaded JSON, review the replacement prompt and choose **Restore backup**. Photos and documents are included. Keep this personal file outside the repository and the published folder.

A restore replaces the garage in that browser. When replacing an existing garage, the app keeps its previous contents available under **Backup & archive → Download the garage from before the last restore**. Download regular backups to keep changes when you clear site data, switch browsers or move the site to a different address. A backup can also be restored into the Mac app.

## Using the browser edition

Vehicle history, maintenance, spending, fuel analytics and the four photo positions are available in each vehicle. **Full report / print** lets you choose sections, print, save a PDF using the browser, or download a standalone HTML report with its selected photos.

In **Add car** or **Edit car**, choose **Import Teil I** to read an upright photo or use pasted document text. The first photo read loads the bundled German OCR engine and language data from the site. The photo is processed on your device. Check the suggested fields before saving.

## Local preview and verification

From this folder, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` and open `http://127.0.0.1:8000/`. Use the same address each time to access the same preview garage.

The optional end-to-end check in `tests/pages-smoke.cjs` uses Node.js, Playwright and Chromium with a temporary profile. With those available, run `node tests/pages-smoke.cjs`. Set `CARCEPTION_BROWSER` to an installed Chromium-based browser executable to use that browser. The check serves the app from a project subdirectory and uses synthetic records.

Logo credits are in `docs/logos/ATTRIBUTION.txt`. OCR sources and licenses are in `docs/vendor/teil-ocr/`.
