import AsyncStorage from '@react-native-async-storage/async-storage';

export type ProjectPlan = {
  id: string;
  name: string;
  budget: number | null;
  targetDate: string | null;
  questIds: string[];
  createdAt: string;
};

const PROJECTS_KEY = 'project_plans_v1';

export async function getProjectPlans() {
  try {
    const raw = await AsyncStorage.getItem(PROJECTS_KEY);
    if (!raw) return [] as ProjectPlan[];
    const parsed = JSON.parse(raw) as ProjectPlan[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as ProjectPlan[];
  }
}

export async function saveProjectPlans(projects: ProjectPlan[]) {
  await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

export async function addProjectPlan(input: {
  name: string;
  budget?: number | null;
  targetDate?: string | null;
}) {
  const current = await getProjectPlans();
  const next: ProjectPlan = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: input.name,
    budget: input.budget ?? null,
    targetDate: input.targetDate ?? null,
    questIds: [],
    createdAt: new Date().toISOString(),
  };
  const result = [next, ...current];
  await saveProjectPlans(result);
  return next;
}

export async function attachQuestToProject(projectId: string, questId: string) {
  const projects = await getProjectPlans();
  const updated = projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          questIds: p.questIds.includes(questId)
            ? p.questIds
            : [...p.questIds, questId],
        }
      : p,
  );
  await saveProjectPlans(updated);
  return updated;
}

export async function detachQuestFromProject(
  projectId: string,
  questId: string,
) {
  const projects = await getProjectPlans();
  const updated = projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          questIds: p.questIds.filter((id) => id !== questId),
        }
      : p,
  );
  await saveProjectPlans(updated);
  return updated;
}

export async function updateProjectPlan(
  projectId: string,
  patch: Partial<
    Pick<ProjectPlan, 'name' | 'budget' | 'targetDate' | 'questIds'>
  >,
) {
  const projects = await getProjectPlans();
  const updated = projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          ...patch,
        }
      : p,
  );
  await saveProjectPlans(updated);
  return updated;
}

export async function deleteProjectPlan(projectId: string) {
  const projects = await getProjectPlans();
  const updated = projects.filter((p) => p.id !== projectId);
  await saveProjectPlans(updated);
  return updated;
}
