import * as Haptics from "expo-haptics";
import { ChevronUp, Clock } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { TextR } from "@/components/ritual-ui";
import type { WakeMood } from "./wake-presentation";

export interface WakePalette {
  isDark: boolean;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  orbColor: string;
  orbOpacity: number;
  bloomColor: string;
  bloomEdge: string;
  ink: string;
  muted: string;
  meridiem: string;
  chipBg: string;
  chipBorder: string;
  chipTopBevel: string;
  chipFg: string;
  rippleStroke: string;
  moteColor: string;
  haloInner: string;
  haloInnerOpacity: number;
  haloMid: string;
  haloMidOpacity: number;
  shadowPool: string;
  shadowPoolOpacity: number;
  ringTrack: string;
  ringStart: string;
  ringEnd: string;
  cardBg: string;
  cardBorder: string;
  cardTopBevel: string;
  cardBottomLip: string;
  cardShadow: string;
  cardGlow: string;
  refColor: string;
  verseColor: string;
  takeawayColor: string;
  dividerLine: string;
  dividerDot: string;
  btnStart: string;
  btnEnd: string;
  btnSurfaceTop: string;
  btnSurfaceBottom: string;
  btnFaceBorder: string;
  btnLip: string;
  btnInk: string;
  btnShadow: string;
  btnBorderTop: string;
  btnBorderBottom: string;
  snoozeBg: string;
  snoozePressedBg: string;
  snoozeBorder: string;
  snoozeFg: string;
}

/**
 * Curated, grounded palettes aligned with the app's dawn peach-saffron identity.
 * Night mode intentionally avoids generic navy-blue/bright-gold clichés and instead
 * uses quiet candlelit sandalwood & warm charcoal espresso for sleepy eyes.
 */
