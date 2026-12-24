import { Image } from 'expo-image';
import {
  ArrowLeft,
  BatteryCharging,
  Bell,
  Check,
  Clock,
  EyeOff,
  Info,
  Layers,
  Lock,
  Maximize2,
  Rocket,
  Smartphone,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, type LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type PermissionMockupId =
  | 'notifications'
  | 'exact'
  | 'fullscreen'
  | 'lockscreen'
  | 'battery'
  | 'startup'
  | 'background-popup'
  | 'permanent';

export function resolvePermissionMockupId(setting: string): PermissionMockupId {
  switch (setting) {
    case 'notifications':
    case 'channel':
    case 'vibration':
      return 'notifications';
    case 'exact':
      return 'exact';
    case 'fullscreen':
      return 'fullscreen';
    case 'lockscreen':
    case 'popup':
      return 'lockscreen';
    case 'battery':
      return 'battery';
    case 'startup':
      return 'startup';
    case 'background-popup':
      return 'background-popup';
    case 'permanent':
      return 'permanent';
    default:
      return 'notifications';
  }
}

const APP_LOGO = require('@/assets/images/aarambh-icon-v3.png');

const ORANGE = '#E36820';
const ORANGE_DEEP = '#C95210';
const ORANGE_SOFT = '#FFF1E6';
const TRACK_OFF = '#D7CDC2';
const RADIO_OFF = '#C9BFB4';

const clampWorklet = (x: number, lo = 0, hi = 1) => {
  'worklet';
  return Math.max(lo, Math.min(hi, x));
};
const lerpWorklet = (a: number, b: number, t: number) => {
  'worklet';
  return a + (b - a) * t;
};
const easeOutCubic = (t: number) => {
  'worklet';
  const c = clampWorklet(t);
  return 1 - Math.pow(1 - c, 3);
};
const easeOutBack = (t: number) => {
  'worklet';
  const c = clampWorklet(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

type Point = { x: number; y: number };

type MockupRowConfig = {
  id: string;
  title: string;
  desc: string;
  icon: (color: string, size: number) => ReactNode;
  mutedIcon?: boolean;
  control: 'toggle' | 'radio';
};

type MockupConfig = {
  duration: number;
  miui?: boolean;
  crumb: string;
  appBarTitle: string;
  appMeta: string;
  sectionLabel: string;
  rows: MockupRowConfig[];
  note: ReactNode;
  hasLockPreview?: boolean;
};

const NOTE_BOLD = { fontWeight: '700' as const, color: '#221811' };

const MOCKUP_CONFIGS: Record<PermissionMockupId, MockupConfig> = {
  notifications: {
    duration: 3.6,
    crumb: 'App info · Settings',
    appBarTitle: 'Notifications',
    appMeta: 'Morning ritual & alarm alerts',
    sectionLabel: 'Alarm Notifications',
    rows: [
      {
        id: 'notif',
        title: 'Show notifications',
        desc: 'Receive timely morning wake-up alerts',
        icon: (color, size) => <Bell size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
      {
        id: 'vib',
        title: 'Vibration',
        desc: 'Gentle vibration alongside alarm alert',
        icon: (color, size) => <Smartphone size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: (
      <>
        Turn on <Text style={NOTE_BOLD}>Show notifications</Text> and{' '}
        <Text style={NOTE_BOLD}>Vibration</Text> so your morning alarm stays clear and reliable.
      </>
    ),
  },
  exact: {
    duration: 3.2,
    crumb: 'Special app access',
    appBarTitle: 'Alarms & reminders',
    appMeta: 'Schedule exact wake-up alarms',
    sectionLabel: 'Exact Scheduling Access',
    rows: [
      {
        id: 'main',
        title: 'Allow setting alarms and reminders',
        desc: 'Required so Aarambh rings at the exact minute you choose',
        icon: (color, size) => <Clock size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: <>Without exact alarm access, Android may delay your morning ritual alarm.</>,
  },
  fullscreen: {
    duration: 3.2,
    crumb: 'Special app access',
    appBarTitle: 'Full-screen notifications',
    appMeta: 'Show full alarm screen on wake-up',
    sectionLabel: 'Full-Screen Intent Access',
    rows: [
      {
        id: 'main',
        title: 'Allow full-screen notifications',
        desc: 'Opens the Aarambh alarm screen automatically when it rings',
        icon: (color, size) => <Maximize2 size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: <>Lets you see your morning wake-up controls right away without unlocking manually.</>,
  },
  lockscreen: {
    duration: 3.8,
    crumb: 'Notification settings',
    appBarTitle: 'Notifications on Lock Screen',
    appMeta: 'Lock screen visibility preference',
    sectionLabel: 'When Device Is Locked',
    rows: [
      {
        id: 'off',
        title: "Don't show notifications",
        desc: 'Alerts stay hidden on the lock screen',
        icon: (color, size) => <EyeOff size={size} color={color} strokeWidth={2.2} />,
        mutedIcon: true,
        control: 'radio',
      },
      {
        id: 'on',
        title: 'Show notifications',
        desc: 'Display Aarambh morning alarm alerts',
        icon: (color, size) => <Lock size={size} color={color} strokeWidth={2.2} />,
        control: 'radio',
      },
    ],
    note: (
      <>
        Tap <Text style={NOTE_BOLD}>Show notifications</Text> so your wake-up alert appears
        immediately on your lock screen.
      </>
    ),
    hasLockPreview: true,
  },
  battery: {
    duration: 3.2,
    crumb: 'App info · Battery',
    appBarTitle: 'App battery usage',
    appMeta: 'Background power mode',
    sectionLabel: 'Manage Battery Usage',
    rows: [
      {
        id: 'opt',
        title: 'Optimized',
        desc: 'May delay alarms while phone sleeps',
        icon: (color, size) => <BatteryCharging size={size} color={color} strokeWidth={2.2} />,
        mutedIcon: true,
        control: 'radio',
      },
      {
        id: 'unr',
        title: 'Unrestricted',
        desc: 'Allows Aarambh to run morning alarms reliably',
        icon: (color, size) => <BatteryCharging size={size} color={color} strokeWidth={2.2} />,
        control: 'radio',
      },
      {
        id: 'res',
        title: 'Restricted',
        desc: 'Stops background activity completely',
        icon: (color, size) => <BatteryCharging size={size} color={color} strokeWidth={2.2} />,
        mutedIcon: true,
        control: 'radio',
      },
    ],
    note: (
      <>
        Selecting <Text style={NOTE_BOLD}>Unrestricted</Text> ensures Android won&apos;t pause your
        morning alarm overnight.
      </>
    ),
  },
  startup: {
    duration: 3.2,
    crumb: 'App settings · Background',
    appBarTitle: 'Auto-Start',
    appMeta: 'Allow background start after reboot',
    sectionLabel: 'Background Launch Access',
    rows: [
      {
        id: 'main',
        title: 'Allow Auto-Start',
        desc: 'Keeps morning alarms active in the background & after restart',
        icon: (color, size) => <Rocket size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: (
      <>
        Menu names vary by phone brand — look for <Text style={NOTE_BOLD}>Auto-Start</Text> or{' '}
        <Text style={NOTE_BOLD}>Allow background start</Text>.
      </>
    ),
  },
  'background-popup': {
    duration: 3.2,
    miui: true,
    crumb: 'App info · Other permissions',
    appBarTitle: 'Other permissions',
    appMeta: 'Xiaomi / MIUI additional access',
    sectionLabel: 'MIUI Additional Permissions',
    rows: [
      {
        id: 'main',
        title: 'Display pop-up windows while running in the background',
        desc: 'Required on MIUI to show your full alarm screen',
        icon: (color, size) => <Layers size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: (
      <>
        Tap the row above and select <Text style={NOTE_BOLD}>Always allow</Text> so Aarambh alarms
        appear on top reliably.
      </>
    ),
  },
  permanent: {
    duration: 3.2,
    miui: true,
    crumb: 'Notifications · App notifications',
    appBarTitle: 'Aarambh notifications',
    appMeta: 'Xiaomi / MIUI alarm reliability',
    sectionLabel: 'MIUI Alarm Notification',
    rows: [
      {
        id: 'main',
        title: 'Permanent notifications',
        desc: 'Prevents MIUI from cancelling your ringing alarm alert',
        icon: (color, size) => <Bell size={size} color={color} strokeWidth={2.2} />,
        control: 'toggle',
      },
    ],
    note: (
      <>
        Turn on <Text style={NOTE_BOLD}>Permanent notifications</Text> so your morning alarm stays
        visible while ringing.
      </>
    ),
  },
};

function StatusIcons() {
  return (
    <View style={s.statusIcons}>
      <Svg width={15} height={11} viewBox="0 0 18 14">
        <Rect x={0} y={9} width={3} height={5} rx={1} fill="#221811" />
        <Rect x={5} y={6} width={3} height={8} rx={1} fill="#221811" />
        <Rect x={10} y={3} width={3} height={11} rx={1} fill="#221811" />
        <Rect x={15} y={0} width={3} height={14} rx={1} fill="#221811" opacity={0.35} />
      </Svg>
      <Svg width={15} height={11} viewBox="0 0 24 18" fill="none">
        <Path
          d="M2 6C7.5 1 16.5 1 22 6"
          stroke="#221811"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Path
          d="M6 10.5C9.4 7.5 14.6 7.5 18 10.5"
          stroke="#221811"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Circle cx={12} cy={15} r={1.8} fill="#221811" />
      </Svg>
      <Svg width={20} height={11} viewBox="0 0 26 14" fill="none">
        <Rect x={1} y={1.5} width={21} height={11} rx={3} stroke="#221811" strokeWidth={1.9} />
        <Rect x={3.5} y={4} width={14} height={6} rx={1.5} fill="#221811" />
        <Rect x={23} y={4.5} width={2} height={5} rx={1} fill="#221811" />
      </Svg>
    </View>
  );
}

function AnimatedToggle({
  progress,
  turnOnAt,
  duration,
}: {
  progress: { value: number };
  turnOnAt: number;
  duration: number;
}) {
  const trackStyle = useAnimatedStyle(() => {
    const p = clampWorklet((progress.value - turnOnAt) / 0.34);
    const fadeOut = progress.value > duration - 0.25 ? clampWorklet((duration - progress.value) / 0.25) : 1;
    const v = p * fadeOut;
    return {
      backgroundColor: interpolateColor(v, [0, 1], [TRACK_OFF, ORANGE]),
    };
  });

  const thumbStyle = useAnimatedStyle(() => {
    const raw = clampWorklet((progress.value - turnOnAt) / 0.34);
    const spring = raw <= 0 ? 0 : raw >= 1 ? 1 : easeOutBack(raw);
    const fadeOut = progress.value > duration - 0.25 ? clampWorklet((duration - progress.value) / 0.25) : 1;
    return {
      transform: [{ translateX: lerpWorklet(0, 20, spring * fadeOut) }],
    };
  });

  const checkStyle = useAnimatedStyle(() => {
    const p = clampWorklet((progress.value - turnOnAt) / 0.34);
    const fadeOut = progress.value > duration - 0.25 ? clampWorklet((duration - progress.value) / 0.25) : 1;
    const v = clampWorklet((p - 0.35) / 0.45) * fadeOut;
    return {
      opacity: v,
      transform: [{ scale: lerpWorklet(0.5, 1, clampWorklet((p - 0.3) / 0.5)) }],
    };
  });

  return (
    <Animated.View style={[s.toggle, trackStyle]}>
      <Animated.View style={[s.toggleThumb, thumbStyle]}>
        <Animated.View style={checkStyle}>
          <Check size={11} color={ORANGE_DEEP} strokeWidth={3.5} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function AnimatedRadio({
  progress,
  role,
  switchAt,
  duration,
}: {
  progress: { value: number };
  role: 'initial-on' | 'turn-on' | 'always-off';
  switchAt: number;
  duration: number;
}) {
  const ringStyle = useAnimatedStyle(() => {
    if (role === 'always-off') return { borderColor: RADIO_OFF };
    const sel = clampWorklet((progress.value - switchAt) / 0.26);
    const fadeOut = progress.value > duration - 0.25 ? clampWorklet((duration - progress.value) / 0.25) : 1;
    const v = role === 'turn-on' ? sel * fadeOut : 1 - sel * fadeOut;
    return {
      borderColor: interpolateColor(v, [0, 1], [RADIO_OFF, ORANGE]),
    };
  });

  const dotStyle = useAnimatedStyle(() => {
    if (role === 'always-off') return { transform: [{ scale: 0 }] };
    const sel = clampWorklet((progress.value - switchAt) / 0.26);
    const fadeOut = progress.value > duration - 0.25 ? clampWorklet((duration - progress.value) / 0.25) : 1;
    const v = role === 'turn-on' ? sel * fadeOut : 1 - sel * fadeOut;
    return {
      transform: [{ scale: v <= 0 ? 0 : easeOutBack(v) }],
    };
  });

  return (
    <Animated.View style={[s.radio, ringStyle]}>
      <Animated.View style={[s.radioDot, dotStyle]} />
    </Animated.View>
  );
}

function RowHighlight({
  progress,
  start,
  peakEnd,
  fadeEnd,
}: {
  progress: { value: number };
  start: number;
  peakEnd: number;
  fadeEnd: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const opacity =
      t < peakEnd
        ? clampWorklet((t - start) / 0.24)
        : clampWorklet((fadeEnd - t) / 0.28);
    return { opacity };
  });
  return <Animated.View pointerEvents="none" style={[s.rowHighlight, style]} />;
}

export function PermissionPhoneMockup({
  setting,
  accessibilityLabel,
}: {
  setting: string;
  accessibilityLabel?: string;
}) {
  const id = resolvePermissionMockupId(setting);
  const config = MOCKUP_CONFIGS[id];
  const duration = config.duration;
  const hasLockPreview = !!config.hasLockPreview;
  const reducedMotion = useReducedMotion();
  const { width: viewportWidth } = useWindowDimensions();

  const cardWidth = Math.min(Math.max(264, viewportWidth - 52), 340);
  const isCompact = cardWidth < 292;
  const miui = !!config.miui;

  const progress = useSharedValue(reducedMotion ? duration * 0.72 : 0);
  const [targets, setTargets] = useState<Record<string, Point>>({});
  const [rowOffsets, setRowOffsets] = useState<Record<string, number>>({});
  const [groupOffsetY, setGroupOffsetY] = useState(0);

  useEffect(() => {
    const startLoop = () => {
      if (reducedMotion) {
        cancelAnimation(progress);
        progress.set(duration * 0.72);
        return;
      }
      progress.set(0);
      progress.set(
        withRepeat(
          withTiming(duration, { duration: duration * 1000, easing: Easing.linear }),
          -1,
          false,
        ),
      );
    };
    startLoop();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') startLoop();
      else cancelAnimation(progress);
    });
    return () => {
      sub.remove();
      cancelAnimation(progress);
    };
  }, [duration, progress, reducedMotion]);

  const onRowLayout = (rowId: string) => (e: LayoutChangeEvent) => {
    const { y } = e.nativeEvent.layout;
    setRowOffsets(prev => (prev[rowId] === y ? prev : { ...prev, [rowId]: y }));
  };

  const onControlLayout = (rowId: string) => (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    const cx = x + width / 2;
    const cy = y + height / 2;
    setTargets(prev => {
      const existing = prev[rowId];
      if (existing && Math.abs(existing.x - cx) < 1 && Math.abs(existing.y - cy) < 1) return prev;
      return { ...prev, [rowId]: { x: cx, y: cy } };
    });
  };

  // Compute exact tap coordinates relative to the phone device card
  const horizontalGroupMargin = 14;
  const controlPoint = (rowId: string): Point | null => {
    const ctrl = targets[rowId];
    const rowY = rowOffsets[rowId];
    if (!ctrl || rowY === undefined || groupOffsetY <= 0) return null;
    return {
      x: horizontalGroupMargin + ctrl.x,
      y: groupOffsetY + rowY + ctrl.y,
    };
  };

  const isDual = id === 'notifications';
  const primaryRowId = isDual ? 'notif' : id === 'lockscreen' ? 'on' : id === 'battery' ? 'unr' : 'main';
  const pt1 = controlPoint(primaryRowId);
  const pt2 = isDual ? controlPoint('vib') : null;

  const p1x = pt1?.x ?? cardWidth - 46;
  const p1y = pt1?.y ?? 206;
  const p2x = pt2?.x ?? cardWidth - 46;
  const p2y = pt2?.y ?? 282;

  const tTap1 = isDual ? 0.85 : id === 'lockscreen' ? 0.95 : 1.05;
  const tTap2 = 1.85;

  const cursorStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 0 };
    const t = progress.value;
    const useSecond = isDual && t >= 1.48;
    const tStart = useSecond ? 1.50 : 0.45;
    const tTap = useSecond ? tTap2 : tTap1;
    const tEnd = useSecond ? 2.40 : isDual ? 1.42 : 1.72;
    const x = useSecond ? p2x : p1x;
    const y = useSecond ? p2y : p1y;

    const enter = clampWorklet((t - tStart) / 0.26);
    const exit = clampWorklet((tEnd - t) / 0.22);
    const vis = Math.min(enter, exit);
    if (vis <= 0.001) return { opacity: 0 };

    const dist = Math.abs(t - tTap);
    const press = dist < 0.14 ? 1 - 0.24 * Math.cos((dist / 0.14) * (Math.PI / 2)) : 1;
    const offsetY = (1 - easeOutCubic(enter)) * 18;

    return {
      opacity: vis,
      left: x - 18,
      top: y + offsetY - 18,
      transform: [{ scale: press }],
    };
  });

  const makeRippleStyle = (delay: number, maxScale: number, dur: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => {
      if (reducedMotion) return { opacity: 0 };
      const t = progress.value;
      const useSecond = isDual && t >= 1.48;
      const tTap = useSecond ? tTap2 : tTap1;
      const x = useSecond ? p2x : p1x;
      const y = useSecond ? p2y : p1y;

      const rp = clampWorklet((t - (tTap + delay)) / dur);
      if (t < tTap + delay || rp >= 1) return { opacity: 0 };

      return {
        opacity: (1 - rp) * 0.85,
        left: x - 8,
        top: y - 8,
        transform: [{ scale: lerpWorklet(0.6, maxScale, easeOutCubic(rp)) }],
      };
    });

  const ripple1Style = makeRippleStyle(0, 3.6, 0.54);
  const ripple2Style = makeRippleStyle(0.12, 2.7, 0.46);

  // Lock screen overlay (prototype 04)
  const lockOverlayStyle = useAnimatedStyle(() => {
    if (!hasLockPreview) return { opacity: 0 };
    const t = progress.value;
    const enter = easeOutCubic(clampWorklet((t - 1.55) / 0.42));
    const fadeOut = t > duration - 0.35 ? clampWorklet((duration - t) / 0.35) : 1;
    const p = enter * fadeOut;
    return {
      opacity: p,
      transform: [{ translateY: lerpWorklet(22, 0, enter) }],
    };
  });

  const lockCardStyle = useAnimatedStyle(() => {
    if (!hasLockPreview) return { opacity: 0 };
    const t = progress.value;
    const cp = easeOutBack(clampWorklet((t - 1.72) / 0.45));
    const enter = clampWorklet((t - 1.72) / 0.38);
    return {
      transform: [
        { translateY: lerpWorklet(18, 0, enter) },
        { scale: lerpWorklet(0.92, 1, cp) },
      ],
    };
  });

  const rowIconSize = isCompact ? 15 : 17;

  return (
    <View style={s.outerWrap} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel ?? `${config.appBarTitle} Android settings guide`}>
      <View style={[s.phoneBezel, { width: cardWidth }]}>
        <View style={[s.device, miui && s.deviceMiui]}>
          {/* Punch-hole camera */}
          <View pointerEvents="none" style={s.cameraHole} />

          {/* Status bar */}
          <View style={s.statusBar}>
            <Text style={s.statusTime}>6:30</Text>
            <StatusIcons />
          </View>

          {/* Settings App Bar */}
          <View style={s.appBar}>
            <View style={[s.backBtn, miui && s.backBtnMiui]}>
              <ArrowLeft size={14} color="#221811" strokeWidth={2.5} />
            </View>
            <View style={s.appBarText}>
              <Text style={s.appBarCrumb} numberOfLines={1}>
                {config.crumb}
              </Text>
              <Text style={[s.appBarTitle, isCompact && s.appBarTitleCompact]} numberOfLines={1}>
                {config.appBarTitle}
              </Text>
            </View>
          </View>

          {/* Aarambh App Identity Card */}
          <View style={[s.appHeaderCard, miui && s.appHeaderCardMiui]}>
            <Image source={APP_LOGO} style={s.appLogo} contentFit="cover" />
            <View style={s.flex1}>
              <Text style={s.appName}>Aarambh</Text>
              <Text style={s.appMeta} numberOfLines={1}>
                {config.appMeta}
              </Text>
            </View>
          </View>

          {/* Section Label */}
          <Text style={[s.sectionLabel, miui && s.sectionLabelMiui]}>{config.sectionLabel}</Text>

          {/* Settings Group */}
          <View
            style={[s.settingsGroup, miui && s.settingsGroupMiui]}
            onLayout={e => setGroupOffsetY(e.nativeEvent.layout.y)}
          >
            {config.rows.map((row, idx) => {
              const isPrimary =
                (isDual && row.id === 'notif') ||
                (!isDual && row.id === primaryRowId);
              const isSecondary = isDual && row.id === 'vib';

              return (
                <View
                  key={row.id}
                  onLayout={onRowLayout(row.id)}
                  style={[
                    s.settingRow,
                    idx > 0 && (miui ? s.settingRowBorderMiui : s.settingRowBorder),
                  ]}
                >
                  {isPrimary && (
                    <RowHighlight
                      progress={progress}
                      start={0.34}
                      peakEnd={isDual ? 1.32 : 1.78}
                      fadeEnd={isDual ? 1.56 : 2.38}
                    />
                  )}
                  {isSecondary && (
                    <RowHighlight
                      progress={progress}
                      start={1.40}
                      peakEnd={2.25}
                      fadeEnd={2.75}
                    />
                  )}

                  <View style={s.settingLeft}>
                    <View style={[s.rowIcon, row.mutedIcon && s.rowIconMuted]}>
                      {row.icon(row.mutedIcon ? '#6C5746' : ORANGE_DEEP, rowIconSize)}
                    </View>
                    <View style={s.flex1}>
                      <Text style={[s.rowTitle, isCompact && s.rowTitleCompact]} numberOfLines={2}>
                        {row.title}
                      </Text>
                      <Text style={[s.rowDesc, isCompact && s.rowDescCompact]} numberOfLines={2}>
                        {row.desc}
                      </Text>
                    </View>
                  </View>

                  <View onLayout={onControlLayout(row.id)} style={s.controlSlot}>
                    {row.control === 'toggle' ? (
                      <AnimatedToggle
                        progress={progress}
                        turnOnAt={isSecondary ? tTap2 : tTap1}
                        duration={config.duration}
                      />
                    ) : (
                      <AnimatedRadio
                        progress={progress}
                        role={
                          id === 'lockscreen'
                            ? row.id === 'on'
                              ? 'turn-on'
                              : 'initial-on'
                            : row.id === 'unr'
                              ? 'turn-on'
                              : row.id === 'opt'
                                ? 'initial-on'
                                : 'always-off'
                        }
                        switchAt={tTap1}
                        duration={config.duration}
                      />
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          {/* Info Note inside phone */}
          <View style={s.infoNote}>
            <Info size={13} color={ORANGE_DEEP} strokeWidth={2.3} style={s.infoIcon} />
            <Text style={s.infoText}>{config.note}</Text>
          </View>

          {/* Gesture pill */}
          <View style={s.gestureBar} />

          {/* Lock screen preview overlay (prototype 04) */}
          {config.hasLockPreview && (
            <Animated.View pointerEvents="none" style={[s.lockScreen, lockOverlayStyle]}>
              <Text style={s.lockTime}>6:30</Text>
              <Text style={s.lockDate}>Good morning · Morning Ritual</Text>
              <Animated.View style={[s.lockNotif, lockCardStyle]}>
                <Image source={APP_LOGO} style={s.lockLogo} contentFit="cover" />
                <View style={s.flex1}>
                  <View style={s.lockBadge}>
                    <Text style={s.lockBadgeText}>AARAMBH ALARM · NOW</Text>
                  </View>
                  <Text style={s.lockNotifTitle}>Time for your morning journey</Text>
                  <Text style={s.lockNotifDesc}>Tap to begin chants, breathing &amp; Gita shlok.</Text>
                </View>
              </Animated.View>
              <View style={s.lockGestureBar} />
            </Animated.View>
          )}

          {/* Finger tap cursor + concentric ripples */}
          <Animated.View pointerEvents="none" style={[s.touchRipple, ripple1Style]} />
          <Animated.View pointerEvents="none" style={[s.touchRipple, ripple2Style]} />
          <Animated.View pointerEvents="none" style={[s.touchCursor, cursorStyle]}>
            <View style={s.touchCore} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  outerWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  phoneBezel: {
    borderRadius: 34,
    padding: 4,
    backgroundColor: '#221B16',
    shadowColor: '#4A240C',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  device: {
    borderRadius: 30,
    backgroundColor: '#FFFDFB',
    overflow: 'hidden',
    position: 'relative',
    paddingBottom: 8,
  },
  deviceMiui: {
    backgroundColor: '#F7F9FC',
  },
  cameraHole: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1B1511',
    zIndex: 10,
  },
  statusBar: {
    height: 28,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusTime: {
    fontSize: 11,
    fontWeight: '700',
    color: '#221811',
  },
  statusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 10,
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FAF4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnMiui: {
    backgroundColor: '#EBF0F6',
  },
  appBarText: {
    flex: 1,
    minWidth: 0,
  },
  appBarCrumb: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#9A8573',
  },
  appBarTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#221811',
    letterSpacing: -0.2,
  },
  appBarTitleCompact: {
    fontSize: 13.5,
  },
  appHeaderCard: {
    marginHorizontal: 14,
    marginBottom: 12,
    padding: 10,
    borderRadius: 16,
    backgroundColor: '#FAF4EE',
    borderWidth: 1,
    borderColor: '#EDE1D4',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appHeaderCardMiui: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E3E8F0',
  },
  appLogo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(227, 104, 32, 0.22)',
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  appName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#221811',
  },
  appMeta: {
    fontSize: 10,
    color: '#9A8573',
    marginTop: 1,
  },
  sectionLabel: {
    paddingHorizontal: 18,
    paddingBottom: 6,
    fontSize: 9.5,
    fontWeight: '700',
    color: ORANGE_DEEP,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  sectionLabelMiui: {
    color: '#5B7290',
  },
  settingsGroup: {
    marginHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE1D4',
    overflow: 'hidden',
  },
  settingsGroupMiui: {
    borderColor: '#E3E8F0',
  },
  settingRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  settingRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EEDFCF',
  },
  settingRowBorderMiui: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5EBF3',
  },
  rowHighlight: {
    position: 'absolute',
    top: 3,
    right: 3,
    bottom: 3,
    left: 3,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ORANGE,
    backgroundColor: 'rgba(227, 104, 32, 0.08)',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: ORANGE_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowIconMuted: {
    backgroundColor: '#F6F0EA',
  },
  rowTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#221811',
    lineHeight: 16,
  },
  rowTitleCompact: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  rowDesc: {
    fontSize: 10,
    color: '#6C5746',
    marginTop: 1.5,
    lineHeight: 13,
  },
  rowDescCompact: {
    fontSize: 9.5,
    lineHeight: 12,
  },
  controlSlot: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    width: 46,
    height: 26,
    borderRadius: 13,
    backgroundColor: TRACK_OFF,
    justifyContent: 'center',
    padding: 3,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.2,
    borderColor: RADIO_OFF,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: ORANGE,
  },
  infoNote: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 14,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 13,
    backgroundColor: ORANGE_SOFT,
    borderWidth: 1,
    borderColor: 'rgba(227, 104, 32, 0.18)',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  infoIcon: {
    marginTop: 1,
    flexShrink: 0,
  },
  infoText: {
    flex: 1,
    fontSize: 10,
    color: '#6C5746',
    lineHeight: 14,
  },
  gestureBar: {
    width: 96,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(34, 24, 17, 0.18)',
    alignSelf: 'center',
    marginTop: 4,
  },
  lockScreen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#4A2B18',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 10,
    zIndex: 12,
  },
  lockTime: {
    fontSize: 54,
    fontWeight: '700',
    color: '#FFFAF2',
    letterSpacing: -2,
    lineHeight: 58,
  },
  lockDate: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255, 250, 242, 0.88)',
    marginTop: 4,
  },
  lockNotif: {
    marginTop: 32,
    width: '100%',
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 250, 244, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
  },
  lockLogo: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  lockBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: ORANGE_SOFT,
    marginBottom: 3,
  },
  lockBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: ORANGE_DEEP,
    letterSpacing: 0.3,
  },
  lockNotifTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#221811',
  },
  lockNotifDesc: {
    fontSize: 10,
    color: '#6C5746',
    marginTop: 1,
  },
  lockGestureBar: {
    marginTop: 'auto',
    width: 96,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 250, 242, 0.5)',
  },
  touchRipple: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: ORANGE,
    zIndex: 18,
  },
  touchCursor: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(227, 104, 32, 0.26)',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    shadowColor: '#78340A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  touchCore: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: ORANGE,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
