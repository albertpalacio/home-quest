import type { QuestTemplatesRow } from '@/lib/schemas';

type ExtractedSections = {
  recommendations: string[];
  deficiencies: string[];
  safetyConcerns: string[];
  maintenanceItems: string[];
};

export const inspectionFallbackLineItems = [
  'Replace smoke detector and carbon monoxide detector batteries and test all alarms.',
  'Inspect electrical panel for double-tapped breakers, corrosion, and unsafe wiring.',
  'Evaluate roof covering, flashing, and attic for active leaks or water intrusion.',
  'Check HVAC operation, filter condition, condensate drainage, and service history.',
  'Inspect plumbing supply and drain lines for leaks, corrosion, and poor drainage.',
  'Test all GFCI/AFCI protected outlets and correct any failed protection devices.',
  'Seal exterior openings and repair grading or drainage causing moisture near foundation.',
  'Inspect water heater age, pressure relief valve, venting, and seismic strapping.',
  'Review windows and exterior doors for failed seals, rot, and weatherproofing gaps.',
  'Repair visible safety hazards on stairs, handrails, guardrails, and walkways.',
] as const;

export type InspectionCandidate = {
  id: string;
  sourceLine: string;
  title: string;
  tier: QuestTemplatesRow['tier'];
  category: QuestTemplatesRow['category'];
  templateId: string | null;
  confidence: number;
  accepted: boolean;
  isCustom: boolean;
};

export type InspectionLineItemQuality = {
  lineItems: string[];
  qualityScore: number;
  fixedCount: number;
  droppedCount: number;
  duplicateCount: number;
};

const sectionMatchers = {
  recommendations: ['recommendations', 'recommendation'],
  deficiencies: ['deficiencies', 'deficiency'],
  safetyConcerns: ['safety concerns', 'safety concern', 'hazard'],
  maintenanceItems: ['maintenance items', 'maintenance item', 'maintenance'],
} as const;

const stopwords = new Set([
  'the',
  'and',
  'for',
  'that',
  'with',
  'this',
  'from',
  'have',
  'your',
  'into',
  'was',
  'are',
  'not',
  'you',
]);

function tokenize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !stopwords.has(token));
}

