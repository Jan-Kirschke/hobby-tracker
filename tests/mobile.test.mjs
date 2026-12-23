import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inviteUrl, publicOrigin } from '../src/invite.js';
import { validateReleaseConfig } from '../scripts/check-release.mjs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const cap = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
const gradle = readFileSync('android/app/build.gradle', 'utf8');
const stringsXml = readFileSync('android/app/src/main/res/values/strings.xml', 'utf8');
const mainActivity = readFileSync(`android/app/src/main/java/${cap.appId.replace(/\./g, '/')}/MainActivity.java`, 'utf8');
const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const plist = readFileSync('ios/App/App/Info.plist', 'utf8');
const pbxproj = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');

test('publicOrigin and inviteUrl point to the public base URL and encode the join code', () => {
  assert.equal(publicOrigin('https://hobby-tracker-topaz.vercel.app/app'), 'https://hobby-tracker-topaz.vercel.app');
  assert.equal(inviteUrl('abc-123', 'https://hobby-tracker-topaz.vercel.app/app'), 'https://hobby-tracker-topaz.vercel.app/?join=abc-123');
  assert.equal(inviteUrl('a b', 'https://hobby-tracker-topaz.vercel.app'), 'https://hobby-tracker-topaz.vercel.app/?join=a+b');
});

test('native manifests declare required permissions and hardening', () => {
  assert.equal(cap.webDir, 'dist');
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(manifest, /android\.media\.action\.IMAGE_CAPTURE/);
  assert.match(plist, /<key>NSCameraUsageDescription<\/key>/);
  assert.match(plist, /<key>NSMicrophoneUsageDescription<\/key>/);
  assert.match(plist, /<key>NSPhotoLibraryUsageDescription<\/key>/);
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
});

test('release validator passes for valid config and rejects missing/invalid settings', () => {
  const ok = validateReleaseConfig({
    env: {
      MOBILE_RELEASE_ENABLED: 'true',
      BUILD_NUMBER: '12',
      VITE_PUBLIC_APP_URL: 'https://hobby-tracker-topaz.vercel.app',
    },
    pkg, cap, gradle, stringsXml, pbxproj, mainActivity,
  });
  assert.deepEqual(ok, []);

  const bad = validateReleaseConfig({
    env: {
      MOBILE_RELEASE_ENABLED: 'false',
      BUILD_NUMBER: '0',
      VITE_PUBLIC_APP_URL: 'http://localhost:5173',
    },
    pkg, cap, gradle, stringsXml, pbxproj, mainActivity: '',
  });
  assert.equal(bad.length, 5);
});
