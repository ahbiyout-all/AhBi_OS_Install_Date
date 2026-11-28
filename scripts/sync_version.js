/**
 * AhBi_OS_Install_Date - Single Source of Truth (SSoT) Version Synchronizer
 * Rules: SemVer 2.0.0 (MAJOR.MINOR.PATCH)
 * Synchronizes version across all project files:
 * 1. package.json
 * 2. public/config.json
 * 3. public/module-manifest.json
 * 4. src-tauri/tauri.conf.json
 * 5. src-tauri/Cargo.toml
 * 6. installer.nsh & install.bat
 * 7. build.bat, build_release.bat, build_installer.bat, github_sync.bat, github_release.bat
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

function getTargetVersion() {
  const cliVer = process.argv[2];
  if (cliVer) {
    return cliVer.replace(/^v/i, '');
  }

  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    return pkg.version;
  } catch (e) {
    return '1.0.4';
  }
}

const version = getTargetVersion();
const vTag = `v${version}`;

console.log(`=======================================================`);
console.log(`[*] AhBi_OS_Install_Date SSoT Version Synchronizer -> ${vTag}`);
console.log(`=======================================================`);

let updatedCount = 0;

function updateFile(relPath, replacerFn) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`[SKIP] File not found: ${relPath}`);
    return;
  }
  const original = fs.readFileSync(fullPath, 'utf8');
  const updated = replacerFn(original);
  if (original !== updated) {
    fs.writeFileSync(fullPath, updated, 'utf8');
    console.log(`[UPDATED] ${relPath} -> ${version}`);
    updatedCount++;
  } else {
    console.log(`[ALREADY SYNCED] ${relPath}`);
  }
}

// 1. package.json
updateFile('package.json', (content) => {
  return content.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
});

// 2. public/config.json
updateFile('public/config.json', (content) => {
  return content.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
});

// 3. public/module-manifest.json
updateFile('public/module-manifest.json', (content) => {
  let res = content.replace(/"coreVersion":\s*"[^"]+"/, `"coreVersion": "${version}"`);
  res = res.replace(/"version":\s*"[^"]+"/g, `"version": "${version}"`);
  return res;
});

// 4. src-tauri/tauri.conf.json
updateFile('src-tauri/tauri.conf.json', (content) => {
  return content.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
});

// 6. src-tauri/Cargo.toml
updateFile('src-tauri/Cargo.toml', (content) => {
  return content.replace(/^version\s*=\s*"[^"]+"/m, `version = "${version}"`);
});

// 7. installer.nsh & install.bat
updateFile('installer.nsh', (content) => {
  return content.replace(/v\d+\.\d+\.\d+/g, vTag);
});

updateFile('install.bat', (content) => {
  return content.replace(/'DisplayVersion' -Value '[^']+'/g, `'DisplayVersion' -Value '${version}'`);
});

// 8. Batch files fallback versions
const batFiles = ['build.bat', 'build_release.bat', 'build_installer.bat', 'github_sync.bat', 'github_release.bat'];
batFiles.forEach(file => {
  updateFile(file, (content) => {
    return content.replace(/v\d+\.\d+\.\d+/g, vTag);
  });
});

console.log(`=======================================================`);
console.log(`[SUCCESS] Synchronized ${updatedCount} files to version ${vTag}`);
console.log(`=======================================================`);
