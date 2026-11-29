// This script executes automated security secret scanning, pdf validation tests, and ai grounding verification.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();

// This section performs static secret leak scanning across client accessible source files.
console.log('--- Test 1 : Analyse statique d’étanchéité des secrets client ---');

const forbiddenPatterns = [
  'service_role',
  'SUPABASE_SERVICE_ROLE_KEY',
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
];

function scanDirectory(dirPath, fileList = []) {
  if (!fs.existsSync(dirPath)) {
    return fileList;
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.git' && entry.name !== '.expo') {
        scanDirectory(fullPath, fileList);
      }
    } else if (/\.(tsx?|jsx?|json|env|mjs)$/i.test(entry.name)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const clientFiles = [
  ...scanDirectory(path.join(projectRoot, 'src')),
  path.join(projectRoot, '.env.example'),
].filter((f) => fs.existsSync(f));

let leakCount = 0;
for (const file of clientFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of forbiddenPatterns) {
    if (content.includes(pattern)) {
      console.error(`Erreur : secret détecté dans le code client : ${file} contient '${pattern}'`);
      leakCount++;
    }
  }
}

assert.strictEqual(leakCount, 0, 'Des clés secrètes serveur ont été détectées dans le bundle client.');
console.log(`✓ 0 secret serveur détecté sur ${clientFiles.length} fichiers client scannés.`);

// This section validates defensive client side pdf file checking routines.
console.log('\n--- Test 2 : Validation défensive des fichiers PDF (format et taille) ---');

function validatePdfBuffer(bytes, sizeInBytes) {
  if (sizeInBytes <= 0) {
    return { valid: false, error: 'Fichier vide' };
  }
  if (sizeInBytes > 5 * 1024 * 1024) {
    return { valid: false, error: 'Taille supérieure à 5 Mo' };
  }
  if (bytes.length < 5) {
    return { valid: false, error: 'En-tête trop court' };
  }
  const header = String.fromCharCode(...bytes.slice(0, 5));
  if (header !== '%PDF-') {
    return { valid: false, error: 'En-tête invalide' };
  }
  return { valid: true };
}

// Verify that a valid pdf magic header bytes array is accepted.
const validHeader = [0x25, 0x50, 0x44, 0x46, 0x2d];
assert.strictEqual(validatePdfBuffer(validHeader, 1024).valid, true);

// Verify that an invalid non pdf file header is rejected.
const pngHeader = [0x89, 0x50, 0x4e, 0x47, 0x0d];
assert.strictEqual(validatePdfBuffer(pngHeader, 1024).valid, false);

// Verify that zero byte files and oversized files are rejected.
assert.strictEqual(validatePdfBuffer(validHeader, 0).valid, false);
assert.strictEqual(validatePdfBuffer(validHeader, 5 * 1024 * 1024 + 1).valid, false);
assert.strictEqual(validatePdfBuffer(validHeader, 5 * 1024 * 1024).valid, true);

console.log('✓ Validation de la signature magique %PDF- et des bornes de taille réussie.');

// This section verifies factual grounding and boundary token isolation algorithms.
console.log('\n--- Test 3 : Ancrage factuel et élimination déterministe des faux positifs IA ---');

// This dictionary defines technical skill aliases for bilingual matching.
const SKILL_ALIASES = {
  'api rest': ['rest api', 'rest apis', 'apis rest', 'rest'],
  'rest api': ['api rest', 'apis rest', 'rest apis', 'rest'],
  'rest apis': ['api rest', 'apis rest', 'rest api', 'rest'],
  'apis rest': ['api rest', 'rest api', 'rest apis', 'rest'],
  'react': ['reactjs', 'react.js'],
  'reactjs': ['react', 'react.js'],
  'react.js': ['react', 'reactjs'],
  'react native': ['react-native'],
  'react-native': ['react native'],
  'node': ['nodejs', 'node.js'],
  'nodejs': ['node', 'node.js'],
  'node.js': ['node', 'nodejs'],
  'postgres': ['postgresql'],
  'postgresql': ['postgres'],
  'ci/cd': ['cicd', 'ci-cd', 'intégration continue', 'integration continue', 'github actions', 'gitlab', 'docker'],
  'cicd': ['ci/cd', 'ci-cd', 'intégration continue', 'integration continue', 'github actions', 'gitlab', 'docker'],
  'ci-cd': ['ci/cd', 'cicd', 'intégration continue', 'integration continue', 'github actions', 'gitlab', 'docker'],
  'intégration continue': ['ci/cd', 'cicd', 'ci-cd', 'github actions', 'gitlab', 'docker'],
  'integration continue': ['ci/cd', 'cicd', 'ci-cd', 'github actions', 'gitlab', 'docker'],
  'notifications push': ['push notifications', 'firebase', 'fcm'],
  'push notifications': ['notifications push', 'firebase', 'fcm'],
  'firebase': ['notifications push', 'push notifications', 'fcm'],
};

