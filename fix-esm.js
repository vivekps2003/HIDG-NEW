const fs = require('fs');
const path = require('path');

const buildDir = path.join(__dirname, 'node_modules/expo-modules-core/build');
let fixedCount = 0;

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  const dir = path.dirname(filePath);

  const fixed = content.replace(
    /(from\s+['"])(\.\.?\/[^'"]+)(['"'])/g,
    (match, prefix, importPath, suffix) => {
      if (importPath.endsWith('.js') || importPath.endsWith('.json')) return match;
      const candidates = [
        path.join(dir, importPath + '.js'),
        path.join(dir, importPath, 'index.js'),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) {
          const rel = importPath.endsWith('/') ? importPath + 'index.js' :
            fs.existsSync(path.join(dir, importPath + '.js')) ? importPath + '.js' : importPath + '/index.js';
          return prefix + rel + suffix;
        }
      }
      return match;
    }
  ).replace(
    /(import\s+['"])(\.\.?\/[^'"]+)(['"'])/g,
    (match, prefix, importPath, suffix) => {
      if (importPath.endsWith('.js') || importPath.endsWith('.json')) return match;
      const candidates = [
        path.join(dir, importPath + '.js'),
        path.join(dir, importPath, 'index.js'),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) {
          const rel = fs.existsSync(path.join(dir, importPath + '.js')) ? importPath + '.js' : importPath + '/index.js';
          return prefix + rel + suffix;
        }
      }
      return match;
    }
  );

  if (fixed !== content) {
    fs.writeFileSync(filePath, fixed, 'utf8');
    fixedCount++;
    console.log('Fixed:', path.relative(buildDir, filePath));
  }
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js') && !entry.name.endsWith('.js.map')) fixFile(full);
  }
}

walk(buildDir);
console.log(`\nDone. Fixed ${fixedCount} files.`);
