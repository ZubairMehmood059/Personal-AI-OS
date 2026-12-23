#!/usr/bin/env node
/**
 * Design-system regression audit.
 *
 * Guards the centralized typography and radius scales so Batch 17B does not
 * drift back to ad-hoc font sizes, weights, radii or font families.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const checks = [];

function fail(message) {
  failures.push(message);
}

function pass(message) {
  checks.push(message);
}

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function extractBlock(source, name) {
  const match = source.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\} as const;`));
  if (!match) throw new Error(`Could not find exported token object: ${name}`);
  return match[1];
}

function parseNumberTokens(block) {
  const entries = {};
  for (const match of block.matchAll(/^\s*(\w+):\s*(-?\d+(?:\.\d+)?),/gm)) {
    entries[match[1]] = Number(match[2]);
  }
  return entries;
}

function parseStringTokens(block) {
  const entries = {};
  for (const match of block.matchAll(/^\s*(\w+):\s*'([^']+)',/gm)) {
    entries[match[1]] = match[2];
  }
  return entries;
}

function walkStyleFiles(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkStyleFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
}

// 1. Typography contract
const typographySource = read('src/theme/typography.ts');
const fontFamily = parseStringTokens(extractBlock(typographySource, 'fontFamily'));
const fontSizes = parseNumberTokens(extractBlock(typographySource, 'fontSizes'));
const lineHeights = parseNumberTokens(extractBlock(typographySource, 'lineHeights'));
const typeBlock = extractBlock(typographySource, 'type');
const fontAssetsBlock = extractBlock(typographySource, 'fontAssets');
const fontAssetPaths = [...fontAssetsBlock.matchAll(/require\('([^']+\.ttf)'\)/g)].map((m) => m[1]);

const familyCount = Object.keys(fontFamily).length;
const sizeCount = Object.keys(fontSizes).length;
const distinctSizeCount = new Set(Object.values(fontSizes)).size;
const lineHeightCount = Object.keys(lineHeights).length;

if (familyCount > 4) fail(`Font family tokens exceed 4: ${familyCount} (${Object.keys(fontFamily).join(', ')})`);
else pass(`Font families: ${familyCount} <= 4`);

if (sizeCount > 10) fail(`Font size tokens exceed 10: ${sizeCount}`);
else pass(`Font size tokens: ${sizeCount} <= 10 (${Object.values(fontSizes).sort((a, b) => a - b).join(', ')}px)`);

if (distinctSizeCount !== sizeCount) fail('Font size tokens contain duplicate values');
if (lineHeightCount > 10) fail(`Line-height tokens exceed 10: ${lineHeightCount}`);
if (Object.keys(fontSizes).some((key) => !(key in lineHeights))) {
  fail('Every font size token must have a matching line-height token');
}

const registeredFamilies = new Set(Object.values(fontFamily));
if (fontAssetPaths.length !== familyCount) {
  fail(`fontAssets registers ${fontAssetPaths.length} files for ${familyCount} font families`);
}
for (const relFont of fontAssetPaths) {
  if (!fs.existsSync(path.resolve(root, 'src/theme', relFont))) fail(`Missing font asset: ${relFont}`);
}
for (const family of registeredFamilies) {
  if (!fontAssetPaths.some((relFont) => path.basename(relFont, '.ttf') === family)) {
    fail(`Font family has no registered asset file: ${family}`);
  }
}
const bundledFonts = fs.readdirSync(path.join(root, 'assets/fonts')).filter((file) => file.toLowerCase().endsWith('.ttf'));
if (bundledFonts.length !== familyCount) {
  fail(`assets/fonts contains ${bundledFonts.length} TTF files; expected ${familyCount}`);
} else {
  pass(`Bundled TTF files: ${bundledFonts.length} matching registered families`);
}

let roleCount = 0;
for (const match of typeBlock.matchAll(/^\s*(\w+): style\(fontFamily\.(\w+), '(\w+)', '(\w+)',/gm)) {
  roleCount += 1;
  const [, role, familyKey, sizeKey, heightKey] = match;
  if (!(familyKey in fontFamily)) fail(`Type role ${role} references unknown fontFamily.${familyKey}`);
  if (!(sizeKey in fontSizes)) fail(`Type role ${role} references unknown fontSizes.${sizeKey}`);
  if (!(heightKey in lineHeights)) fail(`Type role ${role} references unknown lineHeights.${heightKey}`);
}
if (roleCount === 0) fail('No typography type roles found');
else pass(`Typography roles: ${roleCount} mapped to centralized tokens`);

// 2. Radius contract
const layoutSource = read('src/theme/layout.ts');
const radii = parseNumberTokens(extractBlock(layoutSource, 'radii'));
const radiusCount = Object.keys(radii).length;
const distinctRadiusCount = new Set(Object.values(radii)).size;
if (radiusCount > 6) fail(`Radius tokens exceed 6: ${radiusCount} (${Object.keys(radii).join(', ')})`);
else pass(`Radius tokens: ${radiusCount} <= 6 (${Object.values(radii).sort((a, b) => a - b).join(', ')}px)`);
if (distinctRadiusCount !== radiusCount) fail('Radius tokens contain duplicate values');

// 3. Source hygiene: no ad-hoc typography/radius values or deprecated tokens
const styleFiles = [path.join(root, 'App.tsx')];
walkStyleFiles(path.join(root, 'app'), styleFiles);
walkStyleFiles(path.join(root, 'src'), styleFiles);

const rawStylePattern = /\b(fontSize|lineHeight|borderRadius|borderTopLeftRadius|borderTopRightRadius|borderBottomLeftRadius|borderBottomRightRadius)\s*:\s*(?:-?\d+(?:\.\d+)?|'[^']*\d[^']*'|"[^"]*\d[^"]*")/;
const rawFontFamilyPattern = /\bfontFamily\s*:\s*['"]/;
const fontWeightPattern = /\bfontWeight\s*:/;
const tokenArithmeticPattern = /\b(?:fontSizes|lineHeights|radii)\.[A-Za-z]+\s*[+\-*/]/;
const deprecatedPattern = /\b(?:fontFamily\.(?:bold|monoMedium|monoSemibold)|radii\.(?:card|orb|nav))\b/;

let scannedLines = 0;
for (const file of styleFiles) {
  const rel = path.relative(root, file).replaceAll('\\', '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    scannedLines += 1;
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    const location = `${rel}:${index + 1}`;
    if (rawStylePattern.test(line)) fail(`Raw typography/radius literal at ${location}: ${trimmed.slice(0, 120)}`);
    if (rawFontFamilyPattern.test(line)) fail(`Raw font family literal at ${location}: ${trimmed.slice(0, 120)}`);
    if (fontWeightPattern.test(line)) fail(`Direct fontWeight style at ${location}: ${trimmed.slice(0, 120)}`);
    if (tokenArithmeticPattern.test(line)) fail(`One-off token arithmetic at ${location}: ${trimmed.slice(0, 120)}`);
    if (deprecatedPattern.test(line)) fail(`Deprecated token reference at ${location}: ${trimmed.slice(0, 120)}`);
  });
}
pass(`Scanned ${styleFiles.length} source files / ${scannedLines} lines for raw style literals`);

if (failures.length) {
  console.error('Design-system audit FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log('Design-system audit passed:');
for (const check of checks) console.log(`  - ${check}`);
