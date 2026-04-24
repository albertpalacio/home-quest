import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  ChevronsLeftRight,
  Circle,
  DollarSign,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';
import { getQuestPhotosForQuest, uploadQuestPhoto } from '@/lib/api/photos';
import {
  deleteQuest,
  getQuestTemplateMaterials,
  getQuestTemplateSteps,
  updateQuestActualCost,
} from '@/lib/api/quests';
import { graphiteTheme } from '@/lib/constants/theme';
import type {
  QuestPhotoPhase,
  QuestTemplatesRow,
  UserQuestsRow,
} from '@/lib/schemas';

type QuestDetailSheetProps = {
  visible: boolean;
  quest: UserQuestsRow | null;
  template: QuestTemplatesRow | null;
  onClose: () => void;
  onMarkDone: () => void;
  markDoneDisabled?: boolean;
};

function formatTierLabel(tier: QuestTemplatesRow['tier']) {
  return tier
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function StatsCell({ label, value }: { label: string; value: string }) {
  return (
    <View
      className="flex-1 rounded-xl border p-3"
      style={{
        backgroundColor: graphiteTheme.bg,
        borderColor: graphiteTheme.border,
      }}
    >
      <Text
        className="text-xs"
        style={{
          color: graphiteTheme.textFaded,
          fontFamily: 'Inter_500Medium',
        }}
      >
        {label}
      </Text>
      <Text
        className="mt-1 text-base"
        style={{ color: graphiteTheme.text, fontFamily: 'Inter_600SemiBold' }}
      >
        {value}
      </Text>
    </View>
  );
}

type PhotoWithUrl = Awaited<ReturnType<typeof getQuestPhotosForQuest>>[number];

function formatTakenAt(value: string) {
  return new Date(value).toLocaleString();
}

function EmptyPhotoSlot({
  label,
  prompt,
  onPress,
}: {
  label: string;
  prompt: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="aspect-[3/4] flex-1 items-center justify-center rounded-xl border border-dashed px-3"
      onPress={onPress}
      style={{ borderColor: graphiteTheme.borderStrong }}
    >
      <Camera color={graphiteTheme.textMuted} size={18} />
      <Text
        className="mt-2 text-xs"
        style={{
          color: graphiteTheme.textMuted,
          fontFamily: 'Inter_500Medium',
        }}
      >
        {label}
      </Text>
      <Text
        className="mt-1 text-center text-xs"
        style={{
          color: graphiteTheme.textFaded,
          fontFamily: 'Inter_400Regular',
          fontStyle: 'italic',
        }}
      >
        {prompt}
      </Text>
    </Pressable>
  );
}

function ComparisonSlider({
  before,
  after,
}: {
  before: PhotoWithUrl;
  after: PhotoWithUrl;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [sliderX, setSliderX] = useState(0);
  const sliderRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          sliderRef.current = sliderX;
        },
        onPanResponderMove: (_, gesture) => {
          if (containerWidth <= 0) {
            return;
          }

          const next = Math.min(
            Math.max(0, sliderRef.current + gesture.dx),
            containerWidth,
          );
          setSliderX(next);
        },
      }),
    [containerWidth, sliderX],
  );

  return (
    <View>
      <View
        className="relative w-full overflow-hidden rounded-xl"
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          setContainerWidth(width);

          if (sliderX === 0) {
            setSliderX(width / 2);
            sliderRef.current = width / 2;
          }
        }}
        style={{ aspectRatio: 4 / 3, backgroundColor: graphiteTheme.border }}
      >
        <Image
          className="h-full w-full"
          resizeMode="cover"
          source={{ uri: after.signedUrl }}
        />

        <View
          className="absolute left-0 top-0 h-full overflow-hidden"
          style={{ width: Math.max(0, sliderX) }}
        >
          <Image
            className="h-full"
            resizeMode="cover"
            source={{ uri: before.signedUrl }}
            style={{ width: containerWidth || '100%' }}
          />
        </View>

        <View
          className="absolute left-0 top-0"
          style={{ width: containerWidth, height: '100%' }}
          {...panResponder.panHandlers}
        >
          <View
            className="absolute top-0 h-full"
            style={{
              left: sliderX - 1,
              width: 2,
              backgroundColor: graphiteTheme.surface,
            }}
          />

          <View
            className="absolute items-center justify-center rounded-full"
            style={{
              left: sliderX - 16,
              top: '50%',
              marginTop: -16,
              width: 32,
              height: 32,
              backgroundColor: graphiteTheme.surface,
            }}
          >
            <ChevronsLeftRight color={graphiteTheme.textMuted} size={14} />
          </View>
        </View>

        <View
          className="absolute left-3 top-3 rounded-full px-2 py-1"
          style={{ backgroundColor: '#111827CC' }}
        >
          <Text
            style={{
              color: graphiteTheme.surface,
              fontSize: 10,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            BEFORE
          </Text>
        </View>

        <View
          className="absolute right-3 top-3 rounded-full px-2 py-1"
          style={{ backgroundColor: '#1E8754CC' }}
        >
          <Text
            style={{
              color: graphiteTheme.surface,
              fontSize: 10,
              fontFamily: 'Inter_600SemiBold',
            }}
          >
            AFTER
          </Text>
        </View>
      </View>

      <View className="mt-2 flex-row justify-between">
        <Text
          className="text-xs"
          style={{
            color: graphiteTheme.textFaded,
            fontFamily: 'Inter_400Regular',
          }}
        >
          {formatTakenAt(before.taken_at)}
        </Text>
        <Text
          className="text-xs"
          style={{
            color: graphiteTheme.textFaded,
            fontFamily: 'Inter_400Regular',
          }}
        >
          {formatTakenAt(after.taken_at)}
        </Text>
      </View>

      <Text
        className="mt-2 text-center text-xs"
        style={{
          color: graphiteTheme.textFaded,
          fontFamily: 'Inter_400Regular',
          fontStyle: 'italic',
        }}
      >
        Drag the handle to compare.
      </Text>
    </View>
  );
}

