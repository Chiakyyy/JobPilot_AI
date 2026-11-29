import { createClient } from 'npm:@supabase/supabase-js@2';
import { defaultAiProvider, CvAnalysisOutput } from '../_shared/aiProvider.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { extractCvText, ScannedPdfError } from '../_shared/pdfExtractor.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

// This regular expression validates standard uuid strings.
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// This helper escapes special regular expression characters in candidate skill strings.
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// This dictionary maps equivalent technical skill tokens and bilingual variants.
const SKILL_ALIASES: Record<string, string[]> = {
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

// This helper verifies whether a skill token or its technical aliases exist in normalized text.
function hasSkillInText(skill: string, normalizedText: string): boolean {
  const trimmed = skill.trim().toLowerCase();
  if (!trimmed) {
    return false;
  }

  // Clean conversational prefixes and trailing parenthetical details.
  const cleaned = trimmed
    .replace(/^(maîtrise de |connaissance de |notions de |expérience en |pratique de |mastery of |knowledge of |experience with )/i, '')
    .replace(/\(.*?\)/g, '')
    .trim();

  const candidates = [trimmed, cleaned].filter((c) => c.length > 0);
  const searchTerms = new Set<string>();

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
    // Avoid matching single letter tokens that are not recognized programming languages like c or r.
    if (term.length === 1 && !['c', 'r'].includes(term)) {
      continue;
    }

    const escaped = escapeRegex(term);

    // Boundary check using non alphanumeric markers while preserving tech characters.
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9+#])`, 'i');
    if (pattern.test(normalizedText)) {
      return true;
    }

    // Also check plural variant when candidate length is at least three and does not end with s.
    if (term.length >= 3 && !term.endsWith('s')) {
      const pluralEscaped = escapeRegex(`${term}s`);
      const pluralPattern = new RegExp(`(^|[^a-z0-9])${pluralEscaped}($|[^a-z0-9+#])`, 'i');
      if (pluralPattern.test(normalizedText)) {
        return true;
      }
    }

    // Check composite slash tokens individually.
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

// This helper deduplicates string arrays case insensitively while preserving original casing.
function deduplicateCaseInsensitive(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(trimmed);
    }
  }

  return result;
}

