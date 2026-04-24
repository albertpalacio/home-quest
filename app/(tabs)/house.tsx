import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import { FileText, Plus, Trash2, UploadCloud, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

let Pdf: React.ComponentType<{
  source: { uri: string; cache: boolean };
  style: object;
}> | null = null;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Pdf = require('react-native-pdf').default;
  } catch {
    Pdf = null;
  }
}

import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { LinearCard } from '@/components/ui/LinearCard';
import {
  createInspectionImportFingerprint,
  deleteInspectionDocument,
  extractInspectionTextWithEdge,
  type InspectionDocumentWithSignedUrl,
  listInspectionDocuments,
  pickInspectionPdf,
  type SaveInspectionCandidatesResult,
  saveInspectionCandidatesToQuests,
  setInspectionDocumentStatus,
  uploadInspectionDocument,
} from '@/lib/api/inspection-documents';
import { createPropertyFromHouse, updateProperty } from '@/lib/api/properties';
import { getQuestTemplates } from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import { useSession } from '@/lib/context/session-context';
import { useProperty } from '@/lib/hooks/useProperty';
import { useQuestTemplates } from '@/lib/hooks/useQuestTemplates';
import type { PropertiesRow, QuestTemplatesRow } from '@/lib/schemas';
import {
  buildInspectionCandidates,
  extractInspectionSections,
  type InspectionCandidate,
  normalizeInspectionLineItems,
  splitInspectionCandidatesByConfidence,
} from '@/lib/utils/inspection-parser';

const tierOptions: Array<{ label: string; value: QuestTemplatesRow['tier'] }> =
  [
    { label: 'Quick Job', value: 'quick_job' },
    { label: 'Weekend Job', value: 'weekend_job' },
    { label: 'Big Job', value: 'big_job' },
    { label: 'Investigate', value: 'investigate' },
    { label: 'Hire a Pro', value: 'hire_pro' },
  ];

function formatStatus(status: InspectionDocumentWithSignedUrl['status']) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function statusTextColor(status: InspectionDocumentWithSignedUrl['status']) {
  if (status === 'failed') {
    return graphiteTheme.red;
  }

  if (status === 'parsed') {
    return graphiteTheme.green;
  }

  if (status === 'parsing') {
    return graphiteTheme.amber;
  }

  return graphiteTheme.textFaded;
}

type HomeSystem = {
  id: string;
  name: string;
  details?: string;
  serviceEveryMonths?: number;
  lastServiceDate?: string;
  modelNumber?: string;
  serialNumber?: string;
  installDate?: string;
  warrantyExpiresAt?: string;
};

type ImportMode = 'fast' | 'full';

type ImportSummary = {
  mode: ImportMode;
  qualityScore: number;
  createdCount: number;
  skippedCount: number;
  skippedDuplicateCount: number;
  skippedIdempotentCount: number;
  needsReviewCount: number;
  usedFallback: boolean;
};

type PendingImportContext = {
  documentId: string;
  documentPath: string;
  importRunId: string;
  sourceFingerprint: string;
  qualityScore: number;
  mode: ImportMode;
};

