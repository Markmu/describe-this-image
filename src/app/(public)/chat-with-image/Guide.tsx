import Link from "next/link";

export default function Guide() {
  return (
    <>
      <section>
        <h2>What can you ask Chat with Image?</h2>
        <div className="description-topic">
          <h3>Identify an unfamiliar object</h3>
          <div>
            <p>Suppose you are unpacking a box of kitchen utensils and find a hinged metal tool with two handles. Try asking, “What is the silver tool between the whisk and the wooden spoon? Which parts help you identify it?” A name gives you something to look up. A description of the parts gives you a way to check the name against the object in your hand.</p>
            <p>A garlic press and a nutcracker both have handles joined at a hinge. Look for a small basket with holes and a flat piece that fits inside it. If the photo shows the handles and hides the working end, open the tool and photograph it from the side. That second view can settle a question that ten guesses about the first photo would leave open.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Read a chart in context</h3>
          <div>
            <p>Start with the axes. Ask, “What does each bar represent, and what unit appears beside the vertical scale?” A tall bar might represent a long wait, a large number of orders or a high percentage of returns. The label determines which comparison belongs in your report.</p>
            <p>For a chart with two lines, ask where they cross and which line ends higher. Include the legend in your upload so you can match each color to a series. If the lines have separate scales on opposite sides, read the values against their own axes. Two lines meeting on the screen can represent very different numbers.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Find a detail in a crowded scene</h3>
          <div>
            <p>Imagine choosing a photo for directions to a community garden. You remember a blue gate, but the street has three entrances. Ask, “Facing the row of buildings, what is immediately to the left of the blue gate? Is there a sign above it?” The answer might help you pick a landmark that visitors can spot from the pavement.</p>
            <p>Check the landmark at the size readers will see. A painted arch can survive a small mobile crop. A handwritten notice may turn into a white square. If the photo will appear beside walking directions, choose a feature that stays in place when someone moves a parked bicycle or takes down a poster.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Chat with Image example: a dashboard screenshot</h2>
        <div className="description-topic">
          <h3>From a question to a slide caption</h3>
          <div>
            <p>Imagine preparing a presentation about dashboard design. You want to use the sample above as an illustration. Here is a sample exchange showing how to work from the shapes on the screen to a sentence you can put on the slide. Each question includes enough context to stand on its own.</p>
            <p><strong>You:</strong> Which parts of this dashboard would help me explain the difference between a bar chart and a line graph?</p>
            <p><strong>Sample answer:</strong> Point to the cyan bars to show separate marks with different heights. Use a line graph to show how a connected path rises and falls across the display.</p>
            <p><strong>You:</strong> Can I say that the cyan bars on this dashboard show monthly sales? Quote the words that support that reading.</p>
            <p><strong>Sample answer:</strong> I can see the bars, but the labels are too small to read. I cannot verify the sales metric or the monthly interval.</p>
            <p><strong>You:</strong> Write a caption for this dashboard in under fifteen words. Mention the chart types and leave out the business topic.</p>
            <p><strong>Sample answer:</strong> A dashboard displays cyan bars alongside line graphs.</p>
            <p>The middle question caught two assumptions before they reached the slide. If the presentation depends on sales figures, get an export from the person who owns the dashboard. If the lesson covers chart design, the short caption gives the audience enough context to follow the example.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Which pictures work well for questions?</h2>
        <div className="description-topic">
          <h3>Product photos and close details</h3>
          <div>
            <p>Use a clear view of the feature a buyer might ask about. For a backpack, a front view can show the position of an outer pocket. An open view from above can show the number of compartments. Ask, “Which pockets have a visible zipper pull?” Count the pulls yourself and look for two pulls that share a single zipper track.</p>
            <p>For questions about size, include a ruler beside the object in the same plane. A mug near the camera can look larger than a kettle behind it. If you need a dimension for a listing, take the measurement and use the photo to illustrate where you measured.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Screenshots and scanned pages</h3>
          <div>
            <p>Keep the section heading, the control you care about and any nearby message in the frame. To explain a checkout problem, ask, “Which field has a warning beneath it, and what does that warning say?” A screenshot can show a missing postal code warning. It cannot tell you what happened on the server after the customer pressed Submit.</p>
            <p>Cover private names, addresses and account numbers before uploading. For a scan, straighten the page and check that shadows from the binding leave the first words of each line readable. If a note in the margin points to a paragraph, include both ends of the arrow. A tight crop around the handwriting can lose the connection you want to ask about.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Maps and floor plans</h3>
          <div>
            <p>For a floor plan, mark the entrance you mean by naming a nearby room. Ask, “Starting at the entrance beside the kitchen, which doors would I pass on the way to the courtyard?” Trace the route with your finger as you read the answer. A window and a doorway can look alike when a drawing is reduced to fit a phone screen.</p>
            <p>Keep the key in view if the map uses colors or symbols. For example, a dashed line might mark a walking path, a property boundary or a route under construction. Ask for the matching entry in the key before describing the route. If the key sits on a separate page, include its wording in your question and check that it belongs to the same edition of the map.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Choose a tool by the answer you need</h2>
        <div className="description-topic">
          <h3>One café photo, three tasks</h3>
          <div>
            <p>Picture a window seat, a cup of coffee and a chalkboard menu. For a question about the scene, try “Which items on the table block the lower edge of the menu?” You can use that answer to decide whether to take another photo before leaving the café.</p>
            <p>To build a similar scene in an image generator, open <Link href="/image-to-prompt">Image to Prompt</Link>. A useful prompt might describe a table seen from seat height, soft light entering from the left and a chalkboard filling the upper half of the frame. Change the cup to a glass of iced tea and keep the same composition.</p>
            <p>To copy the menu into a document, choose <Link href="/extract-text-from-image">Extract Text from Image</Link>. Check that each price lines up with the right drink. A long item name can wrap onto another line and shift the apparent pairing. Compare the first and last rows with the original before you paste the list into a spreadsheet.</p>
            <p>For a caption, use a question to resolve the detail that matters to your reader. Can someone see the river from the window seat, or does the glass show a reflection of a painting? Try the <Link href="/blog/questions-to-ask-about-an-image">photo question exercise</Link> for another example of turning a visual clue into a sentence you can defend.</p>
          </div>
        </div>
      </section>
    </>
  );
}
