import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function validateReleaseConfig({ env, pkg, cap, gradle, stringsXml, pbxproj, mainActivity }) {
  const errs = [];
  if (env.MOBILE_RELEASE_ENABLED !== 'true') {
    errs.push('MOBILE_RELEASE_ENABLED must be set to "true" in repository variables before releasing.');
  }
  if (!/^[1-9]\d*$/.test(String(env.BUILD_NUMBER || ''))) {
    errs.push('BUILD_NUMBER must be a positive integer.');
  }
  try {
    const u = new URL(env.VITE_PUBLIC_APP_URL || '');
    if (u.protocol !== 'https:') errs.push('VITE_PUBLIC_APP_URL must use https://.');
    if (['localhost', '127.0.0.1', 'your-app.example.com'].includes(u.hostname)) {
      errs.push('VITE_PUBLIC_APP_URL must point to your real public website.');
    }
  } catch {
    errs.push('VITE_PUBLIC_APP_URL must be a valid https:// URL.');
  }
  if (!/^\d+\.\d+\.\d+$/.test(String(pkg.version || ''))) {
    errs.push('package.json version must use X.Y.Z format.');
  }
  if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(String(cap.appId || ''))) {
    errs.push('capacitor.config.json appId must be a valid reverse-DNS identifier.');
  } else {
    const ns = gradle.match(/namespace\s*=\s*"([^"]+)"/)?.[1];
    const androidId = gradle.match(/applicationId\s+"([^"]+)"/)?.[1];
    if (ns !== cap.appId || androidId !== cap.appId) {
      errs.push(`Android namespace/applicationId (${ns}/${androidId}) must match capacitor.config.json appId (${cap.appId}).`);
    }
    const pkgStr = stringsXml.match(/<string name="package_name">([^<]+)<\/string>/)?.[1];
    if (pkgStr !== cap.appId) {
      errs.push(`Android strings.xml package_name (${pkgStr}) does not match capacitor.config.json appId (${cap.appId}).`);
    }
    if (!mainActivity || !mainActivity.includes(`package ${cap.appId};`)) {
      errs.push(`Android MainActivity.java package does not match capacitor.config.json appId (${cap.appId}).`);
    }
    const iosIds = [...pbxproj.matchAll(/PRODUCT_BUNDLE_IDENTIFIER\s*=\s*([^;\s]+);/g)].map(m => m[1]);
    if (!iosIds.length || iosIds.some(id => id !== cap.appId)) {
      errs.push(`iOS PRODUCT_BUNDLE_IDENTIFIER (${iosIds.join(', ')}) does not match capacitor.config.json appId (${cap.appId}).`);
    }
  }
  return errs;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cap = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
  const mainActivityPath = `android/app/src/main/java/${String(cap.appId || '').replace(/\./g, '/')}/MainActivity.java`;
  const errs = validateReleaseConfig({
    env: process.env,
    pkg: JSON.parse(readFileSync('package.json', 'utf8')),
    cap,
    gradle: readFileSync('android/app/build.gradle', 'utf8'),
    stringsXml: readFileSync('android/app/src/main/res/values/strings.xml', 'utf8'),
    pbxproj: readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8'),
    mainActivity: existsSync(mainActivityPath) ? readFileSync(mainActivityPath, 'utf8') : '',
  });
  if (errs.length) {
    for (const e of errs) console.error('ERROR:', e);
    process.exit(1);
  }
  console.log('Release configuration OK');
}