export const WAKE_PALETTES: Record<WakeMood, WakePalette> = {
  dawn: {
    isDark: false,
    skyTop: "#FBE0CC",
    skyMid: "#FFF1E6",
    skyBottom: "#FFF9F4",
    orbColor: "#FFCE9F",
    orbOpacity: 0.62,
    bloomColor: "#FFE0AE",
    bloomEdge: "#F8B67D",
    ink: "#2A180F",
    muted: "#7A6052",
    meridiem: "#C95D22",
    chipBg: "rgba(255, 252, 249, 0.92)",
    chipBorder: "rgba(220, 148, 96, 0.30)",
    chipTopBevel: "rgba(255, 255, 255, 0.92)",
    chipFg: "#924717",
    rippleStroke: "rgba(232, 144, 78, 0.18)",
    moteColor: "#EFA962",
    haloInner: "#FFCE9F",
    haloInnerOpacity: 0.36,
    haloMid: "#F4A468",
    haloMidOpacity: 0.1,
    shadowPool: "#9A4E1C",
    shadowPoolOpacity: 0.14,
    ringTrack: "rgba(216, 123, 68, 0.09)",
    ringStart: "#F5AC68",
    ringEnd: "#CC5316",
    cardBg: "rgba(255, 250, 246, 0.88)",
    cardBorder: "rgba(228, 186, 158, 0.48)",
    cardTopBevel: "rgba(255, 255, 255, 0.95)",
    cardBottomLip: "rgba(205, 148, 112, 0.30)",
    cardShadow: "#7D4018",
    cardGlow: "#FAD4BC",
    refColor: "#9A3C08",
    verseColor: "#8C3A08",
    takeawayColor: "#3D2B1F",
    dividerLine: "rgba(216, 123, 68, 0.34)",
    dividerDot: "#D87B44",
    btnStart: "#EA7832",
    btnEnd: "#C95115",
    btnSurfaceTop: "#FFF3E8",
    btnSurfaceBottom: "#FDE2CC",
    btnFaceBorder: "rgba(255, 255, 255, 0.96)",
    btnLip: "#DCB292",
    btnInk: "#8C3A08",
    btnShadow: "#8C4010",
    btnBorderTop: "rgba(255, 255, 255, 0.42)",
    btnBorderBottom: "rgba(148, 52, 10, 0.50)",
    snoozeBg: "rgba(255, 250, 245, 0.68)",
    snoozePressedBg: "rgba(252, 234, 214, 0.92)",
    snoozeBorder: "rgba(206, 154, 120, 0.42)",
    snoozeFg: "#8C4A1D",
  },
  morning: {
    isDark: false,
    skyTop: "#FCE7C9",
    skyMid: "#FFF6E8",
    skyBottom: "#FFFCF8",
    orbColor: "#FFDF9E",
    orbOpacity: 0.62,
    bloomColor: "#FFE8B8",
    bloomEdge: "#F6BE7A",
    ink: "#26190E",
    muted: "#746050",
    meridiem: "#D2631D",
    chipBg: "rgba(255, 252, 244, 0.84)",
    chipBorder: "rgba(224, 174, 96, 0.36)",
    chipTopBevel: "rgba(255, 255, 255, 0.94)",
    chipFg: "#8F5312",
    rippleStroke: "rgba(236, 168, 72, 0.18)",
    moteColor: "#EDB656",
    haloInner: "#FFDF9E",
    haloInnerOpacity: 0.34,
    haloMid: "#F4B452",
    haloMidOpacity: 0.09,
    shadowPool: "#94561A",
    shadowPoolOpacity: 0.13,
    ringTrack: "rgba(216, 138, 60, 0.09)",
    ringStart: "#F6BE68",
    ringEnd: "#CE5515",
    cardBg: "rgba(255, 252, 246, 0.90)",
    cardBorder: "rgba(232, 198, 162, 0.50)",
    cardTopBevel: "rgba(255, 255, 255, 0.96)",
    cardBottomLip: "rgba(208, 158, 108, 0.28)",
    cardShadow: "#7D4818",
    cardGlow: "#FCE1BE",
    refColor: "#9A420A",
    verseColor: "#8A3E08",
    takeawayColor: "#3D2B1F",
    dividerLine: "rgba(216, 138, 68, 0.34)",
    dividerDot: "#D8823E",
    btnStart: "#EC7F2D",
    btnEnd: "#CC5314",
    btnSurfaceTop: "#FFF6E9",
    btnSurfaceBottom: "#FCE4C6",
    btnFaceBorder: "rgba(255, 255, 255, 0.96)",
    btnLip: "#DAB690",
    btnInk: "#8A3E08",
    btnShadow: "#8C4812",
    btnBorderTop: "rgba(255, 255, 255, 0.44)",
    btnBorderBottom: "rgba(148, 56, 10, 0.48)",
    snoozeBg: "rgba(255, 252, 246, 0.70)",
    snoozePressedBg: "rgba(252, 236, 212, 0.94)",
    snoozeBorder: "rgba(212, 166, 120, 0.42)",
    snoozeFg: "#864B18",
  },
  afternoon: {
    isDark: false,
    skyTop: "#F8EAE0",
    skyMid: "#FFF6F0",
    skyBottom: "#FFFCFA",
    orbColor: "#F8D5BD",
    orbOpacity: 0.52,
    bloomColor: "#FFE2C8",
    bloomEdge: "#F3B992",
    ink: "#2B1E17",
    muted: "#76655B",
    meridiem: "#C55F29",
    chipBg: "rgba(255, 251, 248, 0.84)",
    chipBorder: "rgba(218, 180, 156, 0.40)",
    chipTopBevel: "rgba(255, 255, 255, 0.94)",
    chipFg: "#874D28",
    rippleStroke: "rgba(220, 146, 102, 0.16)",
    moteColor: "#E6A57B",
    haloInner: "#F8D5BD",
    haloInnerOpacity: 0.3,
    haloMid: "#E4986C",
    haloMidOpacity: 0.08,
    shadowPool: "#8A4C28",
    shadowPoolOpacity: 0.12,
    ringTrack: "rgba(210, 134, 88, 0.09)",
    ringStart: "#F0A87A",
    ringEnd: "#C25118",
    cardBg: "rgba(255, 251, 248, 0.90)",
    cardBorder: "rgba(224, 192, 174, 0.48)",
    cardTopBevel: "rgba(255, 255, 255, 0.96)",
    cardBottomLip: "rgba(196, 154, 128, 0.26)",
    cardShadow: "#6E4022",
    cardGlow: "#F8D8C6",
    refColor: "#924212",
    verseColor: "#853B10",
    takeawayColor: "#3D2B1F",
    dividerLine: "rgba(210, 132, 86, 0.32)",
    dividerDot: "#CE7A4A",
    btnStart: "#E47538",
    btnEnd: "#BF5017",
    btnSurfaceTop: "#FFF6F0",
    btnSurfaceBottom: "#F8E2D2",
    btnFaceBorder: "rgba(255, 255, 255, 0.96)",
    btnLip: "#D4B39D",
    btnInk: "#853B10",
    btnShadow: "#7A4220",
    btnBorderTop: "rgba(255, 255, 255, 0.42)",
    btnBorderBottom: "rgba(138, 52, 14, 0.48)",
    snoozeBg: "rgba(255, 251, 248, 0.70)",
    snoozePressedBg: "rgba(248, 232, 220, 0.94)",
    snoozeBorder: "rgba(206, 170, 148, 0.42)",
    snoozeFg: "#7B4A2B",
  },
  evening: {
    isDark: false,
    skyTop: "#F6D9C7",
    skyMid: "#FDEFE6",
    skyBottom: "#FFF9F5",
    orbColor: "#F6BD94",
    orbOpacity: 0.62,
    bloomColor: "#FFD9B2",
    bloomEdge: "#F3AF7D",
    ink: "#281710",
    muted: "#755D50",
    meridiem: "#C5531E",
    chipBg: "rgba(255, 252, 248, 0.92)",
    chipBorder: "rgba(218, 144, 104, 0.30)",
    chipTopBevel: "rgba(255, 255, 255, 0.92)",
    chipFg: "#8B421A",
    rippleStroke: "rgba(226, 132, 82, 0.18)",
    moteColor: "#EA9A62",
    haloInner: "#F6C8A4",
    haloInnerOpacity: 0.34,
    haloMid: "#E88A58",
    haloMidOpacity: 0.09,
    shadowPool: "#94461C",
    shadowPoolOpacity: 0.13,
    ringTrack: "rgba(216, 123, 68, 0.09)",
    ringStart: "#F29E66",
    ringEnd: "#BF4A14",
    cardBg: "rgba(255, 250, 246, 0.88)",
    cardBorder: "rgba(226, 184, 162, 0.48)",
    cardTopBevel: "rgba(255, 255, 255, 0.94)",
    cardBottomLip: "rgba(196, 138, 108, 0.30)",
    cardShadow: "#7A3A18",
    cardGlow: "#F8D1B8",
    refColor: "#9A3C08",
    verseColor: "#8C3A08",
    takeawayColor: "#3D2B1F",
    dividerLine: "rgba(216, 123, 68, 0.34)",
    dividerDot: "#D87B44",
    btnStart: "#E56F32",
    btnEnd: "#BD4812",
    btnSurfaceTop: "#FFF3EA",
    btnSurfaceBottom: "#F9DFCE",
    btnFaceBorder: "rgba(255, 255, 255, 0.95)",
    btnLip: "#D7AC8F",
    btnInk: "#8C3A08",
    btnShadow: "#7D3B18",
    btnBorderTop: "rgba(255, 255, 255, 0.40)",
    btnBorderBottom: "rgba(138, 46, 10, 0.52)",
    snoozeBg: "rgba(255, 249, 244, 0.68)",
    snoozePressedBg: "rgba(250, 232, 218, 0.92)",
    snoozeBorder: "rgba(208, 158, 132, 0.42)",
    snoozeFg: "#824522",
  },
  // Bespoke Peaceful Night: warm candlelit sandalwood & smoked obsidian charcoal
  // (No cliché navy-purple gradients or neon yellow gold.)
  night: {
    isDark: true,
    skyTop: "#151210",
    skyMid: "#1B1613",
    skyBottom: "#110E0C",
    orbColor: "#C87D4E",
    orbOpacity: 0.16,
    bloomColor: "#C97E4D",
    bloomEdge: "#6A3B22",
    ink: "#F1E8DF",
    muted: "#A69588",
    meridiem: "#D99264",
    chipBg: "rgba(255, 242, 228, 0.06)",
    chipBorder: "rgba(226, 186, 152, 0.16)",
    chipTopBevel: "rgba(255, 244, 232, 0.12)",
    chipFg: "#E0BE9F",
    rippleStroke: "rgba(214, 146, 98, 0.14)",
    moteColor: "#D6A177",
    haloInner: "#CE8452",
    haloInnerOpacity: 0.18,
    haloMid: "#A86036",
    haloMidOpacity: 0.05,
    shadowPool: "#000000",
    shadowPoolOpacity: 0.45,
    ringTrack: "rgba(232, 194, 162, 0.09)",
    ringStart: "#E2A274",
    ringEnd: "#C25D26",
    cardBg: "rgba(31, 25, 21, 0.88)",
    cardBorder: "rgba(232, 198, 170, 0.11)",
    cardTopBevel: "rgba(255, 242, 228, 0.12)",
    cardBottomLip: "rgba(0, 0, 0, 0.45)",
    cardShadow: "#000000",
    cardGlow: "#B87046",
    refColor: "#CFA07B",
    verseColor: "#E8C3A4",
    takeawayColor: "#DDD2C8",
    dividerLine: "rgba(214, 160, 122, 0.24)",
    dividerDot: "#C98B62",
    btnStart: "#CC6229",
    btnEnd: "#A14415",
    btnSurfaceTop: "#2A221C",
    btnSurfaceBottom: "#221B17",
    btnFaceBorder: "rgba(232, 198, 170, 0.16)",
    btnLip: "#0E0B09",
    btnInk: "#EED6C0",
    btnShadow: "#000000",
    btnBorderTop: "rgba(255, 226, 200, 0.26)",
    btnBorderBottom: "rgba(74, 26, 8, 0.65)",
    snoozeBg: "rgba(255, 242, 228, 0.05)",
    snoozePressedBg: "rgba(255, 242, 228, 0.11)",
    snoozeBorder: "rgba(226, 194, 168, 0.16)",
    snoozeFg: "#CFC0B2",
  },
};

