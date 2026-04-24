import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useMutation } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { z } from 'zod';

import { Button } from '@/components/ui/Button';
import {
  createInspectionImportFingerprint,
  extractInspectionTextWithEdge,
  pickInspectionPdf,
  saveInspectionCandidatesToQuests,
  setInspectionDocumentStatus,
  uploadInspectionDocument,
} from '@/lib/api/inspection-documents';
import { createCustomQuest, getQuestTemplates } from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import {
  addQuestSchema,
  type QuestCategory,
  type QuestTemplatesRow,
} from '@/lib/schemas';
import {
  buildInspectionCandidates,
  extractInspectionSections,
  normalizeInspectionLineItems,
} from '@/lib/utils/inspection-parser';

type AddQuestFormInput = z.input<typeof addQuestSchema>;
type AddQuestFormOutput = z.output<typeof addQuestSchema>;

type AddQuestSheetProps = {
  visible: boolean;
  onClose: () => void;
  propertyId: string | null;
  onCreated: (questId: string) => void;
  quickCapture?: boolean;
};

const categoryOptions: Array<{ label: string; value: QuestCategory }> = [
  { label: 'Plumbing', value: 'plumbing' },
  { label: 'Electrical', value: 'electrical' },
  { label: 'HVAC', value: 'hvac' },
  { label: 'Pool', value: 'pool' },
  { label: 'Yard', value: 'yard' },
  { label: 'Interior', value: 'interior' },
  { label: 'Bathroom', value: 'bathroom' },
  { label: 'Garage', value: 'garage' },
  { label: 'Roof', value: 'roof' },
  { label: 'Exterior', value: 'exterior' },
  { label: 'Safety', value: 'safety' },
];

const tierOptions: Array<{ label: string; value: QuestTemplatesRow['tier'] }> =
  [
    { label: 'Quick Job', value: 'quick_job' },
    { label: 'Weekend Job', value: 'weekend_job' },
    { label: 'Big Job', value: 'big_job' },
    { label: 'Investigate', value: 'investigate' },
    { label: 'Hire a Pro', value: 'hire_pro' },
  ];

function formatDateDisplay(value: string | null) {
  if (!value) {
    return 'Someday';
  }

  return new Date(value).toLocaleDateString();
}

function base64ToArrayBuffer(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes.buffer;
}

async function readFileBuffer(uri: string) {
  try {
    const response = await fetch(uri);
    return await response.arrayBuffer();
  } catch {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    return base64ToArrayBuffer(base64);
  }
}

