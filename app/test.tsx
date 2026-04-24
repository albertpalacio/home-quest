import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  OptionCard,
  Pill,
  ProgressBar,
  Text,
  TextField,
} from '@/components/ui';

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 32 }}>
      <Text
        style={{
          fontSize: 11,
          fontFamily: 'Inter_600SemiBold',
          color: '#9499A5',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          marginBottom: 12,
        }}
      >
        {title}
      </Text>
      <View style={{ gap: 10 }}>{children}</View>
    </View>
  );
}

export default function TestScreen() {
  const [selected, setSelected] = useState<string | null>('a');
  const [text, setText] = useState('');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F7F7F8' }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
        style={{ flex: 1 }}
      >
        <Text
          style={{
            fontSize: 22,
            fontFamily: 'Inter_700Bold',
            color: '#0F1116',
            marginBottom: 28,
          }}
        >
          UI Component Test
        </Text>

        {/* ─── Button ─── */}
        <Section title="Button — variants">
          <Button variant="primary" size="md" fullWidth onPress={() => {}}>
            Primary
          </Button>
          <Button variant="secondary" size="md" fullWidth onPress={() => {}}>
            Secondary
          </Button>
          <Button variant="ghost" size="md" fullWidth onPress={() => {}}>
            Ghost
          </Button>
          <Button variant="danger" size="md" fullWidth onPress={() => {}}>
            Danger
          </Button>
          <Button
            variant="primary"
            size="md"
            fullWidth
            disabled
            onPress={() => {}}
          >
            Disabled
          </Button>
        </Section>

        <Section title="Button — sizes">
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="primary" size="sm" onPress={() => {}}>
              Small
            </Button>
            <Button variant="primary" size="md" onPress={() => {}}>
              Medium
            </Button>
            <Button variant="primary" size="lg" onPress={() => {}}>
              Large
            </Button>
          </View>
        </Section>

        {/* ─── Card ─── */}
        <Section title="Card">
          <Card>
            <Text style={{ color: '#0F1116', fontFamily: 'Inter_400Regular' }}>
              This is a card with default 16px padding and a 1px #E8E8EA border.
            </Text>
          </Card>
        </Section>

        {/* ─── OptionCard ─── */}
        <Section title="OptionCard">
          {[
            {
              id: 'a',
              title: 'Owned home',
              description: 'You own this property outright or have a mortgage.',
              icon: '🏠',
            },
            {
              id: 'b',
              title: 'Renting',
              description:
                'You rent and want to track maintenance requests and lease info.',
              icon: '🔑',
            },
            {
              id: 'c',
              title: 'Investment property',
              description: 'A property you rent out or manage for income.',
              icon: '📈',
            },
          ].map((item) => (
            <OptionCard
              key={item.id}
              description={item.description}
              icon={item.icon}
              onPress={() => setSelected(item.id)}
              selected={selected === item.id}
              title={item.title}
            />
          ))}
        </Section>

        {/* ─── Pill ─── */}
        <Section title="Pill — variants">
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Pill label="Default" variant="default" />
            <Pill label="Active" variant="active" />
            <Pill label="Muted" variant="muted" />
          </View>
        </Section>

        {/* ─── ProgressBar ─── */}
        <Section title="ProgressBar">
          <ProgressBar progress={0} />
          <ProgressBar progress={0.33} />
          <ProgressBar progress={0.66} />
          <ProgressBar progress={1} />
        </Section>

        {/* ─── TextField ─── */}
        <Section title="TextField">
          <TextField
            label="Property nickname"
            onChangeText={setText}
            placeholder="e.g. The Beach House"
            value={text}
          />
          <TextField
            label="Year built"
            keyboardType="numeric"
            onChangeText={() => {}}
            placeholder="e.g. 1998"
            value=""
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