async function pickImageFromSource(
  source: 'camera' | 'library',
): Promise<ImagePicker.ImagePickerAsset | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera permission needed',
        'Enable camera access to take photos.',
      );
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    return result.canceled ? null : (result.assets[0] ?? null);
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      'Library permission needed',
      'Enable media library access to choose photos.',
    );
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: false,
  });

  return result.canceled ? null : (result.assets[0] ?? null);
}

function promptChoice<T extends string>(params: {
  title: string;
  options: Array<{ label: string; value: T }>;
}): Promise<T | null> {
  return new Promise((resolve) => {
    Alert.alert(
      params.title,
      undefined,
      [
        ...params.options.map((option) => ({
          text: option.label,
          onPress: () => resolve(option.value),
        })),
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => resolve(null),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}

export function QuestDetailSheet({
  markDoneDisabled,
  onClose,
  onMarkDone,
  quest,
  template,
  visible,
}: QuestDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const questId = quest?.id ?? '';
  const propertyId = quest?.property_id ?? '';

  // Cost tracker state
  const [costInput, setCostInput] = useState('');
  const [costSaved, setCostSaved] = useState(false);

  // Step checklist state (persisted per quest)
  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(new Set());

  // Mark-done animation
  const markDoneScale = useRef(new Animated.Value(1)).current;

  const handleMarkDone = useCallback(() => {
    Animated.sequence([
      Animated.spring(markDoneScale, {
        toValue: 0.93,
        useNativeDriver: true,
        speed: 40,
        bounciness: 0,
      }),
      Animated.spring(markDoneScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 20,
        bounciness: 12,
      }),
    ]).start(() => onMarkDone());
  }, [markDoneScale, onMarkDone]);

  // Initialize cost input from quest.actual_cost
  useEffect(() => {
    if (quest?.actual_cost != null) {
      setCostInput(String(quest.actual_cost));
    } else {
      setCostInput('');
    }
    setCostSaved(false);
  }, [quest?.actual_cost]);

  // Load checked steps from AsyncStorage
  const stepsStorageKey = questId ? `checked_steps_${questId}` : null;
  useEffect(() => {
    if (!stepsStorageKey) return;
    AsyncStorage.getItem(stepsStorageKey)
      .then((val) => {
        if (val) setCheckedSteps(new Set(JSON.parse(val) as string[]));
        else setCheckedSteps(new Set());
      })
      .catch(() => setCheckedSteps(new Set()));
  }, [stepsStorageKey]);

  const toggleStep = useCallback(
    (stepId: string) => {
      if (!stepsStorageKey) return;
      setCheckedSteps((prev) => {
        const next = new Set(prev);
        if (next.has(stepId)) next.delete(stepId);
        else next.add(stepId);
        AsyncStorage.setItem(stepsStorageKey, JSON.stringify([...next])).catch(
          () => {},
        );
        return next;
      });
    },
    [stepsStorageKey],
  );

  const materialsQuery = useQuery({
    queryKey: ['quest-materials', template?.id],
    queryFn: () => getQuestTemplateMaterials(template?.id ?? ''),
    enabled: visible && Boolean(template?.id),
  });

  const stepsQuery = useQuery({
    queryKey: ['quest-steps', template?.id],
    queryFn: () => getQuestTemplateSteps(template?.id ?? ''),
    enabled: visible && Boolean(template?.id),
  });

  const queryClient = useQueryClient();

  const photosQuery = useQuery({
    queryKey: ['quest-photos', questId],
    queryFn: () => getQuestPhotosForQuest(questId),
    enabled: visible && Boolean(questId),
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async (params: {
      phase: QuestPhotoPhase;
      asset: ImagePicker.ImagePickerAsset;
    }) => {
      if (!questId || !propertyId) {
        throw new Error('Quest context is unavailable for photo upload.');
      }

      return uploadQuestPhoto({
        propertyId,
        userQuestId: questId,
        localUri: params.asset.uri,
        phase: params.phase,
        width: params.asset.width,
        height: params.asset.height,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['quest-photos', questId],
      });
    },
  });

  const updateCostMutation = useMutation({
    mutationFn: (actualCost: number | null) =>
      updateQuestActualCost({ questId, actualCost }),
    onSuccess: () => {
      setCostSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['user_quests'] });
    },
  });

  const deleteQuestMutation = useMutation({
    mutationFn: () => deleteQuest({ questId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['quests'] });
      onClose();
    },
  });

  if (!quest) {
    return null;
  }

  const title = quest.custom_title ?? template?.title ?? 'Quest details';
  const description =
    quest.custom_description ??
    template?.description ??
    'No additional context available for this task.';

  const photos = photosQuery.data ?? [];
  const beforePhoto = photos.find((item) => item.phase === 'before') ?? null;
  const afterPhoto = photos.find((item) => item.phase === 'after') ?? null;
  const duringPhotos = photos.filter((item) => item.phase === 'during');
  const receiptPhotos = photos.filter((item) => item.phase === 'receipt');

  const handleAddPhoto = async (forcedPhase?: QuestPhotoPhase) => {
    const phase =
      forcedPhase ??
      (await promptChoice<QuestPhotoPhase>({
        title: 'Tag photo phase',
        options: [
          { label: 'Before', value: 'before' },
          { label: 'During', value: 'during' },
          { label: 'After', value: 'after' },
          { label: 'Receipt', value: 'receipt' },
        ],
      }));

    if (!phase) {
      return;
    }

    const source = await promptChoice<'camera' | 'library'>({
      title: 'Choose image source',
      options: [
        { label: 'Camera', value: 'camera' },
        { label: 'Library', value: 'library' },
      ],
    });

    if (!source) {
      return;
    }

    const asset = await pickImageFromSource(source);
    if (!asset) {
      return;
    }

    uploadPhotoMutation.mutate({ phase, asset });
  };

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
            minHeight: '70%',
            marginTop: insets.top,
          }}
        >
          <View className="items-center pb-3 pt-2">
            <View
              className="h-1.5 w-12 rounded-full"
              style={{ backgroundColor: graphiteTheme.borderStrong }}
            />
          </View>

          <View className="px-5 pb-3">
            <View className="mb-3 flex-row items-center justify-between">
              <View />
              <Pressable onPress={onClose}>
                <X color={graphiteTheme.textMuted} size={20} />
              </Pressable>
            </View>

            <Text
              className="text-xs"
              style={{
                color: graphiteTheme.textFaded,
                letterSpacing: 0.8,
                fontFamily: 'Inter_500Medium',
              }}
            >
              {(template?.category ?? 'custom').toUpperCase()}
            </Text>

            <Text
              className="mt-2 text-2xl"
              style={{ color: graphiteTheme.text, fontFamily: 'Inter_700Bold' }}
            >
              {title}
            </Text>

            {template ? (
              <View className="mt-3 flex-row items-center gap-2">
                <Pill label={template.category} />
                <Text
                  style={{
                    color: graphiteTheme.textMuted,
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {formatTierLabel(template.tier)}
                </Text>
              </View>
            ) : null}
          </View>

          <ScrollView
            className="px-5"
            contentContainerStyle={{ paddingBottom: 120 }}
          >
            <View className="flex-row gap-2">
              <StatsCell label="Reward" value={`+${template?.xp ?? 0} XP`} />
              <StatsCell label="Time" value={template?.time_estimate ?? '—'} />
              <StatsCell
                label="Saves"
                value={`$${template?.money_saved_estimate ?? 0}`}
              />
            </View>

            {/* Cost Tracker */}
            <View
              className="mt-4 rounded-2xl border p-4"
              style={{
                backgroundColor: graphiteTheme.bg,
                borderColor: graphiteTheme.border,
              }}
            >
              <View className="flex-row items-center gap-2">
                <DollarSign color={graphiteTheme.textFaded} size={14} />
                <Text
                  className="text-xs"
                  style={{
                    color: graphiteTheme.textFaded,
                    fontFamily: 'Inter_500Medium',
                    letterSpacing: 0.8,
                  }}
                >
                  ACTUAL COST
                </Text>
              </View>
              <View className="mt-2 flex-row items-center gap-2">
                <View
                  className="flex-1 flex-row items-center rounded-xl border px-3 py-2"
                  style={{
                    backgroundColor: graphiteTheme.surface,
                    borderColor: graphiteTheme.border,
                  }}
                >
                  <Text
                    style={{
                      color: graphiteTheme.textMuted,
                      fontFamily: 'Inter_400Regular',
                      marginRight: 4,
                    }}
                  >
                    $
                  </Text>
                  <TextInput
                    keyboardType="decimal-pad"
                    onChangeText={(v) => {
                      setCostInput(v);
                      setCostSaved(false);
                    }}
                    onSubmitEditing={() => {
                      Keyboard.dismiss();
                      const n = parseFloat(costInput);
                      if (!Number.isNaN(n)) updateCostMutation.mutate(n);
                    }}
                    placeholder="0.00"
                    placeholderTextColor={graphiteTheme.textFaded}
                    returnKeyType="done"
                    style={{
                      flex: 1,
                      color: graphiteTheme.text,
                      fontFamily: 'Inter_500Medium',
                    }}
                    value={costInput}
                  />
                </View>
                <Pressable
                  className="items-center justify-center rounded-xl px-4 py-2"
                  disabled={updateCostMutation.isPending}
                  onPress={() => {
                    Keyboard.dismiss();
                    const n = parseFloat(costInput);
                    updateCostMutation.mutate(Number.isNaN(n) ? null : n);
                  }}
                  style={{ backgroundColor: graphiteTheme.accent }}
                >
                  <Text
                    style={{
                      color: '#fff',
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 13,
                    }}
                  >
                    {costSaved ? '✓ Saved' : 'Save'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="mt-6">
              <Text
                className="text-base"
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                What & Why
              </Text>
              <Text
                className="mt-2"
                style={{
                  color: graphiteTheme.textMuted,
                  fontFamily: 'Inter_400Regular',
                }}
              >
                {description}
              </Text>
            </View>

            <View className="mt-6">
              <Text
                className="text-base"
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Materials
              </Text>
              <View className="mt-2 gap-2">
                {(materialsQuery.data ?? []).map((item) => (
                  <Pressable
                    className="flex-row items-center justify-between rounded-xl border p-3"
                    disabled={!item.url}
                    key={item.id}
                    onPress={() => {
                      if (item.url) {
                        void Linking.openURL(item.url);
                      }
                    }}
                    style={{ borderColor: graphiteTheme.border }}
                  >
                    <View className="flex-1 pr-3">
                      <Text
                        style={{
                          color: graphiteTheme.text,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text
                        className="mt-0.5 text-xs"
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_400Regular',
                        }}
                      >
                        {[item.retailer, item.price_text]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <ChevronRight color={graphiteTheme.textFaded} size={16} />
                  </Pressable>
                ))}

                {materialsQuery.isLoading ? (
                  <View
                    className="h-12 rounded-xl"
                    style={{ backgroundColor: graphiteTheme.border }}
                  />
                ) : null}
              </View>
            </View>

            <View className="mt-6">
              <Text
                className="text-base"
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Steps
              </Text>

              <View className="mt-2 gap-3">
                {(stepsQuery.data ?? []).map((step, index) => {
                  const isDone = checkedSteps.has(step.id);
                  return (
                    <Pressable
                      className="flex-row gap-3"
                      key={step.id}
                      onPress={() => toggleStep(step.id)}
                    >
                      <View className="mt-0.5">
                        {isDone ? (
                          <CheckCircle2
                            color={graphiteTheme.accent}
                            size={18}
                          />
                        ) : (
                          <Circle
                            color={graphiteTheme.borderStrong}
                            size={18}
                          />
                        )}
                      </View>
                      <Text
                        style={{
                          color: isDone
                            ? graphiteTheme.textFaded
                            : graphiteTheme.textMuted,
                          fontFamily: 'Inter_400Regular',
                          textDecorationLine: isDone ? 'line-through' : 'none',
                          flex: 1,
                        }}
                      >
                        {String(index + 1).padStart(2, '0')}
                        {'  '}
                        {step.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mt-6">
              <Text
                className="text-base"
                style={{
                  color: graphiteTheme.text,
                  fontFamily: 'Inter_600SemiBold',
                }}
              >
                Before & After
              </Text>

              <View className="mt-3">
                {beforePhoto && afterPhoto ? (
                  <ComparisonSlider after={afterPhoto} before={beforePhoto} />
                ) : (
                  <View className="flex-row gap-3">
                    {beforePhoto ? (
                      <View className="aspect-[3/4] flex-1 overflow-hidden rounded-xl">
                        <Image
                          className="h-full w-full"
                          resizeMode="cover"
                          source={{ uri: beforePhoto.signedUrl }}
                        />
                      </View>
                    ) : (
                      <EmptyPhotoSlot
                        label="Before"
                        onPress={() => {
                          void handleAddPhoto('before');
                        }}
                        prompt="Snap a before photo"
                      />
                    )}

                    {afterPhoto ? (
                      <View className="aspect-[3/4] flex-1 overflow-hidden rounded-xl">
                        <Image
                          className="h-full w-full"
                          resizeMode="cover"
                          source={{ uri: afterPhoto.signedUrl }}
                        />
                      </View>
                    ) : (
                      <EmptyPhotoSlot
                        label="After"
                        onPress={() => {
                          void handleAddPhoto('after');
                        }}
                        prompt="When the job is done"
                      />
                    )}
                  </View>
                )}

                <View className="mt-4">
                  <Text
                    className="text-sm"
                    style={{
                      color: graphiteTheme.textMuted,
                      fontFamily: 'Inter_500Medium',
                    }}
                  >
                    Progress Photos
                  </Text>

                  <ScrollView
                    className="mt-2"
                    contentContainerStyle={{ gap: 8 }}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                  >
                    {duringPhotos.map((item) => (
                      <View
                        className="h-24 w-24 overflow-hidden rounded-xl"
                        key={item.id}
                      >
                        <Image
                          className="h-full w-full"
                          source={{ uri: item.signedUrl }}
                        />
                      </View>
                    ))}

                    <Pressable
                      className="h-24 w-24 items-center justify-center rounded-xl border border-dashed"
                      onPress={() => {
                        void handleAddPhoto();
                      }}
                      style={{ borderColor: graphiteTheme.borderStrong }}
                    >
                      <Plus color={graphiteTheme.textMuted} size={16} />
                      <Text
                        className="mt-1 text-xs"
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        + Add
                      </Text>
                    </Pressable>
                  </ScrollView>
                </View>

                <View className="mt-6">
                  <Text
                    className="text-base"
                    style={{
                      color: graphiteTheme.text,
                      fontFamily: 'Inter_600SemiBold',
                    }}
                  >
                    Receipts
                  </Text>

                  <ScrollView
                    className="mt-2"
                    contentContainerStyle={{ gap: 8 }}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                  >
                    {receiptPhotos.map((item) => (
                      <View
                        className="h-24 w-24 overflow-hidden rounded-xl"
                        key={item.id}
                      >
                        <Image
                          className="h-full w-full"
                          source={{ uri: item.signedUrl }}
                        />
                      </View>
                    ))}

                    <Pressable
                      className="h-24 w-24 items-center justify-center rounded-xl border border-dashed"
                      onPress={() => {
                        void handleAddPhoto('receipt');
                      }}
                      style={{ borderColor: graphiteTheme.borderStrong }}
                    >
                      <Camera color={graphiteTheme.textMuted} size={16} />
                      <Text
                        className="mt-1 text-xs"
                        style={{
                          color: graphiteTheme.textMuted,
                          fontFamily: 'Inter_500Medium',
                        }}
                      >
                        Add receipt
                      </Text>
                    </Pressable>
                  </ScrollView>
                </View>

                {uploadPhotoMutation.isPending || photosQuery.isLoading ? (
                  <Text
                    className="mt-3 text-xs"
                    style={{
                      color: graphiteTheme.textFaded,
                      fontFamily: 'Inter_400Regular',
                    }}
                  >
                    Uploading and securing photo...
                  </Text>
                ) : null}

                {uploadPhotoMutation.error ? (
                  <Text
                    className="mt-2 text-xs"
                    style={{
                      color: graphiteTheme.red,
                      fontFamily: 'Inter_400Regular',
                    }}
                  >
                    Unable to upload photo. Please try again.
                  </Text>
                ) : null}
              </View>
            </View>
          </ScrollView>

          <View
            className="px-5 pb-6 pt-3"
            style={{ borderTopWidth: 1, borderTopColor: graphiteTheme.border }}
          >
            <Pressable
              className="mb-2 flex-row items-center justify-center gap-2 rounded-xl border py-2.5"
              disabled={deleteQuestMutation.isPending}
              onPress={() => {
                Alert.alert(
                  'Delete quest?',
                  'This will permanently remove this quest from your list.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => {
                        deleteQuestMutation.mutate();
                      },
                    },
                  ],
                );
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
                {deleteQuestMutation.isPending ? 'Deleting…' : 'Delete Quest'}
              </Text>
            </Pressable>

            <Animated.View style={{ transform: [{ scale: markDoneScale }] }}>
              <Button
                disabled={markDoneDisabled || quest.status === 'completed'}
                fullWidth
                onPress={handleMarkDone}
              >
                {quest.status === 'completed' ? 'Completed ✓' : 'Mark Done'}
              </Button>
            </Animated.View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
