import { View } from 'react-native';
import { TextR } from '@/components/ritual-ui';
import { useLanguage } from '@/i18n/provider';
import { GUIDE_EXAMPLES, guideExampleForSetting } from './guide-data';
import { PermissionPhoneMockup } from './permission-mockup';

export function PermissionGuide({ manufacturer, setting, instruction }: {
  manufacturer: string;
  setting: string;
  instruction: string;
}) {
  const { text } = useLanguage();
  const key = guideExampleForSetting(manufacturer, setting);
  const label = setting === 'permanent' || !key ? instruction : GUIDE_EXAMPLES[key].instruction;

  return (
    <View style={{ gap: 12 }}>
      <TextR>{text(label)}</TextR>
      <PermissionPhoneMockup
        key={`${manufacturer}:${setting}`}
        setting={setting}
        accessibilityLabel={text(label)}
      />
    </View>
  );
}