// ─── 1. Full-Bleed Living Time-of-Day Sky ─────────────────────────────────────
export function LivingTimeSky({
  palette,
  volumeProgress,
  holdProgress,
}: {
  palette: WakePalette;
  volumeProgress: number;
  holdProgress: SharedValue<number>;
}) {
  const clampedVol = Math.max(
    0.15,
    Math.min(1, Number.isFinite(volumeProgress) ? volumeProgress : 0.72),
  );
  const orbRadiusX = `${Math.round(52 + clampedVol * 24)}%`;
  const orbRadiusY = `${Math.round(24 + clampedVol * 14)}%`;
  const orbOp = Math.min(
    palette.isDark ? 0.24 : 0.78,
    palette.orbOpacity * (0.62 + clampedVol * 0.52),
  );

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: holdProgress.value * (palette.isDark ? 0.42 : 0.62),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id="wakeSkyLin" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={palette.skyTop} />
            <Stop offset="50%" stopColor={palette.skyMid} />
            <Stop offset="100%" stopColor={palette.skyBottom} />
          </LinearGradient>
          <RadialGradient
            id="wakeSkyOrb"
            cx="50%"
            cy="39%"
            rx={orbRadiusX}
            ry={orbRadiusY}
          >
            <Stop
              offset="0%"
              stopColor={palette.orbColor}
              stopOpacity={orbOp}
            />
            <Stop
              offset="56%"
              stopColor={palette.orbColor}
              stopOpacity={orbOp * 0.26}
            />
            <Stop offset="100%" stopColor={palette.skyMid} stopOpacity="0" />
          </RadialGradient>
          {palette.isDark && (
            <RadialGradient
              id="wakeHearthLow"
              cx="50%"
              cy="100%"
              rx="80%"
              ry="34%"
            >
              <Stop offset="0%" stopColor="#3B2518" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#110E0C" stopOpacity="0" />
            </RadialGradient>
          )}
        </Defs>
        <Rect width="390" height="844" fill="url(#wakeSkyLin)" />
        <Rect width="390" height="844" fill="url(#wakeSkyOrb)" />
        {palette.isDark && (
          <Rect width="390" height="844" fill="url(#wakeHearthLow)" />
        )}
      </Svg>

      {/* Hold-synchronized warm awakening bloom */}
      <Animated.View style={[StyleSheet.absoluteFill, bloomStyle]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient
              id="wakeHoldBloom"
              cx="50%"
              cy="40%"
              rx="68%"
              ry="42%"
            >
              <Stop
                offset="0%"
                stopColor={palette.bloomColor}
                stopOpacity="0.72"
              />
              <Stop
                offset="52%"
                stopColor={palette.bloomEdge}
                stopOpacity="0.26"
              />
              <Stop offset="100%" stopColor={palette.skyMid} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="390" height="844" fill="url(#wakeHoldBloom)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ─── 2. Gentle 3-Bar Ringing Soundwave Indicator ──────────────────────────────
export function RingingWaveBars({
  color,
  active,
  motion,
}: {
  color: string;
  active: boolean;
  motion: boolean;
}) {
  if (!active) return null;
  return (
    <View style={[styles.waveWrap, { borderLeftColor: `${color}30` }]}>
      <WaveBar color={color} delay={0} motion={motion} />
      <WaveBar color={color} delay={220} motion={motion} />
      <WaveBar color={color} delay={440} motion={motion} />
    </View>
  );
}

function WaveBar({
  color,
  delay,
  motion,
}: {
  color: string;
  delay: number;
  motion: boolean;
}) {
  const scale = useSharedValue(0.45);
  useEffect(() => {
    if (!motion) {
      cancelAnimation(scale);
      scale.value = 0.65;
      return;
    }
    scale.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 540, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.36, {
            duration: 540,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(scale);
  }, [delay, motion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scale.value }],
  }));

  return (
    <Animated.View
      style={[styles.waveBar, { backgroundColor: color }, animStyle]}
    />
  );
}

