import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { TextR } from '@/components/ritual-ui';
import { useLanguage } from '@/i18n/provider';
import { GUIDE_EXAMPLES, guideExampleForSetting, screenshotDimensions } from './guide-data';
import { guideImage } from './guide-images';
import { screenshotMetadata } from './screenshot-metadata';

const miuiChannelHighlights = [
  [0.05, 0.062, 0.9, 0.058], // Show notifications
  [0.05, 0.207, 0.9, 0.058], // Allow floating notifications
  [0.05, 0.362, 0.9, 0.051], // Optional vibration
];

function GuideScreenshot({ name, highlights }: { name: keyof typeof GUIDE_EXAMPLES; highlights?: number[][] }) {
  const { text } = useLanguage();
  const { height: viewportHeight } = useWindowDimensions();
  const [availableWidth, setAvailableWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  const asset = guideImage(name);
  const highlight = screenshotMetadata.find(item => item.name === name)?.highlight;
  const targets = highlights ?? (highlight ? [highlight] : []);
  const isMiuiChannel = name === 'xiaomi-miui14-channel';
  const size = screenshotDimensions(availableWidth, Math.min(300, viewportHeight / 2.5), asset);

  return <View style={s.imageContainer} onLayout={event => setAvailableWidth(event.nativeEvent.layout.width)}>
    {!failed && availableWidth > 0 && <View style={size}>
      <Image
        source={asset.source}
        style={size}
        contentFit="contain"
        onError={() => setFailed(true)}
        accessible
        accessibilityLabel={`${GUIDE_EXAMPLES[name].software}. ${text(GUIDE_EXAMPLES[name].instruction)}`}
      />
      {targets.length > 0 && <Svg pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill} width={size.width} height={size.height} viewBox={`0 0 ${asset.width} ${asset.height}`}>
        {targets.map(([x, y, width, height], index) => (
          <Rect key={y} x={x * asset.width} y={y * asset.height} width={width * asset.width} height={height * asset.height}
            rx={8} fill="rgba(213, 53, 32, 0.08)" stroke="#D53520" strokeWidth={isMiuiChannel ? 7 : 4}
            strokeDasharray={isMiuiChannel && index === 2 ? [22, 12] : undefined} />
        ))}
      </Svg>}
    </View>}
  </View>;
}

export function PermissionGuide({ manufacturer, setting, instruction }: {
  manufacturer: string;
  setting: string;
  instruction: string;
}) {
  const { text } = useLanguage();
  const key = guideExampleForSetting(manufacturer, setting);
  const highlights = key === 'xiaomi-miui14-channel' ? miuiChannelHighlights
    : setting === 'permanent' && key === 'xiaomi-miui14-notifications' ? [[0.05, 0.6571, 0.91, 0.0623]]
    : undefined;
  return <View style={{ gap: 8 }}>
    <TextR>{text(setting === 'permanent' || !key ? instruction : GUIDE_EXAMPLES[key].instruction)}</TextR>
    {key && <GuideScreenshot key={`${key}:${setting}`} name={key} highlights={highlights} />}
  </View>;
}

const s = StyleSheet.create({
  imageContainer: { width: '100%', alignItems: 'center' },
});
