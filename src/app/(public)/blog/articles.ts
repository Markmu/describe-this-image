import type { LocalPath } from "@/lib/i18n/routes";

type Article = {
  slug: string;
  sample?: "product" | "landscape";
  title: string;
  keyword: string;
  description: string;
  summary: string;
  tool: LocalPath;
  related: Extract<LocalPath, `/blog/${string}`>;
  action: string;
  sections: { heading: string; body: string; paragraphs?: string[]; example?: string }[];
};

export const articles: Article[] = [
  {
    slug: "shopify-product-image-alt-text",
    related: "/blog/etsy-listing-photo-descriptions",
    sample: "product",
    title: "Shopify Alt Text for Product Images and Variants",
    keyword: "Shopify alt text",
    description: "Write Shopify alt text for a product gallery with a watch example. Compare front, back and detail shots, then check the wording when shoppers switch variants.",
    summary: "What changes when a shopper flips a watch over? Follow a Shopify gallery from the dial to the case back and strap, writing a different line of alt text for each view. Check each line against the selected variant to catch a mismatched color or a claim about materials.",
    tool: "/alt-text-generator",
    action: "Draft product alt text",
    sections: [
      {
        heading: "Shopify alt text for the first product photo",
        body: "Imagine a product page titled “Field watch, ivory.” The title gives the variant a name. The photograph answers two other questions. How dark is the dial against the strap? What does the reverse look like? Cover the picture and read the title with your draft. The words should supply those missing details.",
        example: "Two pale straps run diagonally across a gray surface. One watch shows a dark round dial, the other a pale case back.",
      },
      {
        heading: "How Shopify alt text changes with the camera angle",
        body: "Suppose the next two photos show the buckle and the fit. For the close-up, describe the fastening. For the wrist shot, give the reader a sense of proportion. A repeated product title would make all three views sound interchangeable.",
        example: "Buckle detail — A silver-colored pin buckle sits beside two loops on the ivory strap.\nOn the wrist — The round case spans most of the wearer’s wrist.",
      },
      {
        heading: "Check the draft against the variant",
        body: "Switch from ivory to black in the storefront preview. Read the image text in gallery order and flag any color that belongs to the previous selection. Check material claims against the product record. A reflection can suggest a metal finish, but a photo cannot establish stainless steel. Put verified specifications in the product copy where every shopper can find them.",
      },
      {
        heading: "Give each gallery image a question",
        body: "Open one listing and make a list of questions a shopper might ask while turning the product over in a store. For the watch, start with the contrast between the face and the hands, the position of the crown, the width of the loops and the way the strap ends sit. Put each question beside the frame that gives the clearest answer.",
        paragraphs: [
          "You may discover that the first three frames answer the same question. In that case, look for a useful distinction before you write three descriptions. A straight view can show the hour marks. An angled view might reveal how far the glass rises above the case. A side view can show the position of the adjustment knob. Small changes in camera position can carry quite different information.",
          "If the camera never shows the clasp open, put “open clasp” on a photography list. A missing view is easy to overlook when the description sounds complete. Giving the photographer a concrete question makes the next shoot easier to plan and keeps the copywriter from filling the gap with an assumption.",
        ],
      },
      {
        heading: "Edit a draft one claim at a time",
        body: "Suppose an automatic draft reads “Luxury waterproof watch with a genuine leather band and sapphire glass, perfect for everyday adventures.” Open the photo at full size and underline the parts you can point to. You can identify a watch, a band and a face. The words about water resistance, leather and glass need another source. The opening and closing phrases express opinions.",
        paragraphs: [
          "Now look for information the draft missed. Perhaps the hands are light against a dark face, a small date window sits near the right edge and the band has two rows of stitching. Pick the details that help a shopper tell this model from the model next to it. A close shot of the face might earn the following line.",
          "> Pale hands and narrow hour marks stand out against a dark dial, with a date window beside the three o’clock mark.",
          "That sentence belongs to a hypothetical close-up. Use it as an editing exercise before applying the method to your own photograph. If the date window disappears at the size available to you, open the original file. Leave out any feature you cannot confirm.",
        ],
      },
      {
        heading: "How long should Shopify alt text be?",
        body: "Try a single sentence and read it after the product name. Stop where the image has answered its main question. In a gallery of eight shots, a long opening that repeats the collection name, model number and shop name can bury the difference between frames. Move the useful detail toward the beginning and listen to the sequence again.",
        paragraphs: [
          "Consider a rear view with a circular engraving, four screws, a faint reflection of a window and a tiny speck of dust. The engraving and screw placement may help a buyer identify the case. The reflection and dust probably belong on a retouching checklist. Removing those distractions saves words while making room for the feature the photographer intended to show.",
          "A diagram with measurements needs a different approach. Give the image a short introduction and put the important dimensions in readable text near the size selector. Shoppers can then compare case diameter and strap length without searching a long string of numbers inside an image alternative. Check that the units match the size chart.",
        ],
      },
      {
        heading: "Work through a color change",
        body: "Create a small review sheet with columns for image filename, selected option, visible color and approved wording. Start with the ivory watch. Select the black option and write down which images change. A single shared photo of the presentation box might appear in both galleries. The close view of the buckle might have a separate file for each strap.",
        paragraphs: [
          "> ivory-front.jpg — Ivory option — Pale stitched strap around a dark round dial.\nblack-front.jpg — Black option — Black strap with matching stitching around a dark round dial.\nbox-open.jpg — Both options — Open gray box with a fitted insert and a folded care card.",
          "Read the shared line under each option. If the box contains an ivory watch, that line leaves out a visible difference that could confuse someone buying black. Decide whether the shop needs a second photograph or a note explaining that the picture illustrates the packaging. Changing the wording alone cannot repair an incorrect association between a photo and an option.",
        ],
      },
      {
        heading: "Check the thumbnail controls",
        body: "A product gallery often gives the same photograph two jobs. The large view communicates a detail about the item. The thumbnail may act as a control that changes the large view. Try moving through the controls with a keyboard and listening to the names announced by a screen reader. Write down what you hear before activating each control.",
        paragraphs: [
          "A name such as “Show strap buckle” tells a visitor what will appear. If every control announces “Field watch” or a long supplier filename, the visitor has little basis for choosing a view. Check the text associated with the control as well as the image description. A theme can supply a button label of its own, so editing a product image may leave the button unchanged.",
          "When sharing a problem with a theme developer, include the product URL, selected option, control position and exact words you heard. “Third thumbnail on the black strap option announces the ivory face” is a reproducible report. It gives the developer a place to start looking.",
        ],
      },
      {
        heading: "Hand off the next collection",
        body: "Choose three products for a trial run. Include one item with a single finish, one with several colors and one with a measurement graphic. Ask a colleague to open the gallery descriptions without the pictures and predict which image shows the closure, the fit and the package contents. Compare their predictions with the files.",
        paragraphs: [
          "Keep one approved example for each view in a shared document. Add a short note explaining why you chose the detail. A future editor can borrow the decision without copying the sentence onto a different product. For instance, “Describe where the strap tail sits” works across several watch designs, while “two ivory loops” belongs to one photograph.",
          "Finish by opening the published listing on a phone. Switch variants, enlarge the detail shots and check the order against your review sheet. Save the date and the filenames you checked. When a supplier sends replacement images under familiar names, the record gives you a reason to reopen the wording and check what changed.",
        ],
      },
      {
        heading: "What if the supplier changes the packaging?",
        body: "Compare the old and new box shots at the same size. A revised insert may hold a different number of spare links, or a care booklet may have replaced a single card. Ask the person who packs orders which version buyers receive. Update the picture and its description as a pair.",
        paragraphs: [
          "Search the gallery for other views containing the old box. A lifestyle photograph can keep showing a discontinued accessory long after the packaging close-up changes. Flag those files for the next photography session.",
        ],
      },
    ],
  },
  {
    slug: "etsy-listing-photo-descriptions",
    related: "/blog/shopify-product-image-alt-text",
    title: "Etsy Listing Photo Descriptions for Handmade Goods",
    keyword: "Etsy listing photo descriptions",
    description: "Write Etsy listing photo descriptions for a handmade mug. Show buyers the size, finish and variation across a set with examples for each view in a gallery.",
    summary: "A handmade mug can look like a different piece from one angle to the next. Use three listing photos to show the shape of the rim, give buyers a sense of scale and explain variation across a set. Learn where to put measurements that come from your own records.",
    tool: "/describe-this-image-in-detail",
    action: "Describe a listing photo",
    sections: [
      {
        heading: "Etsy listing photo descriptions for the hero shot",
        body: "Picture a row of blue mugs in a shop. What distinguishes this one in a thumbnail? Trace the glaze edge with your eye. Note where it meets the clay and how the handle joins the rim. Replace praise such as “beautiful handmade gift” with a feature someone could use to pick out the mug.",
        example: "Blue glaze ends in a wavy line above a band of speckled clay. A wide loop handle rises level with the rim.",
      },
      {
        heading: "Show the scale of the mug in a second photo",
        body: "A hand around the mug tells a buyer how the grip works. A ruler or a seller’s measurement gives a dimension. Keep the two sources separate so that a guessed capacity never slips into the listing.",
        example: "Photo description — Two fingers fit through the handle, with the thumb resting on top.\nListing detail after measuring — Height 9 cm. Capacity to the rim 320 ml.",
      },
      {
        heading: "Etsy listing photo descriptions for one piece or a set",
        body: "For a group shot, compare the pieces from left to right. “The left mug has a narrow clay band. The right mug has a wider band beneath a long blue drip.” Then state the quantity included in the sale in the listing copy. A photograph of two pieces can leave a buyer wondering what will arrive.",
      },
      {
        heading: "Build a gallery around a buyer’s doubts",
        body: "Imagine someone choosing a mug as a birthday present. They like the blue glaze, but the recipient uses a small coffee machine and prefers a handle with room for two fingers. They also want to know whether the pale spot near the rim is a reflection or part of the glaze. Each doubt suggests a photograph you could take at the same table.",
        paragraphs: [
          "Set the mug on a plain surface and photograph it from the front. Turn it a quarter turn to show how far the handle projects. Take a third frame from above to show the opening and the inside color. For the final detail, turn the piece toward a window until the bright spot moves away from the rim. Compare the spot in both frames before describing it.",
          "Write a question beside each file as you select your favorites. If two frames answer the same question equally well, keep the clearer one and use the space for a missing angle. The buyer who wants to fit the cup under a machine may appreciate a level side view beside a ruler more than another photograph of the glaze.",
        ],
      },
      {
        heading: "Describe scale without making a promise about fit",
        body: "Stand a ruler upright on the surface that supports the mug. Align the zero mark with that surface and set the camera level with the top of the cup. If the ruler starts a little way above its physical edge, account for that gap. Check the measurement by hand before adding it to the product details.",
        paragraphs: [
          "Now measure the widest point including the handle. A cup can fit on a shelf by height and still catch the cupboard door with its handle. State the two dimensions separately. For an example mug measuring nine centimeters tall and twelve across the handle, you could use this pair of lines.",
          "> Side photo — The handle extends to the right, with its upper join just below the rim.\nMeasured dimensions — Height 9 cm. Width including handle 12 cm.",
          "If the rim rises on one side, give the tallest point and explain where you measured. A handmade piece can vary enough for a precise measurement of the lowest point to mislead a shopper. For a made-to-order listing, measure a few completed pieces and decide what range you can offer.",
        ],
      },
      {
        heading: "Take the mystery out of surface marks",
        body: "Glaze collects in grooves and tends to look different across a curved surface. To describe the effect, follow one mark from the rim down toward the foot. Give the reader a location and a familiar shape. A phrase like “a narrow blue trail reaches the bare clay beside the handle” lets someone find the same mark in the picture.",
        paragraphs: [
          "Consider a pale crescent inside the cup. Look at the actual piece while rotating it under a lamp. A reflection will move relative to the clay. A patch of lighter glaze will stay in place. If you find a chip, show it in a sharp close view and disclose the condition in the listing where shoppers can read it before deciding.",
          "Photograph the inside in the same light as the exterior. A deep blue interior can look black in a dark room. When a customer asks about the color, you can point to a frame that shows both surfaces together. Leave room for differences between screens and avoid promising an exact color match to another object.",
        ],
      },
      {
        heading: "Write for the way the piece is sold",
        body: "A one-of-a-kind listing and a made-to-order listing can use similar photographs, yet the buyer needs different information from them. For a single finished piece, identify a distinctive mark that helps the buyer recognize the item. For a new piece made after the order, describe the range of variation the photographs illustrate.",
        paragraphs: [
          "> Ready to ship — One long drip falls below the glaze line on the side opposite the handle.\nMade to order — Three examples show the blue edge ending at different heights above the clay foot.",
          "Put the sales terms in the listing text beside the quantity and options. Say whether the buyer receives the pictured mug, chooses one from a numbered group or receives a new mug from the same design. A reader skimming the gallery should be able to reconcile those terms with every group photograph.",
          "For a numbered group, keep the labels in view when you crop. Read the description against the final order of the pieces. If you rotate the image or replace it with a different arrangement, the phrase “second from the left” can end up referring to the wrong cup. Use the visible number as a second way to identify it.",
        ],
      },
      {
        heading: "A short editing exercise for another craft",
        body: "Try moving the method to a pair of handwoven scarves. The opening draft says “Two lovely soft scarves in autumn colors.” Underline what a buyer can verify in a picture. There are two scarves, but softness calls for handling the fabric, and two shoppers may imagine different colors when they hear autumn.",
        paragraphs: [
          "Lay the scarves beside one another with one corner folded back. Describe the dominant stripes, the reverse side and the fringe. A possible revision reads “A rust scarf with thin cream stripes lies beside a mustard scarf with a wide brown border. Both ends have short twisted fringe.” If the customer chooses one scarf, make that choice explicit in the offer.",
          "Look at the mug and scarf examples side by side. Both use a feature that stays recognizable across photographs. The blue drip identifies the side of the cup. The wide border identifies the scarf. Find an equivalent feature in your own work before reaching for an adjective.",
        ],
      },
      {
        heading: "Give the gallery a final read",
        body: "Open the listing at phone width and move through the photographs in order. Ask a second person to name the item for sale, the options available and one feature that could differ on arrival. Listen for hesitation. If they think the saucer in the styling photo comes with the mug, explain what is included near the purchase details.",
        paragraphs: [
          "Save a copy of your approved lines with the image filenames. During the next shop update, mark the photographs that changed and read their descriptions against the new work. A reusable process saves time while leaving room for the marks that make each handmade piece distinctive.",
        ],
      },
      {
        heading: "Answer a question from the inbox",
        body: "A buyer writes, “Is the bottom blue too?” Check the listing as a visitor would. The opening photo may show the clay band around the base without revealing the underside. Turn the mug over and photograph the foot on a padded surface. A useful line could read “A bare clay ring surrounds a blue center stamped with the maker’s initials.”",
        paragraphs: [
          "Save that question alongside your Etsy listing photo descriptions. If three customers ask about the underside, move the new photograph closer to the front. On a future listing, you can take the same angle during the first session and spare yourself another afternoon setting up the lights.",
        ],
      },
    ],
  },
  {
    slug: "pte-describe-image-practice",
    related: "/blog/questions-to-ask-about-an-image",
    title: "PTE Describe Image Practice With a Bar Chart",
    keyword: "PTE Describe Image",
    description: "Practice PTE Describe Image with a three-bar chart, sample answers, recording drills and a second chart that tests how you compare numbers under pressure.",
    summary: "Give yourself one chart and one comparison to explain aloud. Read the units, record your own version of the model response and try a second take after changing one bar. The change tests whether your words follow the data or a memorized script.",
    tool: "/describe-this-image-in-detail",
    action: "Practice with your own chart",
    sections: [
      {
        heading: "PTE Describe Image practice with three campus gates",
        body: "Draw three bars on paper using the figures below. Label the vertical axis “Trips per weekday.” Say the topic and the unit aloud. These bars represent trips. One person might make several trips, so a response about the number of people would change the meaning.",
        example: "Weekday trips to campus by bicycle\nNorth gate   120\nEast gate      80\nWest gate     40",
      },
      {
        heading: "A PTE Describe Image response for the first chart",
        body: "Point to the tallest and shortest bars. Divide 120 by 40 and turn the result into a spoken comparison. Add the middle value to show how it relates to both ends. Record a take with the chart in front of you.",
        example: "The chart compares weekday bicycle trips through three campus gates. The north gate leads with 120 trips, three times the figure for the west gate. The east gate sits halfway between them at 80 trips. Each step down represents 40 trips.",
      },
      {
        heading: "Change one bar and record a second take",
        body: "Raise the west gate to 100 trips. Cover the model response and speak again. Check your recording for three facts. North still leads, east now ranks last, and the gap between highest and lowest is 40 trips. If you hear an explanation about traffic or weather, point to the evidence for it on the chart. The figures support a comparison alone.",
      },
      {
        heading: "What to put on your practice card",
        body: "Take a blank index card and draw three small boxes across it. Label them subject, comparison and check. Put “bike trips” in the first box. In the second, draw a line between N and W with a small 3 above it. In the third, write E and 80. Try giving the first answer with those marks in front of you and the model paragraph covered.",
        paragraphs: [
          "The card has room for a plan, but hardly any room for a script. That constraint makes it useful when you find yourself reading your notes in a flat voice. On the next pass, keep the chart visible and turn the card over. Can you find the same three pieces of information by looking at the title, the endpoints of the comparison and the remaining bar?",
          "If identifying the bars takes most of your attention, move the gate names above the bars for one rehearsal. Put them back below the axis for the next. Notice whether you lose the labels as your eyes move up to the values. A finger resting on the name as you read the height can help during paper practice.",
        ],
      },
      {
        heading: "Three ways to express the gap",
        body: "The original chart gives you a choice of arithmetic. North exceeds west by 80 trips. North records three times as many trips as west. West accounts for one sixth of the 240 trips shown. Each statement is accurate, and each puts a different demand on a listener. Record all three as separate takes and listen without looking at the chart.",
        paragraphs: [
          "The difference is usually easy to follow because the unit stays the same. A ratio gives a striking sense of proportion. A share introduces a new total that your listener has to remember. Choose the version you can say clearly and verify in a glance. You can give an informative answer using one comparison and a short sentence about the remaining gate.",
          "Pay attention to the word “by.” Compare “North leads west by eighty trips” with “North leads with eighty trips.” In the first version eighty is the gap. In the second it sounds like the height of the north bar, which would be wrong. Circle the preposition in a transcript if your numbers are correct but your meaning sounds off.",
        ],
      },
      {
        heading: "A PTE Describe Image drill for clearer numbers",
        body: "Read forty, eighty and one hundred and twenty into your recorder with a gate name beside each number. Play the file through a small speaker. If forty sounds like fourteen, try the phrase “forty trips at the west gate” and listen for where you place the stress. Repeat the pair fourteen and forty, then return to the whole sentence.",
        paragraphs: [
          "Next, rehearse the transition from a number to the next subject. A rushed version can sound like “one hundred and twenty east,” leaving your listener unsure which gate owns the value. Finish the unit, take a small breath and start the new comparison with its subject. You can mark those breaths with pencil strokes on your practice transcript.",
          "> North records a hundred and twenty trips. / East follows with eighty. / West has forty, half the figure for east.",
          "Ask a friend to draw the bars from the recording. If the drawing has the right order but the wrong heights, work on number pronunciation. If the numbers are clear but attached to the wrong gates, move each gate name closer to its number. This exercise gives you feedback you can act on in the next recording.",
        ],
      },
      {
        heading: "Try a fresh chart with a tie",
        body: "Draw a second chart for a campus library. Label the horizontal axis “Collection point” and the vertical axis “Books returned on Monday.” Put a bar at 65 for the desk, 65 for the lobby box and 30 for the outdoor box. Use a scale from zero to seventy with a tick every ten books. Mark the two equal bars halfway between sixty and seventy.",
        paragraphs: [
          "Before speaking, decide how to introduce the tie. If you start with “The desk is the most popular,” you will have to repair that statement as soon as you reach the lobby. You might also be tempted to call the outdoor box the least convenient. The chart records returns on one day and says nothing about convenience. Keep the subject close to what was counted.",
          "> On Monday the library received the same number of books at the desk and in the lobby box, with sixty-five at each point. The outdoor box received thirty books, fewer than half the number at either indoor point.",
          "Cover the values and ask what you can defend from the shapes alone. The tie is still visible. The exact figure of sixty-five depends on how clearly you can read the scale. If your sketch is rough, practice saying “about sixty-five” and explain to yourself which two tick marks support that estimate.",
        ],
      },
      {
        heading: "Review a recording in three passes",
        body: "Listen once for meaning. Write down the subject, the period and the strongest comparison you heard. Look back at the chart and place a check beside each accurate detail. A slip from “on Monday” to “every Monday” is worth catching because it turns a single observation into a recurring pattern.",
        paragraphs: [
          "Listen again for phrasing. Put a dot wherever you pause in the middle of a number or separate a label from its value. Pick one awkward passage and rewrite it as two short sentences. Record just those sentences until they feel comfortable, then put them back into the full answer.",
          "Use the last pass to check the ending. Some speakers give a clear comparison and keep talking until they invent a reason for the difference. Try stopping after the last useful observation. Play both endings to someone who has never seen the chart and ask which facts they remember.",
        ],
      },
      {
        heading: "Plan tomorrow’s practice",
        body: "Save two files with descriptive names, such as “gates first take” and “library tie.” Under each name, write one thing to keep and one thing to change. A useful note might read “Keep the opening about trips. Put the unit after eighty.” Tomorrow, record a new answer before playing the earlier one.",
        paragraphs: [
          "To make another exercise, swap the order of the bars without changing their labels or values. Your comparisons should survive the move. If you describe the leftmost bar as the largest out of habit, pause and find the tallest bar with your eyes. That small reset turns a familiar picture into useful speaking practice again.",
        ],
      },
      {
        heading: "Practice with a listener who can interrupt",
        body: "Give a partner the original chart and ask them to stop you whenever a comparison lacks a clear reference. If you say “twice as many,” they can ask “twice as many as which gate?” Answer with a full sentence naming both gates. Then record the whole response without interruptions.",
        paragraphs: [
          "The next day, switch roles. Listen for the point where you have to look down at the chart to work out what your partner meant. Make that point the focus of your next practice round.",
        ],
      },
    ],
  },
  {
    slug: "image-to-prompt-examples",
    related: "/blog/questions-to-ask-about-an-image",
    sample: "landscape",
    title: "Image to Prompt Examples Using One River Photo",
    keyword: "image to prompt examples",
    description: "Explore image to prompt examples from a single river photo. Compare camera position, light and material, then revise a prompt when the composition drifts.",
    summary: "Trace a river through the frame before you choose the words for the landscape. Two prompts show how the same bend in the water can anchor different visual styles. Compare your result with the reference and decide which detail to correct first.",
    tool: "/image-to-prompt",
    action: "Turn a photo into a prompt",
    sections: [
      {
        heading: "Image to prompt examples begin with the river",
        body: "Start with “a river in a forest.” That could produce an aerial view, a waterfall or a straight channel. Run a finger along the water in the reference. Write down where it enters the frame, what overlaps it and where it disappears. Those relationships give the next image a composition.",
        example: "Wide view from a rocky bank. A river fills the foreground and bends behind a stand of trees. Cliffs rise above the far bank.",
      },
      {
        heading: "Two image to prompt examples with different materials",
        body: "Keep the opening above and append one of these endings. The first asks for surface detail. The second compresses the river into a few shapes. Compare the curve of the water before judging the colors.",
        example: "Photograph — Soft daylight, fine ripples around wet stones, distinct needles on the near branches, faint haze along the cliff edge.\nPaper cutout — Three layers of deep green trees, a single blue ribbon of water, torn gray paper cliffs and narrow shadows between layers.",
      },
      {
        heading: "Correct the first mismatch",
        body: "If the view floats above the valley, replace “wide view” with “camera at knee height beside a foreground boulder.” If the bend disappears, specify which trees hide the water. Keep the medium fixed for that pass. Save each prompt beside its result so you can identify which phrase repaired the framing.",
      },
      {
        heading: "Use three landmarks to anchor the scene",
        body: "Print the reference or open it beside a blank drawing canvas. Put a dot on a rock in the foreground, a second dot where the river turns and a third on the highest visible cliff. Join the dots with two lines. You now have a rough diagram of how your eye moves through the picture. Describe that movement in plain language.",
        paragraphs: [
          "Suppose your first draft spends thirty words on the forest and three on the water. Read it to someone who cannot see the reference and ask them to make a quick sketch. If they draw a wall of trees with a tiny stream in the corner, give the river more space in the opening sentence. Say how much of the lower frame it occupies and what cuts across its path.",
          "Some landmarks matter because they hide other objects. A bend that slips behind a bank creates a sense of distance. Water running in a straight line all the way to the horizon opens the scene up. Those two arrangements can contain the same nouns, so give the verbs as much care as the list of objects.",
        ],
      },
      {
        heading: "Write a complete photographic prompt",
        body: "Assemble a first version with enough detail to tell where the camera sits and which surfaces catch the light. Use one sentence for the viewing position, another for the route through the landscape and a final one for the exposure or atmosphere. Here is a version designed to keep the near bank prominent.",
        paragraphs: [
          "> Landscape photograph from a low position beside a rocky riverbank. Rounded stones fill the lower edge. A broad channel curves behind trees in the middle distance, with high rock faces rising beyond them. Warm light catches the distant stone while the closer trees sit in cool shade. Fine ripples break the reflection near the bank.",
          "Save the result beside the original and hide the prompt for a moment. Cover the top half of each image with a sheet of paper. Compare the size of the stones and the width of the water. Now uncover the upper half. Does the valley feel enclosed by cliffs? This two-part check helps you spot a framing error that attractive lighting can disguise.",
        ],
      },
      {
        heading: "Translate the same view into paper",
        body: "A paper artist has to decide where one sheet ends and the next begins. Give the image generator a similar set of decisions. Name the layers in order and choose a small palette. The following prompt lets shadows between sheets carry much of the depth that haze supplied in the photograph.",
        paragraphs: [
          "> Layered paper landscape viewed from the riverbank. A dark strip of cut paper forms the foreground stones. A single pale blue ribbon curves behind a cluster of pine silhouettes. Two overlapping ochre shapes rise as cliffs at the back. Light from the upper left casts narrow shadows along the cut edges. Leave the paper grain visible in the sky.",
          "Compare the bend in this result with the photograph. If the blue ribbon appears to float above the trees, clarify the overlap by asking for the ends of the ribbon to tuck under the green paper. A precise construction instruction often gives you a better next experiment than adding another style adjective.",
        ],
      },
      {
        heading: "Change the light while keeping the camera still",
        body: "Copy the photographic prompt into two documents. Leave the opening sentences identical. Replace the light sentence in one with “Cloud cover softens the shadows and gives the water an even gray reflection.” In the other, try “Low evening sun draws a narrow gold line across the upper cliffs and leaves the river in shadow.”",
        paragraphs: [
          "Keep a record of the generator, image proportions and any reference controls you used. If your tool offers a repeatable starting seed, record that value too. Even with the same settings, a change in light can come with a shift in framing. Treat the comparison as a way to choose the next edit rather than proof that a particular phrase always produces a fixed result.",
          "Look at the shadow boundary on the rock face. A broad warm glow across the entire picture may lose the contrast you wanted. Ask for one surface to receive light and name a second surface that stays in shade. That gives you two visible places to check on the next pass.",
        ],
      },
      {
        heading: "Adapt the instructions to the input you have",
        body: "When a generator accepts text alone, read the prompt without looking at the photograph. Replace phrases like “the cliff on that side” with a position the reader can locate. State whether you are standing at water level or looking down from a ridge. Include the main colors if they matter to your project.",
        paragraphs: [
          "If you can attach a reference, write a short note listing the features you want to keep and the one you want to change. For the river, try “Keep the low viewpoint, the bend and the dark foreground rocks. Render the valley as a two-color woodcut with broad carved lines.” Check what the tool actually preserved before shortening the description further.",
          "For an edit that affects a small area, write about the object and its neighbors. “Replace the nearest rounded stone with a weathered branch resting partly in the water” gives the branch a place to sit. Compare the contact point with the surface of the water and inspect the reflection beside it.",
        ],
      },
      {
        heading: "Keep a revision log you can reuse",
        body: "Give each trial a number and save the prompt in the same folder as the result. Add one line about the first mismatch you noticed and the phrase you changed. A useful record is short enough to scan when you return to the project a week later.",
        paragraphs: [
          "> Trial 01 — The river looked like a narrow path. Added a reflection broken by ripples.\nTrial 02 — The water read clearly, but the viewpoint rose above the trees. Added a rock at the lower edge beside the camera.\nTrial 03 — The bend and foreground held. Saved this version for the paper experiment.",
          "End the exercise by moving to a different photograph. A city street can use a curb in place of the river, an awning in place of the trees and a tower in place of the cliff. Identify what leads the eye, what interrupts the view and what sits beyond it. Those relationships are the part of the exercise worth carrying into your next prompt.",
        ],
      },
      {
        heading: "Make a pair of image to prompt examples for a client",
        body: "Choose two versions that differ in one way the client cares about. Place them side by side at the final delivery size. A paper edge that looks rich on a large display might disappear when the artwork becomes a small cover image. Ask which version keeps the river legible at that scale.",
        paragraphs: [
          "Keep a short note under each version with the phrase that produced the difference. When the client requests a matching scene for a second cover, that phrase gives you a concrete starting point for the next test.",
        ],
      },
    ],
  },
  {
    slug: "alt-text-vs-caption",
    related: "/blog/shopify-product-image-alt-text",
    title: "Alt Text vs Caption: One Photo, Four Editorial Uses",
    keyword: "alt text vs caption",
    description: "Compare alt text vs caption with a repair photo used in a news story, sewing lesson, event invitation and gallery. Learn what each reader needs to know.",
    summary: "A market photograph appears in a news story and then in a sewing lesson. See how the change of audience affects which details a reader needs from the image and which facts belong in the caption. Read the two lines together to catch repetition.",
    tool: "/image-caption-generator",
    action: "Draft an image caption",
    sections: [
      {
        heading: "Alt text vs caption in a local news story",
        body: "A photograph shows hands stitching a yellow patch to a jacket. Your reporting notes say that the neighborhood repair club opened on Saturday. Place the visible action in the alt text and give the event context to everyone in the caption.",
        example: "Alt text — A hand guides a needle through a yellow patch on the elbow of a denim jacket.\nCaption — The neighborhood repair club held its first Saturday session at the covered market.",
      },
      {
        heading: "Alt text vs caption in a sewing lesson",
        body: "The same frame has a different purpose beside instructions for attaching a patch. Look at the direction and spacing of the stitches. If the photo shows the technique, name the detail a learner needs to follow.",
        example: "Alt text — Short stitches cross the edge of the patch at right angles, passing through the denim beneath.\nCaption — Work around the corners with the jacket sleeve spread flat.",
      },
      {
        heading: "Read the pair in page order",
        body: "Read the heading, image alternative, caption and next sentence aloud. Cut repeated introductions. If the caption supplies every relevant detail and the image serves as decoration, an empty alt attribute (alt=\"\") can spare a screen reader user a duplicate. For a linked image, check that the link still has a meaningful accessible name.",
      },
      {
        heading: "Start with the job of each line",
        body: "Imagine a reader listening to a story while walking to work. The story mentions a repair club, then the reader reaches an image. What would they miss if the photograph disappeared? That question gives you the first draft of the alternative text. It might be the contrast between a yellow patch and faded denim, or the way a needle passes through two layers of cloth.",
        paragraphs: [
          "Now imagine a reader looking at the same picture on a phone. They can see the thread and fabric, but they have no way to tell when the club meets or why the photograph appears in this week’s paper. A visible caption can supply that context to both readers. A good pair earns its space when the second line adds something worth hearing after the first.",
          "Try writing both lines on separate pieces of paper. Place the first over the image and read the page with the photo hidden. Then remove the paper and read the visible caption beneath the photo. Each version should make sense in the paragraph that surrounds it.",
        ],
      },
      {
        heading: "A third use for the photograph",
        body: "Suppose the club wants to use the jacket picture on an invitation to a workshop. The headline gives the date and the location. The organizer says visitors should bring one item of clothing and that volunteers will supply needles and thread. Which part of that information belongs under the picture?",
        paragraphs: [
          "If the photograph illustrates a project people can attempt, the patch is worth describing. The caption can tell visitors how to prepare. A pair for this invitation might read as follows.",
          "> Alt text — A bright yellow patch covers a worn elbow on a blue denim jacket.\nCaption — Bring a garment with a small tear to practice on. Volunteers will provide needles and thread.",
          "Check the source of the promise about supplies. In this example it came from the organizer. A pile of thread in a photograph would be weak evidence that supplies are included. If the list of materials changes, update the visible instructions and leave an accurate description of the jacket in place.",
        ],
      },
      {
        heading: "What changes in a gallery?",
        body: "Consider a gallery of three photographs showing the repair in progress. The first shows a frayed hole, the second shows the patch pinned in place and the third shows the finished seam. The order carries part of the story. Readers benefit from a distinct description for each stage and a caption that explains any decision that is hard to see.",
        paragraphs: [
          "> First image — Loose white threads fringe a small opening at the elbow.\nSecond image — Four pins hold a square patch over the opening, with fabric extending beyond the worn edges.\nThird image — A line of dark stitches follows the edge of the patch. The pins are gone.",
          "One caption beneath the group could explain why the maker chose a contrasting color. Another option is a short instruction under each step. Decide by reading the descriptions in sequence. If the difference between the photographs already gives a clear progression, a shared caption can leave room for the maker’s account of the repair.",
          "Move the last image to the front as a test. Words like “now” and “finally” may become confusing after an editor rearranges the gallery. Give each alternative enough concrete detail to make sense wherever the photograph appears.",
        ],
      },
      {
        heading: "When a photograph becomes a link",
        body: "Imagine the finished jacket as the only content inside a link to the workshop booking form. Someone moving from link to link needs a useful destination name. “Yellow patch on denim” describes the photograph but gives little indication of what selecting it will do. In this setting, “Book a place at the clothing repair workshop” can supply the link’s purpose.",
        paragraphs: [
          "Now put a visible heading with that wording inside the same link. Read the combined name. If the image contributes no further information, an empty alternative can keep the link concise. Check the actual link boundaries. A nearby heading can look visually connected while sitting outside the link in the page structure.",
          "Test the published version with a keyboard and a screen reader if available. Move to the link and listen for the destination. If you hear a filename or two copies of the same invitation, inspect how the image and text contribute to the name before rewriting the caption.",
        ],
      },
      {
        heading: "Edit repeated information without losing meaning",
        body: "A first draft often contains the same subject in the heading, introductory sentence, image alternative and caption. Read this example in one breath. “Repairing a denim jacket. This lesson covers repairing a denim jacket. A denim jacket being repaired. Repairing a denim jacket at the club.” By the end you know the topic, but you have learned little about the technique.",
        paragraphs: [
          "Keep the heading and give the introduction a purpose. “Choose a patch large enough to reach sound fabric around the tear.” Let the alternative describe where the pins sit. Use the caption to tell the learner to remove each pin before the needle reaches it. The sequence now leads from a decision to a visual check and a next action.",
          "Some repetition helps. Naming the jacket again can be useful after a long passage about equipment. Read for what the reader can identify at that moment. Avoid replacing every repeated noun with a pronoun when two different pieces of fabric are in view.",
        ],
      },
      {
        heading: "A final exercise for editors",
        body: "Pick one picture from your own archive and write a short inventory of what you can see. Put names, dates, quotations and background information from your notes in a second column. Draw a circle around the fact that explains why the photograph belongs on this page. That choice will guide the amount of detail you include.",
        paragraphs: [
          "Write one pair for an article and another for a lesson. Ask a colleague to read the lines with the picture covered and sketch what matters. Then show them the photograph and ask what they would still like to know. The first answer can expose a missing visual relationship. The second often suggests a better caption.",
          "Save the final pair with the page title and the intended use. The next editor who finds the jacket photograph will know why one version mentions stitch direction while another talks about the color. That context gives them a starting point when the picture takes on a new job.",
        ],
      },
      {
        heading: "A last check for a translated page",
        body: "Hand the translator the image and both lines together. Include the surrounding heading so that the translator knows whether “patch” refers to a piece of cloth or the act of repairing a hole. In the sewing lesson, keep the direction of the stitches precise.",
        paragraphs: [
          "Read the translated pair in page order. A language that routinely supplies a noun where English uses a pronoun may repeat the garment name several times. A small adjustment to the caption can help the two lines flow together while leaving the visual instruction intact.",
        ],
      },
    ],
  },
  {
    slug: "extract-text-from-receipts",
    related: "/blog/batch-image-descriptions-csv",
    title: "How to Extract Text From Receipts and Check OCR Errors",
    keyword: "extract text from receipts",
    description: "Learn how to extract text from receipts, match items to prices, check discounts and totals, and keep uncertain dates visible in a spreadsheet for review.",
    summary: "A missing decimal point can turn a small purchase into the largest item on an expense report. Work through a receipt line by line, account for discounts and compare the sum with the printed total. Keep the original text beside any corrections so you can trace a discrepancy.",
    tool: "/extract-text-from-image",
    action: "Extract text from an image",
    sections: [
      {
        heading: "How to extract text from receipts with a phone",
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
      {
        heading: "Decide which fields you need before taking the picture",
        body: "For a simple household spending log, you might want the shop, date, currency and amount paid. A comparison of grocery prices requires more detail. You need item names, package sizes, quantities and prices after discounts. Decide which question your spreadsheet will answer before you trim the paper or discard a second page.",
        paragraphs: [
          "Lay a sample receipt beside the sheet and trace each column heading to a printed line. A heading called “Amount” can point to an item price, a subtotal, an amount tendered or a final charge. Rename the column when more than one line seems to fit. Precise headings make the next ambiguous receipt easier to handle.",
          "Give the file a short identifier such as R014. Include that identifier on every row copied from the image. If you split the receipt into three photos, add a part number to the filenames. A reviewer can then find the original source of a suspicious value without opening a folder full of nearly identical pictures.",
        ],
      },
      {
        heading: "How to extract text from receipts that have faded",
        body: "Start with the original paper in diffuse light. Move away from a bright overhead lamp if a shiny strip crosses the print. Take one picture with the light arriving from the side and one near a window. Compare a line of small numbers near the bottom before deciding which photograph to use.",
        paragraphs: [
          "Look for the smallest marks that carry meaning. The decimal in 8.50, the minus sign before a discount and the narrow stroke of a one can disappear while the store logo remains sharp. Enlarge those details on your screen. If the camera captured a blur, take a new picture with the phone supported on a stable surface.",
          "Keep a copy of the unedited image. A high-contrast version can make a faint price readable while erasing a light decimal elsewhere. Compare both versions when a digit matters. Where the paper itself has lost the ink, mark the value as unreadable and look for another source such as an emailed receipt.",
        ],
      },
      {
        heading: "Reconnect names and amounts after a line wraps",
        body: "A narrow printer can break one long product name across two lines. A transcription may put the amount on the second line beside a size or flavor. Work from the right edge back toward the left. Find the amount, follow its printed baseline and check whether the words above complete the same item.",
        paragraphs: [
          "> ROASTED COFFEE\nHOUSE BLEND 250 G       7.20\nFILTERS 40 PACK         2.30\nTOTAL                   9.50",
          "In this example, “ROASTED COFFEE” introduces the house blend. If you create a separate spreadsheet row for it, you end up with a mysterious product without a price. Keep the two printed lines together in the raw text and write “Roasted coffee, house blend, 250 g” as the reviewed item name.",
          "Look for a quantity line below the name as well. A printed calculation of two units at 3.60 explains the 7.20 on the right. Adding the unit price as another purchase inflates your total. Keep quantity, price per unit and line amount in separate fields when the receipt supplies all three.",
        ],
      },
      {
        heading: "Find the amount paid when several totals appear",
        body: "Consider a receipt that shows a subtotal of 18.00, a coupon for 2.00, a final total of 16.00, cash tendered of 20.00 and change of 4.00. A rule that takes the last number would record the change. A rule that takes the largest number would record the cash handed over.",
        paragraphs: [
          "Read the labels next to each value and perform two checks. Subtract the coupon from the subtotal. Then subtract change from cash tendered. Both calculations lead to 16.00. This independent agreement gives you a reason to accept the transcription even if the word beside the final total is faint.",
          "A split payment can produce a different layout. Imagine the same 16.00 purchase paid with a gift card for 6.00 and another payment for 10.00. Keep the purchase total once. If you want to track payment methods, put the two parts in separate columns or a linked sheet. Adding the purchase and the payments together would double the spending.",
        ],
      },
      {
        heading: "Protect the source text during import",
        body: "Open a blank sheet and set the raw transcription column to plain text before pasting. Preserve leading zeros on reference numbers and leave ambiguous dates in their printed form. Importing a file with automatic date conversion can turn a sequence of characters into a plausible date before you have checked what it means.",
        paragraphs: [
          "Use a separate column for the interpretation you choose. A useful record might contain the source string “04/05/26,” an empty reviewed date and a note reading “Need order confirmation.” When you find the matching confirmation, enter the reviewed date with the year first and keep the source string for comparison.",
          "For prices printed with a comma, check how your spreadsheet interprets 3,50. Add two sample amounts and verify the result against the paper before converting a whole column. If the result is blank or hundreds of times larger than expected, revisit the import settings and start from the preserved text.",
        ],
      },
      {
        heading: "Finish with a sample review",
        body: "Pick one ordinary receipt, one with a return and one that required overlapping photographs. Trace the final value of each from the sheet back to the printed line. For the return, check the sign in your reviewed amount. For the long receipt, look at the last purchase before the overlap and the first one after it.",
        paragraphs: [
          "Give each receipt a review state such as checked, incomplete or needs a clearer photo. A zero has a meaning in a spending log. Use a blank cell with a review note for an unknown price so that a missing digit never quietly becomes a free purchase.",
          "At the end of your first batch, count the errors by cause. If most came from clipped prices, leave a wider border on the next set of photographs. If the images were sharp but two payment lines were added twice, change the spreadsheet headings. That small review tells you which part of the process deserves attention next time.",
        ],
      },
      {
        heading: "Can a correct total hide two mistakes?",
        body: "Try a final example with two purchases. The paper shows tea at 4.80 and bread at 3.20. The transcription reads tea at 4.30 and bread at 3.70. Both pairs add to 8.00. If you extract text from receipts to compare the cost of groceries across several shops, accepting the pair on the strength of the total would give you two inaccurate prices.",
        paragraphs: [
          "Cover the item names and read the amounts from the bottom upward. Then uncover the names and check each pairing from the top down. Changing the direction helps you look at the individual digits instead of recognizing the familiar total and moving on.",
          "Add a small note to the sheet describing the scope of your review. “Total checked” is a useful label for a record of daily spending. “Every line checked” is the stronger claim you need when your next question concerns the price of tea.",
        ],
      },
    ],
  },
  {
    slug: "batch-image-descriptions-csv",
    related: "/blog/shopify-product-image-alt-text",
    title: "Review Batch Image Descriptions in a CSV File",
    keyword: "batch image descriptions",
    description: "Review batch image descriptions in a CSV file, match photos to variants, find missing rows and merge retries while keeping the edits your team approved.",
    summary: "Two product variants can end up with each other’s descriptions even when both sentences sound plausible. Compare neighboring rows against the photos and mark the ones that need another pass. Use filenames and language to merge the replacements while preserving edits to the rest of the batch.",
    tool: "/image-description-generator",
    action: "Open the batch image describer",
    sections: [
      {
        heading: "Prepare filenames for batch image descriptions",
        body: "Two supplier folders can each contain IMG_001.jpg. Before uploading, combine the item code, variant and view in the filename. Save a list of the expected names. Run a small group through the batch tool and export the completed rows as CSV.",
        example: "B17-sand-front.jpg\nB17-sand-pocket.jpg\nB17-navy-front.jpg",
      },
      {
        heading: "Compare batch image descriptions across variants",
        body: "Open the export as UTF-8 with a comma delimiter. Keep File name and Language beside Alt text. Sort the entire sheet by File name so that each description travels with its source. Read down the variants, then across the views. Check the source thumbnail wherever a color or angle seems out of place.",
        example: "B17-sand-front.jpg — Sand canvas tote with two short handles.\nB17-sand-pocket.jpg — Close view of the stitched pocket on a navy tote.\nReview the second photo and its filename before editing “navy.”",
      },
      {
        heading: "Merge retries by filename and language",
        body: "Compare the completed rows with your expected list. Retry missing images in a separate batch. Add a Reviewed column to the first export and match the new rows using both File name and Language. Keep approved edits when a pair repeats. Check one imported listing on the storefront before sending the rest.",
      },
      {
        heading: "Read the six columns before editing",
        body: "The export opens with File name and Language. Together they tell you which picture and output language you are looking at. The next four columns hold Alt text, Caption, Detailed description and Social caption. A single photo occupies one row even when you plan to use several pieces of writing from it.",
        paragraphs: [
          "Freeze the first two columns in your working copy. Scroll across to Social caption and check that you can still see the filename. A short line that sounds perfect for a sand tote might belong to a navy bag two rows below. Seeing the source beside the sentence makes that kind of mistake easier to spot.",
          "Keep the original download in a separate folder. Add your own columns for Reviewer, Status and Notes in the working sheet. Agree on the meaning of each status before sharing the file. For example, “Checked against photo” can mean that visible details match, while “Approved for store” can mean that someone has also read the line in the context of a product page.",
        ],
      },
      {
        heading: "Count the pairs you expected to receive",
        body: "Suppose you have six views of a bag in each of three colors. That gives you eighteen photographs. You need English and French descriptions for each one. Make an expected list with thirty-six filename and language pairs. The two language runs can arrive in different orders and still match the same list.",
        paragraphs: [
          "Imagine that your combined export has thirty-six rows. That count looks promising until you discover two English rows for the navy front view and no French row for the sand pocket. Count how often each expected pair occurs. A count of zero identifies a gap, one identifies a candidate for review and two or more call for a closer look.",
          "You can do this in a spreadsheet with a separate tab called Export. Put the expected filename in column A and the expected language in column B of your review tab. With headings in row one, try this formula in C2 for the first pair.",
          "> =COUNTIFS(Export!A:A,A2,Export!B:B,B2)",
          "Copy the formula down your expected list. Check the result against a pair you can find by eye before trusting the rest. If your spreadsheet uses a different argument separator, adapt the formula to its local syntax. For a small project, sorting a copy of both lists by the same two fields can be just as easy to inspect.",
        ],
      },
      {
        heading: "Diagnose the navy pocket problem",
        body: "Return to the suspicious row near the top of this guide. The filename promises a sand pocket, while the sentence mentions navy canvas. Open the exact file used for the upload. You might see a navy bag saved under the wrong name, a sand bag described incorrectly or a close crop that shows a dark lining inside a pale bag.",
        paragraphs: [
          "Each finding calls for a different correction. A mislabeled source needs a filename change and a matching update to the expected list. An inaccurate color word needs an edit to the description. A visible lining needs a more precise sentence that identifies which surface is dark.",
          "> Revised line for the third case — A navy lining shows inside the open pocket of a sand canvas tote.",
          "Read across the other three outputs on the same row. A mistaken color in the alternative text can appear in a longer description as well. Check the corresponding shot in the second language and leave a note explaining which surface the color describes. That note helps the next reviewer understand why both color names appear together.",
        ],
      },
      {
        heading: "Choose the right field for the destination",
        body: "A product gallery might use the Alt text column while a collection page uses a short visible caption. A social editor may want a separate sheet containing filenames and the social drafts. Make those exports from your approved working copy and keep the complete sheet as the record of what each image received.",
        paragraphs: [
          "Read the chosen field in the place where it will appear. A caption beside the product name can focus on the pocket construction. The same line displayed on a page of unrelated accessories may need the word “tote” to tell readers which item it describes. Preserve both versions in clearly named columns if you need both contexts.",
          "Check the destination’s required headings and identifiers before preparing an import file. Your store might identify an image by a media ID or a hosted URL. Build a small mapping from the local filename to that identifier and confirm it against the thumbnails. A file that opens neatly in a spreadsheet can still send the right text to the wrong image.",
        ],
      },
      {
        heading: "Run a safe retry exercise",
        body: "Make a copy of three approved rows and pretend that the second needs another attempt. Change the wording of the first row by hand so that you can recognize your edit later. Place the new results on a separate tab and compare the pairs before bringing anything back into the working sheet.",
        paragraphs: [
          "A replacement with the same pair can sit beside the current text in a column called Proposed change. Read both versions against the image. If you accept the replacement, copy it into the chosen field and record who reviewed it. Leave the other approved fields alone. Finally, look for the distinctive edit you made to the first row.",
          "An unexpected filename in the retry deserves its own check. A photo editor may have exported a sharper version with a suffix such as “final” or “v2.” Compare the thumbnail and the crop before deciding whether this file replaces the original. A changed crop can remove a feature the approved description mentions.",
        ],
      },
      {
        heading: "Inspect the finished file outside the spreadsheet",
        body: "Export a small selection that includes a comma in a caption, an accented word and a long description. Open that file in the receiving application. Verify that the caption stays in one field, accents survive and the long description remains attached to its filename. Check the first and last records as well as one from the middle.",
        paragraphs: [
          "Write down the number of approved pairs, the number waiting for review and the number of source photos with unresolved names. A colleague picking up the next batch can compare those counts with the folder and the review sheet. Keep a copy of the accepted import alongside the original download so you can trace a published line back to its source.",
        ],
      },
      {
        heading: "What if the same file appears in two listings?",
        body: "A supplier may use one photograph of a removable strap for two bag models. The filename and language then identify a shared draft, while the final wording can depend on the listing. Add a destination column to your review sheet before making those edits.",
        paragraphs: [
          "Give each destination its own row in the publishing copy. Check that updating a sentence for one model leaves the other version intact. This is a good reason to keep the original batch image descriptions in a separate tab. You can trace both published lines to the shared source and still see where their wording diverged.",
        ],
      },
    ],
  },
  {
    slug: "questions-to-ask-about-an-image",
    related: "/blog/image-to-prompt-examples",
    title: "Questions to Ask About an Image Before Writing a Caption",
    keyword: "questions to ask about an image",
    description: "Find questions to ask about an image before writing a caption. Use a bicycle photo to check positions, read signs and separate visible details from guesses.",
    summary: "A bicycle in a photograph gives you a subject, but how much can you say about its owner? Try a sequence of questions about location, readable signs and missing evidence. Finish by cropping the photograph and testing which parts of your caption the reader can verify.",
    tool: "/chat-with-image",
    action: "Ask a question about an image",
    sections: [
      {
        heading: "Questions to ask about an image of a busy street",
        body: "Imagine a street photo with a bicycle, a bench and a station sign. You need a caption for a story about bike parking. “What is happening?” invites a broad story. Give the question a physical anchor and ask for the relationship you need.",
        example: "Question — What touches the bicycle frame near the bench?\nSample answer — A dark loop runs around the frame and a metal rail. The bench stands behind the rail.",
      },
      {
        heading: "Questions to ask about an image when a detail is hidden",
        body: "A loop might be a lock. Whether it is fastened depends on what the frame shows. Ask a question that could disprove your first reading. Include the object name in each question so the request makes sense on its own.",
        example: "Question — Can you see where the ends of the dark loop meet?\nSample answer — The seat tube hides the ends. I cannot see a clasp.",
      },
      {
        heading: "Write a caption that survives a crop",
        body: "For a tight crop, try “A bicycle rests against a rail beside a bench.” For a wider view, ask which letters on the station sign are readable. Check them against the full-size photo before adding a place name. Remove claims about who left the bike or how long it has been there. A single frame gives you neither fact.",
      },
      {
        heading: "Start with the sentence you hope to publish",
        body: "Imagine your first draft says “A commuter leaves a locked bicycle outside Central Station before boarding a morning train.” It sounds like a complete story. Take a pencil and draw a line under every claim that would need to be true for the sentence to stand. You have a person, a journey, a lock, a place and a time of day to investigate.",
        paragraphs: [
          "The bicycle is easy to locate. A commuter is harder to identify from a parked bike. A station sign can help with the place, while a timestamp or a photographer’s notes might help with the time. Boarding a train would require information outside this frame. Write one question for each detail and put a small star beside the ones the picture can answer.",
          "This exercise can save a surprising amount of time. If your editor wants a photograph that proves the station installed new bicycle racks, a close view of a single bicycle may leave the most important claim unresolved. Recognizing that gap early gives you a chance to ask for a wider photograph or a different source.",
        ],
      },
      {
        heading: "Locate objects with a shared point of reference",
        body: "Choose a feature that two people could find in a few seconds. In the street picture, the front wheel makes a useful starting point. Ask what appears inside its outline, what touches the tire and what rises behind the handlebars. These questions separate the bicycle from a background full of straight metal lines.",
        paragraphs: [
          "> Question — Where is the nearest bench in relation to the front wheel?\nPossible answer — The bench seat appears behind the upper half of the wheel. One bench leg is visible through the spokes.",
          "The word “appears” matters when you are working from a flat picture. A leg visible through the spokes could be some distance behind the wheel. Ask whether the objects share a visible point of contact before saying that the bike leans against the bench. If a rail touches the frame, the rail may be the more useful landmark.",
          "For directions such as left and right, specify whose view you mean. “At the left edge of the photograph” is clear even if a person faces the camera. “On the cyclist’s left” requires you to know which way the cyclist is facing. Use the direction that your reader can verify.",
        ],
      },
      {
        heading: "Read the sign in two passes",
        body: "Start with a transcription request. Ask for the visible letters on the sign above the bench, including spaces and line breaks. Ask the reader or image tool to mark where a tree branch covers the lettering. With a partial answer in hand, compare the character shapes against the largest available file.",
        paragraphs: [
          "Suppose the visible letters are “CENT” followed by a gap and “STATION” below. The word Central may come to mind, particularly if you recognize the city. Write the letters you saw on one line and your proposed reading on another. Check the full name against the photographer’s location notes before putting it in a public caption.",
          "A platform number can cause a different mistake. A large numeral beside an arrow may point toward another platform. Ask where the arrow points and which words share the same panel. If the sign is merely giving directions, the caption can describe a bicycle beside a directional sign without claiming that the picture was taken on the platform.",
        ],
      },
      {
        heading: "Ask what could change your mind",
        body: "Take the word “abandoned.” A flat tire and a layer of leaves might make a bicycle look neglected. Ask which parts of the tire are visible, whether the leaves lie on the saddle or on the ground and whether a second photograph shows the bike in the same place at a later date.",
        paragraphs: [
          "Those questions can produce a stronger caption even if you never learn the history of the bike. “Brown leaves cover the saddle and collect between the rear wheel and the curb” gives readers a concrete picture. It leaves the length of time and the owner’s intentions open.",
          "Try the same method with an apparent emotion. If a person near the bicycle seems frustrated, look for an observable action you can describe. They might be bending over a wheel or holding a phone to their ear. A short interview would give you a better source for how they felt. Keep their words separate from your visual notes.",
        ],
      },
      {
        heading: "Compare answers before choosing a caption",
        body: "Write three possible lines for three audiences. A neighborhood newsletter may need an identifiable location. A guide to bicycle parking may need the shape of the rack. A photography class may care about how the circular wheel divides the scene. Use the same verified details and change the emphasis.",
        paragraphs: [
          "> Newsletter — A bicycle stands beside the bench beneath the station sign.\nParking guide — A metal rail rises beside the frame between the front wheel and the saddle.\nPhotography lesson — The front wheel frames a bench leg, repeating the vertical lines of the rail.",
          "Place each version under the photograph at the size your readers will see. A detail that looks obvious on a wide monitor can disappear in a narrow column. If the photography lesson depends on the bench leg, give that detail enough room or choose a crop that keeps the wheel intact.",
        ],
      },
      {
        heading: "A five-minute exercise with a second reader",
        body: "Give a colleague the wide photo and keep a cropped copy for yourself. Each of you should write three observations and one question. Exchange notes without sharing the pictures. Look for a claim that appears in one set of notes and sounds impossible to verify from the other view.",
        paragraphs: [
          "Show both frames and identify the missing evidence. A station name may have disappeared along the upper edge. A narrow crop may make the bicycle and the bench look closer together. Rewrite one sentence so that it works for both pictures, then write a second sentence that uses a detail available in the wider view alone.",
          "Save the two lines with their corresponding files. When someone asks for a shorter caption later, you can return to the evidence instead of cutting words until the sentence fits. The most useful question at that point is simple. What can a reader point to in the version we are about to publish?",
        ],
      },
      {
        heading: "Keep a short list for the next assignment",
        body: "Choose three questions to ask about an image when you have little time. Which object would a reader have trouble finding? What word in my draft requires evidence outside the frame? Which detail disappears in the smallest version? Write your answers beside the filename before sending the picture to an editor.",
        paragraphs: [
          "For the bicycle, those answers might be “the rail behind the wheel,” “commuter” and “the station name.” They give your editor a concrete choice between keeping the wide view for its location or using a tighter view to show the parking arrangement.",
        ],
      },
    ],
  },
];
