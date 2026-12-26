import { defineFaqs } from './defineFaqs';

export const IMAGE_FAQS = defineFaqs({
  'image-compressor': [
    [
      'Can Image Compressor hit an exact target size?',
      'It tries lower quality and progressively smaller scales to get as close as possible, but it cannot guarantee an exact KB or MB result. If no attempt is smaller than your original, or the original is already under the target, the original file is kept and the status explains what happened.',
    ],
    [
      'Which output formats are available?',
      'You can export JPEG, PNG or WebP. SVG, AVIF and GIF output are not offered. PNG is lossless, so target-size mode may struggle to shrink a PNG without changing dimensions; converting to WebP or JPEG usually gives more room to compress.',
    ],
    [
      'What happens to transparent areas when I compress to JPEG?',
      'JPEG has no transparency, so the canvas is filled with white before encoding. Transparent logos or cut-outs will get a white background; use PNG or WebP if you need to preserve the alpha channel.',
    ],
    [
      'Why did the output keep the original dimensions?',
      'Target-size mode reduces quality first and only shrinks dimensions in steps when needed. If the target is met at full size, or the best candidate is not smaller than the source, the original dimensions are kept.',
    ],
    [
      'Can I compress several images at once?',
      'No. The tool accepts one image per run. Repeat with each file and note that re-encoding is lossy for JPEG and WebP, so avoid compressing the same photo many times. Processing happens in your browser, not on a server.',
    ],
  ],
  'image-resizer': [
    [
      'How does Maintain aspect ratio work?',
      'With the lock enabled, changing width calculates height from the original proportions (or vice versa), so the image is not stretched. Turn it off only when you need exact non-proportional dimensions.',
    ],
    [
      'What pixel sizes can I enter?',
      'Width and height are clamped to between 1 and 20,000 pixels. Upscaling above the original size is allowed, but the page warns you because interpolation cannot add real detail and the result may look soft.',
    ],
    [
      'Can I crop or rotate the image on this page?',
      'No. Image Resizer only changes dimensions and format. Use Image Cropper for a pixel cut-out or the Image Rotator for 90-degree turns, then resize the result if needed.',
    ],
    [
      'Which export formats can I choose?',
      'Pick JPEG, PNG or WebP. JPEG fills transparent pixels with white, while PNG keeps transparency but can produce a much larger file than the source. Check the reported output size before downloading.',
    ],
    [
      'Does resizing upload my photo?',
      'No. The image is decoded, drawn to a canvas and exported inside the browser tab. Only one image is handled per run.',
    ],
  ],
  'jpg-to-png': [
    [
      'Will converting a JPG to PNG improve its quality?',
      'No. The JPEG already contains lossy compression, and drawing it to a PNG keeps that same pixel data without restoring detail. You get a lossless container for later editing, not a sharper image.',
    ],
    [
      'Is the PNG file smaller than the JPG?',
      'Usually not. PNG is lossless and often much larger than the original JPEG. Check the output size shown next to the preview; for sharing, keep the JPEG or convert to WebP instead.',
    ],
    [
      'Does converting to PNG add transparency?',
      'No. Pixels that were opaque in the JPG stay opaque. The converter does not remove a background or create an alpha channel; use an image editor for background removal.',
    ],
    [
      'Why does the quality slider do nothing for PNG?',
      'PNG is lossless, so there is no quality percentage to adjust. The slider only applies if you switch the target format to JPEG or WebP using the format buttons.',
    ],
  ],
  'png-to-jpg': [
    [
      'What happens to transparent parts of my PNG?',
      'They are placed over a solid white background before JPEG encoding, because JPEG does not support transparency. If you need the transparent areas, export as PNG or WebP instead.',
    ],
    [
      'Will PNG to JPG always reduce file size?',
      'Not always. Photos often shrink, but flat graphics with sharp edges can look worse or even grow larger as JPEG. Check the reported sizes and keep the PNG if the JPEG is bigger.',
    ],
    [
      'Which quality setting should I choose?',
      'The slider ranges from 10 to 100. Around 80–90 is a good starting point for photos; lower values shrink the file but can introduce blocky artifacts around text and sharp edges. Compare the preview before downloading.',
    ],
    [
      'Does the conversion keep my original file unchanged?',
      'Yes. The PNG is decoded locally in the browser and a new JPG is created for download; the source file on your device is untouched.',
    ],
  ],
  'webp-to-png': [
    [
      'Does WebP to PNG preserve transparent layers?',
      'Yes. The WebP is decoded through the browser image decoder and drawn to a canvas with its alpha channel intact, then exported as PNG. Semi-transparent edges are kept.',
    ],
    [
      'Will the PNG be larger than the WebP?',
      'Very likely. WebP uses efficient lossy or lossless compression, while PNG is generally larger. Keep the WebP for web delivery and use PNG only when an editor or workflow requires it.',
    ],
    [
      'Does the quality slider affect PNG output?',
      'No. PNG is lossless and ignores the quality percentage. The slider only matters if you switch the target format to JPEG or WebP.',
    ],
    [
      'Can I convert an animated WebP here?',
      'The canvas pipeline handles a single frame, so animations are not preserved as animation. Convert animated files with a dedicated animation tool. The selected file is processed locally in the browser.',
    ],
  ],
  'webp-to-jpg': [
    [
      'What happens to transparency when WebP becomes JPG?',
      'Transparent areas are flattened onto white before encoding. If the logo or cut-out needs transparency, choose PNG or keep WebP instead of JPEG.',
    ],
    [
      'How do I balance quality and file size?',
      'Use the quality slider from 10 to 100. Photos often look fine around 80–90; lowering it reduces size but may add visible artifacts. Check the file size and preview before downloading.',
    ],
    [
      'Can I convert several formats or files in one batch?',
      'This page converts one WebP file to JPEG per run. The shared converter controls also expose other target formats, but each run handles one selected image in your browser.',
    ],
    [
      'Is the original WebP changed?',
      'No. The file is read locally and the JPEG is created as a new downloadable copy; the source remains untouched.',
    ],
  ],
  'image-grayscale': [
    [
      'How is the grayscale effect applied?',
      'The image is drawn to a canvas with the CSS grayscale(100%) filter, which converts colours to luminance-based grey tones while keeping the original dimensions. You then export the processed canvas in the available format.',
    ],
    [
      'Does this change my original file on disk?',
      'No. The filter runs on a canvas copy in the browser, and the grayscale image is downloaded as a new file. Your original photo is never overwritten or uploaded.',
    ],
    [
      'Can I bring the colour back after converting?',
      'Not from the grayscale output. Save the colour original or keep a copy before exporting; the tool does not store previous versions for undo.',
    ],
    [
      'Does grayscale increase detail or contrast?',
      'It removes colour information using luminance weights; it does not sharpen the image or recover lost detail. Some colours with similar brightness may blend into each other in grey, so check the preview.',
    ],
  ],
  'image-blur': [
    [
      'Can I adjust the blur strength?',
      'Yes. The Blur Intensity slider controls the canvas blur filter from 1px to 40px. Higher values soften the image more, and the preview updates before you download.',
    ],
    [
      'Is Gaussian blur enough to hide sensitive information?',
      'A slight blur can often be reversed or read by eye. For faces, text or private details, use a strong blur or crop the area out completely, and inspect the saved file at full size before sharing it.',
    ],
    [
      'Can I blur only part of the photo?',
      'No. The blur applies to the whole image. For selective masking, blur the entire copy and then composite the sharp and blurred versions in an image editor, or crop first.',
    ],
    [
      'Which output format is used?',
      'The processed canvas can be exported in the available browser-supported format such as JPEG, PNG or WebP. Transparency is kept for PNG and WebP; JPEG fills it with white. Processing stays in your browser.',
    ],
  ],
  'image-rotate': [
    [
      'Which rotation angles can I choose?',
      'You can rotate clockwise by 90°, 180° or 270°. A 90° or 270° turn swaps the canvas width and height so the rotated image is not cropped; 180° keeps the dimensions.',
    ],
    [
      'Does rotating reduce photo quality?',
      'The image is redrawn on a canvas and re-encoded. PNG preserves pixels, while JPEG re-encoding can lose a little detail each time. Export in a lossless format for editing, or rotate once from the original to avoid repeated loss.',
    ],
    [
      'Can I rotate just one page or a non-90-degree angle?',
      'This tool rotates one image by right-angle steps only. Arbitrary angles and perspective correction need an image editor; for PDF pages use the PDF Page Rotator instead.',
    ],
    [
      'Is the rotated image uploaded or is the original replaced?',
      'Neither. Rotation happens locally and downloads as a new file; the original image on your device is unchanged.',
    ],
  ],
  'image-flip': [
    [
      'What is the difference between Flip Horizontal and Flip Vertical?',
      'Flip Horizontal mirrors the image left to right, which is useful for correcting Selfie-style camera images. Flip Vertical mirrors it top to bottom. You can apply both to get a 180-degree mirrored result.',
    ],
    [
      'Can I flip and rotate an image at the same time?',
      'No single control does both. Apply the flip you want, download or keep the result, then use the Image Rotator if you also need a 90-degree turn. The two effects are separate canvas transforms.',
    ],
    [
      'Does flipping change the image dimensions?',
      'No. A horizontal or vertical mirror keeps the same width and height; only the pixel positions change. Combining both flips also leaves the dimensions unchanged.',
    ],
    [
      'Can I download a flipped copy without changing the original?',
      'Yes. The flip is drawn on a canvas in your browser and exported as a new image, so your source file is untouched and nothing is uploaded.',
    ],
  ],
  'color-picker-image': [
    [
      'What colour formats can I read from an image?',
      'Click a pixel in the preview and the tool shows a swatch with HEX, RGB and HSL values. Each format has its own copy action so you can paste the code straight into CSS or a design app.',
    ],
    [
      'How precise is the sampled colour?',
      'The eyedropper reads a single pixel through canvas getImageData. It does not average an area, so anti-aliased edges and JPEG noise can give slightly different values from nearby pixels. Click a flat area for the most representative colour.',
    ],
    [
      'Does it work with high-resolution photos?',
      'Yes for images the browser can decode, though very large files use more memory and the canvas may downscale for display. The picked value still comes from the image pixels; if a huge file fails to load, resize it first.',
    ],
    [
      'Is the uploaded image sent anywhere?',
      'No. The image is read and sampled locally in the browser tab, and the selected colours are not stored.',
    ],
  ],
  'color-palette-generator': [
    [
      'How does the palette extractor choose colours?',
      'It samples pixels from the uploaded image, groups similar colours into buckets and returns the six most frequent clusters as HEX swatches. Treat the result as a starting palette rather than an exact brand-colour match.',
    ],
    [
      'Can I copy individual colours from the palette?',
      'Yes. Click any colour tile to copy its HEX value. There is no multi-colour export file; copy the swatches you need or take a screenshot of the palette card for reference.',
    ],
    [
      'Can I change the number of extracted colours?',
      'No. The tool always returns six dominant tones. For a single exact colour, use the Image Color Eyedropper; for a different palette size, quantise the image in a dedicated palette tool.',
    ],
    [
      'Is my photo uploaded to build the palette?',
      'No. Colour extraction happens locally in your browser and the image is not sent to a server.',
    ],
  ],
  'image-base64': [
    [
      'When should I embed an image as a Base64 data URL?',
      'Data URLs are handy for very small icons, badges or email images that must travel with the HTML or CSS. They add roughly a third to the file size as text and are not cached separately, so avoid them for large photos or many images.',
    ],
    [
      'What does the tool output?',
      'It reads the selected file with FileReader and shows a string beginning data:image/...;base64, followed by the encoded bytes, plus the character count. Copy Data URL puts the complete string on your clipboard.',
    ],
    [
      'Can I turn a Base64 string back into an image file?',
      'Yes. Use the Base64 to Image tool to paste the data URL or raw Base64, preview the decoded picture and download it. Do not paste huge strings into a code editor unless the target file really needs it.',
    ],
    [
      'Does it compress or resize the image before encoding?',
      'No. It encodes the exact bytes of the selected file, keeping its original dimensions and format. Resize or compress first if you need a smaller data URL. The file is read locally in your browser.',
    ],
  ],
  'svg-previewer': [
    [
      'Is it safe to paste untrusted SVG code?',
      'The preview passes the markup through DOMPurify with an SVG profile before rendering, which removes scripts and event handlers and reduces risk. Sanitisation is still a safeguard rather than a guarantee, so avoid pasting SVG from sources you do not trust and download the sanitised copy rather than reusing the original.',
    ],
    [
      'Why did elements or attributes disappear from my SVG?',
      'DOMPurify strips content it considers unsafe, such as script tags, inline event handlers and potentially dangerous links. The preview and the download reflect the sanitised version; if you need a removed feature, inspect the SVG and use a safer equivalent.',
    ],
    [
      'Does SVG Viewer run scripts or external resources?',
      'Scripts and event handlers are removed before rendering so the preview does not execute pasted JavaScript. Avoid relying on remote fonts or external assets, which may not load in the preview.',
    ],
    [
      'Can I copy and download the SVG after previewing?',
      'Yes. The editor keeps your markup, and the page offers code copying plus a download of the sanitised SVG. All rendering happens locally without sending the markup to a server.',
    ],
  ],
  'base64-to-image': [
    [
      'What input formats does Base64 to Image accept?',
      'Paste either a complete data:image/...;base64,... URL or raw Base64 text. With raw text, choose the matching image type (PNG, JPEG, WebP or GIF) so the browser decodes it correctly; with a full data URL, its declared type is used.',
    ],
    [
      'Why does it say my Base64 is invalid?',
      'The decoder checks that the payload is valid Base64 after ignoring whitespace. A truncated string, URL-safe characters or pasted text that is not image data triggers the error; copy the full base64 value and try again.',
    ],
    [
      'Is SVG markup executed when I preview it?',
      'No. The decoded data is placed in an image element rather than injected as HTML, so SVG markup is not executed by the page. The preview still comes from the data you pasted; only decode files you trust.',
    ],
    [
      'Can I download the decoded image?',
      'Yes. A preview appears with a download link, and Clear empties the field. Very large images become long strings and may slow the browser, so decode smaller files if it lags.',
    ],
  ],
  'favicon-generator': [
    [
      'Which icon sizes does the generator create?',
      'From one square source image it produces six PNG files: 16×16 and 32×32 favicons, 48×48, a 180×180 Apple touch icon, and 192×192 and 512×512 PWA icons. Each size has its own preview and download.',
    ],
    [
      'What source image should I use?',
      'Choose a square PNG, JPEG, WebP or SVG with a clear shape and simple contrast so it stays recognisable at 16px. Transparent PNG input keeps clean edges, and very wide or tall images will be stretched into the square canvas.',
    ],
    [
      'Does it create an .ico file or HTML tags?',
      'No. It exports individual PNG icons only, with no .ico container and no site manifest or link tags. Reference the PNG files in your favicon and manifest setup, or convert them to .ico separately if an older browser requires it.',
    ],
    [
      'Is my logo uploaded to the server?',
      'No. The source is read with FileReader and each size is drawn on a canvas locally in your browser.',
    ],
  ],
  'image-metadata-viewer': [
    [
      'Which details does Image Metadata Viewer report?',
      'It shows the file name, detected format, browser-reported MIME type, readable and byte size, pixel dimensions, aspect ratio, megapixels, stored DPI and last-modified date. You can copy the report or download it as a text file.',
    ],
    [
      'How does it detect the format if the MIME type is missing?',
      'It checks the file signature bytes for PNG, JPEG, GIF, WebP, BMP and AVIF/HEIF before loading the image. That gives a more reliable format label than the filename or browser MIME hint alone, though it is still a quick inspector.',
    ],
    [
      'Does it show camera EXIF details such as GPS coordinates?',
      'No. DPI is read from the PNG pHYs chunk or JPEG JFIF/EXIF header, but other EXIF fields such as camera model, shutter speed and GPS are not parsed or displayed. Use a dedicated EXIF viewer for those fields.',
    ],
    [
      'Is there a file size limit and is the image uploaded?',
      'The image must be under 50 MB. It is read locally with the File API, and the preview URL and metadata stay in your browser.',
    ],
  ],
  'image-crop-tool': [
    [
      'How do I define the crop box?',
      'Enter Left, Top, Width and Height in whole pixels. The box starts at the top-left corner of the image, and the values must stay inside the original dimensions; an out-of-bounds or zero-size box shows an error with the image size.',
    ],
    [
      'Which output formats and quality settings can I use?',
      'Choose PNG (keeps transparency), JPEG (smaller, no transparency) or WebP, and set Quality from 1 to 100 for JPEG and WebP. JPEG fills transparent areas with white. PNG ignores the quality value.',
    ],
    [
      'Can I crop by dragging on the image?',
      'No. The crop is specified by numeric coordinates rather than a draggable handle. Use the image dimensions and a calculator if you need to centre a box; the free Crop Ratio Calculator can give you a starting size and offset.',
    ],
    [
      'Does cropping upload my image or change the original?',
      'No. The selected image (under 50 MB) is drawn to a canvas in your browser, and the cropped copy is offered as a new download.',
    ],
  ],
  'image-dpi-resizer': [
    [
      'How does Image DPI Resizer choose the pixel dimensions?',
      'It multiplies your target print width in inches by the DPI to get pixel width, then scales height from the original aspect ratio. For example, 6 inches at 300 DPI becomes 1800px wide, and the output PNG records 300 DPI so it prints at that size.',
    ],
    [
      'What limits apply to print width and DPI?',
      'Print width and DPI must be above zero, and DPI cannot exceed 2400. The resulting image must stay under 40 megapixels so the browser canvas does not run out of memory; a larger request returns an error instead.',
    ],
    [
      'Does resampling add detail when I increase the pixel size?',
      'No. Upscaling interpolates pixels and cannot create new detail, though high-quality smoothing reduces jaggies. For print work, start with an image that already has enough pixels at the target physical size.',
    ],
    [
      'Is the DPI stored in the downloaded file?',
      'Yes. Canvas output does not normally carry print density, so the tool writes a real pHYs chunk into the PNG at your chosen DPI. The source file is unchanged and processing is local.',
    ],
  ],
  'image-format-converter': [
    [
      'Which formats can Image Format Converter output?',
      'Convert a PNG, JPEG or WebP source to JPEG, PNG or WebP. Choose the format and a quality value from 1 to 100; quality applies to JPEG and WebP, while PNG is lossless and ignores it.',
    ],
    [
      'What happens to transparency when I choose JPEG?',
      'JPEG does not support transparency, so the canvas is filled with white before the image is drawn. Use PNG or WebP when the image has transparent edges or cut-out areas.',
    ],
    [
      'Can I convert an SVG, GIF or AVIF file here?',
      'No. The picker accepts PNG, JPEG and WebP images under 50 MB. Convert other formats to one of those first, or use the dedicated JPG/PNG/WebP converters in this suite for individual conversions.',
    ],
    [
      'Will converting reduce the file size?',
      'It depends on the image and format: JPEG or WebP at a moderate quality often shrinks photos, while converting to PNG can make them much larger. The tool shows the original and output size after conversion, and everything runs in your browser.',
    ],
  ],
  'image-dpi-calculator': [
    [
      'How is DPI calculated from pixels and printed width?',
      'DPI is the pixel width divided by the printed width in inches. The same ratio applies to height, so the tool also reports the corresponding printed height and keeps the image aspect ratio. DPI and PPI are used interchangeably for this calculation.',
    ],
    [
      'What does a 3000 × 2000 px image give at 10 inches wide?',
      '3000 ÷ 10 gives 300 DPI, and the height scales to 2000 ÷ 300 ≈ 6.67 inches. The tool reports 300 DPI at 300 PPI and the printed height so you can check whether the resolution matches your print target.',
    ],
    [
      'Can I calculate the pixel size needed for a print?',
      'This calculator works in the other direction: enter pixels and printed width to find DPI. To find the pixels for a desired print width and DPI, multiply inches by DPI or use the Image DPI Resizer to produce the resampled file.',
    ],
    [
      'Does the print DPI stored inside the file affect this result?',
      'No. The calculator uses only the pixel dimensions and the printed width you type. Embedded DPI metadata does not change the number of pixels, so the physical print size and effective resolution follow the pixel count.',
    ],
  ],
  'image-print-size-calculator': [
    [
      'How do I find how large my image prints?',
      'Enter the pixel width and height plus the DPI you plan to print at. The tool divides each side by DPI to report inches, then multiplies by 2.54 to show centimetres.',
    ],
    [
      'What happens if I change the DPI?',
      'Higher DPI means more pixels per inch, so the same image prints at a smaller physical size but with finer detail. Lower DPI gives a larger print that may look pixelated up close. The calculator does not resample the image.',
    ],
    [
      'Can I enter dimensions in centimetres?',
      'The inputs are pixel width, pixel height and DPI; the output shows both inches and centimetres. Convert a desired centimetre size to inches (divide by 2.54) before using the Image DPI Resizer to hit an exact print size.',
    ],
    [
      'Does the tool need my image file?',
      'No. It is a pure calculator using the dimensions you type, so nothing is uploaded and no file is needed.',
    ],
  ],
  'image-megapixel-calculator': [
    [
      'How are megapixels calculated?',
      'Multiply pixel width by pixel height, then divide by 1,000,000. A 6000 × 4000 image is 24,000,000 pixels, or 24 megapixels. The result also shows the aspect ratio of the dimensions.',
    ],
    [
      'What camera class does the output show?',
      'The result includes a note naming the common camera class nearest the megapixel count, such as a 12 MP phone camera or 24 MP camera. It is a descriptive hint, not a measurement of sensor quality.',
    ],
    [
      'Can I compare a cropped image with the original?',
      'Yes. Run the original dimensions through the calculator, then run the cropped pixel dimensions to see how many megapixels remain. This helps estimate how much detail you keep after a heavy crop.',
    ],
    [
      'Is my photo uploaded to calculate megapixels?',
      'No file is needed. Enter width and height, and the arithmetic runs in your browser.',
    ],
  ],
  'image-crop-ratio-calculator': [
    [
      'How does it choose the crop box for a target ratio?',
      'It fits the target aspect ratio inside your image size, keeps the largest possible box and centres it, then rounds to whole pixels. The result gives the crop width, height and the left and top offsets to use in an editor.',
    ],
    [
      'How do I enter a ratio such as 16:9 or 1:1?',
      'Type the ratio with a colon, such as 16:9 for widescreen, 4:5 for portrait social posts or 1:1 for a square. The ratio is compared with the image dimensions, so a wide image cropped to square loses pixels from the sides.',
    ],
    [
      'Why are the offsets not zero?',
      'The box is centred, so extra space on the longer side is split between the left and right or top and bottom. Use the reported offset x and y plus width and height in the Image Cropper; rounding may leave a one-pixel difference at an edge.',
    ],
    [
      'Does the calculator change my image?',
      'No. It only calculates numbers from the dimensions and ratio you enter. No file is uploaded or modified.',
    ],
  ],
  'image-pixel-density-calculator': [
    [
      'How is screen PPI calculated?',
      'The tool computes the diagonal in pixels with the Pythagorean theorem, divides by the diagonal in inches, and reports pixels per inch (PPI). It also shows the physical pixel pitch in millimetres.',
    ],
    [
      'Is PPI the same as Windows display scaling?',
      'No. Hardware PPI describes the physical pixel density of the panel. Operating-system scaling and CSS pixels are separate; a high-PPI screen may use 150% or 200% scaling to keep interface elements readable.',
    ],
    [
      'Why does my phone have a higher PPI than my monitor?',
      'Phones pack far more pixels into a small diagonal, so their PPI is usually much higher. That does not automatically mean a better colour gamut or accuracy; PPI only measures pixel density.',
    ],
    [
      'What inputs does the calculator need?',
      'Enter horizontal pixels, vertical pixels and the diagonal size in inches. It uses only those numbers and does not read your device display or upload anything.',
    ],
  ],
  'image-fit-calculator': [
    [
      'What is the difference between contain and cover?',
      'Contain scales the image so the whole picture fits inside the box, possibly leaving empty bars on two sides. Cover scales it to fill the box completely and crops the overflow, keeping the centre of the image. Use contain for logos and product shots, cover for backgrounds.',
    ],
    [
      'How do I use the reported result?',
      'The output shows the displayed image width and height and the empty space or cropped amount in pixels. Apply that size in CSS with object-fit: contain or object-fit: cover, or use it to plan a manual crop.',
    ],
    [
      'Does contain or cover change the image aspect ratio?',
      'Neither distorts the image; both scale width and height by the same factor. Contain shows the full frame with padding, while cover fills the frame by trimming part of the image.',
    ],
    [
      'Is this calculator processing my image file?',
      'No file is needed. It works only from the image and box dimensions you enter and runs locally.',
    ],
  ],
  'image-batch-size-planner': [
    [
      'How does the batch size planner calculate totals?',
      'It multiplies the average file size by the image count and converts to decimal units using 1 MB = 1000 KB. The optional overhead percentage adds room for shared container or header data and is shown as a second total.',
    ],
    [
      'Should I use average file size or the largest file?',
      'The result is only an estimate. If upload limits are tight, repeat the calculation with your largest typical file or measure a real export, because mixed image sizes can vary widely. Keep a safety margin under the limit.',
    ],
    [
      'Does the overhead percentage mean compression savings?',
      'No. The overhead field adds a percentage to the total for metadata or archive headers; it does not reduce size. Enter 0 if you only want the raw multiplied total.',
    ],
    [
      'Can it inspect a folder of images?',
      'No. It is a planning calculator from one average size and a count, not a batch inspector. Nothing is uploaded and no files are read.',
    ],
  ],
  'svg-optimizer': [
    [
      'What does SVG Optimizer remove or change?',
      'It strips XML comments, metadata, script blocks, editor-only attributes, empty groups and unnecessary whitespace, and rounds long decimal numbers. The output is a smaller SVG that should keep the same visible artwork.',
    ],
    [
      'Why does the optimizer reject my input?',
      'The tool expects a complete SVG document with a root svg element, not an HTML fragment or unrelated XML. Check the opening and closing svg tags and paste the full file contents.',
    ],
    [
      'Could optimisation change how my SVG looks?',
      'Reducing false precision and removing hidden or editor data is usually safe, but rounding decimals can slightly shift coordinates and removed attributes may affect rare effects. Always preview the optimised file in a browser before replacing the original.',
    ],
    [
      'Is optimisation done locally?',
      'Yes. The SVG text is processed in your browser tab, and you can copy or download the smaller file without uploading it.',
    ],
  ],
  'image-sprite-sheet-generator': [
    [
      'How are images arranged on the sprite sheet?',
      'Selected images are placed in a grid using the number of columns, cell size in pixels and gap you set. Each image is fitted inside its cell while keeping its aspect ratio, and the resulting PNG plus CSS background positions are generated together.',
    ],
    [
      'How is the sprite sheet size calculated?',
      'Width is columns × cell size plus the gaps between them, and height follows the number of rows multiplied the same way. For example, four icons in two columns at 64px cells with a 4px gap produce a 132 × 132px sheet.',
    ],
    [
      'Can the CSS snippet be used directly in my project?',
      'The CSS uses background positions that match the generated grid, so it is a useful starting point. Check the class names, element sizes and any retina scaling against your own stylesheet before shipping it.',
    ],
    [
      'Does the generator upload the selected images?',
      'No. The images are decoded with createImageBitmap and drawn to a canvas in your browser; the PNG download and CSS stay local.',
    ],
  ],
  'responsive-image-generator': [
    [
      'How do I choose the responsive widths?',
      'Enter a comma-separated list of widths in pixels, such as 320, 640, 960. Each width becomes a resized copy in the format and quality you select. The tool never upscales beyond the source width, so requests above that are capped.',
    ],
    [
      'How does the srcset string work?',
      'Each generated copy gets a URL and a width descriptor, and the srcset list combines them so a browser can choose an appropriate file for the screen size and pixel density. You still need to upload the files and place the URLs in your HTML.',
    ],
    [
      'Which formats can I generate and how is quality handled?',
      'Choose JPEG, PNG or WebP. Quality applies to JPEG and WebP, while PNG ignores it. WebP or JPEG usually gives smaller files for photos; check each reported size and the total payload before publishing.',
    ],
    [
      'Is my source image uploaded when generating sizes?',
      'No. The resized copies are created on a canvas in your browser, and each download stays on your device. Very large sources and many widths use more memory, so keep the list practical.',
    ],
  ],
});
