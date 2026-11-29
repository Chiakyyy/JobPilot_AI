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
  'api rest': ['rest api', 'rest apis', 'apis rest', 'restful api', 'restful apis'],
  'rest api': ['api rest', 'apis rest', 'rest apis', 'restful api', 'restful apis'],
  'rest apis': ['api rest', 'apis rest', 'rest api', 'restful api', 'restful apis'],
  'apis rest': ['api rest', 'rest api', 'rest apis', 'restful api', 'restful apis'],
  'restful api': ['api rest', 'rest api', 'rest apis', 'apis rest'],
  'restful apis': ['api rest', 'rest api', 'rest apis', 'apis rest'],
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
  'spring boot': ['springboot', 'spring-boot'],
  'springboot': ['spring boot', 'spring-boot'],
  'spring-boot': ['spring boot', 'springboot'],
  'unit test': ['unit testing', 'tests unitaires', 'junit', 'jest', 'vitest', 'mocha'],
  'unit testing': ['unit test', 'tests unitaires', 'junit', 'jest', 'vitest', 'mocha'],
  'tests unitaires': ['unit test', 'unit testing', 'junit', 'jest', 'vitest', 'mocha'],
  'junit': ['unit test', 'unit testing', 'tests unitaires'],
  'jest': ['unit test', 'unit testing', 'tests unitaires'],
  'ci/cd': ['ci cd', 'cicd', 'ci-cd', 'intégration continue', 'integration continue', 'github actions', 'gitlab ci', 'gitlab'],
  'ci cd': ['ci/cd', 'cicd', 'ci-cd', 'intégration continue', 'integration continue', 'github actions', 'gitlab ci', 'gitlab'],
  'cicd': ['ci/cd', 'ci cd', 'ci-cd', 'intégration continue', 'integration continue', 'github actions', 'gitlab ci', 'gitlab'],
  'ci-cd': ['ci/cd', 'ci cd', 'cicd', 'intégration continue', 'integration continue', 'github actions', 'gitlab ci', 'gitlab'],
  'intégration continue': ['ci/cd', 'ci cd', 'cicd', 'ci-cd', 'github actions', 'gitlab ci', 'gitlab'],
  'integration continue': ['ci/cd', 'ci cd', 'cicd', 'ci-cd', 'github actions', 'gitlab ci', 'gitlab'],
  'notifications push': ['push notifications', 'firebase cloud messaging', 'fcm'],
  'push notifications': ['notifications push', 'firebase cloud messaging', 'fcm'],
  'fcm': ['notifications push', 'push notifications', 'firebase cloud messaging'],
  'firebase': ['firebase cloud messaging', 'fcm', 'google firebase'],
  'kubernetes': ['k8s'],
  'k8s': ['kubernetes'],
  'javascript': ['js'],
  'js': ['javascript'],
  'typescript': ['ts'],
  'ts': ['typescript'],
  'python': ['py'],
  'kotlin': ['kt'],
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

  // Enforce strict set intersection: a skill enters matched only when present in both cv and offer.
  for (const skill of matchedSkills) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }
    const inCv = hasSkillInText(trimmed, normalizedCv);
    const inOffer = hasSkillInText(trimmed, normalizedOffer);

    if (inCv && inOffer) {
      confirmedMatched.push(trimmed);
    } else if (!inCv && inOffer) {
      demotedToMissing.push(trimmed);
    }
    // Discard entirely when the skill exists in the cv but was never requested in the offer.
  }

  const candidateMissing = [];

  // Missing skills present in cv text are promoted to matched when requested in offer.
  for (const skill of missingSkills) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }
    const inCv = hasSkillInText(trimmed, normalizedCv);
    const inOffer = hasSkillInText(trimmed, normalizedOffer);

    if (inCv && inOffer) {
      confirmedMatched.push(trimmed);
    } else if (!inCv && inOffer) {
      candidateMissing.push(trimmed);
    }
    // Discard when skill is absent from the offer entirely regardless of cv presence.
  }

  const dedupedMatched = Array.from(new Set(confirmedMatched));

  // Prune redundant shorter tokens when contained inside more specific labels.
  const specificMatched = pruneContainedSkills(dedupedMatched);

  const matchedSet = new Set(specificMatched.map((s) => s.toLowerCase().replace(/\(.*?\)/g, '').trim()));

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

  const dedupedMissing = Array.from(new Set(filteredMissing));
  const specificMissing = pruneContainedSkills(dedupedMissing).filter((missing) => {
    const missingLower = missing.toLowerCase();
    return !specificMatched.some((matched) => {
      const matchedLower = matched.toLowerCase();
      return hasSkillInText(missing, matchedLower) || hasSkillInText(matched, missingLower);
    });
  });

  return {
    matched: specificMatched,
    missing: specificMissing,
  };
}

