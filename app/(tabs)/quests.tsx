import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  Circle,
  FolderPlus,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddQuestSheet } from '@/components/quests/AddQuestSheet';
import { QuestDetailSheet } from '@/components/quests/QuestDetailSheet';
import { awardAchievements } from '@/lib/api/achievements';
import { markQuestDoneAndCreateRecurringNext } from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import { useSession } from '@/lib/context/session-context';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuests } from '@/lib/hooks/useQuests';
import { useQuestTemplates } from '@/lib/hooks/useQuestTemplates';
import { assessRisk, RISK_BAND_COLORS, riskBand } from '@/lib/risk/engine';
import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';
import {
  addPendingAction,
  getPendingActions,
  type PendingAction,
  removePendingAction,
} from '@/lib/settings/offline-actions';
import {
  addProjectPlan,
  attachQuestToProject,
  deleteProjectPlan,
  getProjectPlans,
  type ProjectPlan,
  updateProjectPlan,
} from '@/lib/settings/projects';
import {
  getQuestXpFromMetadata,
  parseCustomQuestMetadata,
} from '@/lib/utils/custom-quest';
import { getLevelFromXp } from '@/lib/utils/xp';

type QuestFilter = 'all' | QuestTemplatesRow['tier'];

const filters: Array<{ label: string; value: QuestFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Quick', value: 'quick_job' },
  { label: 'Weekend', value: 'weekend_job' },
  { label: 'Big', value: 'big_job' },
  { label: 'Investigate', value: 'investigate' },
  { label: 'Hire Pro', value: 'hire_pro' },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTier(tier: QuestTemplatesRow['tier']) {
  return tier
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatCategory(category: QuestTemplatesRow['category']) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

type RiskQueueItem = {
  quest: UserQuestsRow;
  template: QuestTemplatesRow | null;
  title: string;
  score: number;
  delayCost: number | null;
  overdueDays: number;
  factors: string[];
  confidence: 'low' | 'medium' | 'high';
};

function buildRiskQueueItem(
  quest: UserQuestsRow,
  template: QuestTemplatesRow | null,
): RiskQueueItem | null {
  const assessment = assessRisk(quest, template);
  if (!assessment.eligible) return null;

  return {
    quest,
    template,
    title: quest.custom_title ?? template?.title ?? 'Untitled quest',
    score: assessment.score,
    delayCost: assessment.delayCost,
    overdueDays: assessment.overdueDays,
    factors: assessment.factors,
    confidence: assessment.confidence,
  };
}

function buildCopilotAnswer(params: {
  query: string;
  riskQueue: RiskQueueItem[];
  projectSummaries: Array<{
    project: ProjectPlan;
    spent: number;
    variance: number | null;
  }>;
}) {
  const q = params.query.trim().toLowerCase();
  if (!q) {
    return 'Ask about weekend priorities, high-risk tasks, or what can wait.';
  }

  if (q.includes('risk') || q.includes('urgent') || q.includes('danger')) {
    const top = params.riskQueue.slice(0, 3);
    if (top.length === 0) return 'No urgent risk signals right now.';
    return `Do these first: ${top
      .map(
        (item) =>
          `${item.title} (risk ${item.score}${item.delayCost != null ? `, ~${formatCurrency(item.delayCost)} delay cost` : ''})`,
      )
      .join(' • ')}`;
  }

  if (q.includes('weekend') || q.includes('this week')) {
    const top = params.riskQueue.slice(0, 3);
    if (top.length === 0)
      return 'You are clear. Add a project goal for this weekend.';
    return `Weekend plan: ${top
      .map((item, idx) => `${idx + 1}) ${item.title}`)
      .join('  ')}`;
  }

  if (q.includes('wait') || q.includes('later')) {
    const low = [...params.riskQueue].reverse().slice(0, 3);
    if (low.length === 0)
      return 'No backlog yet. Everything is still flexible.';
    return `These can likely wait: ${low.map((item) => item.title).join(' • ')}`;
  }

  if (q.includes('budget') || q.includes('spend') || q.includes('cost')) {
    const over = params.projectSummaries.filter((p) => (p.variance ?? 0) < 0);
    if (over.length === 0) return 'Projects are on or under budget right now.';
    return `Budget warning: ${over
      .map(
        (p) =>
          `${p.project.name} (${formatCurrency(Math.abs(p.variance ?? 0))} over)`,
      )
      .join(' • ')}`;
  }

  return 'Try: “What should I do this weekend?”, “What is high risk now?”, or “What can wait?”';
}

const tierBorderColors: Record<QuestTemplatesRow['tier'], string> = {
  quick_job: '#1E8754',
  weekend_job: '#B6791C',
  big_job: '#C5391F',
  investigate: '#2F5FE0',
  hire_pro: '#7C3AED',
};

const categoryEmoji: Record<string, string> = {
  electrical: '⚡',
  plumbing: '🚰',
  hvac: '❄️',
  roofing: '🏠',
  exterior: '🌿',
  interior: '🪑',
  appliances: '🔧',
  landscaping: '🌳',
  safety: '🛡️',
  structural: '🏗️',
  pest: '🐛',
  cleaning: '🧹',
};

const CONFETTI_COLORS = [
  '#2F5FE0',
  '#1E8754',
  '#B6791C',
  '#C5391F',
  '#7C3AED',
  '#F59E0B',
  '#06B6D4',
];

function ConfettiBurst({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const particles = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        id: i,
        x: new Animated.Value(0),
        y: new Animated.Value(0),
        opacity: new Animated.Value(1),
        rotation: new Animated.Value(0),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] as string,
        startX: Math.random() * width,
        startY: height * 0.55,
        dx: (Math.random() - 0.5) * 340,
        dy: -(Math.random() * 480 + 160),
        size: Math.random() * 6 + 5,
      })),
    [width, height],
  );

  useEffect(() => {
    const anims = particles.map((p) =>
      Animated.parallel([
        Animated.timing(p.x, {
          toValue: p.dx,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(p.y, {
          toValue: p.dy,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(p.rotation, {
          toValue: (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 5 + 2),
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(700),
          Animated.timing(p.opacity, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    Animated.parallel(anims).start(onDone);
  }, [onDone, particles]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {particles.map((p) => {
        const rotate = p.rotation.interpolate({
          inputRange: [-10, 10],
          outputRange: ['-3600deg', '3600deg'],
        });
        return (
          <Animated.View
            key={p.id}
            style={{
              position: 'absolute',
              left: p.startX,
              top: p.startY,
              width: p.size,
              height: p.size,
              borderRadius: 2,
              backgroundColor: p.color,
              transform: [{ translateX: p.x }, { translateY: p.y }, { rotate }],
              opacity: p.opacity,
            }}
          />
        );
      })}
    </View>
  );
}

function QuestSkeleton() {
  return (
    <View className="gap-3 px-5 pt-4">
      {[1, 2, 3, 4].map((item) => (
        <View
          className="h-24 rounded-2xl"
          key={item}
          style={{ backgroundColor: graphiteTheme.border }}
        />
      ))}
    </View>
  );
}

export default function QuestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    newQuestId?: string;
    openAdd?: string;
  }>();
  const queryClient = useQueryClient();
  const { userId } = useSession();
  const propertiesQuery = useProperty();
  const propertyId = propertiesQuery.data?.[0]?.id ?? null;
  const questsQuery = useQuests(propertyId);
  const templatesQuery = useQuestTemplates();
  const listRef = useRef<ScrollView>(null);

  const [activeFilter, setActiveFilter] = useState<QuestFilter>('all');
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [addQuestOpen, setAddQuestOpen] = useState(false);
  const [highlightQuestId, setHighlightQuestId] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [projectPlans, setProjectPlans] = useState<ProjectPlan[]>([]);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [syncingPending, setSyncingPending] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [selectedQuestForProject, setSelectedQuestForProject] =
    useState<UserQuestsRow | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectBudget, setNewProjectBudget] = useState('');
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotAnswer, setCopilotAnswer] = useState(
    'Ask what to tackle this weekend or what is highest risk.',
  );
  const [projectDashboardId, setProjectDashboardId] = useState<string | null>(
    null,
  );
  const [projectBudgetDraft, setProjectBudgetDraft] = useState('');
  const [projectDateDraft, setProjectDateDraft] = useState('');

  const loadProjectPlans = useCallback(async () => {
    setProjectPlans(await getProjectPlans());
  }, []);

  const loadPendingActions = useCallback(async () => {
    setPendingActions(await getPendingActions());
  }, []);

  useEffect(() => {
    void loadProjectPlans();
    void loadPendingActions();
  }, [loadPendingActions, loadProjectPlans]);

  const templatesById = useMemo(() => {
    return new Map((templatesQuery.data ?? []).map((item) => [item.id, item]));
  }, [templatesQuery.data]);

  const totalXp = useMemo(() => {
    return (questsQuery.data ?? []).reduce((sum, quest) => {
      if (quest.status !== 'completed') return sum;
      const tpl = quest.template_id
        ? templatesById.get(quest.template_id)
        : undefined;
      return sum + getQuestXpFromMetadata(quest, tpl ?? null);
    }, 0);
  }, [questsQuery.data, templatesById]);

  const quests = useMemo(() => {
    return [...(questsQuery.data ?? [])].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [questsQuery.data]);

  useEffect(() => {
    if (!params.newQuestId || quests.length === 0) {
      return;
    }

    const exists = quests.some((item) => item.id === params.newQuestId);
    if (!exists) {
      return;
    }

    listRef.current?.scrollTo({ y: 0, animated: true });
    setHighlightQuestId(params.newQuestId);
    setTimeout(() => setHighlightQuestId(null), 2200);
    router.replace('/(tabs)/quests');
  }, [params.newQuestId, quests, router]);

  useEffect(() => {
    if (params.openAdd !== '1') {
      return;
    }

    setAddQuestOpen(true);
    router.replace('/(tabs)/quests');
  }, [params.openAdd, router]);

  const selectedQuest = useMemo(() => {
    if (!selectedQuestId) {
      return null;
    }

    return quests.find((quest) => quest.id === selectedQuestId) ?? null;
  }, [quests, selectedQuestId]);

  const selectedTemplate = selectedQuest?.template_id
    ? (templatesById.get(selectedQuest.template_id) ?? null)
    : null;

  const projectByQuestId = useMemo(() => {
    const map = new Map<string, ProjectPlan>();
    projectPlans.forEach((project) => {
      project.questIds.forEach((questId) => {
        map.set(questId, project);
      });
    });
    return map;
  }, [projectPlans]);

  const projectSummaries = useMemo(() => {
    return projectPlans.map((project) => {
      const projectQuests = quests.filter((q) =>
        project.questIds.includes(q.id),
      );
      const completed = projectQuests.filter(
        (q) => q.status === 'completed',
      ).length;
      const spent = projectQuests.reduce(
        (sum, q) => sum + (q.actual_cost ?? 0),
        0,
      );
      const total = projectQuests.length;
      const budget = project.budget ?? 0;
      return {
        project,
        total,
        completed,
        spent,
        variance: project.budget == null ? null : budget - spent,
        progress: total === 0 ? 0 : completed / total,
      };
    });
  }, [projectPlans, quests]);

  const selectedProjectSummary = useMemo(() => {
    if (!projectDashboardId) {
      return null;
    }
    return (
      projectSummaries.find((item) => item.project.id === projectDashboardId) ??
      null
    );
  }, [projectDashboardId, projectSummaries]);

  useEffect(() => {
    if (!selectedProjectSummary) {
      setProjectBudgetDraft('');
      setProjectDateDraft('');
      return;
    }

    setProjectBudgetDraft(
      selectedProjectSummary.project.budget != null
        ? String(selectedProjectSummary.project.budget)
        : '',
    );
    setProjectDateDraft(selectedProjectSummary.project.targetDate ?? '');
  }, [selectedProjectSummary]);

  const riskQueue = useMemo(() => {
    return quests
      .filter((q) => q.status !== 'completed')
      .map((quest) => {
        const template = quest.template_id
          ? (templatesById.get(quest.template_id) ?? null)
          : null;
        return buildRiskQueueItem(quest, template);
      })
      .filter((item): item is RiskQueueItem => item !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [quests, templatesById]);

  const runCopilot = (query: string) => {
    const next = buildCopilotAnswer({
      query,
      riskQueue,
      projectSummaries: projectSummaries.map((item) => ({
        project: item.project,
        spent: item.spent,
        variance: item.variance,
      })),
    });
    setCopilotAnswer(next);
  };

  const filteredQuests = useMemo(() => {
    const byFilter =
      activeFilter === 'all'
        ? quests
        : quests.filter((quest) => {
            if (!quest.template_id) {
              return false;
            }

            return templatesById.get(quest.template_id)?.tier === activeFilter;
          });

    const q = searchText.trim().toLowerCase();
    if (!q) {
      return byFilter;
    }

    return byFilter.filter((quest) => {
      const template = quest.template_id
        ? templatesById.get(quest.template_id)
        : null;
      const meta = parseCustomQuestMetadata(quest.notes);
      const fields = [
        quest.custom_title,
        template?.title,
        template?.category,
        template?.time_estimate,
        meta?.custom?.category,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return fields.includes(q);
    });
  }, [activeFilter, quests, templatesById, searchText]);

  const syncPendingCompletionActions = useCallback(async () => {
    if (syncingPending) {
      return;
    }

    setSyncingPending(true);
    try {
      const queue = await getPendingActions();
      for (const action of queue) {
        if (action.type !== 'complete_quest') {
          continue;
        }

        const quest = quests.find((item) => item.id === action.payload.questId);
        if (!quest || quest.status === 'completed') {
          await removePendingAction(action.id);
          continue;
        }

        try {
          await markQuestDoneAndCreateRecurringNext({
            quest,
            template: quest.template_id
              ? (templatesById.get(quest.template_id) ?? null)
              : null,
          });
          await removePendingAction(action.id);
        } catch {
          // keep pending until next sync attempt
        }
      }
      setPendingActions(await getPendingActions());
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
    } finally {
      setSyncingPending(false);
    }
  }, [queryClient, quests, syncingPending, templatesById]);

  useEffect(() => {
    if (pendingActions.length > 0 && quests.length > 0) {
      void syncPendingCompletionActions();
    }
  }, [pendingActions.length, quests.length, syncPendingCompletionActions]);

  const completeQuestMutation = useMutation({
    mutationFn: async (quest: UserQuestsRow) => {
      return markQuestDoneAndCreateRecurringNext({
        quest,
        template: quest.template_id
          ? (templatesById.get(quest.template_id) ?? null)
          : null,
      });
    },
    onMutate: async (quest) => {
      const questsQueryKey = ['quests', propertyId];
      await queryClient.cancelQueries({ queryKey: questsQueryKey });
      const previous =
        queryClient.getQueryData<UserQuestsRow[]>(questsQueryKey) ?? [];

      queryClient.setQueryData<UserQuestsRow[]>(
        questsQueryKey,
        (current = []) =>
          current.map((item) =>
            item.id === quest.id
              ? {
                  ...item,
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                }
              : item,
          ),
      );

      return { previous, xpBeforeCompletion: totalXp };
    },
    onError: async (_error, quest, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['quests', propertyId], context.previous);
      }

      await addPendingAction({
        type: 'complete_quest',
        payload: { questId: quest.id },
      });
      setPendingActions(await getPendingActions());
      setToastMessage('Offline: completion queued for sync');
      setTimeout(() => setToastMessage(null), 2200);
    },
    onSuccess: (_result, quest, context) => {
      setShowConfetti(true);
      const template = quest.template_id
        ? templatesById.get(quest.template_id)
        : null;
      const xp = getQuestXpFromMetadata(quest, template ?? null);
      const oldLevel = getLevelFromXp(context?.xpBeforeCompletion ?? 0);
      const newLevel = getLevelFromXp((context?.xpBeforeCompletion ?? 0) + xp);
      setToastMessage(`Marked done · +${xp} XP`);
      if (newLevel.title !== oldLevel.title) {
        setTimeout(() => {
          setToastMessage(`🎉 Level Up! You're now a ${newLevel.title}`);
          setTimeout(() => setToastMessage(null), 2400);
        }, 1800);
      } else {
        setTimeout(() => setToastMessage(null), 1600);
      }
      // Check achievements asynchronously
      const allQuests =
        queryClient.getQueryData<UserQuestsRow[]>(['quests', propertyId]) ?? [];
      const property = propertiesQuery.data?.[0];
      if (userId && property) {
        awardAchievements({
          userId,
          context: {
            quests: allQuests,
            templatesById,
            photoCount: 0,
            propertyCreatedAt: property.created_at ?? null,
          },
        })
          .then((earned) => {
            if (earned.length > 0) {
              const delay = newLevel.title !== oldLevel.title ? 4400 : 1800;
              setTimeout(() => {
                setToastMessage(`🏆 Achievement: ${earned[0].name}`);
                setTimeout(() => setToastMessage(null), 2400);
              }, delay);
            }
          })
          .catch(() => {});
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
      setSelectedQuestId(null);
    },
  });

  const onRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([questsQuery.refetch(), templatesQuery.refetch()]);
    setIsRefreshing(false);
  };

  const handleDeleteProject = useCallback(
    (project: ProjectPlan) => {
      Alert.alert(
        'Delete project?',
        `This will remove "${project.name}" and unassign its quests from the project.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                await deleteProjectPlan(project.id);
                await loadProjectPlans();
                setProjectDashboardId(null);
              })().catch(() => {
                Alert.alert(
                  'Delete failed',
                  'Could not delete this project right now.',
                );
              });
            },
          },
        ],
      );
    },
    [loadProjectPlans],
  );

  const isLoading = questsQuery.isLoading || templatesQuery.isLoading;

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <View className="px-5 pb-2 pt-3">
        <View className="flex-row items-center justify-between">
          <Text
            style={{
              color: graphiteTheme.text,
              fontSize: 22,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            All quests
          </Text>
          <Text
            style={{
              color: graphiteTheme.textFaded,
              fontFamily: 'Inter_400Regular',
            }}
          >
            {`${quests.length} total`}
          </Text>
        </View>

        <View
          className="mt-3 flex-row items-center gap-2 rounded-xl border px-3 py-2"
          style={{
            backgroundColor: graphiteTheme.surface,
            borderColor: graphiteTheme.border,
          }}
        >
          <Search color={graphiteTheme.textFaded} size={16} />
          <TextInput
            onChangeText={setSearchText}
            placeholder="Search quests, category, time..."
            placeholderTextColor={graphiteTheme.textFaded}
            style={{
              flex: 1,
              color: graphiteTheme.text,
              fontFamily: 'Inter_400Regular',
            }}
            value={searchText}
          />
        </View>

        <ScrollView
          className="mt-3"
          contentContainerStyle={{ gap: 8, paddingRight: 20 }}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {projectSummaries.map((item) => (
            <Pressable
              className="rounded-xl border px-3 py-2"
              key={item.project.id}
              onPress={() => setProjectDashboardId(item.project.id)}
              style={{
                backgroundColor: graphiteTheme.surface,
                borderColor: graphiteTheme.border,
                minWidth: 170,
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                {item.project.name}
              </Text>
              <Text
                className="mt-0.5 text-xs"
                style={{ color: graphiteTheme.textMuted }}
              >
                {`${item.completed}/${item.total} done · ${Math.round(item.progress * 100)}%`}
              </Text>
              <Text
                className="mt-1 text-xs"
                style={{ color: graphiteTheme.textFaded }}
              >
                {`Spent ${formatCurrency(item.spent)}`}
              </Text>
              {item.variance !== null ? (
                <Text
                  className="text-xs"
                  style={{
                    color:
                      item.variance >= 0
                        ? graphiteTheme.green
                        : graphiteTheme.red,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {item.variance >= 0
                    ? `${formatCurrency(item.variance)} under budget`
                    : `${formatCurrency(Math.abs(item.variance))} over budget`}
                </Text>
              ) : null}
              {item.project.targetDate ? (
                <Text
                  className="text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  {`Target ${item.project.targetDate}`}
                </Text>
              ) : null}
            </Pressable>
          ))}

          <Pressable
            className="flex-row items-center gap-2 rounded-xl border px-3 py-2"
            onPress={() => {
              setSelectedQuestForProject(null);
              setProjectModalOpen(true);
            }}
            style={{
              borderColor: graphiteTheme.borderStrong,
              backgroundColor: graphiteTheme.surface,
            }}
          >
            <FolderPlus color={graphiteTheme.accent} size={14} />
            <Text
              style={{
                color: graphiteTheme.accent,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              New project
            </Text>
          </Pressable>
        </ScrollView>

        <ScrollView
          className="mt-4"
          contentContainerStyle={{ gap: 8, paddingRight: 20 }}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {filters.map((filter) => {
            const active = activeFilter === filter.value;

            return (
              <Pressable
                className="rounded-full border px-4 py-2"
                key={filter.value}
                onPress={() => setActiveFilter(filter.value)}
                style={{
                  backgroundColor: active
                    ? graphiteTheme.text
                    : graphiteTheme.surface,
                  borderColor: active
                    ? graphiteTheme.text
                    : graphiteTheme.border,
                }}
              >
                <Text
                  style={{
                    color: active
                      ? graphiteTheme.surface
                      : graphiteTheme.textMuted,
                    fontFamily: active
                      ? 'Inter_600SemiBold'
                      : 'Inter_500Medium',
                  }}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {riskQueue.length > 0 ? (
          <View
            className="mt-4 rounded-xl border p-3"
            style={{
              backgroundColor: '#FFF7ED',
              borderColor: '#FDBA74',
            }}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <AlertTriangle color="#C2410C" size={16} />
                <Text
                  style={{
                    color: '#9A3412',
                    fontFamily: 'Inter_600SemiBold',
                  }}
                >
                  Risk-first Queue
                </Text>
              </View>
            </View>
            <View className="mt-2 gap-2">
              {riskQueue.slice(0, 3).map((item) => {
                const band = riskBand(item.score);
                const colors = RISK_BAND_COLORS[band];
                return (
                  <Pressable
                    className="rounded-lg border px-3 py-2"
                    key={item.quest.id}
                    onPress={() => setSelectedQuestId(item.quest.id)}
                    style={{
                      borderColor: colors.border,
                      backgroundColor: colors.bg,
                    }}
                  >
                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{
                          color: graphiteTheme.text,
                          fontFamily: 'Inter_500Medium',
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <View
                        className="ml-2 rounded-full px-2 py-0.5"
                        style={{ backgroundColor: colors.border }}
                      >
                        <Text
                          className="text-xs"
                          style={{
                            color: colors.text,
                            fontFamily: 'Inter_600SemiBold',
                          }}
                        >
                          {band.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    {/* Factor tags */}
                    {item.factors.length > 0 && (
                      <View className="mt-1 flex-row flex-wrap gap-1">
                        {item.factors.map((f) => (
                          <View
                            key={f}
                            className="rounded-full border px-2 py-0.5"
                            style={{ borderColor: colors.border }}
                          >
                            <Text
                              className="text-xs"
                              style={{ color: colors.text }}
                            >
                              {f}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {/* Delay cost – only when real data exists */}
                    {item.delayCost != null && (
                      <Text
                        className="mt-1 text-xs"
                        style={{
                          color: colors.text,
                          fontFamily: 'Inter_400Regular',
                        }}
                      >
                        {`Estimated cost of delay: ${formatCurrency(item.delayCost)}`}
                      </Text>
                    )}
                    {/* Confidence indicator */}
                    {item.confidence === 'low' && (
                      <Text
                        className="mt-0.5 text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        Limited data — score may change as info is added
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <Text className="mt-2 text-xs" style={{ color: '#9A3412' }}>
              Score = tier + overdue days + category hazard. Cost shown only
              from template data.
            </Text>
          </View>
        ) : null}

        <View
          className="mt-4 rounded-xl border p-3"
          style={{
            backgroundColor: graphiteTheme.surface,
            borderColor: graphiteTheme.border,
          }}
        >
          <View className="flex-row items-center gap-2">
            <Bot color={graphiteTheme.accent} size={16} />
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Home AI Co-pilot
            </Text>
          </View>

          <View className="mt-2 flex-row flex-wrap gap-2">
            {[
              'What should I do this weekend?',
              'What is high risk right now?',
              'What can wait until later?',
            ].map((prompt) => (
              <Pressable
                className="rounded-full border px-3 py-1"
                key={prompt}
                onPress={() => {
                  setCopilotQuery(prompt);
                  runCopilot(prompt);
                }}
                style={{ borderColor: graphiteTheme.borderStrong }}
              >
                <Text
                  className="text-xs"
                  style={{ color: graphiteTheme.textMuted }}
                >
                  {prompt}
                </Text>
              </Pressable>
            ))}
          </View>

          <View
            className="mt-3 flex-row items-center gap-2 rounded-lg border px-3 py-2"
            style={{ borderColor: graphiteTheme.border }}
          >
            <TrendingUp color={graphiteTheme.textFaded} size={14} />
            <TextInput
              onChangeText={setCopilotQuery}
              onSubmitEditing={() => runCopilot(copilotQuery)}
              placeholder="Ask for budget, risk, or weekend recommendations"
              placeholderTextColor={graphiteTheme.textFaded}
              style={{
                flex: 1,
                color: graphiteTheme.text,
                fontFamily: 'Inter_400Regular',
              }}
              value={copilotQuery}
            />
          </View>

          <Text
            className="mt-2 text-sm"
            style={{ color: graphiteTheme.textMuted }}
          >
            {copilotAnswer}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <QuestSkeleton />
      ) : (
        <ScrollView
          ref={listRef}
          className="flex-1"
          contentContainerStyle={{
            gap: 10,
            paddingHorizontal: 20,
            paddingVertical: 14,
          }}
          refreshControl={
            <RefreshControl
              onRefresh={onRefresh}
              refreshing={isRefreshing}
              tintColor={graphiteTheme.accent}
            />
          }
        >
          {filteredQuests.length > 0 ? (
            filteredQuests.map((quest) => {
              const template = quest.template_id
                ? (templatesById.get(quest.template_id) ?? null)
                : null;
              const customMeta = parseCustomQuestMetadata(quest.notes);
              const isDone = quest.status === 'completed';
              const title =
                quest.custom_title ?? template?.title ?? 'Untitled quest';
              const categoryLabel = template
                ? formatCategory(template.category)
                : customMeta?.custom?.category
                  ? formatCategory(customMeta.custom.category)
                  : 'Custom';
              const tierLabel = template
                ? formatTier(template.tier)
                : customMeta?.custom?.tier
                  ? formatTier(customMeta.custom.tier)
                  : 'Quest';
              const timeLabel =
                template?.time_estimate ??
                customMeta?.custom?.estimatedTime ??
                '—';
              const savedAmount = template?.money_saved_estimate ?? 0;

              return (
                <Pressable
                  className="rounded-2xl border p-4"
                  key={quest.id}
                  onPress={() => setSelectedQuestId(quest.id)}
                  style={{
                    backgroundColor: graphiteTheme.surface,
                    borderColor:
                      highlightQuestId === quest.id
                        ? graphiteTheme.accent
                        : graphiteTheme.border,
                    borderLeftWidth: template?.tier ? 3 : 1,
                    borderLeftColor: template?.tier
                      ? tierBorderColors[template.tier]
                      : graphiteTheme.border,
                  }}
                >
                  <View className="flex-row gap-3">
                    <View className="pt-0.5">
                      {isDone ? (
                        <CheckCircle2
                          color={graphiteTheme.surface}
                          fill={graphiteTheme.green}
                          size={26}
                        />
                      ) : (
                        <Circle color={graphiteTheme.textMuted} size={26} />
                      )}
                    </View>

                    <View className="flex-1">
                      <Text
                        style={{
                          color: graphiteTheme.text,
                          fontSize: 14,
                          fontFamily: 'Inter_500Medium',
                          opacity: isDone ? 0.5 : 1,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {title}
                      </Text>

                      <View className="mt-2 flex-row flex-wrap items-center gap-2">
                        <View
                          className="rounded-full px-2 py-1"
                          style={{ backgroundColor: graphiteTheme.border }}
                        >
                          <Text
                            className="text-xs"
                            style={{
                              color: graphiteTheme.textMuted,
                              fontFamily: 'Inter_500Medium',
                            }}
                          >
                            {`${categoryEmoji[template?.category ?? ''] ?? ''} ${categoryLabel}`.trim()}
                          </Text>
                        </View>
                        <Text
                          className="text-xs"
                          style={{
                            color: template?.tier
                              ? tierBorderColors[template.tier]
                              : graphiteTheme.textFaded,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {tierLabel}
                        </Text>
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.textFaded,
                            fontFamily: 'Inter_400Regular',
                          }}
                        >
                          {timeLabel}
                        </Text>
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.green,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {`$${savedAmount} saved`}
                        </Text>
                        {projectByQuestId.get(quest.id) ? (
                          <View
                            className="rounded-full px-2 py-1"
                            style={{ backgroundColor: graphiteTheme.accentBg }}
                          >
                            <Text
                              className="text-xs"
                              style={{
                                color: graphiteTheme.accent,
                                fontFamily: 'Inter_600SemiBold',
                              }}
                            >
                              {projectByQuestId.get(quest.id)?.name}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Pressable
                        className="mt-3 self-start rounded-full border px-3 py-1"
                        onPress={() => {
                          setSelectedQuestForProject(quest);
                          setProjectModalOpen(true);
                        }}
                        style={{ borderColor: graphiteTheme.borderStrong }}
                      >
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.textMuted,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {projectByQuestId.get(quest.id)
                            ? 'Move project'
                            : 'Add to project'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              );
            })
          ) : (
            <View
              className="rounded-2xl border p-4"
              style={{ borderColor: graphiteTheme.border }}
            >
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_400Regular',
                }}
              >
                No quests match this filter.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      <Pressable
        className="absolute bottom-20 right-5 h-12 w-12 items-center justify-center rounded-full"
        onPress={() => setAddQuestOpen(true)}
        style={{ backgroundColor: graphiteTheme.accent }}
      >
        <Text
          style={{
            color: graphiteTheme.surface,
            fontSize: 26,
            lineHeight: 26,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          +
        </Text>
      </Pressable>

      <QuestDetailSheet
        markDoneDisabled={completeQuestMutation.isPending}
        onClose={() => setSelectedQuestId(null)}
        onMarkDone={() => {
          if (selectedQuest) {
            completeQuestMutation.mutate(selectedQuest);
          }
        }}
        quest={selectedQuest}
        template={selectedTemplate}
        visible={Boolean(selectedQuest)}
      />

      {showConfetti ? (
        <ConfettiBurst onDone={() => setShowConfetti(false)} />
      ) : null}

      <Modal
        animationType="slide"
        onRequestClose={() => setProjectDashboardId(null)}
        presentationStyle="fullScreen"
        visible={Boolean(projectDashboardId)}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <ScrollView
            className="flex-1"
            alwaysBounceVertical
            bounces
            contentContainerStyle={{
              padding: 20,
              gap: 12,
              paddingBottom: 140,
              flexGrow: 1,
            }}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            <View className="flex-row items-center justify-between">
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontSize: 20,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                {selectedProjectSummary?.project.name ?? 'Project'}
              </Text>
              {selectedProjectSummary ? (
                <Pressable
                  className="flex-row items-center gap-1 rounded-full border px-3 py-1"
                  onPress={() =>
                    handleDeleteProject(selectedProjectSummary.project)
                  }
                  style={{ borderColor: graphiteTheme.red }}
                >
                  <Trash2 color={graphiteTheme.red} size={12} />
                  <Text
                    className="text-xs"
                    style={{
                      color: graphiteTheme.red,
                      fontFamily: 'Inter_600SemiBold',
                    }}
                  >
                    Delete
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View className="flex-row gap-2">
              <View
                className="flex-1 rounded-xl border p-3"
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                }}
              >
                <Text
                  className="text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  Scope
                </Text>
                <Text
                  style={{
                    color: graphiteTheme.text,
                    fontFamily: 'Inter_600SemiBold',
                  }}
                >
                  {`${selectedProjectSummary?.completed ?? 0}/${selectedProjectSummary?.total ?? 0} done`}
                </Text>
              </View>
              <View
                className="flex-1 rounded-xl border p-3"
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                }}
              >
                <Text
                  className="text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  Spent
                </Text>
                <Text
                  style={{
                    color: graphiteTheme.text,
                    fontFamily: 'Inter_600SemiBold',
                  }}
                >
                  {formatCurrency(selectedProjectSummary?.spent ?? 0)}
                </Text>
              </View>
            </View>

            <View
              className="rounded-xl border p-3"
              style={{
                borderColor: graphiteTheme.border,
                backgroundColor: graphiteTheme.surface,
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Budget + Timeline
              </Text>

              <Text
                className="mt-2 mb-1 text-xs"
                style={{ color: graphiteTheme.textMuted }}
              >
                Budget
              </Text>
              <TextInput
                className="rounded-lg border px-3 py-2"
                keyboardType="numeric"
                onChangeText={setProjectBudgetDraft}
                placeholder="2500"
                placeholderTextColor={graphiteTheme.textFaded}
                style={{
                  borderColor: graphiteTheme.border,
                  color: graphiteTheme.text,
                  backgroundColor: graphiteTheme.bg,
                }}
                value={projectBudgetDraft}
              />

              <Text
                className="mt-2 mb-1 text-xs"
                style={{ color: graphiteTheme.textMuted }}
              >
                Target date (YYYY-MM-DD)
              </Text>
              <View
                className="flex-row items-center gap-2 rounded-lg border px-3 py-2"
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.bg,
                }}
              >
                <CalendarClock color={graphiteTheme.textFaded} size={14} />
                <TextInput
                  onChangeText={setProjectDateDraft}
                  placeholder="2026-12-01"
                  placeholderTextColor={graphiteTheme.textFaded}
                  style={{
                    flex: 1,
                    color: graphiteTheme.text,
                    fontFamily: 'Inter_400Regular',
                  }}
                  value={projectDateDraft}
                />
              </View>

              {selectedProjectSummary?.variance !== null ? (
                <Text
                  className="mt-2 text-xs"
                  style={{
                    color:
                      (selectedProjectSummary?.variance ?? 0) >= 0
                        ? graphiteTheme.green
                        : graphiteTheme.red,
                  }}
                >
                  {(selectedProjectSummary?.variance ?? 0) >= 0
                    ? `${formatCurrency(selectedProjectSummary?.variance ?? 0)} under budget`
                    : `${formatCurrency(Math.abs(selectedProjectSummary?.variance ?? 0))} over budget`}
                </Text>
              ) : null}
            </View>

            <View
              className="rounded-xl border p-3"
              style={{
                borderColor: graphiteTheme.border,
                backgroundColor: graphiteTheme.surface,
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Project tasks
              </Text>
              <View className="mt-2 gap-2">
                {quests
                  .filter((q) =>
                    selectedProjectSummary?.project.questIds.includes(q.id),
                  )
                  .map((quest) => {
                    const template = quest.template_id
                      ? templatesById.get(quest.template_id)
                      : null;
                    const title =
                      quest.custom_title ?? template?.title ?? 'Untitled quest';
                    return (
                      <View
                        key={quest.id}
                        className="rounded-lg border px-3 py-2"
                        style={{ borderColor: graphiteTheme.border }}
                      >
                        <Text
                          style={{
                            color: graphiteTheme.text,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {title}
                        </Text>
                        <Text
                          className="text-xs"
                          style={{ color: graphiteTheme.textFaded }}
                        >
                          {quest.status === 'completed' ? 'Completed' : 'Open'}
                          {quest.due_date ? ` · Due ${quest.due_date}` : ''}
                        </Text>
                      </View>
                    );
                  })}
              </View>
            </View>
          </ScrollView>

          <View
            style={{
              padding: 20,
              paddingBottom: 32,
              borderTopWidth: 1,
              borderTopColor: graphiteTheme.border,
              backgroundColor: graphiteTheme.bg,
              gap: 12,
            }}
          >
            <Pressable
              className="items-center rounded-lg py-3"
              onPress={async () => {
                if (!selectedProjectSummary) {
                  return;
                }
                await updateProjectPlan(selectedProjectSummary.project.id, {
                  budget: projectBudgetDraft.trim()
                    ? Number.parseFloat(projectBudgetDraft)
                    : null,
                  targetDate: projectDateDraft.trim() || null,
                });
                await loadProjectPlans();
                setProjectDashboardId(null);
              }}
              style={{ backgroundColor: graphiteTheme.accent }}
            >
              <Text
                style={{
                  color: graphiteTheme.surface,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Save project
              </Text>
            </Pressable>

            <Pressable
              className="flex-row items-center justify-center gap-2 rounded-lg border py-3"
              onPress={() => {
                if (!selectedProjectSummary) {
                  return;
                }
                handleDeleteProject(selectedProjectSummary.project);
              }}
              style={{ borderColor: graphiteTheme.red }}
            >
              <Trash2 color={graphiteTheme.red} size={14} />
              <Text
                style={{
                  color: graphiteTheme.red,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Delete project
              </Text>
            </Pressable>

            <Pressable
              className="items-center rounded-lg border py-3"
              onPress={() => setProjectDashboardId(null)}
              style={{ borderColor: graphiteTheme.borderStrong }}
            >
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setProjectModalOpen(false)}
        presentationStyle="fullScreen"
        visible={projectModalOpen}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <ScrollView
            className="flex-1"
            alwaysBounceVertical
            bounces
            contentContainerStyle={{
              padding: 20,
              gap: 12,
              paddingBottom: 140,
              flexGrow: 1,
            }}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {selectedQuestForProject
                ? 'Assign quest to project'
                : 'Create project'}
            </Text>

            <View>
              <Text className="mb-1" style={{ color: graphiteTheme.textMuted }}>
                Project name
              </Text>
              <TextInput
                className="rounded-lg border px-3 py-2"
                onChangeText={setNewProjectName}
                placeholder="Bathroom refresh"
                placeholderTextColor={graphiteTheme.textFaded}
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                  color: graphiteTheme.text,
                }}
                value={newProjectName}
              />
            </View>

            <View>
              <Text className="mb-1" style={{ color: graphiteTheme.textMuted }}>
                Budget (optional)
              </Text>
              <TextInput
                className="rounded-lg border px-3 py-2"
                keyboardType="numeric"
                onChangeText={setNewProjectBudget}
                placeholder="2500"
                placeholderTextColor={graphiteTheme.textFaded}
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                  color: graphiteTheme.text,
                }}
                value={newProjectBudget}
              />
            </View>

            {projectPlans.map((project) => (
              <Pressable
                className="rounded-xl border px-3 py-3"
                key={project.id}
                onPress={async () => {
                  if (!selectedQuestForProject) {
                    return;
                  }
                  await attachQuestToProject(
                    project.id,
                    selectedQuestForProject.id,
                  );
                  await loadProjectPlans();
                  setProjectModalOpen(false);
                  setSelectedQuestForProject(null);
                }}
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                }}
              >
                <Text
                  style={{
                    color: graphiteTheme.text,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {project.name}
                </Text>
                <Text
                  className="mt-1 text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  {project.budget != null
                    ? `Budget ${formatCurrency(project.budget)}`
                    : 'No budget set'}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View
            style={{
              padding: 20,
              paddingBottom: 32,
              borderTopWidth: 1,
              borderTopColor: graphiteTheme.border,
              backgroundColor: graphiteTheme.bg,
              gap: 12,
            }}
          >
            <Pressable
              className="items-center rounded-lg py-3"
              disabled={newProjectName.trim().length === 0}
              onPress={async () => {
                const created = await addProjectPlan({
                  name: newProjectName.trim(),
                  budget: newProjectBudget.trim()
                    ? Number.parseFloat(newProjectBudget)
                    : null,
                });

                if (selectedQuestForProject) {
                  await attachQuestToProject(
                    created.id,
                    selectedQuestForProject.id,
                  );
                }

                await loadProjectPlans();
                setNewProjectName('');
                setNewProjectBudget('');
                setSelectedQuestForProject(null);
                setProjectModalOpen(false);
              }}
              style={{
                backgroundColor:
                  newProjectName.trim().length === 0
                    ? graphiteTheme.borderStrong
                    : graphiteTheme.accent,
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.surface,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Create project
              </Text>
            </Pressable>

            <Pressable
              className="items-center rounded-lg border py-3"
              onPress={() => {
                setProjectModalOpen(false);
                setSelectedQuestForProject(null);
              }}
              style={{ borderColor: graphiteTheme.borderStrong }}
            >
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <AddQuestSheet
        onClose={() => setAddQuestOpen(false)}
        onCreated={async (questId) => {
          await queryClient.invalidateQueries({ queryKey: ['quests'] });
          setAddQuestOpen(false);
          listRef.current?.scrollTo({ y: 0, animated: true });
          setHighlightQuestId(questId);
          setTimeout(() => setHighlightQuestId(null), 2200);
        }}
        propertyId={propertiesQuery.data?.[0]?.id ?? null}
        visible={addQuestOpen}
      />

      {toastMessage ? (
        <View
          className="absolute bottom-6 self-center rounded-full px-4 py-2"
          style={{ backgroundColor: '#111827DD' }}
        >
          <Text
            style={{
              color: graphiteTheme.surface,
              fontFamily: 'Inter_500Medium',
            }}
          >
            {toastMessage}
          </Text>
        </View>
      ) : null}

      {pendingActions.length > 0 ? (
        <View
          className="absolute left-4 right-4 rounded-xl border px-3 py-2"
          style={{
            bottom: 62,
            borderColor: graphiteTheme.amber,
            backgroundColor: '#FFFBEB',
          }}
        >
          <View className="flex-row items-center justify-between">
            <Text
              style={{
                color: '#92400E',
                fontFamily: 'Inter_500Medium',
              }}
            >
              {`${pendingActions.length} action${pendingActions.length === 1 ? '' : 's'} queued offline`}
            </Text>
            <Pressable
              disabled={syncingPending}
              onPress={() => {
                void syncPendingCompletionActions();
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.accent,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                {syncingPending ? 'Syncing…' : 'Sync now'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