// ─── 3. Awakening Aura, Pulse Ripples, Motes & Hold Charge Arc ───────────────
const MOTE_SPECS = [
  { x: 0.11, y: 0.66, r: 2.2, dx: 8, dy: -66, dur: 6400, delay: 0 },
  { x: 0.22, y: 0.78, r: 1.7, dx: 10, dy: -58, dur: 7600, delay: 1400 },
  { x: 0.86, y: 0.64, r: 2.4, dx: -8, dy: -74, dur: 7000, delay: 600 },
  { x: 0.79, y: 0.78, r: 1.6, dx: -6, dy: -60, dur: 8200, delay: 2200 },
  { x: 0.16, y: 0.42, r: 1.8, dx: 9, dy: -50, dur: 6800, delay: 2800 },
  { x: 0.83, y: 0.4, r: 1.9, dx: -9, dy: -54, dur: 7400, delay: 3400 },
  { x: 0.44, y: 0.82, r: 1.5, dx: 4, dy: -64, dur: 8800, delay: 900 },
  { x: 0.62, y: 0.77, r: 2.0, dx: -5, dy: -62, dur: 7900, delay: 3900 },
] as const;

export function AwakeningAura({
  size,
  palette,
  ringing,
  volumeProgress,
  holdProgress,
  motion,
  children,
}: {
  size: number;
  palette: WakePalette;
  ringing: boolean;
  volumeProgress: number;
  holdProgress: SharedValue<number>;
  motion: boolean;
  children: React.ReactNode;
}) {
  const clampedVol = Math.max(
    0.15,
    Math.min(1, Number.isFinite(volumeProgress) ? volumeProgress : 0.72),
  );
  const half = size / 2;

  const aruMotionStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -holdProgress.value * 7 },
      { scale: 1 + holdProgress.value * 0.055 },
    ],
  }));

  return (
    <View style={[styles.auraStage, { width: size, height: size }]}>
      {/* Feathered central dawn/candlelit aura core */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: palette.isDark
              ? 0.55 + clampedVol * 0.35
              : 0.5 + clampedVol * 0.5,
          },
        ]}
        pointerEvents="none"
      >
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Defs>
            <RadialGradient
              id="wakeHaloCore"
              cx="50%"
              cy="48%"
              rx="48%"
              ry="48%"
            >
              <Stop
                offset="0%"
                stopColor={palette.haloInner}
                stopOpacity={palette.haloInnerOpacity}
              />
              <Stop
                offset="48%"
                stopColor={palette.haloMid}
                stopOpacity={palette.haloMidOpacity}
              />
              <Stop offset="100%" stopColor={palette.haloMid} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="wakeShadowPool"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor={palette.shadowPool}
                stopOpacity={palette.shadowPoolOpacity}
              />
              <Stop
                offset="100%"
                stopColor={palette.shadowPool}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          <Circle
            cx={half}
            cy={half}
            r={half * 0.96}
            fill="url(#wakeHaloCore)"
          />
          <Ellipse
            cx={half}
            cy={size * 0.865}
            rx={size * 0.25}
            ry={size * 0.048}
            fill="url(#wakeShadowPool)"
          />
        </Svg>
      </View>

      {/* Ultra-soft concentric ringing ripples */}
      {ringing && motion && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <SoftRipple
            size={size}
            stroke={palette.rippleStroke}
            delay={0}
            peak={palette.isDark ? 0.34 : 0.42}
          />
          <SoftRipple
            size={size}
            stroke={palette.rippleStroke}
            delay={1600}
            peak={palette.isDark ? 0.3 : 0.38}
          />
          <SoftRipple
            size={size}
            stroke={palette.rippleStroke}
            delay={3200}
            peak={palette.isDark ? 0.28 : 0.35}
          />
        </View>
      )}

      {/* Drifting dust motes (sparse & calm) */}
      {motion && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {(palette.isDark ? MOTE_SPECS.slice(0, 5) : MOTE_SPECS).map(
            (m, idx) => (
              <FloatingMote
                key={idx}
                x={m.x * size}
                y={m.y * size}
                r={m.r}
                dx={m.dx}
                dy={m.dy}
                dur={m.dur}
                delay={m.delay}
                color={palette.moteColor}
                peak={palette.isDark ? 0.45 : 0.68}
              />
            ),
          )}
        </View>
      )}

      {/* Hero Aru Mascot */}
      <Animated.View style={[styles.aruContainer, aruMotionStyle]}>
        {children}
      </Animated.View>
    </View>
  );
}