// This helper removes shorter skill tokens when a more specific label in the list already contains them.
function pruneContainedSkills(items: string[]): string[] {
  const result: string[] = [];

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
function bulletExpressesLack(text: string): boolean {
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
function sanitizeProseBullets(
  bullets: string[],
  matchedSkills: string[],
  missingSkills: string[],
  isRecommendations = false
): string[] {
  const sanitized: string[] = [];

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

// This helper applies bidirectional grounding filters between extracted cv text and offer text.
function applyGroundingFilter(
  result: CvAnalysisOutput,
  cvText: string,
  offerText: string
): CvAnalysisOutput {
  const normalizedCv = cvText.toLowerCase();
  const normalizedOffer = offerText.toLowerCase();

  const rawMatched = result.matched_skills ?? [];
  const rawMissing = result.missing_skills ?? [];

  const confirmedMatched: string[] = [];
  const demotedToMissing: string[] = [];

  // Enforce strict set intersection: a skill enters matched only when present in both cv and offer.
  for (const skill of rawMatched) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }

    const inCv = hasSkillInText(trimmed, normalizedCv);
    const inOffer = hasSkillInText(trimmed, normalizedOffer);

    if (inCv && inOffer) {
      // Skill satisfies cv ∩ offer — keep it as a confirmed match.
      confirmedMatched.push(trimmed);
    } else if (!inCv && inOffer) {
      // Skill is required by the offer but missing from the cv — demote to missing.
      demotedToMissing.push(trimmed);
    }
    // Discard entirely when the skill exists in the cv but was never requested in the offer.
  }

  const candidateMissing: string[] = [];

  // Missing skills present in cv text are promoted to matched when requested in offer.
  for (const skill of rawMissing) {
    const trimmed = skill.trim();
    if (!trimmed) {
      continue;
    }

    const inCv = hasSkillInText(trimmed, normalizedCv);
    const inOffer = hasSkillInText(trimmed, normalizedOffer);

    if (inCv && inOffer) {
      // Skill is in both documents — llm mis-classified it as missing, so promote it.
      confirmedMatched.push(trimmed);
    } else if (!inCv && inOffer) {
      // Skill is genuinely absent from the cv and required by the offer — keep as missing.
      candidateMissing.push(trimmed);
    }
    // Discard when skill is absent from the offer entirely regardless of cv presence.
  }

  const dedupedMatched = deduplicateCaseInsensitive(confirmedMatched);

  // Prune redundant shorter tokens when contained inside more specific labels.
  const specificMatched = pruneContainedSkills(dedupedMatched);

  // Build lookup set of matched skills to enforce strict mutual exclusivity.
  const matchedSet = new Set(
    specificMatched.map((s) => s.trim().toLowerCase().replace(/\(.*?\)/g, '').trim())
  );

  const filteredMissing: string[] = [];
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

  const dedupedMissing = deduplicateCaseInsensitive(filteredMissing);

  // Prune redundant shorter tokens and exclude any token contained in matched skills.
  const specificMissing = pruneContainedSkills(dedupedMissing).filter((missing) => {
    const missingLower = missing.toLowerCase();
    return !specificMatched.some((matched) => {
      const matchedLower = matched.toLowerCase();
      return hasSkillInText(missing, matchedLower) || hasSkillInText(matched, missingLower);
    });
  });

  // Sanitize gaps and recommendations to eliminate contradictions with confirmed skills.
  const sanitizedGaps = sanitizeProseBullets(
    result.gaps_and_risks ?? [],
    specificMatched,
    specificMissing,
    false
  );

  const sanitizedRecommendations = sanitizeProseBullets(
    result.actionable_recommendations ?? [],
    specificMatched,
    specificMissing,
    true
  );

  return {
    ...result,
    matched_skills: specificMatched,
    missing_skills: specificMissing,
    gaps_and_risks: sanitizedGaps,
    actionable_recommendations: sanitizedRecommendations,
  };
}

// This edge function handles cv to offer matching analysis with quota checks and prompt guards.
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'En-tête d’autorisation manquant.' }, 401);
  }

  // This user client forwards the incoming authorization header to read rls protected data.
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: authError } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Session non authentifiée ou expirée.' }, 401);
  }

  let body: { offer_id?: string; consent_accepted?: boolean; idempotency_key?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Format de requête invalide.' }, 400);
  }

  const { offer_id, consent_accepted, idempotency_key } = body;

  if (!offer_id || !UUID_REGEX.test(offer_id)) {
    return jsonResponse({ error: 'Identifiant de l\'offre manquant ou invalide.' }, 400);
  }

  if (!idempotency_key) {
    return jsonResponse({ error: 'Paramètre idempotency_key manquant.' }, 400);
  }

  if (consent_accepted !== true) {
    return jsonResponse({ error: 'Le consentement utilisateur est obligatoire pour réaliser cette analyse.' }, 400);
  }

  // This administrative client uses the service role key to manage telemetry and quotas.
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const today = new Date().toISOString().split('T')[0];
  const sixtySecondsAgo = new Date(Date.now() - 60000).toISOString();

  // Remove orphaned pending rows older than one minute to avoid blocking valid runs.
  await adminClient
    .from('ai_usage_logs')
    .delete()
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .lt('created_at', sixtySecondsAgo);

  // Check if an identical request was already completed to prevent duplicate charging.
  const { data: existingCompleted } = await adminClient
    .from('ai_usage_logs')
    .select('id')
    .eq('user_id', user.id)
    .eq('feature', 'cv_analysis')
    .eq('idempotency_key', idempotency_key)
    .eq('status', 'completed')
    .maybeSingle();

  if (existingCompleted) {
    return jsonResponse({ message: 'Cette analyse a déjà été traitée avec succès.' }, 200);
  }

  const isQuotaEnabled = Deno.env.get('ENABLE_AI_QUOTA') === 'true';

  if (isQuotaEnabled) {
    // Enforce daily quota of 3 analyses per user per day when quotas are activated.
    const { count: dailyCount, error: countError } = await adminClient
      .from('ai_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('feature', 'cv_analysis')
      .eq('usage_date', today)
      .in('status', ['completed', 'pending']);

    if (countError) {
      return jsonResponse({ error: 'Impossible de vérifier vos quotas journaliers.' }, 500);
    }

    if ((dailyCount ?? 0) >= 3) {
      return jsonResponse(
        { error: 'Quota quotidien atteint : vous avez utilisé vos 3 analyses IA aujourd\'hui.' },
        429
      );
    }
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();

  const { data: pendingLog, error: insertError } = await adminClient
    .from('ai_usage_logs')
    .insert({
      user_id: user.id,
      feature: 'cv_analysis',
      offer_id,
      idempotency_key,
      usage_date: today,
      status: 'pending',
      request_id: requestId,
    })
    .select('id')
    .single();

  if (insertError || !pendingLog) {
    if (insertError?.code === '23505') {
      return jsonResponse({ error: 'Une analyse est déjà en cours pour cette requête.' }, 409);
    }
    console.error('ai_usage_logs insert error', insertError?.code, insertError?.message);
    return jsonResponse({ error: 'Erreur serveur lors de l’initialisation de l’analyse.' }, 500);
  }

  const logId = pendingLog.id;

  try {
    const { data: offer, error: offerError } = await userClient
      .from('job_offers')
      .select('id, title, company, description')
      .eq('id', offer_id)
      .maybeSingle();

    if (offerError || !offer) {
      await adminClient.from('ai_usage_logs').update({ status: 'failed' }).eq('id', logId);
      return jsonResponse({ error: 'Offre d\'emploi introuvable en base de données.' }, 404);
    }

    const { data: userCv, error: cvError } = await userClient
      .from('user_cvs')
      .select('file_path')
      .eq('user_id', user.id)
      .maybeSingle();

    if (cvError || !userCv?.file_path) {
      await adminClient.from('ai_usage_logs').update({ status: 'failed' }).eq('id', logId);
      return jsonResponse(
        { error: 'Aucun CV trouvé. Veuillez d\'abord importer votre CV PDF dans votre profil.' },
        404
      );
    }

    const cvText = await extractCvText(adminClient, userCv.file_path);
    const offerDescription = offer.description || offer.title;

    const analysisResult = await defaultAiProvider.analyzeCvOffer({
      cvText,
      offerTitle: offer.title,
      offerCompany: offer.company,
      offerDescription,
    });

    // Apply bidirectional grounding post processing to guarantee factual skill extraction.
    const groundedResult = applyGroundingFilter(analysisResult, cvText, offerDescription);

    const durationMs = Date.now() - startTime;
    await adminClient
      .from('ai_usage_logs')
      .update({ status: 'completed', duration_ms: durationMs })
      .eq('id', logId);

    // Emit sanitized telemetry log with zero sensitive document text.
    console.log(JSON.stringify({
      request_id: requestId,
      user_id: user.id,
      feature: 'cv_analysis',
      duration_ms: durationMs,
      status: 'completed',
    }));

    return jsonResponse(groundedResult, 200);
  } catch (err: unknown) {
    await adminClient.from('ai_usage_logs').update({ status: 'failed' }).eq('id', logId);

    if (err instanceof ScannedPdfError) {
      return jsonResponse({ error: err.message }, 422);
    }

    const message = err instanceof Error ? err.message : 'Erreur inconnue lors de l’analyse.';
    return jsonResponse({ error: message }, 500);
  }
});
