import Link from "next/link";

export default function Guide() {
  return (
    <>
      <section>
        <h2>How to edit an alt text generator draft for context</h2>
        <div className="description-topic">
          <h3>Start with the reader’s next step</h3>
          <div>
            <p>Imagine a visitor looking up directions to a pottery studio. The generated description of the entrance reads “A brick building with blue doors, two planters and a bicycle.” The studio shares the building with a café. A visitor needs to pick the right door. Check the entrance with the studio owner and edit the line to read “The studio entrance is the blue door to the left of the café window.”</p>
            <p>That small change gives the reader a landmark and a direction. Use the same test on your page. Finish the sentence “This picture helps someone…” and look for the detail that makes that task possible.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Read the heading and caption together</h3>
          <div>
            <p>A caption under a graduation photo names the scholarship recipients and their school. The picture shows the students holding up handmade signs with the names of their hometowns. That gesture gives the story a detail worth keeping. Try “Six students in graduation gowns hold handwritten signs naming their hometowns.”</p>
            <p>If the article discusses how far the students traveled, the town names carry weight. Transcribe the signs in reading order and check the spelling against the article. For a worked example of dividing information between two fields, see <Link href="/blog/alt-text-vs-caption">alt text and captions for the same photograph</Link>.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Recognize decorative images on a web page</h3>
          <div>
            <p>Consider a sprig of rosemary between recipes. It marks a break that the recipe headings convey. In HTML, give that ornament an empty alt attribute, <code>alt=&quot;&quot;</code>. In a lesson on identifying herbs, the illustration has a teaching role. A useful description might read “Pairs of narrow leaves grow along a woody stem, with pale undersides visible at the tip.”</p>
            <p>Check where the artwork appears when a template reuses it. A decision made for a recipe divider can follow the image into a plant identification card.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Choosing a useful length for alt text</h2>
        <div className="description-topic">
          <h3>Cut the opening words and listen for the subject</h3>
          <div>
            <p>Take this draft from a hypothetical baking tutorial. “This is a close-up photograph taken from above of a glass bowl containing flour and butter on a wooden countertop.” Count how many words pass before you reach the ingredients. A baker following the recipe needs to know when to stop mixing.</p>
            <p>Try “Pea-sized pieces of butter remain visible throughout the flour.” The size comparison earns its place because it gives the baker a way to judge the texture. Keep the camera angle when the lesson covers how to photograph food from above.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Give a complicated image room on the page</h3>
          <div>
            <p>A seating plan for a theater may show rows, stairs, door numbers and spaces for wheelchairs. Packing each label into the alt field leaves readers with a long sequence to remember. Give the image a short introduction such as “Ground floor seating plan with entrances and wheelchair spaces listed below.”</p>
            <p>Under the plan, group the details by entrance. Give each group a heading and list the rows it serves, the route from the lobby and any steps along the way. A visitor with a ticket for row G can find that row and return to the directions during the trip.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Protect the words that change the meaning</h3>
          <div>
            <p>When a publishing field has a character limit, mark the words that would change someone’s decision if you cut them. In “The footpath crosses the stream on stepping stones with a gap near the far bank,” the gap matters. A shorter version keeps it intact. “Stepping stones cross the stream with a gap near the far bank.” Read the edit aloud to catch missing connections between objects.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Alt text generator examples for Shopify and social posts</h2>
        <div className="description-topic">
          <h3>Walk through a Shopify gallery as a shopper</h3>
          <div>
            <p>Picture a listing for a green canvas tote. The first photo establishes its shape. “A tall olive tote has two short handles and a wide rectangular base.” The open view answers a storage question. “A zippered pocket runs across one side of the striped lining.” A third shot shows scale. “A bunch of leeks sticks out of the tote as a shopper carries it by hand.”</p>
            <p>Read the three lines in gallery order. Each gives a shopper a reason to move to the next view. For another example, follow the <Link href="/blog/shopify-product-image-alt-text">Shopify product gallery walkthrough</Link> from a watch face to the fastening.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Check the selected variant</h3>
          <div>
            <p>Switch from olive to rust and compare the displayed photos with their descriptions. A shared interior shot might show a strip of olive canvas around the opening. Calling that trim rust because the shopper chose the rust option creates a mismatch. Use the color visible in the shot and flag the shared photo for the store editor if it could confuse a buyer.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Write for the sequence of a social carousel</h3>
          <div>
            <p>Suppose a community garden posts three photos with the caption “Our first month on the corner lot.” Give each frame its own description. “Volunteers stretch string across a bare patch of soil.” “Two rows of wooden beds line a gravel path.” “Lettuce seedlings fill the beds beside a hand-painted garden sign.”</p>
            <p>The sequence tells a small story. Check the final slide order after cropping, especially if a close crop removes the sign. Put volunteer dates and the registration address in the post text so anyone can copy them.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Common errors to catch before publishing</h2>
        <div className="description-topic">
          <h3>Separate visible details from guesses</h3>
          <div>
            <p>A generated draft might call a person in a white coat a doctor or describe a silver-colored ring as platinum. Check job titles against the reporting and materials against the product record. Where the evidence ends, describe the action or appearance. “A person in a white coat labels three sample jars” gives a reader something concrete to picture.</p>
            <p>Watch for emotional guesses in portraits. A furrowed brow and a hand resting against a cheek can support several readings. Describe the expression and let the interview supply the person’s account of that moment.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Proofread words inside the image</h3>
          <div>
            <p>Zoom in on a poster and check dates, prices, street numbers and punctuation against the draft. A missing decimal can turn a $7.50 ticket into a $750 ticket. Look for small print that qualifies a headline, such as “for members” beneath a discount. Include the qualification wherever you state the offer.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Check what a reader hears in the finished page</h3>
          <div>
            <p>Read the surrounding paragraph, the alternative and the caption in sequence. Listen for a repeated headline, a stray filename or a string of search terms. Replace “green tote bag canvas tote shopping bag gift” with the detail that distinguishes this view. If a thumbnail opens a larger image, check the name of the control in the published gallery. A control named “Zoom” gives the same instruction for every thumbnail. “Enlarge striped lining detail” tells a shopper which view will open. Check that the label matches the action when the thumbnail changes the main photo in place.</p>
            <p>Finish by matching each sentence to its image in the mobile layout. A narrow crop can hide a landmark, and a reordered gallery can pair a pocket description with a front view. Correct the pairing and repeat the reading check.</p>
          </div>
        </div>
      </section>
    </>
  );
}
