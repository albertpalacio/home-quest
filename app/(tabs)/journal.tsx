import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearCard } from '@/components/ui/LinearCard';
import { Text } from '@/components/ui/Text';
import {
  deleteInspectionDocument,
  type InspectionDocumentWithSignedUrl,
  listInspectionDocuments,
} from '@/lib/api/inspection-documents';
import { getReceipts, type ReceiptWithSignedUrl } from '@/lib/api/receipts';
import { graphiteTheme } from '@/lib/constants/theme';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuests } from '@/lib/hooks/useQuests';
import { useQuestTemplates } from '@/lib/hooks/useQuestTemplates';
import { getQuestXpFromMetadata } from '@/lib/utils/custom-quest';

type Segment = 'activity' | 'receipts' | 'documents' | 'record';

function fileNameFromPath(path: string) {
  const sections = path.split('/');
  return sections[sections.length - 1] ?? path;
}

function isErrorDocumentStatus(
  status: InspectionDocumentWithSignedUrl['status'],
) {
  return status === 'failed';
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(date: Date) {
  return date
    .toLocaleString(undefined, { month: 'long', year: 'numeric' })
    .toUpperCase();
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export default function JournalScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const propertyQuery = useProperty();
  const propertyId = propertyQuery.data?.[0]?.id ?? null;
  const questsQuery = useQuests(propertyId);
  const templatesQuery = useQuestTemplates();
  const [segment, setSegment] = useState<Segment>('activity');
  const [selectedReceipt, setSelectedReceipt] =
    useState<ReceiptWithSignedUrl | null>(null);
  const [selectedDocument, setSelectedDocument] =
    useState<InspectionDocumentWithSignedUrl | null>(null);

  const receiptsQuery = useQuery({
    queryKey: ['receipts', propertyId],
    queryFn: () => getReceipts(propertyId ?? ''),
    enabled: Boolean(propertyId),
  });

  const documentsQuery = useQuery({
    queryKey: ['inspection-documents', propertyId],
    queryFn: () => listInspectionDocuments(propertyId ?? ''),
    enabled: Boolean(propertyId),
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: string) =>
      deleteInspectionDocument(documentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['inspection-documents', propertyId],
      });
      setSelectedDocument(null);
    },
  });

  function onPressDeleteDocument(document: InspectionDocumentWithSignedUrl) {
    Alert.alert(
      'Delete document?',
      'This will permanently remove the report file and its record.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteDocumentMutation.mutateAsync(document.id).catch(() => {
              Alert.alert(
                'Delete failed',
                'We could not delete this document right now. Please try again.',
              );
            });
          },
        },
      ],
    );
  }

  const templatesById = useMemo(
    () => new Map((templatesQuery.data ?? []).map((item) => [item.id, item])),
    [templatesQuery.data],
  );

  const completed = useMemo(() => {
    return (questsQuery.data ?? [])
      .filter(
        (quest) => quest.status === 'completed' && Boolean(quest.completed_at),
      )
      .sort((a, b) => {
        const aTime = a.completed_at ? new Date(a.completed_at).getTime() : 0;
        const bTime = b.completed_at ? new Date(b.completed_at).getTime() : 0;
        return bTime - aTime;
      });
  }, [questsQuery.data]);

  const activityGroups = useMemo(() => {
    const groups = new Map<string, typeof completed>();

    completed.forEach((quest) => {
      if (!quest.completed_at) {
        return;
      }

      const key = monthKey(new Date(quest.completed_at));
      const existing = groups.get(key) ?? [];
      groups.set(key, [...existing, quest]);
    });

    return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [completed]);

  const receiptGroups = useMemo(() => {
    const rows = receiptsQuery.data ?? [];
    const groups = new Map<string, ReceiptWithSignedUrl[]>();

    rows.forEach((receipt) => {
      const date = receipt.purchased_at
        ? new Date(receipt.purchased_at)
        : new Date();
      const key = monthKey(date);
      const existing = groups.get(key) ?? [];
      groups.set(key, [...existing, receipt]);
    });

    return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [receiptsQuery.data]);

  const documentGroups = useMemo(() => {
    const rows = documentsQuery.data ?? [];
    const groups = new Map<string, InspectionDocumentWithSignedUrl[]>();

    rows.forEach((document) => {
      const key = monthKey(new Date(document.uploaded_at));
      const existing = groups.get(key) ?? [];
      groups.set(key, [...existing, document]);
    });

    return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [documentsQuery.data]);

  const homeRecord = useMemo(() => {
    const activityRows = completed
      .filter((q) => q.completed_at)
      .map((quest) => {
        const template = quest.template_id
          ? templatesById.get(quest.template_id)
          : null;
        return {
          id: `activity-${quest.id}`,
          type: 'Quest completed',
          title: quest.custom_title ?? template?.title ?? 'Completed quest',
          subtitle: `${getQuestXpFromMetadata(quest, template ?? null)} XP earned`,
          date: new Date(quest.completed_at as string),
        };
      });

    const receiptRows = (receiptsQuery.data ?? []).map((receipt) => ({
      id: `receipt-${receipt.id}`,
      type: 'Receipt added',
      title: receipt.vendor ?? 'Receipt',
      subtitle: formatCurrency(receipt.amount ?? 0),
      date: receipt.purchased_at ? new Date(receipt.purchased_at) : new Date(),
    }));

    const documentRows = (documentsQuery.data ?? []).map((doc) => ({
      id: `document-${doc.id}`,
      type: 'Inspection document',
      title: fileNameFromPath(doc.file_path),
      subtitle: doc.status,
      date: new Date(doc.uploaded_at),
    }));

    return [...activityRows, ...receiptRows, ...documentRows].sort(
      (a, b) => b.date.getTime() - a.date.getTime(),
    );
  }, [completed, documentsQuery.data, receiptsQuery.data, templatesById]);

  const ytdYear = new Date().getFullYear();

  const ytdSaved = useMemo(() => {
    return completed.reduce((total, quest) => {
      if (
        !quest.completed_at ||
        new Date(quest.completed_at).getFullYear() !== ytdYear
      ) {
        return total;
      }

      const template = quest.template_id
        ? templatesById.get(quest.template_id)
        : null;
      return total + (template?.money_saved_estimate ?? 0);
    }, 0);
  }, [completed, templatesById, ytdYear]);

  const ytdSpent = useMemo(() => {
    return completed.reduce((total, quest) => {
      if (
        !quest.completed_at ||
        new Date(quest.completed_at).getFullYear() !== ytdYear
      ) {
        return total;
      }

      return total + (quest.actual_cost ?? 0);
    }, 0);
  }, [completed, ytdYear]);

  const isEmpty =
    segment === 'activity'
      ? activityGroups.length === 0
      : segment === 'receipts'
        ? receiptGroups.length === 0
        : segment === 'documents'
          ? documentGroups.length === 0
          : homeRecord.length === 0;

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, gap: 12 }}
      >
        <Text
          style={{
            color: graphiteTheme.text,
            fontSize: 24,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          Journal
        </Text>

        <View className="flex-row gap-2">
          <LinearCard className="flex-1 rounded-lg border p-3">
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded }}
            >
              Saved ({ytdYear})
            </Text>
            <Text
              style={{
                color: graphiteTheme.green,
                fontSize: 22,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {formatCurrency(ytdSaved)}
            </Text>
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded, fontStyle: 'italic' }}
            >
              Efficiency wins add up.
            </Text>
          </LinearCard>

          <LinearCard className="flex-1 rounded-lg border p-3">
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded }}
            >
              Spent ({ytdYear})
            </Text>
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 22,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {formatCurrency(ytdSpent)}
            </Text>
            <Text
              className="text-xs"
              style={{ color: graphiteTheme.textFaded, fontStyle: 'italic' }}
            >
              Investing in upkeep.
            </Text>
          </LinearCard>
        </View>

        <ScrollView
          className="rounded-full border p-1"
          contentContainerStyle={{ gap: 6 }}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{
            borderColor: graphiteTheme.border,
            backgroundColor: graphiteTheme.surface,
          }}
        >
          <Pressable
            className="items-center justify-center rounded-full px-4 py-2"
            onPress={() => setSegment('activity')}
            style={{
              minWidth: 110,
              backgroundColor:
                segment === 'activity' ? graphiteTheme.text : 'transparent',
            }}
          >
            <Text
              className="text-center"
              numberOfLines={1}
              style={{
                color:
                  segment === 'activity'
                    ? graphiteTheme.surface
                    : graphiteTheme.textMuted,
                fontFamily: 'Inter_500Medium',
              }}
            >
              Activity
            </Text>
          </Pressable>

          <Pressable
            className="items-center justify-center rounded-full px-4 py-2"
            onPress={() => setSegment('receipts')}
            style={{
              minWidth: 110,
              backgroundColor:
                segment === 'receipts' ? graphiteTheme.text : 'transparent',
            }}
          >
            <Text
              className="text-center"
              numberOfLines={1}
              style={{
                color:
                  segment === 'receipts'
                    ? graphiteTheme.surface
                    : graphiteTheme.textMuted,
                fontFamily: 'Inter_500Medium',
              }}
            >
              Receipts
            </Text>
          </Pressable>

          <Pressable
            className="items-center justify-center rounded-full px-4 py-2"
            onPress={() => setSegment('documents')}
            style={{
              minWidth: 120,
              backgroundColor:
                segment === 'documents' ? graphiteTheme.text : 'transparent',
            }}
          >
            <Text
              className="text-center"
              numberOfLines={1}
              style={{
                color:
                  segment === 'documents'
                    ? graphiteTheme.surface
                    : graphiteTheme.textMuted,
                fontFamily: 'Inter_500Medium',
              }}
            >
              Documents
            </Text>
          </Pressable>

          <Pressable
            className="items-center justify-center rounded-full px-4 py-2"
            onPress={() => setSegment('record')}
            style={{
              minWidth: 130,
              backgroundColor:
                segment === 'record' ? graphiteTheme.text : 'transparent',
            }}
          >
            <Text
              className="text-center"
              numberOfLines={1}
              style={{
                color:
                  segment === 'record'
                    ? graphiteTheme.surface
                    : graphiteTheme.textMuted,
                fontFamily: 'Inter_500Medium',
              }}
            >
              Home Record
            </Text>
          </Pressable>
        </ScrollView>

        {isEmpty ? (
          <LinearCard className="rounded-lg border p-3">
            <Text
              style={{
                color: graphiteTheme.textMuted,
                fontFamily: 'Inter_400Regular',
              }}
            >
              A blank page, waiting. As you finish quests, your journal fills
              up.
            </Text>
          </LinearCard>
        ) : null}

        {segment === 'activity'
          ? activityGroups.map(([key, rows]) => {
              const label = monthLabel(new Date(`${key}-01T00:00:00`));

              return (
                <View className="gap-2" key={key}>
                  <Text
                    className="text-xs"
                    style={{
                      color: graphiteTheme.textFaded,
                      fontFamily: 'Inter_600SemiBold',
                    }}
                  >
                    {label}
                  </Text>

                  {rows.map((quest) => {
                    const template = quest.template_id
                      ? templatesById.get(quest.template_id)
                      : null;
                    const title =
                      quest.custom_title ??
                      template?.title ??
                      'Completed quest';
                    const xp = getQuestXpFromMetadata(quest, template ?? null);
                    const cost = quest.actual_cost ?? 0;

                    return (
                      <LinearCard
                        className="rounded-lg border p-3"
                        key={quest.id}
                      >
                        <View className="flex-row items-start justify-between">
                          <View className="flex-1 pr-3">
                            <Text
                              style={{
                                color: graphiteTheme.text,
                                fontFamily: 'Inter_500Medium',
                              }}
                            >
                              {title}
                            </Text>
                            <Text
                              className="mt-1 text-xs"
                              style={{ color: graphiteTheme.textFaded }}
                            >
                              {quest.completed_at
                                ? new Date(
                                    quest.completed_at,
                                  ).toLocaleDateString()
                                : '—'}
                            </Text>
                          </View>
                          <View className="items-end">
                            <Text
                              style={{
                                color: graphiteTheme.green,
                                fontFamily: 'Inter_600SemiBold',
                              }}
                            >
                              {`+${xp} XP`}
                            </Text>
                            <Text
                              className="mt-1"
                              style={{ color: graphiteTheme.textMuted }}
                            >
                              {`-${formatCurrency(cost)}`}
                            </Text>
                          </View>
                        </View>
                      </LinearCard>
                    );
                  })}
                </View>
              );
            })
          : segment === 'receipts'
            ? receiptGroups.map(([key, rows]) => {
                const label = monthLabel(new Date(`${key}-01T00:00:00`));

                return (
                  <View className="gap-2" key={key}>
                    <Text
                      className="text-xs"
                      style={{
                        color: graphiteTheme.textFaded,
                        fontFamily: 'Inter_600SemiBold',
                      }}
                    >
                      {label}
                    </Text>

                    {rows.map((receipt) => (
                      <LinearCard
                        className="rounded-lg border p-3"
                        key={receipt.id}
                        onPress={() => setSelectedReceipt(receipt)}
                      >
                        <View className="flex-row items-center justify-between">
                          <View className="flex-1 pr-3">
                            <Text
                              style={{
                                color: graphiteTheme.text,
                                fontFamily: 'Inter_500Medium',
                              }}
                            >
                              {receipt.vendor ?? 'Unknown vendor'}
                            </Text>
                            <View className="mt-1 flex-row items-center gap-2">
                              {receipt.category ? (
                                <View
                                  className="rounded-full px-2 py-1"
                                  style={{
                                    backgroundColor: graphiteTheme.border,
                                  }}
                                >
                                  <Text
                                    className="text-xs"
                                    style={{ color: graphiteTheme.textMuted }}
                                  >
                                    {receipt.category}
                                  </Text>
                                </View>
                              ) : null}
                              <Text
                                className="text-xs"
                                style={{ color: graphiteTheme.textFaded }}
                              >
                                {receipt.purchased_at
                                  ? new Date(
                                      receipt.purchased_at,
                                    ).toLocaleDateString()
                                  : 'No date'}
                              </Text>
                            </View>
                          </View>
                          <Text
                            style={{
                              color: graphiteTheme.text,
                              fontFamily: 'Inter_600SemiBold',
                            }}
                          >
                            {formatCurrency(receipt.amount ?? 0)}
                          </Text>
                        </View>
                      </LinearCard>
                    ))}
                  </View>
                );
              })
            : segment === 'documents'
              ? documentGroups.map(([key, rows]) => {
                  const label = monthLabel(new Date(`${key}-01T00:00:00`));

                  return (
                    <View className="gap-2" key={key}>
                      <Text
                        className="text-xs"
                        style={{
                          color: graphiteTheme.textFaded,
                          fontFamily: 'Inter_600SemiBold',
                        }}
                      >
                        {label}
                      </Text>

                      {rows.map((document) => {
                        const isError = isErrorDocumentStatus(document.status);
                        const statusColor = isError
                          ? graphiteTheme.red
                          : graphiteTheme.textMuted;

                        return (
                          <LinearCard
                            className="rounded-lg border p-3"
                            key={document.id}
                            onPress={() => setSelectedDocument(document)}
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <View className="flex-1 pr-3">
                                <Text
                                  numberOfLines={2}
                                  ellipsizeMode="tail"
                                  style={{
                                    color: graphiteTheme.text,
                                    fontFamily: 'Inter_500Medium',
                                  }}
                                >
                                  {fileNameFromPath(document.file_path)}
                                </Text>

                                <Text
                                  className="mt-1 text-xs"
                                  style={{ color: graphiteTheme.textFaded }}
                                >
                                  {new Date(
                                    document.uploaded_at,
                                  ).toLocaleDateString()}
                                </Text>
                              </View>

                              <View className="items-end gap-2">
                                <View
                                  className="rounded-full px-2 py-1"
                                  style={{
                                    backgroundColor: graphiteTheme.border,
                                  }}
                                >
                                  <Text
                                    className="text-xs"
                                    style={{ color: statusColor }}
                                  >
                                    {document.status}
                                  </Text>
                                </View>

                                <Pressable
                                  className="rounded-full p-2"
                                  onPress={() =>
                                    onPressDeleteDocument(document)
                                  }
                                  style={{
                                    backgroundColor: graphiteTheme.surface,
                                  }}
                                >
                                  <Trash2
                                    color={statusColor}
                                    size={16}
                                    strokeWidth={2}
                                  />
                                </Pressable>
                              </View>
                            </View>
                          </LinearCard>
                        );
                      })}
                    </View>
                  );
                })
              : homeRecord.map((entry) => (
                  <LinearCard className="rounded-lg border p-3" key={entry.id}>
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-1">
                        <Text
                          className="text-xs"
                          style={{
                            color: graphiteTheme.textFaded,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {entry.type.toUpperCase()}
                        </Text>
                        <Text
                          className="mt-1"
                          numberOfLines={2}
                          style={{
                            color: graphiteTheme.text,
                            fontFamily: 'Inter_500Medium',
                          }}
                        >
                          {entry.title}
                        </Text>
                        <Text
                          className="mt-1 text-xs"
                          style={{ color: graphiteTheme.textMuted }}
                        >
                          {entry.subtitle}
                        </Text>
                      </View>

                      <Text
                        className="text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        {entry.date.toLocaleDateString()}
                      </Text>
                    </View>
                  </LinearCard>
                ))}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setSelectedReceipt(null)}
        visible={Boolean(selectedReceipt)}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <View className="px-5 pb-3 pt-5">
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Receipt detail
            </Text>
            <Text className="mt-1" style={{ color: graphiteTheme.textMuted }}>
              {selectedReceipt?.vendor ?? 'Unknown vendor'}
            </Text>
          </View>

          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ gap: 10, paddingBottom: 18 }}
          >
            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Amount</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontSize: 22,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                {formatCurrency(selectedReceipt?.amount ?? 0)}
              </Text>
            </LinearCard>

            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Category</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                {selectedReceipt?.category ?? 'Uncategorized'}
              </Text>
            </LinearCard>

            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Date</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                {selectedReceipt?.purchased_at
                  ? new Date(selectedReceipt.purchased_at).toLocaleDateString()
                  : 'No date'}
              </Text>
            </LinearCard>

            {selectedReceipt?.signedUrl ? (
              <LinearCard className="rounded-lg border p-3">
                <Text
                  className="mb-2"
                  style={{ color: graphiteTheme.textMuted }}
                >
                  Photo
                </Text>
                <Image
                  source={{ uri: selectedReceipt.signedUrl }}
                  style={{
                    width: '100%',
                    height: 300,
                    borderRadius: 8,
                    backgroundColor: graphiteTheme.border,
                  }}
                  resizeMode="cover"
                />
              </LinearCard>
            ) : null}
          </ScrollView>

          <View className="px-5 pb-8 pt-2">
            <Pressable
              className="items-center rounded-lg border p-3"
              onPress={() => setSelectedReceipt(null)}
              style={{
                borderColor: graphiteTheme.borderStrong,
                backgroundColor: graphiteTheme.surface,
              }}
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
        onRequestClose={() => setSelectedDocument(null)}
        visible={Boolean(selectedDocument)}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <View className="px-5 pb-3 pt-5">
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Document detail
            </Text>
            <Text className="mt-1" style={{ color: graphiteTheme.textMuted }}>
              {selectedDocument
                ? fileNameFromPath(selectedDocument.file_path)
                : 'Inspection report'}
            </Text>
          </View>

          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ gap: 10, paddingBottom: 18 }}
          >
            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Status</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                {selectedDocument?.status ?? 'unknown'}
              </Text>
            </LinearCard>

            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Uploaded</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                {selectedDocument
                  ? new Date(selectedDocument.uploaded_at).toLocaleString()
                  : '—'}
              </Text>
            </LinearCard>

            <LinearCard className="rounded-lg border p-3">
              <Text style={{ color: graphiteTheme.textMuted }}>Parsed at</Text>
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                {selectedDocument?.parsed_at
                  ? new Date(selectedDocument.parsed_at).toLocaleString()
                  : 'Not parsed yet'}
              </Text>
            </LinearCard>
          </ScrollView>

          <View className="px-5 pb-8 pt-2" style={{ gap: 10 }}>
            <Pressable
              className="items-center rounded-lg border p-3"
              onPress={() => {
                if (!selectedDocument?.signedUrl) {
                  return;
                }

                void Linking.openURL(selectedDocument.signedUrl).catch(() => {
                  Alert.alert(
                    'Unable to open',
                    'Please try again in a moment.',
                  );
                });
              }}
              style={{
                borderColor: graphiteTheme.borderStrong,
                backgroundColor: graphiteTheme.surface,
              }}
            >
              <Text
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Open PDF
              </Text>
            </Pressable>

            <Pressable
              className="items-center rounded-lg border p-3"
              onPress={() => setSelectedDocument(null)}
              style={{
                borderColor: graphiteTheme.borderStrong,
                backgroundColor: graphiteTheme.surface,
              }}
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
    </View>
  );
}