function SoftRipple({
  size,
  stroke,
  delay,
  peak,
}: {
  size: number;
  stroke: string;
  delay: number;
  peak: number;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: 4800, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(progress);
  }, [delay, progress]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = p < 0.2 ? (p / 0.2) * peak : ((1 - p) / 0.8) * peak;
    return {
      opacity,
      transform: [{ scale: 0.6 + p * 0.68 }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.ripple,
        {
          width: size * 0.84,
          height: size * 0.84,
          borderRadius: size * 0.42,
          borderColor: stroke,
        },
        animStyle,
      ]}
    />
  );
}

function FloatingMote({
  x,
  y,
  r,
  dx,
  dy,
  dur,
  delay,
  color,
  peak,
}: {
  x: number;
  y: number;
  r: number;
  dx: number;
  dy: number;
  dur: number;
  delay: number;
  color: string;
  peak: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: dur, easing: Easing.inOut(Easing.ease) }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(t);
  }, [delay, dur, t]);

  const animStyle = useAnimatedStyle(() => {
    const p = t.value;
    const opacity =
      p < 0.2 ? (p / 0.2) * peak : p > 0.78 ? ((1 - p) / 0.22) * peak : peak;
    return {
      opacity,
      transform: [
        { translateX: p * dx },
        { translateY: p * dy },
        { scale: 0.7 + p * 0.45 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: x - r,
          top: y - r,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          backgroundColor: color,
        },
        animStyle,
      ]}
    />
  );
}

