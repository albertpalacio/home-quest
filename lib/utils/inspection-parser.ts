import type { QuestTemplatesRow } from '@/lib/schemas';

type ExtractedSections = {
  recommendations: string[];
  deficiencies: string[];
  safetyConcerns: string[];
  maintenanceItems: string[];
};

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