export function AddQuestSheet({
  onClose,
  onCreated,
  propertyId,
  quickCapture = false,
  visible,
}: AddQuestSheetProps) {
  const insets = useSafeAreaInsets();
  const [showDetails, setShowDetails] = useState(!quickCapture);
  const [pickerDate, setPickerDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const form = useForm<AddQuestFormInput, unknown, AddQuestFormOutput>({
    resolver: zodResolver(addQuestSchema),
    defaultValues: {
      title: '',
      notes: '',
      category: 'interior',
      tier: 'quick_job',
      dueDate: null,
      estimatedTime: '',
    },
  });

  useEffect(() => {
    if (!visible) {
      form.reset();
      setShowDetails(!quickCapture);
      setShowDatePicker(false);
      setImportError(null);
    }
  }, [form, quickCapture, visible]);

  const createMutation = useMutation({
    mutationFn: async (values: AddQuestFormOutput) => {
      if (!propertyId) {
        throw new Error('Property is required before adding quests.');
      }

      return createCustomQuest({
        propertyId,
        title: values.title.trim(),
        notes: values.notes?.trim() || undefined,
        category: values.category,
        tier: values.tier,
        dueDate: values.dueDate,
        estimatedTime: values.estimatedTime?.trim() || undefined,
      });
    },
    onSuccess: (created) => {
      onCreated(created.id);
      onClose();
    },
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      if (!propertyId) {
        throw new Error('Property is required before importing reports.');
      }

      setImportError(null);
      const file = await pickInspectionPdf();
      if (!file) {
        return null;
      }

      const fileBuffer = await readFileBuffer(file.uri);

      const uploaded = await uploadInspectionDocument({
        propertyId,
        fileName: file.name,
        fileBuffer,
      });

      await setInspectionDocumentStatus({
        documentId: uploaded.id,
        status: 'parsing',
      });

      try {
        const sourceFingerprint = createInspectionImportFingerprint(fileBuffer);
        const importRunId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const extractedText = await extractInspectionTextWithEdge(fileBuffer);
        const templates = await getQuestTemplates();
        const templatesById = new Map(templates.map((item) => [item.id, item]));

        const parsed = extractInspectionSections(extractedText);
        const quality = normalizeInspectionLineItems(parsed.lineItems);
        const candidates = buildInspectionCandidates({
          lineItems: quality.lineItems,
          templates,
        });

        const provenance = {
          documentId: uploaded.id,
          documentPath: uploaded.file_path,
          importRunId,
          sourceFingerprint,
          qualityScore: quality.qualityScore,
          mode: 'fast' as const,
        };

        await setInspectionDocumentStatus({
          documentId: uploaded.id,
          status: 'parsed',
          extractedFindings: {
            lineItems: quality.lineItems,
            sections: parsed.sections,
            qualityScore: quality.qualityScore,
            importRunId,
            sourceFingerprint,
          },
        });

        const saveResult = await saveInspectionCandidatesToQuests({
          propertyId,
          candidates,
          templatesById,
          options: { provenance },
        });

        if (saveResult.createdCount === 0 && saveResult.skippedCount === 0) {
          throw new Error('No actionable tasks found in this report.');
        }

        return {
          createdCount: saveResult.createdCount,
          firstQuestId: saveResult.firstQuestId,
        };
      } catch (error) {
        const parseErrorMessage =
          error instanceof Error
            ? error.message
            : 'Unable to parse this report.';
        await setInspectionDocumentStatus({
          documentId: uploaded.id,
          status: 'failed',
          extractedFindings: {
            error: parseErrorMessage,
          },
        });

        throw new Error(
          `Report parsing failed. No tasks were created. ${parseErrorMessage}`,
        );
      }
    },
    onSuccess: async (result) => {
      if (!result) {
        return;
      }

      if (result.firstQuestId) {
        onCreated(result.firstQuestId);
        onClose();
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error
          ? error.message
          : "Couldn't parse this report yet. Try a clearer PDF or add tasks manually.";
      setImportError(message);
      Alert.alert('Upload failed', message);
    },
  });

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <Pressable
        className="flex-1 justify-end"
        onPress={onClose}
        style={{ backgroundColor: '#00000033' }}
      >
        <Pressable
          className="rounded-t-3xl"
          onPress={() => {}}
          style={{
            backgroundColor: graphiteTheme.surface,
            maxHeight: '92%',
            marginTop: insets.top,
          }}
        >
          <View className="items-center pb-3 pt-2">
            <View
              className="h-1.5 w-12 rounded-full"
              style={{ backgroundColor: graphiteTheme.borderStrong }}
            />
          </View>

          <View className="flex-row items-center justify-between px-5 pb-2">
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Add a quest
            </Text>
            <Pressable onPress={onClose}>
              <X color={graphiteTheme.textMuted} size={20} />
            </Pressable>
          </View>

          <View className="px-5 pb-1">
            <Button
              disabled={importMutation.isPending || !propertyId}
              fullWidth
              onPress={() => importMutation.mutate()}
              size="sm"
              variant="secondary"
            >
              {importMutation.isPending
                ? 'Reading report...'
                : 'Upload report to auto-create tasks'}
            </Button>
          </View>

          <ScrollView
            className="px-5"
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            <Controller
              control={form.control}
              name="title"
              render={({ field: { onChange, value }, fieldState }) => (
                <>
                  <TextInput
                    autoFocus={visible}
                    className="rounded-2xl border px-4 py-4"
                    onChangeText={onChange}
                    placeholder="What needs doing?"
                    placeholderTextColor={graphiteTheme.textFaded}
                    style={{
                      borderColor: fieldState.error
                        ? graphiteTheme.red
                        : graphiteTheme.border,
                      color: graphiteTheme.text,
                      backgroundColor: graphiteTheme.bg,
                      fontSize: 18,
                      fontFamily: 'Inter_500Medium',
                    }}
                    value={value}
                  />
                  {fieldState.error ? (
                    <Text
                      className="mt-1 text-xs"
                      style={{ color: graphiteTheme.red }}
                    >
                      {fieldState.error.message}
                    </Text>
                  ) : null}
                </>
              )}
            />

            {quickCapture ? (
              <Pressable
                className="mt-3 self-start"
                onPress={() => setShowDetails((prev) => !prev)}
              >
                <Text
                  style={{
                    color: graphiteTheme.accent,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {showDetails ? 'Hide details' : 'Add details'}
                </Text>
              </Pressable>
            ) : null}

            {showDetails ? (
              <View className="mt-4 gap-4">
                <Controller
                  control={form.control}
                  name="notes"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      className="min-h-24 rounded-2xl border px-4 py-3"
                      multiline
                      onChangeText={onChange}
                      placeholder="Notes (optional)"
                      placeholderTextColor={graphiteTheme.textFaded}
                      style={{
                        borderColor: graphiteTheme.border,
                        color: graphiteTheme.text,
                        backgroundColor: graphiteTheme.bg,
                        textAlignVertical: 'top',
                        fontFamily: 'Inter_400Regular',
                      }}
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name="category"
                  render={({ field: { onChange, value } }) => (
                    <View>
                      <Text
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        Category
                      </Text>
                      <ScrollView
                        className="mt-2"
                        contentContainerStyle={{ gap: 8, paddingRight: 20 }}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                      >
                        {categoryOptions.map((option) => {
                          const active = value === option.value;

                          return (
                            <Pressable
                              className="rounded-full border px-3 py-2"
                              key={option.value}
                              onPress={() => onChange(option.value)}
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
                                className="text-xs"
                                style={{
                                  color: active
                                    ? graphiteTheme.surface
                                    : graphiteTheme.textMuted,
                                  fontFamily: active
                                    ? 'Inter_600SemiBold'
                                    : 'Inter_500Medium',
                                }}
                              >
                                {option.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                />

                <Controller
                  control={form.control}
                  name="tier"
                  render={({ field: { onChange, value } }) => (
                    <View>
                      <Text
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        Tier
                      </Text>
                      <View className="mt-2 flex-row flex-wrap gap-2">
                        {tierOptions.map((option) => {
                          const active = value === option.value;

                          return (
                            <Pressable
                              className="rounded-full border px-3 py-2"
                              key={option.value}
                              onPress={() => onChange(option.value)}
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
                                className="text-xs"
                                style={{
                                  color: active
                                    ? graphiteTheme.surface
                                    : graphiteTheme.textMuted,
                                  fontFamily: active
                                    ? 'Inter_600SemiBold'
                                    : 'Inter_500Medium',
                                }}
                              >
                                {option.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                />

                <Controller
                  control={form.control}
                  name="dueDate"
                  render={({ field: { onChange, value } }) => (
                    <View>
                      <Text
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        Due date
                      </Text>
                      <View className="mt-2 flex-row items-center gap-2">
                        <Pressable
                          className="rounded-xl border px-3 py-2"
                          onPress={() => setShowDatePicker(true)}
                          style={{ borderColor: graphiteTheme.border }}
                        >
                          <Text
                            style={{
                              color: graphiteTheme.text,
                              fontFamily: 'Inter_500Medium',
                            }}
                          >
                            {formatDateDisplay(value ?? null)}
                          </Text>
                        </Pressable>
                        {value ? (
                          <Pressable onPress={() => onChange(null)}>
                            <Text style={{ color: graphiteTheme.textMuted }}>
                              Clear
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>

                      {showDatePicker ? (
                        <DateTimePicker
                          mode="date"
                          onChange={(_event, selected) => {
                            if (Platform.OS !== 'ios') {
                              setShowDatePicker(false);
                            }

                            if (selected) {
                              setPickerDate(selected);
                              onChange(selected.toISOString().slice(0, 10));
                            }
                          }}
                          value={value ? new Date(value) : pickerDate}
                        />
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={form.control}
                  name="estimatedTime"
                  render={({ field: { onChange, value } }) => (
                    <View>
                      <Text
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        Estimated time
                      </Text>
                      <TextInput
                        className="mt-2 rounded-xl border px-3 py-2"
                        onChangeText={onChange}
                        placeholder="e.g. 30 min"
                        placeholderTextColor={graphiteTheme.textFaded}
                        style={{
                          borderColor: graphiteTheme.border,
                          color: graphiteTheme.text,
                          fontFamily: 'Inter_400Regular',
                        }}
                        value={value}
                      />
                    </View>
                  )}
                />
              </View>
            ) : null}

            {createMutation.error || importError ? (
              <Text
                className="mt-3 text-xs"
                style={{ color: graphiteTheme.red }}
              >
                {importError ?? 'Unable to save quest. Please try again.'}
              </Text>
            ) : null}
          </ScrollView>

          <View
            style={{
              padding: 20,
              paddingBottom: 32,
              borderTopWidth: 1,
              borderTopColor: '#E8E8EA',
              backgroundColor: '#F7F7F8',
              gap: 12,
            }}
          >
            <Button
              disabled={
                createMutation.isPending ||
                importMutation.isPending ||
                !propertyId
              }
              size="lg"
              fullWidth
              onPress={form.handleSubmit((values) =>
                createMutation.mutate(values),
              )}
            >
              {createMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
            <Button variant="secondary" size="lg" fullWidth onPress={onClose}>
              Cancel
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