// This helper removes shorter skill tokens when a more specific label in the list already contains them.
function pruneContainedSkills(items) {
  const result = [];

  for (let i = 0; i < items.length; i++) {
    const current = items[i];
    const currentClean = current.trim();
    if (!currentClean) {
      continue;
    }
    const currentLower = currentClean.toLowerCase();

    const isContained = items.some((other, j) => {
      if (i === j) {
        return false;
      }
      const otherClean = other.trim();
      const otherLower = otherClean.toLowerCase();
      if (otherLower.length < currentLower.length) {
        return false;
      }
      if (otherLower.length === currentLower.length && j < i && hasSkillInText(currentClean, otherLower)) {
        return true;
      }
      if (otherLower.length > currentLower.length && hasSkillInText(currentClean, otherLower)) {
        return true;
      }
      return false;
    });

    if (!isContained) {
      result.push(currentClean);
    }
  }

  return result;
}

// This helper checks whether a sentence expresses a lack or training need for skills.
function bulletExpressesLack(text) {
  const lower = text.toLowerCase();
  const lackKeywords = [
    'absence', 'manque', 'aucun', 'aucune', 'pas de', "pas d'", 'sans ',
    'non mentionn', 'non attest', 'non maîtr', 'non acquis', 'non visibl',
    'lacune', 'déficit', 'faiblesse', 'limité', 'peu de', 'insuffisant',
    'se former', 'formation', 'monter en compétence', 'acquérir', 'combler', 'apprendre',
    'lack', 'missing', 'no experience', 'no mention', 'not mention', 'gap', 'weakness',
    'train', 'learn', 'upskill', 'brush up',
  ];
  return lackKeywords.some((kw) => lower.includes(kw));
}

