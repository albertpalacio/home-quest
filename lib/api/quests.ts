import { addMonths, addYears, format } from 'date-fns';

import { getSupabaseClient } from '@/lib/api/supabase';
import { tierXpValues } from '@/lib/constants/xp';
import {
  type QuestCadence,
  type QuestTemplatesRow,
  questTemplateMaterialsSchema,
  questTemplateStepsSchema,
  questTemplatesSchema,
  type UserQuestsRow,
  userQuestsSchema,
} from '@/lib/schemas';

type StarterQuestMatchContext = {
  climateZone: string | null;
  yearBuilt: number | null;
  features: string[];
};

export const customTierXpDefaults = tierXpValues;

function matchesTemplate(
  template: QuestTemplatesRow,
  context: StarterQuestMatchContext,
) {
  const hasAllRequiredFeatures = template.required_features.every((feature) =>
    context.features.includes(feature),
  );

  const matchesClimate =
    template.climate_zones.length === 0 ||
    !context.climateZone ||
    template.climate_zones.includes(context.climateZone);

  const matchesYearMin =
    template.min_year_built === null ||
    context.yearBuilt === null ||
    context.yearBuilt >= template.min_year_built;

  const matchesYearMax =
    template.max_year_built === null ||
    context.yearBuilt === null ||
    context.yearBuilt <= template.max_year_built;

  return (
    hasAllRequiredFeatures && matchesClimate && matchesYearMin && matchesYearMax
  );
}

export async function getQuestTemplates(): Promise<QuestTemplatesRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('quest_templates')
    .select('*')
    .eq('is_active', true);

  if (error) {
    throw error;
  }

  return questTemplatesSchema.array().parse(data ?? []);
}

export async function estimateStarterQuestCount(filters: {
  climateZone: string;
  yearBuilt: number | null;
  features: string[];
}) {
  const templates = await getQuestTemplates();
  const matched = templates.filter((template) =>
    matchesTemplate(template, {
      climateZone: filters.climateZone,
      yearBuilt: filters.yearBuilt,
      features: filters.features,
    }),
  );

  return Math.min(12, matched.length);
}

export async function generateStarterQuests(
  propertyId: string,
  features: string[],
) {
  const supabase = getSupabaseClient();
  const { data: templates, error: templatesError } = await supabase
    .from('quest_templates')
    .select('*')
    .eq('is_active', true);

  if (templatesError) {
    throw templatesError;
  }

  if (!templates || templates.length === 0) {
    return;
  }

  const matching = templates.filter(
    (template) =>
      !template.required_features ||
      template.required_features.length === 0 ||
      template.required_features.every((feature: string) =>
        features.includes(feature),
      ),
  );

  if (matching.length === 0) {
    return;
  }

  const userQuests = matching.slice(0, 12).map((template) => ({
    property_id: propertyId,
    template_id: template.id,
    status: 'todo' as const,
    is_custom: false,
  }));

  const { error } = await supabase.from('user_quests').insert(userQuests);

  if (error) {
    console.error('Failed to seed starter quests:', error);
  }
}

export async function getQuests(propertyId: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_quests')
    .select('*')
    .eq('property_id', propertyId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return userQuestsSchema.array().parse(data ?? []);
}

export async function getQuestTemplateMaterials(templateId: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('quest_template_materials')
    .select('*')
    .eq('template_id', templateId)
    .order('order', { ascending: true });

  if (error) {
    throw error;
  }

  return questTemplateMaterialsSchema.array().parse(data ?? []);
}

export async function getQuestTemplateSteps(templateId: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('quest_template_steps')
    .select('*')
    .eq('template_id', templateId)
    .order('order', { ascending: true });

  if (error) {
    throw error;
  }

  return questTemplateStepsSchema.array().parse(data ?? []);
}

function getNextDueDate(cadence: QuestCadence, baseDate: Date): string {
  const nextDate =
    cadence === 'monthly'
      ? addMonths(baseDate, 1)
      : cadence === 'quarterly'
        ? addMonths(baseDate, 3)
        : cadence === 'semiannual'
          ? addMonths(baseDate, 6)
          : cadence === 'annual'
            ? addYears(baseDate, 1)
            : addYears(baseDate, 2);

  return format(nextDate, 'yyyy-MM-dd');
}

export async function markQuestDoneAndCreateRecurringNext(params: {
  quest: UserQuestsRow;
  template: QuestTemplatesRow | null;
}) {
  const { quest, template } = params;
  const supabase = getSupabaseClient();
  const completedAt = new Date().toISOString();

  const { error: updateError } = await supabase
    .from('user_quests')
    .update({ status: 'completed', completed_at: completedAt })
    .eq('id', quest.id);

  if (updateError) {
    throw updateError;
  }

  if (!template?.cadence) {
    return { completedAt, createdNext: false };
  }

  const now = new Date();
  const dueDate = quest.due_date ? new Date(quest.due_date) : null;
  const baseDate = dueDate && dueDate.getTime() > now.getTime() ? dueDate : now;
  const nextDueDate = getNextDueDate(template.cadence, baseDate);

  const { error: insertError } = await supabase.from('user_quests').insert({
    property_id: quest.property_id,
    template_id: quest.template_id,
    status: 'todo',
    due_date: nextDueDate,
    is_custom: false,
  });

  if (insertError) {
    throw insertError;
  }

  return {
    completedAt,
    createdNext: true,
    nextDueDate,
  };
}

export async function createCustomQuest(params: {
  propertyId: string;
  title: string;
  notes?: string;
  category: QuestTemplatesRow['category'];
  tier: QuestTemplatesRow['tier'];
  dueDate: string | null;
  estimatedTime?: string;
}) {
  const supabase = getSupabaseClient();
  const xp = customTierXpDefaults[params.tier];
  const metadata = {
    custom: {
      category: params.category,
      tier: params.tier,
      xp,
      estimatedTime: params.estimatedTime ?? null,
    },
    notes: params.notes ?? null,
  };

  const { data, error } = await supabase
    .from('user_quests')
    .insert({
      property_id: params.propertyId,
      template_id: null,
      custom_title: params.title,
      custom_description: params.notes ?? null,
      notes: JSON.stringify(metadata),
      due_date: params.dueDate,
      is_custom: true,
      status: 'todo',
    })
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return userQuestsSchema.parse(data);
}

export async function updateQuestStatus(params: {
  questId: string;
  status: UserQuestsRow['status'];
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_quests')
    .update({ status: params.status })
    .eq('id', params.questId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return userQuestsSchema.parse(data);
}

export async function updateQuestActualCost(params: {
  questId: string;
  actualCost: number | null;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_quests')
    .update({ actual_cost: params.actualCost })
    .eq('id', params.questId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return userQuestsSchema.parse(data);
}

export async function deleteQuest(params: { questId: string }) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('user_quests')
    .delete()
    .eq('id', params.questId);

  if (error) {
    throw error;
  }
}
