import Link from "next/link";

export default function Guide() {
  return (
    <>
      <section>
        <h2>How to extract text from image files on your phone</h2>
        <div className="description-topic">
          <h3>Give a screenshot enough context</h3>
          <div>
            <p>Imagine copying a train departure from a screenshot. The time reads 8:15, the destination sits at the end of the row, and a small heading above the timetable says “Sundays.” Lose that heading and a perfect transcription could send someone to the station on the wrong day.</p>
            <p>Draw a crop around the information you plan to use. Follow each value to its label and look along the edges for units, dates and footnotes. If you can open the original app, increase the text size and take a fresh screenshot. Check that long station names fit on the screen after the change.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Keep a place marker on long screens</h3>
          <div>
            <p>For a scrolling list, pick a distinctive entry near the bottom of the first screen. Leave that entry visible at the top of the next capture. A stop name paired with a departure time makes a useful marker on a route with frequent service.</p>
            <p>When you join the extracts, find the marker in both pieces and read the entries on either side. Remove the overlap once you can account for every stop. Watch for a pinned header that travels with you as you scroll. It can appear in the middle of the assembled list.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Trace the reading order on a scan</h3>
          <div>
            <p>On a scanned newsletter, follow the last sentence at the foot of the left column. Where does it continue? A photograph, a pull quote or a box of meeting dates can interrupt the path. Make a separate crop for each column if the extracted sentences jump across the page.</p>
            <p>Keep the page number in your working notes. When a word splits across a page break, use the next page to complete it. Check another occurrence of the word in the article before removing a hyphen that might belong to a name.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Keep empty cells in their places</h3>
          <div>
            <p>Take a timetable with three columns for weekday, Saturday and Sunday service. A blank Saturday cell can leave two times side by side in the extracted text. If you paste those times into consecutive cells, the Sunday departure lands under Saturday.</p>
            <p>Set up the three headings in your sheet and use the original grid to place each time. Look for a key beneath the table that explains blank cells, dashes and asterisks. Copy the key into a note so a reader can tell which trains run on holidays.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>Extract text from image files for a receipt log</h2>
        <div className="description-topic">
          <h3>Match each price to its purchase</h3>
          <div>
            <p>Try swapping the prices of tea and toast in the Maple Café example. The total comes to 7.50 either way. Anyone splitting the bill by item would pay the wrong amount. To catch a swap, cover the rows below the one you are reading and follow the line from the item name to the price.</p>
            <p>On a paper receipt, a folded edge can put the last few digits at an angle. Smooth the fold and photograph the slip from above. Leave a strip of background visible along both sides so you can see where the printing ends.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Read the small lines under each item</h3>
          <div>
            <p>A grocery receipt might list apples at 3.60 with “1.20 kg @ 3.00/kg” underneath. That second line tells you how the shop calculated the charge. Enter 3.60 in the expense column. If you track unit prices, give the weight and rate their own cells and keep the printed units in the column headings.</p>
            <p>Scan the lines between the last item and the amount paid for coupons, deposits and tax. The <Link href="/blog/extract-text-from-receipts">receipt checking guide</Link> walks through a missing discount sign and shows how the size of the discrepancy can point you to the line that needs attention.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Separate a purchase from its payment lines</h3>
          <div>
            <p>Suppose the café guest used a 5.00 gift card and paid the remaining 2.50 in cash. The slip could show all three amounts near the bottom. Label 7.50 as the purchase total and put the two payment amounts in a separate breakdown. Adding every figure in that block would double the cost of breakfast.</p>
            <p>When a receipt shows cash tendered and change, subtract the change to check the cash portion. Keep the printed labels beside the figures until you finish matching them to the fields in your report.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>Working with handwriting, blur and faded print</h2>
        <div className="description-topic">
          <h3>Build a reference from the same hand</h3>
          <div>
            <p>Suppose a handwritten recipe calls for what looks like 1/2 cup of milk. Find a fraction you can read elsewhere on the card. Compare the length of the slash, the shape of the lower digit and the space the writer leaves between a whole number and a fraction. A faint stroke before 1/2 could change the quantity to 1 1/2 cups.</p>
            <p>Keep a copy of the full card for checking arrows and additions in the margins. If the writer crossed out a quantity and penciled in a replacement, record the change in your notes. Mark an unresolved measurement with “[unclear]” until someone can confirm it.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Use the edges of the letters to diagnose blur</h3>
          <div>
            <p>Look at a dark vertical stroke near the center of the photo. A second outline trailing in one direction suggests the camera moved. Rest your elbows on the table, tap the text to set focus and use the shutter timer. If the middle looks sharp and the corners look soft, flatten the page and hold the phone parallel to it.</p>
            <p>For faded ink, try diffuse daylight beside a window. Move the paper until the glare clears the writing. Compare the new photo with the first one at the same size, paying attention to the dots over letters and the commas between digits.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>Privacy before upload and checks before sharing</h2>
        <div className="description-topic">
          <h3>Prepare a copy you have permission to share</h3>
          <div>
            <p>Check the corners of a screenshot for message previews, profile names and open tabs. Inspect receipts for loyalty numbers, payment details and QR codes. Crop out private material or cover it with solid blocks in an image editor. Export a flat copy, open the exported file and inspect it before selecting it here.</p>
            <p>File previews stay in your browser until you submit a request. Submission uploads the image to private Cloudflare R2 storage. SeeAPI checks a PNG copy for safety, and Google Gemini processes images that pass. Extracted text can appear in saved history. Leave sensitive documents off the service.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Check the text in its destination</h3>
          <div>
            <p>Put the source beside the document where you pasted the result. Read names letter by letter, including accents. For a long reference number, start at the right edge and compare groups of three digits. This gives your eye a place to pause and helps you spot a repeated or missing digit.</p>
            <p>Set spreadsheet columns for postal codes and order numbers to plain text before pasting. Check that a code such as 00418 keeps both leading zeros. Save and reopen the sheet, then compare the first and last records with the source. Flag any unresolved entries for the person who will use the file.</p>
          </div>
        </div>
      </section>
    </>
  );
}