function jaccardSimilarity(a: string, b: string) {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));

  if (setA.size === 0 && setB.size === 0) {
    return 1;
  }

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection += 1;
    }
  }

  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function normalizeLine(line: string) {
  return line
    .replace(/^[-•*\d.)\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ocrFixes: Array<[RegExp, string]> = [
  [/\bgfcl\b/gi, 'GFCI'],
  [/\bafcl\b/gi, 'AFCI'],
  [/\bhvae\b/gi, 'HVAC'],
  [/\bco2\b/gi, 'CO'],
  [/\bwater htr\b/gi, 'water heater'],
  [/\bdramage\b/gi, 'drainage'],
  [/\bdeficency\b/gi, 'deficiency'],
  [/\brecomend\w*\b/gi, 'recommend'],
];

const junkLineMatchers = [
  /^page\s+\d+(\s+of\s+\d+)?$/i,
  /^table\s+of\s+contents$/i,
  /^inspection\s+report$/i,
  /^summary$/i,
  /^[\W_\d]+$/,
];

function normalizeForDedup(line: string) {
  return line
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function applyLineFixes(line: string) {
  let next = line;
  let fixed = 0;

  for (const [matcher, replacement] of ocrFixes) {
    const replaced = next.replace(matcher, replacement);
    if (replaced !== next) {
      fixed += 1;
      next = replaced;
    }
  }

  return {
    line: next,
    fixed,
  };
}

export function normalizeInspectionLineItems(
  lineItems: string[],
): InspectionLineItemQuality {
  const seen = new Set<string>();
  const next: string[] = [];
  let fixedCount = 0;
  let droppedCount = 0;
  let duplicateCount = 0;

  for (const rawLine of lineItems) {
    const normalized = normalizeLine(rawLine);
    if (!normalized || normalized.length < 10) {
      droppedCount += 1;
      continue;
    }

    if (junkLineMatchers.some((matcher) => matcher.test(normalized))) {
      droppedCount += 1;
      continue;
    }

    const fixed = applyLineFixes(normalized);
    fixedCount += fixed.fixed;

    const dedupeKey = normalizeForDedup(fixed.line);
    if (!dedupeKey || seen.has(dedupeKey)) {
      duplicateCount += 1;
      continue;
    }

    seen.add(dedupeKey);
    next.push(fixed.line);
  }

  const sourceCount = Math.max(1, lineItems.length);
  const keptRatio = next.length / sourceCount;
  const cleanupPenalty = Math.min(
    1,
    (droppedCount + duplicateCount) / sourceCount,
  );
  const qualityScore = Math.max(
    1,
    Math.min(
      100,
      Math.round((keptRatio * 0.8 + (1 - cleanupPenalty) * 0.2) * 100),
    ),
  );

  return {
    lineItems: next,
    qualityScore,
    fixedCount,
    droppedCount,
    duplicateCount,
  };
}

function titleFromLine(line: string) {
  const cleaned = normalizeLine(line);
  if (cleaned.length <= 80) {
    return cleaned;
  }

  return `${cleaned.slice(0, 77).trim()}...`;
}

export function extractInspectionSections(fullText: string): {
  sections: ExtractedSections;
  lineItems: string[];
} {
  const lines = fullText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: ExtractedSections = {
    recommendations: [],
    deficiencies: [],
    safetyConcerns: [],
    maintenanceItems: [],
  };

  let currentSection: keyof ExtractedSections | null = null;

  for (const line of lines) {
    const lowered = line.toLowerCase();

    const matchedSection =
      (
        Object.keys(sectionMatchers) as Array<keyof typeof sectionMatchers>
      ).find((section) =>
        sectionMatchers[section].some((matcher) => lowered.includes(matcher)),
      ) ?? null;

    if (matchedSection) {
      currentSection = matchedSection;
      continue;
    }

    const normalized = normalizeLine(line);
    if (!normalized || normalized.length < 12) {
      continue;
    }

    if (currentSection) {
      sections[currentSection].push(normalized);
    }
  }

  const lineItems = [
    ...sections.recommendations,
    ...sections.deficiencies,
    ...sections.safetyConcerns,
    ...sections.maintenanceItems,
  ];

  return {
    sections,
    lineItems: [...new Set(lineItems)],
  };
}

export function buildInspectionCandidates(params: {
  lineItems: string[];
  templates: QuestTemplatesRow[];
}): InspectionCandidate[] {
  return params.lineItems.map((line, index) => {
    let bestTemplate: QuestTemplatesRow | null = null;
    let bestScore = 0;

    for (const template of params.templates) {
      const corpus = [
        template.title,
        template.description,
        template.category,
        template.tier,
        ...(template.required_features ?? []),
      ].join(' ');

      const score = jaccardSimilarity(line, corpus);
      if (score > bestScore) {
        bestScore = score;
        bestTemplate = template;
      }
    }

    const matched = Boolean(bestTemplate) && bestScore >= 0.6;
    const matchedTemplate = matched ? bestTemplate : null;

    return {
      id: `${index}-${line.slice(0, 16)}`,
      sourceLine: line,
      title: matchedTemplate ? matchedTemplate.title : titleFromLine(line),
      tier: matchedTemplate ? matchedTemplate.tier : 'investigate',
      category: matchedTemplate ? matchedTemplate.category : 'interior',
      templateId: matchedTemplate ? matchedTemplate.id : null,
      confidence: Math.round(bestScore * 100),
      accepted: true,
      isCustom: !matched,
    };
  });
}

export function splitInspectionCandidatesByConfidence(
  candidates: InspectionCandidate[],
  threshold = 70,
) {
  const highConfidence: InspectionCandidate[] = [];
  const lowConfidence: InspectionCandidate[] = [];

  for (const candidate of candidates) {
    if (candidate.confidence >= threshold) {
      highConfidence.push(candidate);
    } else {
      lowConfidence.push({
        ...candidate,
        accepted: false,
      });
    }
  }

  return {
    highConfidence,
    lowConfidence,
  };
}
