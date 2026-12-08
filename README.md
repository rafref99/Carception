# Carception

Carception is a personal vehicle journal for people who want to know what each car has cost, what work has been done and what is due next. It brings fuel receipts, service-book entries, TÜV dates, accessories, photos and documents into one history for each vehicle.

**[Open Carception](https://rafref99.github.io/Carception/)**

You can start with an empty garage or restore a Carception backup. Use the sidebar to choose English or German and a light, dark or system theme. No account is required. Your browser saves the garage on your device. Each browser and device keeps its own copy.

## Set up your first car

1. Open **Garage → + Add car**. Give the car a name you will recognise in lists and reports. Choose its make, then enter the model, registration plate, odometer and any specifications you know. Entering power in kW fills in PS automatically, and vice versa.
2. Enter the **TÜV expiry month** from your last inspection. Carception uses that month to show whether the inspection is current, due this month or overdue. When a new inspection passes, update the expiry month in **Edit car**. Recording the inspection fee alone leaves that date unchanged.
3. Save the car and choose **View vehicle**. On **Overview**, add a front, rear, left and right photo. Each position accepts a JPEG, PNG or WebP up to 25 MB. Replacing a photo updates that position in the vehicle profile and future reports.

If you have a German registration certificate (*Zulassungsbescheinigung Teil I*), choose **Import Teil I** inside **Add car** or **Edit car**. Use a clear, upright photo or paste text from the document. The reader runs on your device and can suggest the VIN, first registration, engine capacity, power and other labelled fields. Check each suggestion against the paper, select the values you want and save the vehicle form. To keep the original as well, add it under **Documents**.

## Keep a vehicle history

Open a car, choose **History**, select a category and use its **Add** button. The entry belongs to the vehicle you are viewing. Each category asks for the details relevant to it.

| What you want to track | Where and how to record it | What you can use it for |
| --- | --- | --- |
| Fuel | Under **Fuel**, enter litres, price per litre or total paid, and the station. Add the trip distance or odometer reading when available, and choose full tank or partial fill. | Compare fuel prices and calculate consumption from recorded journeys or consecutive full tanks. |
| Servicing and repairs | Under **Service book**, select the work performed and enter its date and mileage. Under **Repair**, record the component, work and cost. | See what a workshop did and use confirmed service items to keep the maintenance schedule current. |
| Accessories | Under **Accessories**, enter the item name, quantity, seller, price and installation status. | Keep an inventory and distinguish a part you bought from one you have fitted. |
| Inspections and ownership costs | Use **Inspection**, **Insurance**, **Tax**, **Purchase** or **Other** for the relevant event. Set the cost treatment to paid, estimated or included. | Separate money paid from quotes and avoid counting an item twice when its cost is already included elsewhere. |
| Readings, observations and paperwork | Add a **Mileage** or **Note** entry for a dated observation. Use the vehicle’s **Documents** tab to attach a receipt, invoice or inspection report. | Find the original paperwork later. To include a receipt in spending, also record the amount in the relevant history category. |

Use the year and search controls to narrow a long history. The sidebar’s **Activity** view lets you search across the garage. For a car you no longer drive, **Disable** lets you hide it using **Show disabled cars**. **Remove car from garage** moves it to **Backup & archive**, where you can restore it with its history and documents.

## Plan maintenance

Open **Maintenance** on the vehicle and edit the item you want to track. Engine oil, oil filter, air filter and pollen/cabin filter each have their own schedule. Other items include brake fluid, spark plugs, tyres and the battery. Enter the last completed date or odometer reading, then the interval in months, kilometres or both. Add a specification or part number where it will help at the next service.

For example, if the oil was changed at **80,000 km** and your chosen interval is **15,000 km**, the next change is due at **95,000 km**. Updating the vehicle’s odometer lets Carception show the distance remaining. Use the interval appropriate to your vehicle and leave missing readings blank so they appear as **Unknown**.

## Understand fuel use and spending

Under **Analytics → Fuel insights**, choose a year or custom date range. Plot consumption, price per litre, fuel volume or fuel spending as a line, bar or scatter chart. Switch between individual entries and monthly, quarterly or yearly groups. Expand **View chart data** for exact figures or download the underlying entries as CSV.

- **Trip consumption** uses entries that have both litres and trip distance. For example, 30 litres over 400 km gives **7.5 L/100 km**. With a partial fill, the litres you buy can differ from the litres burned during that trip, so treat the figure as an estimate. You can exclude estimated trip distances.
- **Full-to-full consumption** uses odometer readings at two confirmed full tanks and the fuel added between them, including the final fill. Log intermediate partial fills and choose a date range that includes both full tanks. Incomplete readings can leave the result **Unknown**.

Under **Analytics → Spending**, compare **Fuel**, **Accessories**, **Repairs** (including service) and **Other**. A stacked chart shows which categories made a month expensive. A cumulative chart shows how net spending built up over the period. Enter refunds as negative paid amounts. The dashboard shows payments, refunds and net spending separately, with breakdowns by category or seller.

## Print, share or back up

**To share a vehicle report**, open the car and choose **Full report / print**. Select the sections the recipient needs. For a workshop visit, for example, select vehicle details, maintenance settings, service history and repairs. Choose **Preview / print selected report** to print or save a PDF, or **Download selected report** for a standalone HTML file with the selected photos embedded. Summary and spending totals cover the vehicle’s full recorded history even when you print only some categories.

**To keep or move the whole garage**, open **Backup & archive → Download complete backup**. The JSON file includes every car, record, document and photo. Keep it somewhere private, outside the published repository. Download a fresh copy before clearing browser data, changing devices or moving the site to a different address.

On the destination device, open **Backup & archive → Choose backup file** and confirm **Restore backup**. Restoring replaces the garage in that browser. If it already contained vehicles, you can download its previous contents from the same screen. The browser edition and the Carception Mac app use the same backup format.

## Run locally or publish your own copy

The repository contains the complete static app. Its entry point is [index.html](index.html). To run a local preview with Python 3, run this command from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local garage](http://127.0.0.1:8000/) and use that same address when you return. The local preview and the published site have separate browser storage.

To publish a fork, open the repository’s **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save. Once the deployment finishes, choose **Visit site**. The HTML, JavaScript, styles, logos and document reader are all served directly from the repository. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Project authorship and credits

The **ChatGPT Astra model wrote the entire Carception application under my guidance**. As the project creator, I defined what I wanted to track, guided the design of the garage and vehicle workflows, reviewed the results and directed revisions to the interface, calculations and reports.

The application uses Tesseract.js and German language data for on-device document recognition, and the Car Logos Dataset for manufacturer logos. Their sources and license information are documented with the bundled assets. [OCR credits](vendor/teil-ocr/ATTRIBUTION.txt) · [Logo credits](logos/ATTRIBUTION.txt)