// ─── 4. Native-Feel Swipe Up to Snooze Pill (Tap & A11y Fallback Included) ───
const SNOOZE_THRESHOLD = 60;
const SNOOZE_MAX_UP = 86;

export function SwipeUpSnoozePill({
  palette,
  label,
  releaseLabel,
  swipeHint,
  disabled,
  compact,
  motion,
  onDragStart,
  onSnooze,
}: {
  palette: WakePalette;
  label: string;
  releaseLabel: string;
  swipeHint: string;
  disabled: boolean;
  compact: boolean;
  motion: boolean;
  onDragStart?: () => void;
  onSnooze: () => void;
}) {
  const dragY = useSharedValue(0);
  const dragging = useSharedValue(0);
  const pillOpacity = useSharedValue(1);
  const crossedRef = useSharedValue(0);
  const [readyToRelease, setReadyToRelease] = useState(false);

  // Restore pill cleanly if snooze fails and screen re-enables
  useEffect(() => {
    if (!disabled) {
      pillOpacity.set(withTiming(1, { duration: 220 }));
      dragY.set(withSpring(0, { damping: 16, stiffness: 260 }));
      dragging.set(0);
      crossedRef.set(0);
    }
  }, [disabled, pillOpacity, dragY, dragging, crossedRef]);

  // Subtle pulsing upward chevron hint at rest
  const chevY = useSharedValue(0);
  const chevOp = useSharedValue(0.62);
  useEffect(() => {
    if (!motion || disabled) {
      cancelAnimation(chevY);
      cancelAnimation(chevOp);
      chevY.set(0);
      chevOp.set(0.45);
      return;
    }
    chevY.set(
      withRepeat(
        withSequence(
          withTiming(-3.5, {
            duration: 1050,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(1.5, {
            duration: 1050,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        false,
      ),
    );
    chevOp.set(
      withRepeat(
        withSequence(
          withTiming(0.88, {
            duration: 1050,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(0.32, {
            duration: 1050,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        false,
      ),
    );
    return () => {
      cancelAnimation(chevY);
      cancelAnimation(chevOp);
    };
  }, [motion, disabled, chevY, chevOp]);

  const notifyThreshold = (ready: boolean) => {
    setReadyToRelease(ready);
    try {
      void Haptics.impactAsync(
        ready
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light,
      );
    } catch {}
  };

  const handleStart = () => {
    onDragStart?.();
  };

  const commitSnooze = () => {
    setReadyToRelease(false);
    onSnooze();
  };

  const panGesture = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetY([-6, 6])
    .failOffsetX([-26, 26])
    .onStart(() => {
      "worklet";
      dragging.set(1);
      crossedRef.set(0);
      scheduleOnRN(handleStart);
    })
    .onUpdate((e) => {
      "worklet";
      const raw = -e.translationY;
      // Gentle rubber-band resistance above threshold and below rest
      const clamped =
        raw <= 0
          ? Math.max(-8, raw * 0.14)
          : raw <= SNOOZE_THRESHOLD
            ? raw
            : Math.min(
                SNOOZE_MAX_UP,
                SNOOZE_THRESHOLD + (raw - SNOOZE_THRESHOLD) * 0.35,
              );
      dragY.set(clamped);

      const isReady = clamped >= SNOOZE_THRESHOLD ? 1 : 0;
      if (isReady !== crossedRef.value) {
        crossedRef.set(isReady);
        scheduleOnRN(notifyThreshold, isReady === 1);
      }
    })
    .onEnd(() => {
      "worklet";
      dragging.set(0);
      if (dragY.value >= SNOOZE_THRESHOLD) {
        dragY.set(
          withTiming(SNOOZE_MAX_UP, {
            duration: 170,
            easing: Easing.out(Easing.cubic),
          }),
        );
        pillOpacity.set(withTiming(0, { duration: 170 }));
        scheduleOnRN(commitSnooze);
      } else {
        if (crossedRef.value === 1) {
          crossedRef.set(0);
          scheduleOnRN(notifyThreshold, false);
        }
        dragY.set(withSpring(0, { damping: 16, stiffness: 260 }));
      }
    })
    .onFinalize(() => {
      "worklet";
      if (dragging.value === 1) {
        dragging.set(0);
        dragY.set(withSpring(0, { damping: 16, stiffness: 260 }));
        if (crossedRef.value === 1) {
          crossedRef.set(0);
          scheduleOnRN(notifyThreshold, false);
        }
      }
    });

  const pillAnimStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, dragY.value / SNOOZE_THRESHOLD));
    return {
      opacity: pillOpacity.value,
      transform: [{ translateY: -dragY.value }, { scale: 1 + progress * 0.03 }],
    };
  });

  const trackAnimStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, dragY.value / SNOOZE_THRESHOLD));
    return {
      opacity: dragging.value > 0 || dragY.value > 2 ? 0.3 + progress * 0.7 : 0,
    };
  });

  const fillAnimStyle = useAnimatedStyle(() => ({
    height: (compact ? 44 : 46) + Math.max(0, dragY.value),
  }));

  const chevAnimStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, dragY.value / SNOOZE_THRESHOLD));
    return {
      opacity:
        dragging.value > 0 ? Math.max(0, 1 - progress * 1.5) : chevOp.value,
      transform: [{ translateY: chevY.value }],
    };
  });

  const readyBg = palette.isDark
    ? "rgba(204, 98, 41, 0.28)"
    : "rgba(229, 107, 39, 0.14)";
  const readyBorder = palette.isDark
    ? "rgba(226, 162, 116, 0.56)"
    : "rgba(217, 99, 31, 0.46)";
  const readyFg = palette.isDark ? "#F2D5BC" : "#9E3E0B";
  const trackBg = palette.isDark
    ? "rgba(255, 242, 228, 0.06)"
    : "rgba(216, 123, 68, 0.08)";
  const trackBorder = palette.isDark
    ? "rgba(226, 194, 168, 0.18)"
    : "rgba(216, 123, 68, 0.22)";
  const trackFill = palette.isDark
    ? "rgba(214, 146, 98, 0.20)"
    : "rgba(229, 107, 39, 0.14)";

  return (
    <View style={[styles.snoozeWrap, compact && styles.snoozeWrapCompact]}>
      {/* Vertical capsule track that fades in smoothly while dragging */}
      <Animated.View
        style={[
          styles.snoozeTrack,
          { backgroundColor: trackBg, borderColor: trackBorder },
          trackAnimStyle,
        ]}
        pointerEvents="none"
      >
        <Animated.View
          style={[
            styles.snoozeTrackFill,
            { backgroundColor: trackFill },
            fillAnimStyle,
          ]}
        />
        <TextR style={[styles.snoozeTrackLabel, { color: palette.snoozeFg }]}>
          {swipeHint}
        </TextR>
      </Animated.View>

      {/* Calm pulsing upward chevron cue */}
      <Animated.View
        style={[styles.snoozeChevron, chevAnimStyle]}
        pointerEvents="none"
      >
        <ChevronUp size={15} color={palette.snoozeFg} strokeWidth={2.1} />
      </Animated.View>

      {/* Swipe-up draggable + tappable Snooze pill */}
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.snoozePillOuter, pillAnimStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={swipeHint}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => {
              onDragStart?.();
              onSnooze();
            }}
            style={({ pressed }) => [
              styles.snoozePill,
              compact && styles.snoozePillCompact,
              {
                backgroundColor: readyToRelease
                  ? readyBg
                  : pressed && !disabled
                    ? palette.snoozePressedBg
                    : palette.snoozeBg,
                borderColor: readyToRelease
                  ? readyBorder
                  : palette.snoozeBorder,
              },
              disabled && styles.snoozePillDisabled,
            ]}
          >
            <Clock
              size={compact ? 15 : 16}
              color={readyToRelease ? readyFg : palette.snoozeFg}
              strokeWidth={2.2}
              style={{ flexShrink: 0 }}
            />
            <TextR
              style={[
                styles.snoozePillText,
                compact && styles.snoozePillTextCompact,
                { color: readyToRelease ? readyFg : palette.snoozeFg },
              ]}
            >
              {readyToRelease ? releaseLabel : label}
            </TextR>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  auraStage: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  aruContainer: {
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  ripple: {
    position: "absolute",
    alignSelf: "center",
    top: "8%",
    borderWidth: 1,
  },
  waveWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.2,
    paddingLeft: 8,
    marginLeft: 2,
    borderLeftWidth: 1,
    height: 12,
  },
  waveBar: {
    width: 2,
    height: 10,
    borderRadius: 2,
  },
  snoozeWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingTop: 14,
    position: "relative",
  },
  snoozeWrapCompact: {
    paddingTop: 12,
  },
  snoozeTrack: {
    position: "absolute",
    bottom: 0,
    width: 244,
    maxWidth: "88%",
    height: 122,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
  },
  snoozeTrackFill: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 999,
  },
  snoozeTrackLabel: {
    marginTop: 10,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "600",
    opacity: 0.82,
    textAlign: "center",
  },
  snoozeChevron: {
    marginBottom: -2,
  },
  snoozePillOuter: {
    zIndex: 4,
  },
  snoozePill: {
    minHeight: 46,
    borderRadius: 23,
    paddingHorizontal: 22,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
  snoozePillCompact: {
    minHeight: 44,
    paddingHorizontal: 20,
  },
  snoozePillDisabled: {
    opacity: 0.5,
  },
  snoozePillText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "600",
    textAlign: "center",
  },
  snoozePillTextCompact: {
    fontSize: 13.5,
    lineHeight: 19,
  },
});