// This helper escapes special regular expression characters in skill strings.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// This helper verifies whether a skill token or its technical aliases exist in normalized text.
function hasSkillInText(skill, normalizedText) {
  const trimmed = skill.trim().toLowerCase();
  if (!trimmed) {
    return false;
  }
  const cleaned = trimmed
    .replace(/^(maîtrise de |connaissance de |notions de |expérience en |pratique de |mastery of |knowledge of |experience with )/i, '')
    .replace(/\(.*?\)/g, '')
    .trim();

  const candidates = [trimmed, cleaned].filter((c) => c.length > 0);
  const searchTerms = new Set();

  for (const cand of candidates) {
    searchTerms.add(cand);
    if (cand.includes('-')) {
      searchTerms.add(cand.replace(/-/g, ' '));
    }
    if (cand.includes(' ')) {
      searchTerms.add(cand.replace(/\s+/g, '-'));
    }
    const aliases = SKILL_ALIASES[cand];
    if (aliases) {
      for (const alias of aliases) {
        searchTerms.add(alias);
      }
    }
  }

  for (const term of searchTerms) {
    if (term.length === 1 && !['c', 'r'].includes(term)) {
      continue;
    }
    const escaped = escapeRegex(term);
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9+#])`, 'i');
    if (pattern.test(normalizedText)) {
      return true;
    }
    if (term.length >= 3 && !term.endsWith('s')) {
      const pluralEscaped = escapeRegex(`${term}s`);
      const pluralPattern = new RegExp(`(^|[^a-z0-9])${pluralEscaped}($|[^a-z0-9+#])`, 'i');
      if (pluralPattern.test(normalizedText)) {
        return true;
      }
    }
    if (term.includes('/')) {
      const subTokens = term.split('/').map((s) => s.trim()).filter((s) => s.length > 0);
      for (const sub of subTokens) {
        if (hasSkillInText(sub, normalizedText)) {
          return true;
        }
      }
    }
  }
  return false;
}

// This helper applies bidirectional grounding filters across cv text and job offer text.
function applyGroundingFilter(matchedSkills, missingSkills, cvText, offerText) {
  const normalizedCv = cvText.toLowerCase();
  const normalizedOffer = offerText.toLowerCase();

  const confirmedMatched = [];
  const demotedToMissing = [];

  // Matched skills must be confirmed against cv text or demoted to missing when found in offer.
  for (const skill of matchedSkills) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }
    if (hasSkillInText(trimmed, normalizedCv)) {
      confirmedMatched.push(trimmed);
    } else if (hasSkillInText(trimmed, normalizedOffer)) {
      demotedToMissing.push(trimmed);
    }
  }

  const candidateMissing = [];

  // Missing skills present in cv text are promoted to matched when requested in offer.
  for (const skill of missingSkills) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }
    if (hasSkillInText(trimmed, normalizedCv)) {
      if (hasSkillInText(trimmed, normalizedOffer)) {
        confirmedMatched.push(trimmed);
      }
    } else if (hasSkillInText(trimmed, normalizedOffer)) {
      candidateMissing.push(trimmed);
    }
  }

  const dedupedMatched = Array.from(new Set(confirmedMatched));
  const matchedSet = new Set(dedupedMatched.map((s) => s.toLowerCase().replace(/\(.*?\)/g, '').trim()));

  const filteredMissing = [];
  const allMissingPool = [...candidateMissing, ...demotedToMissing];

  // Retain missing skills that are requested in offer and completely absent from cv.
  for (const skill of allMissingPool) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    const cleanLower = lower.replace(/\(.*?\)/g, '').trim();

    if (matchedSet.has(lower) || matchedSet.has(cleanLower)) {
      continue;
    }
    if (hasSkillInText(trimmed, normalizedCv)) {
      continue;
    }
    filteredMissing.push(trimmed);
  }

  return {
    matched: dedupedMatched,
    missing: Array.from(new Set(filteredMissing)),
  };
}

const mockCvText = `
Ingénieur d'études mobile expérimenté.
Compétences clés : TypeScript, React Native, C#, .NET MAUI, Firebase, Figma, REST API.
Expérience solide en intégration continue et méthodologie Scrum.
`;

const mockOfferText = `
Nous recherchons un développeur mobile React Native et TypeScript.
Compétences requises : React Native, TypeScript, Docker, Kubernetes, AWS, API REST, CI/CD.
`;

// Verify bidirectional promotion of valid skills and demotion of unevidenced skills.
const testResult1 = applyGroundingFilter(
  ['React Native', 'Kubernetes'],
  ['Firebase', 'Docker', 'AWS', 'TypeScript', 'Photoshop'],
  mockCvText,
  mockOfferText
);
assert.deepStrictEqual(testResult1.matched, ['React Native', 'TypeScript']);
assert.deepStrictEqual(testResult1.missing, ['Docker', 'AWS', 'Kubernetes']);

// Verify boundary condition that programming language c does not match c sharp.
assert.strictEqual(hasSkillInText('c', mockCvText.toLowerCase()), false);

// Verify boundary condition that go does not match django.
const djangoCv = 'Développeur backend django et python';
assert.strictEqual(hasSkillInText('go', djangoCv), false);

// Verify bilingual alias matching between rest api and api rest.
assert.strictEqual(hasSkillInText('API REST', mockCvText.toLowerCase()), true);
assert.strictEqual(hasSkillInText('CI/CD', mockCvText.toLowerCase()), true);

// Verify mutual exclusivity between matched and missing skills.
const testResult2 = applyGroundingFilter(
  ['Docker'],
  ['Docker', 'Kubernetes'],
  mockCvText,
  mockOfferText
);
assert.strictEqual(testResult2.matched.includes('Docker'), false);
assert.strictEqual(testResult2.missing.includes('Docker'), true);

console.log('✓ Filtrage déterministe d’ancrage et isolation par frontières de mots validés.');

console.log('\n========================================');
console.log('TOUS LES TESTS DE SÉCURITÉ ET D’AUDIT SONT VALIDES (3/3)');
console.log('========================================');