// This helper sanitizes prose bullets by removing contradictory claims regarding confirmed matched skills.
function sanitizeProseBullets(bullets, matchedSkills, missingSkills, isRecommendations = false) {
  const sanitized = [];

  for (const bullet of bullets) {
    const trimmed = bullet.trim();
    if (!trimmed) {
      continue;
    }

    const matchedInBullet = matchedSkills.filter((skill) =>
      hasSkillInText(skill, trimmed.toLowerCase())
    );

    if (matchedInBullet.length === 0) {
      sanitized.push(trimmed);
      continue;
    }

    const claimsLack = isRecommendations ? bulletExpressesLack(trimmed) : true;
    if (!claimsLack) {
      sanitized.push(trimmed);
      continue;
    }

    const missingInBullet = missingSkills.filter((missing) =>
      hasSkillInText(missing, trimmed.toLowerCase())
    );

    // Drop bullets that only refer to already confirmed skills.
    if (missingInBullet.length === 0) {
      continue;
    }

    let cleaned = trimmed;

    // Strip confirmed skill tokens and clean conjunctions from mixed bullets.
    for (const skill of matchedInBullet) {
      const escaped = escapeRegex(skill);
      cleaned = cleaned.replace(
        new RegExp(`(\\s*,\\s*|\\s+et\\s+|\\s+and\\s+)?\\b${escaped}\\b(\\s+et\\s+|\\s+and\\s+|\\s*,\\s*)?`, 'gi'),
        (match, p1, p2) => (p1 && p2 ? p1 : ' ')
      );

      const aliases = SKILL_ALIASES[skill.toLowerCase()] ?? [];
      for (const alias of aliases) {
        const escapedAlias = escapeRegex(alias);
        cleaned = cleaned.replace(
          new RegExp(`(\\s*,\\s*|\\s+et\\s+|\\s+and\\s+)?\\b${escapedAlias}\\b(\\s+et\\s+|\\s+and\\s+|\\s*,\\s*)?`, 'gi'),
          (match, p1, p2) => (p1 && p2 ? p1 : ' ')
        );
      }
    }

    cleaned = cleaned
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .replace(/,\s*,/g, ',')
      .replace(/\b(?:et|and)\s+(?:et|and)\b/gi, 'et')
      .replace(/\b(?:sur|en|avec|dans|de|d'|d’)\s*([.,;:])/gi, '$1')
      .trim();

    // Retain cleaned bullet when it still describes valid missing skills.
    if (cleaned.length > 10 && missingSkills.some((m) => hasSkillInText(m, cleaned.toLowerCase()))) {
      sanitized.push(cleaned);
    }
  }

  // Fallback to neutral prose when all bullets were dropped due to contradictions.
  if (sanitized.length === 0 && bullets.length > 0) {
    if (isRecommendations) {
      sanitized.push("Valoriser l'adéquation de vos compétences lors de vos échanges techniques.");
    } else {
      sanitized.push("Aucun écart bloquant identifié par rapport aux compétences requises.");
    }
  }

  return sanitized;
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

// Verify that spring boot and springboot are treated as equivalent aliases.
const springCv = 'Développeur Java avec expérience springboot et spring-boot.';
assert.strictEqual(hasSkillInText('Spring Boot', springCv), true);

// Verify that junit is recognized as an alias for unit test.
const junitCv = 'Tests écrits avec JUnit et Mockito.';
assert.strictEqual(hasSkillInText('unit test', junitCv), true);

// Verify that ci cd (space-separated) is recognized as an alias for ci/cd.
const cicdCv = 'Pipeline de ci cd automatisé sur GitLab.';
assert.strictEqual(hasSkillInText('CI/CD', cicdCv), true);

// Verify that cv-only skills are discarded when not present in the offer (strict cv ∩ offer enforcement).
const cvOnlyOfferText = 'Nous recherchons un développeur React Native avec TypeScript.';
const testResultCvOnly = applyGroundingFilter(
  ['PyCharm', 'HTML', 'React Native'],
  [],
  mockCvText,
  cvOnlyOfferText
);
assert.strictEqual(testResultCvOnly.matched.includes('PyCharm'), false, 'PyCharm should be discarded (not in offer).');
assert.strictEqual(testResultCvOnly.matched.includes('HTML'), false, 'HTML should be discarded (not in offer).');
assert.strictEqual(testResultCvOnly.matched.includes('React Native'), true, 'React Native satisfies cv ∩ offer.');

// Verify mutual exclusivity between matched and missing skills.
const testResult2 = applyGroundingFilter(
  ['Docker'],
  ['Docker', 'Kubernetes'],
  mockCvText,
  mockOfferText
);
assert.strictEqual(testResult2.matched.includes('Docker'), false);
assert.strictEqual(testResult2.missing.includes('Docker'), true);

// Verify that shorter skill tokens are pruned when contained in a more specific label.
const overlappingSkills = pruneContainedSkills([
  'Environnement cloud AWS (S3, Lambda)',
  'AWS',
  'React Native',
  'React',
]);
assert.deepStrictEqual(overlappingSkills, [
  'Environnement cloud AWS (S3, Lambda)',
  'React Native',
]);

// Verify that contradictory prose bullets are sanitized or dropped based on confirmed skills.
const mockGaps = [
  'Absence de maîtrise sur Kotlin.',
  "Manque d'expérience sur Kotlin et Docker.",
  'Aucune mention de PostgreSQL.',
];
const sanitizedGaps = sanitizeProseBullets(mockGaps, ['Kotlin', 'PostgreSQL'], ['Docker']);
assert.deepStrictEqual(sanitizedGaps, ["Manque d'expérience sur Docker."]);

const mockRecs = [
  "Se former sur Kotlin avant l'entretien.",
  'Mettre en avant vos compétences sur React Native.',
];
const sanitizedRecs = sanitizeProseBullets(mockRecs, ['Kotlin', 'React Native'], ['Docker'], true);
assert.deepStrictEqual(sanitizedRecs, ['Mettre en avant vos compétences sur React Native.']);

console.log('✓ Filtrage déterministe d’ancrage et isolation par frontières de mots validés.');

console.log('\n========================================');
console.log('TOUS LES TESTS DE SÉCURITÉ ET D’AUDIT SONT VALIDES (3/3)');
console.log('========================================');
