const fs = require('fs');
const path = require('path');
let sharp;
let Jimp;
try {
  sharp = require('sharp');
} catch (e) {
  try {
    Jimp = require('jimp');
  } catch (err) {
    console.error('Neither sharp nor jimp is available. Install one with `npm install sharp` or `npm install jimp`.');
    process.exit(1);
  }
}

const src = path.resolve(__dirname, '..', 'public', 'lovepik-calendar-png-image_400219366_wh1200.png');
const outDir = path.resolve(__dirname, '..', 'public');

async function generate() {
  if (!fs.existsSync(src)) {
    console.error('Source icon not found:', src);
    process.exit(1);
  }

  if (sharp) {
    await sharp(src).resize(192, 192).png().toFile(path.join(outDir, 'icon-192.png'));
    await sharp(src).resize(512, 512).png().toFile(path.join(outDir, 'icon-512.png'));
  } else if (Jimp) {
    const img = await Jimp.read(src);
    await img.clone().cover(192, 192).writeAsync(path.join(outDir, 'icon-192.png'));
    await img.clone().cover(512, 512).writeAsync(path.join(outDir, 'icon-512.png'));
  }

  console.log('Generated icons: icon-192.png, icon-512.png');
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
