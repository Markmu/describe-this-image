import Link from "next/link";

export default function Guide() {
  return (
    <>
      <section>
        <h2>Image to prompt walkthrough for a studio portrait</h2>
        <div className="description-topic">
          <h3>Trace the blue light</h3>
          <div>
            <p>Cover the dark shirt in the sample with your hand. Follow the blue from the hairline down to the collar. It catches a few strands of hair, spreads across the cheek on the viewer’s left and forms a bright patch on the neck. The other cheek carries a warm skin tone. That path gives you a lighting direction you can describe in a sentence.</p>
            <p>Try saying “blue light on the viewer’s left cheek” out loud. Whose cheek did you picture? Give the direction its own clause to clear up the ambiguity. “Blue light enters from the left edge of the frame and catches her hair, cheek and neck.” Use the same frame of reference for every direction in the prompt.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Read the spaces around the subject</h3>
          <div>
            <p>Look at the strip of violet above her head. It takes up about a seventh of the picture height. Her shoulders meet the side edges near the bottom, and the curve of the crew neck sits in full view. These landmarks give you a way to specify the crop even if you have no idea which lens the photographer used.</p>
            <p>The file measures 1600 by 2000 pixels, a 4:5 frame. Draw that rectangle on paper and mark the crown, eyes and collar with three short strokes. You can use the sketch to check a batch of thumbnails without getting caught up in differences between faces.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Three prompts for the same photograph</h2>
        <div className="description-topic">
          <h3>A short prompt for exploring the palette</h3>
          <div>
            <p>“Studio photograph of a woman with her hair pulled back, wearing a dark crew neck against a pale violet backdrop. Blue side light, direct gaze.”</p>
            <p>Use this version to collect color ideas for a shoot. Lay the results in a row and look at the three largest areas of color in each. Pick a combination of shirt, skin and backdrop that you would like to carry into the next round. The wording leaves the photographer’s distance and the direction of the light open.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>A close study of the original framing</h3>
          <div>
            <p>“Vertical studio photograph of a woman facing the camera, framed from the chest up. Leave a band of pale violet above her head. Her hair is pulled back with a loose strand beside her face. Both shoulders reach the edges of the frame. She looks into the lens. Blue light enters from the left edge of the picture, catching her hair, cheek and neck. Soft warm light falls on the opposite cheek. Show the full neckline of her dark shirt.”</p>
            <p>Choose this version for a series of contributor portraits. The collar gives the series a common lower landmark. Compare the eye heights across the row to see how well the pictures will sit together on a page.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>A cover portrait with room for type</h3>
          <div>
            <p>“Vertical magazine cover photograph. Place the woman in the right half of the frame, facing the camera with her hair pulled back. Keep the left third clear for a cover line, with a smooth pale violet background running to the edge. Blue light from the left grazes her cheek and neck. Her dark crew neck fills the lower right corner. Supply the photograph without lettering.”</p>
            <p>Set a real headline over the result at the intended print size. Watch where the longest line ends. If it touches a strand of hair, change “left third” to “left two fifths” and test the same headline again. This version earns its place when the photograph and the type fit together.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>Image to prompt settings for Midjourney and Gemini</h2>
        <div className="description-topic">
          <h3>Give Midjourney a frame and a crop</h3>
          <div>
            <p>To work from text in Midjourney, take the second prompt and append the aspect ratio parameter. Here is a compact version you can paste into the Imagine bar.</p>
            <p>“Chest-up studio photograph of a woman looking into the lens, pulled-back hair, violet space above her head, dark crew neck in full view, shoulders extending to both edges, blue light from frame left across her hair and cheek down to her neck, warm light on the opposite cheek, pale violet backdrop --ar 4:5”</p>
            <p>The <a href="https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio">Midjourney aspect ratio guide</a> explains the width and height order. The numbers set the shape of the canvas. The words about shoulders and neckline tell the model how much of that canvas the sitter should occupy.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Give Gemini 3.1 Flash Image a single edit</h3>
          <div>
            <p>With the portrait attached, try a variation on the cover brief. <a href="https://ai.google.dev/gemini-api/docs/image-generation">Google’s image generation guide</a> covers sending an image with a written instruction for editing. Use the photograph to supply the visual details and spend your words on the change.</p>
            <p>“Edit this portrait for a magazine cover. Keep the vertical 4:5 shape. Move the sitter toward the right edge to leave the left third open. Extend the pale violet studio backdrop into that space. Preserve her expression, the loose hair across her cheek, the blue highlight on her neck and the shape of the collar. Leave the space blank for my headline.”</p>
            <p>Inspect the newly exposed background at full size. Look for a vertical seam or a second outline of the shoulder. If you spot one, mark its location in your next instruction and describe the smooth transition you want there.</p>
          </div>
        </div>
      </section>
      <section>
        <h2>How to judge the next round</h2>
        <div className="description-topic">
          <h3>Separate a lucky result from a useful instruction</h3>
          <div>
            <p>Pick one detail that matters for your project. Suppose the blue keeps disappearing below the jaw. Make two copies of the short prompt. In one, keep “blue side light.” In the other, write “a blue highlight runs from her cheek down the side of her neck to the collar.” Keep the model, frame shape and reference inputs the same.</p>
            <p>Generate four pictures per version and count how many show blue touching the collar. Write the count beside each prompt. A small trial gives you a reason to keep or revise that phrase for this portrait. Repeat the check with a second batch before using the wording for a whole series.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Check the portrait at thumbnail size</h3>
          <div>
            <p>Shrink the pictures until each one is about the size of a postage stamp. At that scale, a bright patch of blue on the background can steal attention from the eyes. If your gaze lands on the wall, give the backdrop a quieter role in the next draft. Try “a uniform wash of pale lavender behind the sitter, with the brightest blue on her cheekbone.” View the new thumbnail alongside the original at the size your readers will see in the contributor list.</p>
          </div>
        </div>
        <div className="description-topic">
          <h3>Save the prompt with its intended use</h3>
          <div>
            <p>File each keeper with the model name, the exact text you entered, the frame shape and a note about any attached photo. Add one sentence about why you chose it. “The headline fits on two lines and the blue reaches the collar” gives a designer two checks to make when the cover changes.</p>
            <p>For practice with a different subject, try the <Link href="/blog/image-to-prompt-examples">river landscape prompt examples</Link>. Follow the bend of the water as you followed the blue light here. Pick a point where the river enters the picture and another where it disappears. Those two marks give you a test for the composition across several versions.</p>
          </div>
        </div>
      </section>
    </>
  );
}
