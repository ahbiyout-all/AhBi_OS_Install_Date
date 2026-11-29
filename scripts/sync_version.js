/**
 * AhBi_OS_Install_Date - Single Source of Truth (SSoT) Version Synchronizer
 * Rules: SemVer 2.0.0 (MAJOR.MINOR.PATCH)
 * Synchronizes version across all project files:
 * 1. package.json
 * 2. public/config.json
 * 3. public/module-manifest.json
 * 4. src/services/gitHubUpdaterService.ts
 * 5. src-tauri/tauri.conf.json
 * 6. src-tauri/Cargo.toml
 * 7. installer.nsh & install.bat
 * 8. build.bat, build_release.bat, build_installer.bat, github_sync.bat
 * 9. src/services/ahbiyout_core.rc & package-lock.json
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
    return '1.1.3';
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
  const hasBom = original.startsWith('\uFEFF');
  let updated = replacerFn(original);
  if (hasBom && !updated.startsWith('\uFEFF')) {
    updated = '\uFEFF' + updated;
  }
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

// 4. src/services/gitHubUpdaterService.ts
updateFile('src/services/gitHubUpdaterService.ts', (content) => {
  return content.replace(/export const CURRENT_APP_VERSION = '[^']+';/, `export const CURRENT_APP_VERSION = '${version}';`);
});

// 5. src-tauri/tauri.conf.json
updateFile('src-tauri/tauri.conf.json', (content) => {
  return content.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
});

// 6. src-tauri/Cargo.toml
updateFile('src-tauri/Cargo.toml', (content) => {
  return content.replace(/^version\s*=\s*"[^"]+"/m, `version = "${version}"`);
});

// 7. installer/AhBi_OS_Install_Date.iss, installer.nsh & install.bat
updateFile('installer/AhBi_OS_Install_Date.iss', (content) => {
  return content.replace(/(#define MyAppVersion\s+)"[^"]+"/g, `$1"${version}"`);
});

updateFile('installer.nsh', (content) => {
  return content.replace(/v\d+\.\d+\.\d+/g, vTag);
});

updateFile('install.bat', (content) => {
  let res = content.replace(/'DisplayVersion' -Value '[^']+'/g, `'DisplayVersion' -Value '${version}'`);
  res = res.replace(/(set "APP_VERSION=)[^"]+(")/g, `$1${version}$2`);
  return res;
});

// 8. Batch files fallback versions
const batFiles = ['build.bat', 'build_lite.bat', 'build_release.bat', 'build_installer.bat', 'github_sync.bat'];
batFiles.forEach(file => {
  updateFile(file, (content) => {
    return content.replace(/v\d+\.\d+\.\d+/g, vTag);
  });
});

// 9. Native Windows resource metadata & npm lockfile root version
const [maj = '1', min = '0', pat = '0'] = version.split('.');
updateFile('src/services/ahbiyout_core.rc', (content) => {
  let res = content.replace(/FILEVERSION\s+\d+,\d+,\d+,\d+/g, `FILEVERSION     ${maj},${min},${pat},0`);
  res = res.replace(/PRODUCTVERSION\s+\d+,\d+,\d+,\d+/g, `PRODUCTVERSION  ${maj},${min},${pat},0`);
  res = res.replace(/(VALUE "FileVersion",\s*)"[^"]+"/g, `$1"${version}.0\\0"`);
  res = res.replace(/(VALUE "ProductVersion",\s*)"[^"]+"/g, `$1"${version}\\0"`);
  return res;
});

updateFile('package-lock.json', (content) => {
  let count = 0;
  return content.replace(/"version":\s*"[^"]+"/g, (match) => {
    count++;
    return count <= 2 ? `"version": "${version}"` : match;
  });
});

// 9. Official docs current-version synchronization (preserves historical patch logs)
updateFile('docs/GOOGLE_BLOGGER_POST.md', (content) => {
  let res = content.replace(/(AhBi_OS_Install_Date )v\d+\.\d+\.\d+( —)/g, `$1${vTag}$2`);
  res = res.replace(/(\*\*최신 버전\*\*: `)v\d+\.\d+\.\d+(`)/g, `$1${vTag}$2`);
  res = res.replace(/(<strong>최신 버전:<\/strong> <code>)v\d+\.\d+\.\d+(<\/code>)/g, `$1${vTag}$2`);
  res = res.replace(/(\*\*현재 버전\*\*: \*\*)v\d+\.\d+\.\d+(\*\*)/g, `$1${vTag}$2`);
  res = res.replace(/(<strong>)v\d+\.\d+\.\d+(<\/strong><\/td>)/g, `$1${vTag}$2`);
  res = res.replace(/(AhBi_OS_Install_Date-(?:Setup|Portable|Lite)-v?)\d+\.\d+\.\d+(\.exe)/g, `$1${version}$2`);
  return res;
});

updateFile('docs/GITHUB_GUIDE.md', (content) => {
  let res = content.replace(/(\*\*현재 공식 버전\*\*: \*\*)v\d+\.\d+\.\d+(\*\*)/g, `$1${vTag}$2`);
  res = res.replace(/(AhBi_OS_Install_Date )v\d+\.\d+\.\d+( Release Notes)/g, `$1${vTag}$2`);
  res = res.replace(/(AhBi_OS_Install_Date-(?:Setup|Portable|Lite)-v?)\d+\.\d+\.\d+(\.exe)/g, `$1${version}$2`);
  return res;
});

console.log(`=======================================================`);
console.log(`[SUCCESS] Synchronized ${updatedCount} files to version ${vTag}`);
console.log(`=======================================================`);