function parseFeatureMap(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function parseOptionalInt(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function _extractErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (error && typeof error === 'object') {
    // Handle generic error objects
    if ('message' in error) {
      const message = (error as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim().length > 0) {
        return message;
      }
    }
  }

  return fallback;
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

function parseHomeSystems(property: PropertiesRow | null) {
  const features = parseFeatureMap(property?.features);
  const raw = features.home_systems;

  if (!Array.isArray(raw)) {
    return [] as HomeSystem[];
  }

  return raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
    .map((item, index) => ({
      id: typeof item.id === 'string' ? item.id : `sys-${index}`,
      name: typeof item.name === 'string' ? item.name : 'System',
      details: typeof item.details === 'string' ? item.details : undefined,
      serviceEveryMonths:
        typeof item.serviceEveryMonths === 'number'
          ? item.serviceEveryMonths
          : undefined,
      lastServiceDate:
        typeof item.lastServiceDate === 'string'
          ? item.lastServiceDate
          : undefined,
      modelNumber:
        typeof item.modelNumber === 'string' ? item.modelNumber : undefined,
      serialNumber:
        typeof item.serialNumber === 'string' ? item.serialNumber : undefined,
      installDate:
        typeof item.installDate === 'string' ? item.installDate : undefined,
      warrantyExpiresAt:
        typeof item.warrantyExpiresAt === 'string'
          ? item.warrantyExpiresAt
          : undefined,
    }));
}

function systemDotColor(system: HomeSystem) {
  if (!system.lastServiceDate || !system.serviceEveryMonths) {
    return graphiteTheme.borderStrong;
  }

  const due = new Date(system.lastServiceDate);
  due.setMonth(due.getMonth() + system.serviceEveryMonths);

  const now = new Date();
  if (now.getTime() > due.getTime()) {
    return graphiteTheme.red;
  }

  const warning = new Date(due);
  warning.setDate(warning.getDate() - 60);
  if (now.getTime() >= warning.getTime()) {
    return graphiteTheme.amber;
  }

  return graphiteTheme.green;
}

function summarizeImport(params: {
  mode: ImportMode;
  qualityScore: number;
  saveResult: SaveInspectionCandidatesResult;
  needsReviewCount: number;
  usedFallback: boolean;
}): ImportSummary {
  return {
    mode: params.mode,
    qualityScore: params.qualityScore,
    createdCount: params.saveResult.createdCount,
    skippedCount: params.saveResult.skippedCount,
    skippedDuplicateCount: params.saveResult.skippedDuplicateCount,
    skippedIdempotentCount: params.saveResult.skippedIdempotentCount,
    needsReviewCount: params.needsReviewCount,
    usedFallback: params.usedFallback,
  };
}

export default function HouseScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { userId } = useSession();
  const propertyQuery = useProperty();
  const templatesQuery = useQuestTemplates();
  const property = propertyQuery.data?.[0] ?? null;

  const [selectedDocument, setSelectedDocument] =
    useState<InspectionDocumentWithSignedUrl | null>(null);
  const [reviewCandidates, setReviewCandidates] = useState<
    InspectionCandidate[]
  >([]);
  const [pendingImportContext, setPendingImportContext] =
    useState<PendingImportContext | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('fast');
  const [lastImportSummary, setLastImportSummary] =
    useState<ImportSummary | null>(null);
  const [parseMessage, setParseMessage] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [addSystemOpen, setAddSystemOpen] = useState(false);

  const [nickname, setNickname] = useState('');
  const [zip, setZip] = useState('');
  const [yearBuilt, setYearBuilt] = useState('');
  const [squareFeet, setSquareFeet] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [garageSpaces, setGarageSpaces] = useState('');
  const [hasPool, setHasPool] = useState(false);

  const [newSystemName, setNewSystemName] = useState('');
  const [newSystemDetails, setNewSystemDetails] = useState('');
  const [newSystemInterval, setNewSystemInterval] = useState('');
  const [newSystemLastServiceDate, setNewSystemLastServiceDate] = useState('');
  const [newSystemModelNumber, setNewSystemModelNumber] = useState('');
  const [newSystemSerialNumber, setNewSystemSerialNumber] = useState('');
  const [newSystemInstallDate, setNewSystemInstallDate] = useState('');
  const [newSystemWarrantyExpiresAt, setNewSystemWarrantyExpiresAt] =
    useState('');
  const [resolvedPropertyId, setResolvedPropertyId] = useState<string | null>(
    null,
  );

  const systems = useMemo(() => {
    const existing = parseHomeSystems(property);
    if (existing.length > 0) {
      return existing;
    }

    return [
      {
        id: 'roof',
        name: 'Roof',
        details: 'Exterior envelope',
        serviceEveryMonths: 12,
      },
      {
        id: 'ac',
        name: 'AC',
        details: 'Central air system',
        serviceEveryMonths: 6,
      },
      {
        id: 'water-heater',
        name: 'Water Heater',
        details: 'Tank heater',
        serviceEveryMonths: 12,
      },
    ] as HomeSystem[];
  }, [property]);

  useEffect(() => {
    if (!property || !editOpen) {
      return;
    }

    setNickname(property.nickname ?? '');
    setZip(property.zip ?? '');
    setYearBuilt(property.year_built ? String(property.year_built) : '');
    setSquareFeet(property.square_feet ? String(property.square_feet) : '');
    setBedrooms(property.bedrooms ? String(property.bedrooms) : '');
    setBathrooms(property.bathrooms ? String(property.bathrooms) : '');
    setGarageSpaces(
      property.garage_spaces ? String(property.garage_spaces) : '',
    );
    setHasPool(property.has_pool);
  }, [editOpen, property]);

  useEffect(() => {
    if (property?.id) {
      setResolvedPropertyId(property.id);
    }
  }, [property?.id]);

  const propertyId = property?.id ?? resolvedPropertyId;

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
      if (selectedDocument) {
        setSelectedDocument(null);
      }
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

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!propertyId) {
        throw new Error('Property required to upload reports.');
      }

      const file = await pickInspectionPdf();
      if (!file) {
        return null;
      }

      setParseError(null);
      setParseMessage('Reading your report...');

      const buffer = await readFileBuffer(file.uri);

      const uploaded = await uploadInspectionDocument({
        propertyId,
        fileName: file.name,
        fileBuffer: buffer,
      });

      await setInspectionDocumentStatus({
        documentId: uploaded.id,
        status: 'parsing',
      });

      try {
        const sourceFingerprint = createInspectionImportFingerprint(buffer);
        const importRunId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const extractedText = await extractInspectionTextWithEdge(buffer);
        const templates = templatesQuery.data ?? (await getQuestTemplates());
        const parsed = extractInspectionSections(extractedText);
        const quality = normalizeInspectionLineItems(parsed.lineItems);
        const candidates = buildInspectionCandidates({
          lineItems: quality.lineItems,
          templates,
        });

        const { highConfidence, lowConfidence } =
          splitInspectionCandidatesByConfidence(candidates, 70);

        const mode: ImportMode = importMode;
        const provenance = {
          documentId: uploaded.id,
          documentPath: uploaded.file_path,
          importRunId,
          sourceFingerprint,
          qualityScore: quality.qualityScore,
          mode,
        };

        await setInspectionDocumentStatus({
          documentId: uploaded.id,
          status: 'parsed',
          extractedFindings: {
            fullText: extractedText,
            sections: parsed.sections,
            lineItems: quality.lineItems,
            qualityScore: quality.qualityScore,
            fixedCount: quality.fixedCount,
            droppedCount: quality.droppedCount,
            duplicateCount: quality.duplicateCount,
            highConfidenceCount: highConfidence.length,
            lowConfidenceCount: lowConfidence.length,
            importRunId,
            sourceFingerprint,
            mode,
          },
        });

        if (mode === 'fast') {
          const autoSave = await saveInspectionCandidatesToQuests({
            propertyId,
            candidates: highConfidence,
            templatesById: new Map(templates.map((t) => [t.id, t])),
            options: { provenance },
          });

          const summary = summarizeImport({
            mode,
            qualityScore: quality.qualityScore,
            saveResult: autoSave,
            needsReviewCount: lowConfidence.length,
            usedFallback: false,
          });

          setLastImportSummary(summary);

          if (lowConfidence.length > 0) {
            setPendingImportContext(provenance);
            setReviewCandidates(lowConfidence);
          }

          setParseMessage(null);
          await queryClient.invalidateQueries({
            queryKey: ['quests', propertyId],
          });
          await queryClient.invalidateQueries({
            queryKey: ['inspection-documents', propertyId],
          });
        } else {
          setPendingImportContext(provenance);
          setReviewCandidates(candidates);
          setParseMessage(null);
          await queryClient.invalidateQueries({
            queryKey: ['inspection-documents', propertyId],
          });
        }
      } catch (error) {
        const parseErrorMessage =
          error instanceof Error
            ? error.message
            : "We couldn't read this one. You can still browse it as a reference.";

        await setInspectionDocumentStatus({
          documentId: uploaded.id,
          status: 'failed',
          extractedFindings: {
            error: parseErrorMessage,
          },
        });

        setReviewCandidates([]);
        setParseMessage(null);
        setParseError(
          `Report parsing failed. No tasks were created. ${parseErrorMessage}`,
        );
        Alert.alert(
          'Import failed',
          `Report parsing failed. No tasks were created. ${parseErrorMessage}`,
        );
        await queryClient.invalidateQueries({
          queryKey: ['inspection-documents', propertyId],
        });
        return uploaded;
      }

      return uploaded;
    },
    onError: (error: unknown) => {
      setParseMessage(null);
      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong uploading the report.';
      setParseError(message);
      Alert.alert('Upload failed', message);
    },
  });

  const templatesById = useMemo(() => {
    return new Map((templatesQuery.data ?? []).map((item) => [item.id, item]));
  }, [templatesQuery.data]);

  const saveReviewMutation = useMutation({
    mutationFn: async () => {
      if (!propertyId) {
        throw new Error('Property required.');
      }

      const result = await saveInspectionCandidatesToQuests({
        propertyId,
        candidates: reviewCandidates,
        templatesById,
        options: pendingImportContext
          ? { provenance: pendingImportContext }
          : undefined,
      });

      return result;
    },
    onSuccess: async (result) => {
      setReviewCandidates([]);
      setPendingImportContext(null);

      if (lastImportSummary) {
        const merged: ImportSummary = {
          ...lastImportSummary,
          createdCount: lastImportSummary.createdCount + result.createdCount,
          skippedCount: lastImportSummary.skippedCount + result.skippedCount,
          skippedDuplicateCount:
            lastImportSummary.skippedDuplicateCount +
            result.skippedDuplicateCount,
          skippedIdempotentCount:
            lastImportSummary.skippedIdempotentCount +
            result.skippedIdempotentCount,
          needsReviewCount: 0,
        };
        setLastImportSummary(merged);
      }

      await queryClient.invalidateQueries({ queryKey: ['quests', propertyId] });
    },
  });

  const saveHouseMutation = useMutation({
    mutationFn: async () => {
      const features = parseFeatureMap(property?.features);
      const payload = {
        nickname: nickname.trim() || property?.nickname || 'Home',
        zip: zip.trim() || null,
        yearBuilt: parseOptionalInt(yearBuilt),
        squareFeet: parseOptionalInt(squareFeet),
        bedrooms: parseOptionalInt(bedrooms),
        bathrooms: parseOptionalInt(bathrooms),
        garageSpaces: parseOptionalInt(garageSpaces),
        hasPool,
        features,
      };

      if (!propertyId) {
        if (!userId) {
          throw new Error('User session missing. Please restart the app.');
        }

        await createPropertyFromHouse({
          userId,
          ...payload,
        });
        return;
      }

      await updateProperty({
        propertyId,
        ...payload,
      });
    },
    onSuccess: () => {
      setEditOpen(false);
      // Invalidate in the background without waiting
      queryClient
        .invalidateQueries({ queryKey: ['properties'] })
        .catch((err) => {
          console.error('[SaveHouse] Background invalidation error:', err);
        });
    },
    onError: (error: unknown) => {
      console.error('[SaveHouse] Save error:', error);

      // Extract user-friendly error message
      let message = 'Save failed. Please try again.';

      if (error instanceof z.ZodError) {
        // Zod validation error
        if (error.issues.length > 0) {
          const firstIssue = error.issues[0];
          message = `Invalid ${firstIssue.path.join('.')}: ${firstIssue.message}`;
        } else {
          message = 'Some fields are invalid. Please check your input.';
        }
      } else if (error instanceof Error) {
        message = error.message;
      } else if (error && typeof error === 'object' && 'message' in error) {
        const msg = (error as Record<string, unknown>).message;
        if (typeof msg === 'string') {
          message = msg;
        }
      }

      Alert.alert('Could not save', message);
    },
  });

  const addSystemMutation = useMutation({
    mutationFn: async () => {
      if (!propertyId || !property) {
        throw new Error('Property required.');
      }

      const features = parseFeatureMap(property.features);
      const nextSystems = [
        ...systems,
        {
          id: `${Date.now()}`,
          name: newSystemName.trim(),
          details: newSystemDetails.trim() || undefined,
          serviceEveryMonths: newSystemInterval
            ? Number.parseInt(newSystemInterval, 10)
            : undefined,
          lastServiceDate: newSystemLastServiceDate.trim() || undefined,
          modelNumber: newSystemModelNumber.trim() || undefined,
          serialNumber: newSystemSerialNumber.trim() || undefined,
          installDate: newSystemInstallDate.trim() || undefined,
          warrantyExpiresAt: newSystemWarrantyExpiresAt.trim() || undefined,
        },
      ];

      await updateProperty({
        propertyId,
        features: {
          ...features,
          home_systems: nextSystems,
        },
      });
    },
    onSuccess: async () => {
      setAddSystemOpen(false);
      setNewSystemName('');
      setNewSystemDetails('');
      setNewSystemInterval('');
      setNewSystemLastServiceDate('');
      setNewSystemModelNumber('');
      setNewSystemSerialNumber('');
      setNewSystemInstallDate('');
      setNewSystemWarrantyExpiresAt('');
      await queryClient.invalidateQueries({ queryKey: ['properties'] });
    },
  });

  const canSaveHouse =
    !saveHouseMutation.isPending && nickname.trim().length > 0;
  const handleSaveHouse = () => saveHouseMutation.mutate();
  const handleCancelHouse = () => setEditOpen(false);

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, gap: 14 }}
      >
        <Text
          style={{
            color: graphiteTheme.text,
            fontSize: 24,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          House
        </Text>

        <LinearCard className="rounded-lg border p-3">
          <Text
            style={{
              color: graphiteTheme.text,
              fontSize: 24,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            {property?.nickname ?? 'My Home'}
          </Text>
          <Text
            style={{
              color: graphiteTheme.textMuted,
              fontFamily: 'Inter_400Regular',
            }}
          >
            {property?.zip ?? 'ZIP —'}
          </Text>

          <View
            className="my-3"
            style={{
              borderBottomWidth: 1,
              borderBottomColor: graphiteTheme.border,
            }}
          />

          <View className="flex-row flex-wrap">
            {[
              { label: 'Year Built', value: property?.year_built ?? '—' },
              { label: 'Square Feet', value: property?.square_feet ?? '—' },
              { label: 'Bedrooms', value: property?.bedrooms ?? '—' },
              { label: 'Bathrooms', value: property?.bathrooms ?? '—' },
              {
                label: 'Pool',
                value: property?.has_pool ? 'Yes' : 'No',
                accent: property?.has_pool,
              },
              { label: 'Garage', value: property?.garage_spaces ?? '—' },
            ].map((item) => (
              <View className="mb-3 w-1/2 pr-2" key={item.label}>
                <Text
                  className="text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  {item.label}
                </Text>
                <Text
                  style={{
                    color: item.accent
                      ? graphiteTheme.accent
                      : graphiteTheme.text,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {item.value}
                </Text>
              </View>
            ))}
          </View>

          <Pressable className="self-start" onPress={() => setEditOpen(true)}>
            <Text
              style={{
                color: graphiteTheme.accent,
                fontFamily: 'Inter_500Medium',
              }}
            >
              Edit house details
            </Text>
          </Pressable>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <Text
            style={{
              color: graphiteTheme.text,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            Documents
          </Text>

          <Pressable
            className="mt-3 flex-row items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3"
            disabled={uploadMutation.isPending}
            onPress={() => {
              if (!propertyId) {
                Alert.alert(
                  'Property required',
                  'Complete setup in Settings to enable document uploads.',
                );
                return;
              }

              uploadMutation.mutate();
            }}
            style={{
              borderColor: graphiteTheme.borderStrong,
              opacity: uploadMutation.isPending ? 0.45 : 1,
            }}
          >
            <UploadCloud color={graphiteTheme.textMuted} size={16} />
            <Text
              style={{
                color: graphiteTheme.textMuted,
                fontFamily: 'Inter_500Medium',
              }}
            >
              {uploadMutation.isPending
                ? 'Uploading…'
                : 'Upload inspection report'}
            </Text>
          </Pressable>

          <View className="mt-3 flex-row gap-2">
            {(['fast', 'full'] as const).map((mode) => (
              <Pressable
                key={mode}
                onPress={() => setImportMode(mode)}
                className="flex-1 items-center rounded-full border py-2"
                style={{
                  borderColor:
                    importMode === mode
                      ? graphiteTheme.accent
                      : graphiteTheme.border,
                  backgroundColor:
                    importMode === mode
                      ? graphiteTheme.accentBg
                      : graphiteTheme.surface,
                }}
              >
                <Text
                  className="text-xs"
                  style={{
                    color:
                      importMode === mode
                        ? graphiteTheme.accent
                        : graphiteTheme.textMuted,
                    fontFamily: 'Inter_600SemiBold',
                  }}
                >
                  {mode === 'fast' ? '⚡ Fast import' : '📋 Review all'}
                </Text>
              </Pressable>
            ))}
          </View>

          {lastImportSummary ? (
            <View
              className="mt-3 rounded-lg border p-3"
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
                {lastImportSummary.usedFallback
                  ? 'Last import (fallback)'
                  : `Last import (${lastImportSummary.mode} mode)`}
              </Text>
              <Text
                className="mt-1 text-xs"
                style={{ color: graphiteTheme.textMuted }}
              >
                {`Created ${lastImportSummary.createdCount} task${lastImportSummary.createdCount !== 1 ? 's' : ''}`}
                {lastImportSummary.skippedDuplicateCount > 0
                  ? `, skipped ${lastImportSummary.skippedDuplicateCount} duplicate${lastImportSummary.skippedDuplicateCount !== 1 ? 's' : ''}`
                  : ''}
                {lastImportSummary.skippedIdempotentCount > 0
                  ? `, ${lastImportSummary.skippedIdempotentCount} already existed`
                  : ''}
                {lastImportSummary.needsReviewCount > 0
                  ? `, ${lastImportSummary.needsReviewCount} need review`
                  : ''}
                {lastImportSummary.qualityScore < 60
                  ? ' — low quality scan'
                  : lastImportSummary.qualityScore >= 85
                    ? ' — great quality'
                    : ''}
              </Text>
            </View>
          ) : null}

          {!propertyId && !propertyQuery.isPending ? (
            <Text
              className="mt-2 text-xs"
              style={{
                color: graphiteTheme.textMuted,
                fontFamily: 'Inter_400Regular',
              }}
            >
              Complete setup in Settings to enable document uploads.
            </Text>
          ) : null}

          {parseError ? (
            <Text className="mt-3 text-xs" style={{ color: graphiteTheme.red }}>
              {parseError}
            </Text>
          ) : null}

          <View className="mt-4 gap-2">
            {(documentsQuery.data ?? []).map((doc) => (
              <LinearCard
                className="rounded-lg border p-3"
                key={doc.id}
                onPress={() => setSelectedDocument(doc)}
              >
                <View className="flex-row items-center justify-between">
                  <View className="mr-3 flex-1 flex-row items-center gap-2">
                    <FileText color={graphiteTheme.textMuted} size={16} />
                    <Text
                      ellipsizeMode="middle"
                      numberOfLines={2}
                      style={{
                        color: graphiteTheme.text,
                        fontFamily: 'Inter_500Medium',
                        flexShrink: 1,
                      }}
                    >
                      {doc.file_path.split('/').pop()}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Text
                      className="text-xs"
                      numberOfLines={1}
                      style={{
                        color: statusTextColor(doc.status),
                        fontFamily: 'Inter_500Medium',
                        flexShrink: 0,
                      }}
                    >
                      {formatStatus(doc.status)}
                    </Text>
                    <Pressable
                      className="rounded-full p-1"
                      hitSlop={8}
                      onPress={(event) => {
                        event.stopPropagation();
                        onPressDeleteDocument(doc);
                      }}
                    >
                      <Trash2 color={graphiteTheme.red} size={14} />
                    </Pressable>
                  </View>
                </View>
              </LinearCard>
            ))}

            {!documentsQuery.isLoading &&
            (documentsQuery.data ?? []).length === 0 ? (
              <Text
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_400Regular',
                }}
              >
                No inspection reports uploaded yet.
              </Text>
            ) : null}
          </View>
        </LinearCard>

        <LinearCard className="rounded-lg border p-3">
          <View className="flex-row items-center justify-between">
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Systems
            </Text>
            <Pressable
              className="flex-row items-center gap-1"
              onPress={() => setAddSystemOpen(true)}
            >
              <Plus color={graphiteTheme.accent} size={16} />
              <Text
                style={{
                  color: graphiteTheme.accent,
                  fontFamily: 'Inter_500Medium',
                }}
              >
                Add system
              </Text>
            </Pressable>
          </View>

          <View className="mt-3 gap-2">
            {systems.map((system) => (
              <LinearCard className="rounded-lg border p-3" key={system.id}>
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-2">
                    <Text
                      style={{
                        color: graphiteTheme.text,
                        fontFamily: 'Inter_500Medium',
                      }}
                    >
                      {system.name}
                    </Text>
                    <Text
                      className="mt-1 text-xs"
                      style={{ color: graphiteTheme.textMuted }}
                    >
                      {system.details ?? 'No details yet'}
                    </Text>
                    <Text
                      className="mt-1 text-xs"
                      style={{ color: graphiteTheme.textFaded }}
                    >
                      {system.serviceEveryMonths
                        ? `Service every ${system.serviceEveryMonths} months`
                        : 'Service cadence not set'}
                    </Text>
                    {system.modelNumber ? (
                      <Text
                        className="mt-1 text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        {`Model: ${system.modelNumber}`}
                      </Text>
                    ) : null}
                    {system.serialNumber ? (
                      <Text
                        className="mt-1 text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        {`Serial: ${system.serialNumber}`}
                      </Text>
                    ) : null}
                    {system.installDate ? (
                      <Text
                        className="mt-1 text-xs"
                        style={{ color: graphiteTheme.textFaded }}
                      >
                        {`Installed: ${system.installDate}`}
                      </Text>
                    ) : null}
                    {system.warrantyExpiresAt ? (
                      <Text
                        className="mt-1 text-xs"
                        style={{
                          color:
                            new Date(system.warrantyExpiresAt).getTime() <
                            Date.now()
                              ? graphiteTheme.red
                              : graphiteTheme.green,
                        }}
                      >
                        {`Warranty: ${system.warrantyExpiresAt}`}
                      </Text>
                    ) : null}
                  </View>

                  <View
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: systemDotColor(system) }}
                  />
                </View>
              </LinearCard>
            ))}
          </View>
        </LinearCard>
      </ScrollView>

      <Modal transparent visible={Boolean(parseMessage)}>
        <View
          className="flex-1 items-center justify-center"
          style={{ backgroundColor: '#00000033' }}
        >
          <View
            className="w-[82%] rounded-2xl p-5"
            style={{ backgroundColor: graphiteTheme.surface }}
          >
            <ActivityIndicator color={graphiteTheme.accent} />
            <Text
              className="mt-3 text-center"
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_500Medium',
              }}
            >
              {parseMessage}
            </Text>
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
          style={{
            backgroundColor: graphiteTheme.surface,
            paddingTop: insets.top,
          }}
        >
          <View
            className="flex-row items-center justify-between px-4 pb-2 pt-4"
            style={{
              borderBottomWidth: 1,
              borderBottomColor: graphiteTheme.border,
            }}
          >
            <Text
              style={{
                color: graphiteTheme.text,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Inspection report
            </Text>
            <Pressable onPress={() => setSelectedDocument(null)}>
              <X color={graphiteTheme.textMuted} size={20} />
            </Pressable>
          </View>

          {selectedDocument ? (
            Pdf ? (
              <Pdf
                source={{ uri: selectedDocument.signedUrl, cache: true }}
                style={{ flex: 1 }}
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Text style={{ color: graphiteTheme.textMuted }}>
                  PDF viewer requires a dev build.
                </Text>
              </View>
            )
          ) : null}
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => {
          setReviewCandidates([]);
        }}
        visible={reviewCandidates.length > 0}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <View className="px-5 pb-3 pt-4">
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              {`We found ${reviewCandidates.length} potential jobs. Tap to accept or skip each.`}
            </Text>

            <View className="mt-3 flex-row gap-2">
              <Pressable
                className="rounded-full border px-3 py-2"
                onPress={() =>
                  setReviewCandidates((prev) =>
                    prev.map((item) => ({ ...item, accepted: true })),
                  )
                }
                style={{ borderColor: graphiteTheme.borderStrong }}
              >
                <Text
                  style={{
                    color: graphiteTheme.textMuted,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  Accept all
                </Text>
              </Pressable>
              <Pressable
                className="rounded-full border px-3 py-2"
                onPress={() =>
                  setReviewCandidates((prev) =>
                    prev.map((item) => ({ ...item, accepted: false })),
                  )
                }
                style={{ borderColor: graphiteTheme.borderStrong }}
              >
                <Text
                  style={{
                    color: graphiteTheme.textMuted,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  Skip all
                </Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ gap: 10, paddingBottom: 18 }}
          >
            {reviewCandidates.map((candidate) => (
              <View
                className="rounded-xl border p-3"
                key={candidate.id}
                style={{
                  borderColor: graphiteTheme.border,
                  backgroundColor: graphiteTheme.surface,
                }}
              >
                <Pressable
                  className="self-start rounded-full border px-2 py-1"
                  onPress={() =>
                    setReviewCandidates((prev) =>
                      prev.map((item) =>
                        item.id === candidate.id
                          ? { ...item, accepted: !item.accepted }
                          : item,
                      ),
                    )
                  }
                  style={{
                    borderColor: candidate.accepted
                      ? graphiteTheme.accent
                      : graphiteTheme.borderStrong,
                    backgroundColor: candidate.accepted
                      ? graphiteTheme.accentBg
                      : graphiteTheme.surface,
                  }}
                >
                  <Text
                    className="text-xs"
                    style={{
                      color: candidate.accepted
                        ? graphiteTheme.accent
                        : graphiteTheme.textMuted,
                      fontFamily: 'Inter_500Medium',
                    }}
                  >
                    {candidate.accepted ? 'Accepted' : 'Skipped'}
                  </Text>
                </Pressable>

                <TextInput
                  className="mt-2 rounded-lg border px-3 py-2"
                  onChangeText={(value) =>
                    setReviewCandidates((prev) =>
                      prev.map((item) =>
                        item.id === candidate.id
                          ? { ...item, title: value }
                          : item,
                      ),
                    )
                  }
                  style={{
                    borderColor: graphiteTheme.border,
                    color: graphiteTheme.text,
                  }}
                  value={candidate.title}
                />

                <ScrollView
                  className="mt-2"
                  contentContainerStyle={{ gap: 6, paddingRight: 12 }}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                >
                  {tierOptions.map((tier) => (
                    <Pressable
                      className="rounded-full border px-2 py-1"
                      key={tier.value}
                      onPress={() =>
                        setReviewCandidates((prev) =>
                          prev.map((item) =>
                            item.id === candidate.id
                              ? {
                                  ...item,
                                  tier: tier.value,
                                  isCustom:
                                    item.templateId !== null &&
                                    item.tier !== tier.value
                                      ? true
                                      : item.isCustom,
                                }
                              : item,
                          ),
                        )
                      }
                      style={{
                        borderColor:
                          candidate.tier === tier.value
                            ? graphiteTheme.accent
                            : graphiteTheme.border,
                        backgroundColor:
                          candidate.tier === tier.value
                            ? graphiteTheme.accentBg
                            : graphiteTheme.surface,
                      }}
                    >
                      <Text
                        className="text-xs"
                        style={{
                          color:
                            candidate.tier === tier.value
                              ? graphiteTheme.accent
                              : graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        {tier.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text
                  className="mt-2 text-xs"
                  style={{ color: graphiteTheme.textFaded }}
                >
                  {candidate.sourceLine}
                </Text>
              </View>
            ))}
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
              disabled={saveReviewMutation.isPending}
              size="lg"
              fullWidth
              onPress={() => saveReviewMutation.mutate()}
            >
              {saveReviewMutation.isPending
                ? 'Saving...'
                : 'Save accepted quests'}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={() => {
                setReviewCandidates([]);
              }}
            >
              Cancel
            </Button>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setEditOpen(false)}
        visible={editOpen}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 20, gap: 10 }}
          >
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Edit house details
            </Text>

            {[
              { label: 'Nickname', value: nickname, setValue: setNickname },
              { label: 'ZIP', value: zip, setValue: setZip },
              { label: 'Year built', value: yearBuilt, setValue: setYearBuilt },
              {
                label: 'Square feet',
                value: squareFeet,
                setValue: setSquareFeet,
              },
              { label: 'Bedrooms', value: bedrooms, setValue: setBedrooms },
              { label: 'Bathrooms', value: bathrooms, setValue: setBathrooms },
              {
                label: 'Garage spaces',
                value: garageSpaces,
                setValue: setGarageSpaces,
              },
            ].map((field) => (
              <View key={field.label}>
                <Text
                  className="mb-1"
                  style={{ color: graphiteTheme.textMuted }}
                >
                  {field.label}
                </Text>
                <TextInput
                  className="rounded-lg border px-3 py-2"
                  onChangeText={field.setValue}
                  style={{
                    borderColor: graphiteTheme.border,
                    color: graphiteTheme.text,
                    backgroundColor: graphiteTheme.surface,
                  }}
                  value={field.value}
                />
              </View>
            ))}

            <View className="mt-2 flex-row items-center justify-between">
              <Text style={{ color: graphiteTheme.textMuted }}>Pool</Text>
              <Switch
                onValueChange={setHasPool}
                value={hasPool}
                trackColor={{
                  false: graphiteTheme.borderStrong,
                  true: graphiteTheme.accent,
                }}
              />
            </View>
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
              variant="primary"
              size="lg"
              fullWidth
              disabled={!canSaveHouse}
              onPress={handleSaveHouse}
            >
              {saveHouseMutation.isPending ? 'Saving...' : 'Save changes'}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={handleCancelHouse}
            >
              Cancel
            </Button>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setAddSystemOpen(false)}
        visible={addSystemOpen}
      >
        <View
          className="flex-1"
          style={{ backgroundColor: graphiteTheme.bg, paddingTop: insets.top }}
        >
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 20, gap: 10 }}
          >
            <Text
              style={{
                color: graphiteTheme.text,
                fontSize: 20,
                fontFamily: 'Inter_600SemiBold',
              }}
            >
              Add system
            </Text>

            {[
              {
                label: 'Name',
                value: newSystemName,
                setValue: setNewSystemName,
                placeholder: 'Roof',
              },
              {
                label: 'Details',
                value: newSystemDetails,
                setValue: setNewSystemDetails,
                placeholder: 'Asphalt shingles',
              },
              {
                label: 'Service interval (months)',
                value: newSystemInterval,
                setValue: setNewSystemInterval,
                placeholder: '12',
              },
              {
                label: 'Last service date',
                value: newSystemLastServiceDate,
                setValue: setNewSystemLastServiceDate,
                placeholder: '2026-01-15',
              },
              {
                label: 'Model number',
                value: newSystemModelNumber,
                setValue: setNewSystemModelNumber,
                placeholder: 'GSX16',
              },
              {
                label: 'Serial number',
                value: newSystemSerialNumber,
                setValue: setNewSystemSerialNumber,
                placeholder: 'SN-12345',
              },
              {
                label: 'Install date',
                value: newSystemInstallDate,
                setValue: setNewSystemInstallDate,
                placeholder: '2023-06-10',
              },
              {
                label: 'Warranty expires',
                value: newSystemWarrantyExpiresAt,
                setValue: setNewSystemWarrantyExpiresAt,
                placeholder: '2030-06-10',
              },
            ].map((field) => (
              <View key={field.label}>
                <Text
                  className="mb-1"
                  style={{ color: graphiteTheme.textMuted }}
                >
                  {field.label}
                </Text>
                <TextInput
                  className="rounded-lg border px-3 py-2"
                  onChangeText={field.setValue}
                  placeholder={field.placeholder}
                  placeholderTextColor={graphiteTheme.textFaded}
                  style={{
                    borderColor: graphiteTheme.border,
                    color: graphiteTheme.text,
                    backgroundColor: graphiteTheme.surface,
                  }}
                  value={field.value}
                />
              </View>
            ))}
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
                addSystemMutation.isPending || newSystemName.trim().length === 0
              }
              size="lg"
              fullWidth
              onPress={() => addSystemMutation.mutate()}
            >
              {addSystemMutation.isPending ? 'Adding...' : 'Add system'}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onPress={() => setAddSystemOpen(false)}
            >
              Cancel
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}
