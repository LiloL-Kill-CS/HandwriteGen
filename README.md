# HandwriteGen ✍️

HandwriteGen is a web-based handwriting generator application that allows you to digitize your own handwriting style and use it to generate highly realistic, handwritten documents from typed text. 

Unlike standard handwriting fonts, HandwriteGen introduces natural variations in letter size, spacing, and stroke pressure, making the generated text look like it was genuinely written by hand on digital or physical paper.

## ✨ Features

- **Training Mode (Digital Canvas):** 
  - Trace out individual characters (a-z, A-Z, 0-9, symbols) using your mouse or drawing tablet.
  - Full support for Pen Stylus pressure sensitivity for organic stroke thickness.
  - Save "Multiple Variants" for a single letter (e.g., three different ways you write 'a'). When generating text, the app will randomly pick between variants so the document doesn't look identical or printed.
- **Generate Mode (Text to Handwriting):**
  - Type or paste large blocks of text to instantly convert them onto a digital white paper canvas.
  - **Auto-Pagination:** Automatically splits long text across multiple notebook pages.
  - Natural variations (slight rotation, scale shifts, and jitter) to emulate human imperfection.
  - Customizable rendering settings: font size, letter spacing, line height, word spacing, margins, ink thickness, and ink color.
  - Fallback mechanism for untrained characters.
- **Export & Storage:**
  - Export generated handwriting pages straight to PNG images or a multi-page PDF document.
  - All trained character stroke data is saved seamlessly into your browser's local storage so you don't lose your work when closing the tab.

## 🚀 How to Run

Because this is a static client-side web application, running it is incredibly simple:

1. Clone this repository or download the ZIP file.
2. Open the `HandwritingGen` folder.
3. Double-click the `index.html` file to open it in your default web browser.
4. That's it! No servers or dependencies are required.

*(Note: Playwright is included in `package.json` purely for automated browser testing of the rendering logic, but it's not needed to use the app).*

## 💡 How to Use

1. **Train your characters:** Go to the "Training" tab. Select a character from the grid on the left, draw it on the central canvas, and click "Save Variant". Repeat this for all the letters you need. You can draw the same letter multiple times for varied outputs!
2. **Generate Text:** Switch to the "Generate" tab. Type your text.
3. **Customize your paper:** Adjust the sliders for font size, ink thickness, line height, etc.
4. **Generate & Download:** Click **"Generate Tulisan"**! Once you're satisfied with how the digital paper looks, click "Download PDF" or "Download Semua (PNG)" to save your document.

## 🛠️ Built With

- **HTML5 Canvas:** Core rendering engine for strokes and text drawing.
- **Vanilla JavaScript:** Zero unneeded frameworks, allowing for rapid execution and DOM manipulation.
- **jsPDF:** Client-side PDF generation directly from the Canvas.
- **CSS3:** Custom responsive styling and dark mode UI.
