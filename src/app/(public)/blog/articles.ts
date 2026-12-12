type Article = {
  slug: string;
  sample?: "product" | "landscape";
  title: string;
  description: string;
  summary: string;
  tool: string;
  action: string;
  sections: { heading: string; body: string; example?: string }[];
};

export const articles: Article[] = [
  {
    slug: "shopify-product-image-alt-text",
    sample: "product",
    title: "How to write alt text for a Shopify product gallery",
    description: "Follow a watch listing from the main photo to a strap detail. Give each view a job and catch claims the camera cannot prove.",
    summary: "What changes when a shopper flips a watch over? Follow a Shopify gallery from the dial to the case back and strap, writing a different line of alt text for each view. Check each line against the selected variant to catch a mismatched color or a claim about materials.",
    tool: "/alt-text-generator",
    action: "Draft product alt text",
    sections: [
      {
        heading: "What would a shopper miss?",
        body: "Imagine a product page titled “Field watch, ivory.” The title gives the variant a name. The photograph answers two other questions. How dark is the dial against the strap? What does the reverse look like? Cover the picture and read the title with your draft. The words should supply those missing details.",
        example: "Two pale straps run diagonally across a gray surface. One watch shows a dark round dial, the other a pale case back.",
      },
      {
        heading: "Change the sentence when the angle changes",
        body: "Suppose the next two photos show the buckle and the fit. For the close-up, describe the fastening. For the wrist shot, give the reader a sense of proportion. A repeated product title would make all three views sound interchangeable.",
        example: "Buckle detail — A silver-colored pin buckle sits beside two loops on the ivory strap.\nOn the wrist — The round case spans most of the wearer’s wrist.",
      },
      {
        heading: "Check the draft against the variant",
        body: "Switch from ivory to black in the storefront preview. Read the image text in gallery order and flag any color that belongs to the previous selection. Check material claims against the product record. A reflection can suggest a metal finish, but a photo cannot establish stainless steel. Put verified specifications in the product copy where every shopper can find them.",
      },
    ],
  },
  {
    slug: "etsy-listing-photo-descriptions",
    title: "Etsy photo descriptions for a handmade listing",
    description: "Turn three photos of a handmade mug into a buyer’s guide to shape, scale and variation. Separate visible details from seller measurements.",
    summary: "A handmade mug can look like a different piece from one angle to the next. Use three listing photos to show the shape of the rim, give buyers a sense of scale and explain variation across a set. Learn where to put measurements that come from your own records.",
    tool: "/describe-this-image-in-detail",
    action: "Describe a listing photo",
    sections: [
      {
        heading: "Lead with the feature a buyer will compare",
        body: "Picture a row of blue mugs in a shop. What distinguishes this one in a thumbnail? Trace the glaze edge with your eye. Note where it meets the clay and how the handle joins the rim. Replace praise such as “beautiful handmade gift” with a feature someone could use to pick out the mug.",
        example: "Blue glaze ends in a wavy line above a band of speckled clay. A wide loop handle rises level with the rim.",
      },
      {
        heading: "Use the second photo to show scale",
        body: "A hand around the mug tells a buyer how the grip works. A ruler or a seller’s measurement gives a dimension. Keep the two sources separate so that a guessed capacity never slips into the listing.",
        example: "Photo description — Two fingers fit through the handle, with the thumb resting on top.\nListing detail after measuring — Height 9 cm. Capacity to the rim 320 ml.",
      },
      {
        heading: "Explain what varies across the set",
        body: "For a group shot, compare the pieces from left to right. “The left mug has a narrow clay band. The right mug has a wider band beneath a long blue drip.” Then state the quantity included in the sale in the listing copy. A photograph of two pieces can leave a buyer wondering what will arrive.",
      },
    ],
  },
  {
    slug: "pte-describe-image-practice",
    title: "PTE Describe Image practice with a bar chart",
    description: "Practice a spoken comparison with a sample chart, a model response and a second exercise that changes the order of the bars.",
    summary: "Give yourself one chart and one comparison to explain aloud. Read the units, record your own version of the model response and try a second take after changing one bar. The change tests whether your words follow the data or a memorized script.",
    tool: "/describe-this-image-in-detail",
    action: "Practice with your own chart",
    sections: [
      {
        heading: "Read the units before the bars",
        body: "Draw three bars on paper using the figures below. Label the vertical axis “Trips per weekday.” Say the topic and the unit aloud. These bars represent trips. One person might make several trips, so a response about the number of people would change the meaning.",
        example: "Weekday trips to campus by bicycle\nNorth gate   120\nEast gate      80\nWest gate     40",
      },
      {
        heading: "Build a response around one comparison",
        body: "Point to the tallest and shortest bars. Divide 120 by 40 and turn the result into a spoken comparison. Add the middle value to show how it relates to both ends. Record a take with the chart in front of you.",
        example: "The chart compares weekday bicycle trips through three campus gates. The north gate leads with 120 trips, three times the figure for the west gate. The east gate sits halfway between them at 80 trips. Each step down represents 40 trips.",
      },
      {
        heading: "Change one bar and record a second take",
        body: "Raise the west gate to 100 trips. Cover the model response and speak again. Check your recording for three facts. North still leads, east now ranks last, and the gap between highest and lowest is 40 trips. If you hear an explanation about traffic or weather, point to the evidence for it on the chart. The figures support a comparison alone.",
      },
    ],
  },
  {
    slug: "image-to-prompt-examples",
    sample: "landscape",
    title: "Image to prompt examples using one river photo",
    description: "Reconstruct a landscape through framing, light and texture. Compare two prompts that keep the river in place while changing the medium.",
    summary: "Trace a river through the frame before you choose the words for the landscape. Two prompts show how the same bend in the water can anchor different visual styles. Compare your result with the reference and decide which detail to correct first.",
    tool: "/image-to-prompt",
    action: "Turn a photo into a prompt",
    sections: [
      {
        heading: "Sketch the path through the frame",
        body: "Start with “a river in a forest.” That could produce an aerial view, a waterfall or a straight channel. Run a finger along the water in the reference. Write down where it enters the frame, what overlaps it and where it disappears. Those relationships give the next image a composition.",
        example: "Wide view from a rocky bank. A river fills the foreground and bends behind a stand of trees. Cliffs rise above the far bank.",
      },
      {
        heading: "Make two versions of the same scene",
        body: "Keep the opening above and append one of these endings. The first asks for surface detail. The second compresses the river into a few shapes. Compare the curve of the water before judging the colors.",
        example: "Photograph — Soft daylight, fine ripples around wet stones, distinct needles on the near branches, faint haze along the cliff edge.\nPaper cutout — Three layers of deep green trees, a single blue ribbon of water, torn gray paper cliffs and narrow shadows between layers.",
      },
      {
        heading: "Correct the first mismatch",
        body: "If the view floats above the valley, replace “wide view” with “camera at knee height beside a foreground boulder.” If the bend disappears, specify which trees hide the water. Keep the medium fixed for that pass. Save each prompt beside its result so you can identify which phrase repaired the framing.",
      },
    ],
  },
  {
    slug: "alt-text-vs-caption",
    title: "Alt text vs. captions for the same photograph",
    description: "Edit a market photo for a news story and a repair guide. Decide which details belong in alt text and which belong beneath the picture.",
    summary: "A market photograph appears in a news story and then in a sewing lesson. See how the change of audience affects which details a reader needs from the image and which facts belong in the caption. Read the two lines together to catch repetition.",
    tool: "/image-caption-generator",
    action: "Draft an image caption",
    sections: [
      {
        heading: "Split the evidence into two piles",
        body: "A photograph shows hands stitching a yellow patch to a jacket. Your reporting notes say that the neighborhood repair club opened on Saturday. Place the visible action in the alt text and give the event context to everyone in the caption.",
        example: "Alt text — A hand guides a needle through a yellow patch on the elbow of a denim jacket.\nCaption — The neighborhood repair club held its first Saturday session at the covered market.",
      },
      {
        heading: "Move the photo into a sewing lesson",
        body: "The same frame has a different purpose beside instructions for attaching a patch. Look at the direction and spacing of the stitches. If the photo shows the technique, name the detail a learner needs to follow.",
        example: "Alt text — Short stitches cross the edge of the patch at right angles, passing through the denim beneath.\nCaption — Work around the corners with the jacket sleeve spread flat.",
      },
      {
        heading: "Read the pair in page order",
        body: "Read the heading, image alternative, caption and next sentence aloud. Cut repeated introductions. If the caption supplies every relevant detail and the image serves as decoration, an empty alt attribute (alt=\"\") can spare a screen reader user a duplicate. For a linked image, check that the link still has a meaningful accessible name.",
      },
    ],
  },
  {
    slug: "extract-text-from-receipts",
    title: "How to check OCR text against a receipt",
    description: "Find decimal errors, missing discounts and ambiguous dates in a receipt transcription before moving the figures into a spreadsheet.",
    summary: "A missing decimal point can turn a small purchase into the largest item on an expense report. Work through a receipt line by line, account for discounts and compare the sum with the printed total. Keep the original text beside any corrections so you can trace a discrepancy.",
    tool: "/extract-text-from-image",
    action: "Extract text from an image",
    sections: [
      {
        heading: "Keep the right edge in frame",
        body: "Flatten the paper and take a picture with the camera parallel to the receipt. Check the first letter of each item and the last digit of each price. Crop away personal information and payment details. For a long receipt, overlap photos by one recognizable row so you can join the text later.",
        example: "Notebook       8.50\nPens           3.00\nDiscount      -1.50\nTax            0.80\nTotal         10.80",
      },
      {
        heading: "Use the total as a checksum",
        body: "Add the two items to get 11.50. Subtract 1.50 and add 0.80 for a total of 10.80. If your sheet gives 13.80, the difference equals twice the discount. Look for a missing minus sign. If the total reads 1080, enlarge the bottom line and inspect the decimal point before changing the value.",
      },
      {
        heading: "Keep an evidence column",
        body: "Preserve the raw text beside a column of reviewed values. A date such as 04/05/26 has two common readings. Use a dated order confirmation to resolve it or mark the row for review. When combining overlapping crops, remove the shared row once after checking its neighbors. Two identical purchases can be legitimate.",
      },
    ],
  },
  {
    slug: "batch-image-descriptions-csv",
    title: "Review a batch of image descriptions in CSV",
    description: "Match exported descriptions to the right photos, catch swapped variants and carry corrections through a second batch without losing edits.",
    summary: "Two product variants can end up with each other’s descriptions even when both sentences sound plausible. Compare neighboring rows against the photos and mark the ones that need another pass. Use filenames and language to merge the replacements while preserving edits to the rest of the batch.",
    tool: "/image-description-generator",
    action: "Open the batch image describer",
    sections: [
      {
        heading: "Give each frame a stable name",
        body: "Two supplier folders can each contain IMG_001.jpg. Before uploading, combine the item code, variant and view in the filename. Save a list of the expected names. Run a small group through the Pro batch tool and export the completed rows as CSV.",
        example: "B17-sand-front.jpg\nB17-sand-pocket.jpg\nB17-navy-front.jpg",
      },
      {
        heading: "Compare neighboring rows",
        body: "Open the export as UTF-8 with a comma delimiter. Keep File name and Language beside Alt text. Sort the entire sheet by File name so that each description travels with its source. Read down the variants, then across the views. Check the source thumbnail wherever a color or angle seems out of place.",
        example: "B17-sand-front.jpg — Sand canvas tote with two short handles.\nB17-sand-pocket.jpg — Close view of the stitched pocket on a navy tote.\nReview the second photo and its filename before editing “navy.”",
      },
      {
        heading: "Merge retries by filename and language",
        body: "Compare the completed rows with your expected list. Retry missing images in a separate batch. Add a Reviewed column to the first export and match the new rows using both File name and Language. Keep approved edits when a pair repeats. Check one imported listing on the storefront before sending the rest.",
      },
    ],
  },
  {
    slug: "questions-to-ask-about-an-image",
    title: "Questions to ask about an image before writing a caption",
    description: "Use a bicycle photo to practice questions about position, visible text and uncertainty. Turn the answers into a caption you can verify.",
    summary: "A bicycle in a photograph gives you a subject, but how much can you say about its owner? Try a sequence of questions about location, readable signs and missing evidence. Finish by cropping the photograph and testing which parts of your caption the reader can verify.",
    tool: "/chat-with-image",
    action: "Ask a question about an image",
    sections: [
      {
        heading: "Locate the object that matters",
        body: "Imagine a street photo with a bicycle, a bench and a station sign. You need a caption for a story about bike parking. “What is happening?” invites a broad story. Give the question a physical anchor and ask for the relationship you need.",
        example: "Question — What touches the bicycle frame near the bench?\nSample answer — A dark loop runs around the frame and a metal rail. The bench stands behind the rail.",
      },
      {
        heading: "Test a tempting assumption",
        body: "A loop might be a lock. Whether it is fastened depends on what the frame shows. Ask a question that could disprove your first reading. Include the object name in each question so the request makes sense on its own.",
        example: "Question — Can you see where the ends of the dark loop meet?\nSample answer — The seat tube hides the ends. I cannot see a clasp.",
      },
      {
        heading: "Write a caption that survives a crop",
        body: "For a tight crop, try “A bicycle rests against a rail beside a bench.” For a wider view, ask which letters on the station sign are readable. Check them against the full-size photo before adding a place name. Remove claims about who left the bike or how long it has been there. A single frame gives you neither fact.",
      },
    ],
  },
];
