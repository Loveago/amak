const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// 1. Sleek 100x100 Storefront Favicon SVG (Obsidian + Pure White + Slate + Refined Emerald)
const root = path.resolve(__dirname, '..');
const storeFaviconSvg = fs.readFileSync(path.join(root, 'public/icon.svg'), 'utf8');
const storeAppleIconSvg = storeFaviconSvg;
const horizontalLogo = (color) => storeFaviconSvg
  .replace('0 0 64 64', '0 0 220 64')
  .replace('</svg>', `<text x="79" y="45" fill="${color}" font-family="sans-serif" font-size="39" font-weight="700">AMAK</text></svg>`);

async function buildIcons() {
  // Save SVGs
  fs.writeFileSync(path.join(root, 'src/app/store/icon.svg'), storeFaviconSvg);
  fs.writeFileSync(path.join(root, 'src/app/store/apple-icon.svg'), storeAppleIconSvg);
  fs.writeFileSync(path.join(root, 'public/store-icon.svg'), storeFaviconSvg);
  fs.writeFileSync(path.join(root, 'public/store-favicon.svg'), storeFaviconSvg);

  const svgBuffer = Buffer.from(storeFaviconSvg);
  const appleSvgBuffer = Buffer.from(storeAppleIconSvg);

  // Generate PNGs
  await sharp(svgBuffer).resize(512, 512).png().toFile(path.join(root, 'public/store-icon-512.png'));
  await sharp(svgBuffer).resize(192, 192).png().toFile(path.join(root, 'public/store-icon-192.png'));
  await sharp(svgBuffer).resize(32, 32).png().toFile(path.join(root, 'public/store-icon-32.png'));
  await sharp(svgBuffer).resize(16, 16).png().toFile(path.join(root, 'public/store-icon-16.png'));
  await sharp(appleSvgBuffer).resize(180, 180).png().toFile(path.join(root, 'public/store-apple-icon.png'));

  // Also write src/app/store/icon.png and apple-icon.png for Next.js App Router metadata conventions
  await sharp(svgBuffer).resize(512, 512).png().toFile(path.join(root, 'src/app/store/icon.png'));
  await sharp(appleSvgBuffer).resize(180, 180).png().toFile(path.join(root, 'src/app/store/apple-icon.png'));

  // Generate Multi-size .ico file (16x16, 32x32, 48x48)
  const b16 = await sharp(svgBuffer).resize(16, 16).png().toBuffer();
  const b32 = await sharp(svgBuffer).resize(32, 32).png().toBuffer();
  const b48 = await sharp(svgBuffer).resize(48, 48).png().toBuffer();

  const icoBuffer = createIco([b16, b32, b48]);
  fs.writeFileSync(path.join(root, 'public/store-favicon.ico'), icoBuffer);
  fs.writeFileSync(path.join(root, 'src/app/store/favicon.ico'), icoBuffer);

  for (const name of ['public/favicon.svg', 'public/logo.svg', 'src/app/icon.svg']) {
    fs.writeFileSync(path.join(root, name), storeFaviconSvg);
  }
  for (const name of ['public/favicon.ico', 'src/app/favicon.ico']) {
    fs.writeFileSync(path.join(root, name), icoBuffer);
  }
  const horizontal = horizontalLogo('#12251e');
  fs.writeFileSync(path.join(root, 'public/logo-horizontal.svg'), horizontal);
  fs.writeFileSync(path.join(root, 'public/logo-dark.svg'), horizontalLogo('#f0f7f1'));
  await sharp(Buffer.from(horizontal)).png().toFile(path.join(root, 'public/logo-horizontal.png'));

  const mainIcons = {
    'public/logo.png': 512,
    'public/icon.png': 512,
    'public/icon-192.png': 192,
    'public/icon-512.png': 512,
    'public/apple-icon.png': 180,
    'src/app/icon.png': 512,
    'src/app/apple-icon.png': 180,
  };
  for (const [name, size] of Object.entries(mainIcons)) {
    await sharp(svgBuffer).resize(size, size).png().toFile(path.join(root, name));
  }

  console.log('✓ Successfully generated all storefront favicons and icons!');
}

function createIco(pngBuffers) {
  const numImages = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + (dirEntrySize * numImages);

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type 1 = ICO
  header.writeUInt16LE(numImages, 4); // Count

  const entries = [];
  for (const buf of pngBuffers) {
    const entry = Buffer.alloc(dirEntrySize);
    // Read dimensions from PNG IHDR (bytes 16-24)
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);

    entry.writeUInt8(width >= 256 ? 0 : width, 0);
    entry.writeUInt8(height >= 256 ? 0 : height, 1);
    entry.writeUInt8(0, 2); // Colors
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(buf.length, 8); // Size
    entry.writeUInt32LE(offset, 12); // Offset

    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

buildIcons().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
