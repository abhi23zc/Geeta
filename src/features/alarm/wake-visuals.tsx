import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { ChevronRight, Clock } from "lucide-react-native";
import React, { memo, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Mask,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Image as SvgImage,
} from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { TextR } from "@/components/ritual-ui";
import { smoothSunrise, sunriseSceneFrame } from "./sunrise-motion";

// The approved preview uses a warm, dark foreground throughout the sunrise,
// keeping the clock, scripture and alarm controls readable against the bright horizon.
export const SUNRISE_PALETTE = {
  isDark: true,
  skyBottom: "#302320",
  ink: "#FFF3E1",
  muted: "#F3D9BF",
  meridiem: "#F6C185",
  chipBg: "#4B342B79",
  chipBorder: "#F6D4AE37",
  chipFg: "#FFE5C6",
  cardBorder: "#F1C99A37",
  cardShadow: "#1C120D",
  refColor: "#F6C38B",
  verseColor: "#FFF1DC",
  takeawayColor: "#FCE4CD",
  dividerLine: "#E7BA8E38",
  dividerDot: "#E5AB72",
  btnStart: "#EDC08E",
  btnEnd: "#F3D0A3",
  btnSurface: "#F9E6CA",
  btnFaceBorder: "#FFF2DF",
  btnHighlight: "#FFFFFF",
  btnBevelBottom: "#C79A6B",
  btnInk: "#6B3D18",
  btnShadow: "#1C120D",
  snoozeBg: "#F0C08C0F",
  snoozePressedBg: "#F0C08C20",
  snoozeBorder: "#E1BA9240",
  snoozeFg: "#F2DAC2",
};
export type WakePalette = typeof SUNRISE_PALETTE;

const TEMPLE_LANDSCAPE = require("@/assets/images/auth-sunrise-bg.jpg");
const SUN_SIZE = 56;
const SUN_GLOW_SIZE = 238;

function SkyGradient({ light }: { light: boolean }) {
  const id = light ? "sunriseSkyDay" : "sunriseSkyNight";
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={light ? "#483138" : "#28212C"} />
          <Stop offset="21%" stopColor={light ? "#A16E59" : "#4D3846"} />
          <Stop offset="48%" stopColor={light ? "#FBD19C" : "#98604F"} />
          <Stop offset="64%" stopColor="#4A302A" />
          <Stop offset="83%" stopColor="#35251F" />
          <Stop offset="100%" stopColor="#211A17" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={"url(#" + id + ")"} />
    </Svg>
  );
}

// Match the HTML's cover crop. The original artwork has a small painted sun;
// masking that spot lets the animated sun emerge from the same landscape.
const TempleLandscape = memo(function TempleLandscape({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const scale = Math.max(width / 756, height / 1344);
  const imageWidth = 756 * scale;
  const imageHeight = 1344 * scale;
  const sunX = imageWidth * 0.776 - (imageWidth - width) / 2;
  const sunY = imageHeight * 0.437 - (imageHeight - height) / 2;

  return (
    <Svg width={width} height={height} viewBox={"0 0 " + width + " " + height}>
      <Defs>
        <LinearGradient id="landscapeFade" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#000000" />
          <Stop offset="9%" stopColor="#000000" />
          <Stop offset="25%" stopColor="#FFFFFF" />
          <Stop offset="68%" stopColor="#FFFFFF" />
          <Stop offset="94%" stopColor="#000000" />
          <Stop offset="100%" stopColor="#000000" />
        </LinearGradient>
        <RadialGradient
          id="paintedSunHole"
          cx={(sunX / width) * 100 + "%"}
          cy={(sunY / height) * 100 + "%"}
          rx="21%"
          ry="14%"
        >
          <Stop offset="0%" stopColor="#000000" />
          <Stop offset="40%" stopColor="#000000" />
          <Stop offset="65%" stopColor="#000000" stopOpacity={0.9} />
          <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
        <Mask
          id="templeLandscapeMask"
          maskType="luminance"
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={width}
          height={height}
        >
          <Rect width={width} height={height} fill="url(#landscapeFade)" />
          <Rect width={width} height={height} fill="url(#paintedSunHole)" />
        </Mask>
      </Defs>
      <SvgImage
        href={TEMPLE_LANDSCAPE}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid slice"
        mask="url(#templeLandscapeMask)"
      />
    </Svg>
  );
});

function SkyHorizonGlow() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id="skyHorizonGlow" cx="76%" cy="44%" rx="75%" ry="61%">
          <Stop stopColor="#FFD9A7" stopOpacity={0.35} />
          <Stop offset="26%" stopColor="#E5A86D" stopOpacity={0.21} />
          <Stop offset="61%" stopColor="#E5A86D" stopOpacity={0} />
          <Stop offset="100%" stopColor="#E5A86D" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#skyHorizonGlow)" />
    </Svg>
  );
}

function HorizonHaze() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id="horizonHaze" cx="77%" cy="51%" rx="75%" ry="47%">
          <Stop stopColor="#FFE5B6" stopOpacity={0.4} />
          <Stop offset="42%" stopColor="#EDAF7B" stopOpacity={0.14} />
          <Stop offset="100%" stopColor="#EDAF7B" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#horizonHaze)" />
    </Svg>
  );
}

function DawnClouds() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 500 170"
      preserveAspectRatio="none"
    >
      <Defs>
        <RadialGradient id="cloudWisps">
          <Stop stopColor="#FFEACB" stopOpacity={0.48} />
          <Stop offset="55%" stopColor="#FFE4BC" stopOpacity={0.2} />
          <Stop offset="100%" stopColor="#FFE9CE" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={160} cy={71} rx={180} ry={20} fill="url(#cloudWisps)" />
      <Ellipse cx={290} cy={102} rx={140} ry={17} fill="url(#cloudWisps)" />
      <Ellipse cx={425} cy={60} rx={120} ry={15} fill="url(#cloudWisps)" />
    </Svg>
  );
}

function SunGlow() {
  const radius = SUN_GLOW_SIZE / 2;
  return (
    <Svg width={SUN_GLOW_SIZE} height={SUN_GLOW_SIZE}>
      <Defs>
        <RadialGradient id="risingSunGlow">
          <Stop stopColor="#FFEDAF" />
          <Stop offset="16%" stopColor="#FFC16B" stopOpacity={0.57} />
          <Stop offset="28%" stopColor="#FFAD58" stopOpacity={0.38} />
          <Stop offset="43%" stopColor="#EF9D60" stopOpacity={0.2} />
          <Stop offset="70%" stopColor="#EF9D60" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={radius} cy={radius} r={radius} fill="url(#risingSunGlow)" />
    </Svg>
  );
}

function SunDisk() {
  return (
    <Svg width={SUN_GLOW_SIZE} height={SUN_GLOW_SIZE}>
      <Defs>
        <RadialGradient id="sunOuterBloom">
          <Stop stopColor="#FFF2B9" stopOpacity={0.69} />
          <Stop offset="25%" stopColor="#FFD18B" stopOpacity={0.51} />
          <Stop offset="65%" stopColor="#F6B15D" stopOpacity={0.24} />
          <Stop offset="100%" stopColor="#F6B15D" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="risingSunDisk" cx="50%" cy="41%" r="75%">
          <Stop stopColor="#FFFbed" />
          <Stop offset="48%" stopColor="#FFF4C7" />
          <Stop offset="79%" stopColor="#FFDC8F" />
          <Stop offset="100%" stopColor="#FCB25D" />
        </RadialGradient>
      </Defs>
      <Circle cx={119} cy={119} r={112} fill="url(#sunOuterBloom)" />
      <Circle cx={119} cy={119} r={SUN_SIZE / 2} fill="url(#risingSunDisk)" />
    </Svg>
  );
}

function WaterReflection() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 90 180"
      preserveAspectRatio="none"
    >
      <Defs>
        <RadialGradient id="reflectionGlow" cx="50%" cy="21%" rx="45%" ry="65%">
          <Stop stopColor="#FFDC9E" stopOpacity={0.8} />
          <Stop offset="55%" stopColor="#FEB36E" stopOpacity={0.4} />
          <Stop offset="100%" stopColor="#FFCF8B" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={45} cy={75} rx={25} ry={105} fill="url(#reflectionGlow)" />
    </Svg>
  );
}

function WaterGlints() {
  return (
    <Svg width={125} height={132} viewBox="0 0 125 132">
      <Defs>
        <LinearGradient id="glintEdge" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop stopColor="#FFF0BC" stopOpacity={0} />
          <Stop offset="50%" stopColor="#FFF0BC" stopOpacity={0.72} />
          <Stop offset="100%" stopColor="#FFF0BC" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {Array.from({ length: 9 }, (_, index) => {
        const width = 20 + index * 6;
        return (
          <Rect
            key={index}
            x={(125 - width) / 2}
            y={index * 13 + 2}
            width={width}
            height={index % 3 === 0 ? 1.5 : 1}
            rx={0.75}
            fill="url(#glintEdge)"
            opacity={0.85 - index * 0.08}
          />
        );
      })}
    </Svg>
  );
}

function SceneScrim() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="sceneScrim" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#1A1417" stopOpacity={0.52} />
          <Stop offset="18%" stopColor="#1A1417" stopOpacity={0.36} />
          <Stop offset="35%" stopColor="#1A1417" stopOpacity={0} />
          <Stop offset="53%" stopColor="#2B1C17" stopOpacity={0} />
          <Stop offset="62%" stopColor="#2B1C17" stopOpacity={0.14} />
          <Stop offset="76%" stopColor="#2A1B16" stopOpacity={0.84} />
          <Stop offset="92%" stopColor="#291E19" stopOpacity={0.97} />
          <Stop offset="100%" stopColor="#281D18" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#sceneScrim)" />
    </Svg>
  );
}

/** Native layers follow the same timeline and geometry as the HTML preview. */
export const SunriseScene = memo(function SunriseScene({
  sunrise,
  motion,
}: {
  sunrise: SharedValue<number>;
  motion: boolean;
}) {
  const window = useWindowDimensions();
  const [bounds, setBounds] = useState({
    width: window.width,
    height: window.height,
  });
  const { width, height } = bounds;
  const layerWidth = Math.max(1, width / 2);
  const layerHeight = Math.max(1, height / 2);
  const softLayer = {
    position: "absolute" as const,
    left: 0,
    top: 0,
    width: layerWidth,
    height: layerHeight,
    transformOrigin: "left top",
    transform: [{ scale: 2 }],
  };
  const frame = useDerivedValue(() => sunriseSceneFrame(sunrise.value));
  const drift = useSharedValue(0);
  useEffect(() => {
    if (!motion) {
      cancelAnimation(drift);
      return;
    }
    drift.value = 0;
    drift.value = withRepeat(
      withTiming(1, { duration: 62_832, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(drift);
  }, [drift, motion]);

  const skyStyle = useAnimatedStyle(() => ({ opacity: frame.value.mix }));
  const supportsSaturation = Platform.OS !== "ios";
  const landscapeStyle = useAnimatedStyle(() => ({
    opacity: frame.value.landscapeOpacity,
    filter: supportsSaturation
      ? [{ brightness: frame.value.landscapeBrightness }, { saturate: 0.86 }]
      : [{ brightness: frame.value.landscapeBrightness }],
  }));
  const hazeStyle = useAnimatedStyle(() => ({ opacity: frame.value.sunGlow }));
  const cloudStyle = useAnimatedStyle(() => ({
    opacity: 0.15 + 0.19 * sunrise.value,
    transform: [
      { translateX: motion ? Math.sin(drift.value * 2 * Math.PI) * 10 : 0 },
    ],
  }));
  const sunStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: height * frame.value.sunY - SUN_GLOW_SIZE / 2 }],
  }));
  const sunFadeStyle = useAnimatedStyle(() => ({
    opacity:
      Math.max(0, Math.min(1, (0.58 - frame.value.sunY) / 0.06)) *
      (0.4 + 0.6 * sunrise.value),
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: frame.value.sunGlow }));
  const reflectionStyle = useAnimatedStyle(() => ({
    opacity: sunrise.value * 0.66,
  }));
  const glintStyle = useAnimatedStyle(() => ({
    opacity: sunrise.value * 0.58,
    transform: [
      { translateY: motion ? Math.sin(drift.value * 25 * Math.PI) * 3 : 0 },
    ],
  }));
  return (
    <View
      pointerEvents="none"
      style={styles.scene}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0) {
          setBounds((current) =>
            current.width === layout.width && current.height === layout.height
              ? current
              : { width: layout.width, height: layout.height },
          );
        }
      }}
    >
      <View style={softLayer}>
        <SkyGradient light={false} />
      </View>
      <Animated.View style={[softLayer, skyStyle]}>
        <SkyGradient light />
      </Animated.View>
      <Animated.View style={[softLayer, hazeStyle]}>
        <SkyHorizonGlow />
      </Animated.View>
      <Animated.View style={[softLayer, landscapeStyle]}>
        <TempleLandscape width={layerWidth} height={layerHeight} />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: height * 0.25,
            left: -width * 0.16,
            width: width * 1.3,
            height: 170,
          },
          cloudStyle,
        ]}
      >
        <DawnClouds />
      </Animated.View>
      <Animated.View style={[softLayer, hazeStyle]}>
        <HorizonHaze />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: height * 0.53,
            left: width * 0.79 - 45,
            width: 90,
            height: height * 0.21,
          },
          reflectionStyle,
        ]}
      >
        <WaterReflection />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: height * 0.53,
            left: width * 0.79 - 62.5,
            width: 125,
            height: 132,
          },
          glintStyle,
        ]}
      >
        <WaterGlints />
      </Animated.View>
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width,
          height: height * 0.58,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={[
            {
              position: "absolute",
              left: width * 0.79 - SUN_GLOW_SIZE / 2,
              width: SUN_GLOW_SIZE,
              height: SUN_GLOW_SIZE,
            },
            sunStyle,
          ]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
            <SunGlow />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, sunFadeStyle]}>
            <SunDisk />
          </Animated.View>
        </Animated.View>
      </View>
      <View style={softLayer}>
        <SceneScrim />
      </View>
    </View>
  );
});

const WAKE_COMPANION = require("@/assets/aru/video/transparent-optimized/aru_wake_welcome.webp");

export function WakeCompanion({
  height,
  width,
  motion,
}: {
  height: number;
  width: number;
  motion: boolean;
}) {
  const image = useRef<Image>(null);
  useEffect(() => {
    const view = image.current;
    if (!view) return;
    void (motion ? view.startAnimating() : view.stopAnimating()).catch(
      () => undefined,
    );
    return () => {
      void view.stopAnimating().catch(() => undefined);
    };
  }, [motion]);
  return (
    <Image
      ref={image}
      source={WAKE_COMPANION}
      style={{ width, height }}
      contentFit="contain"
      autoplay={motion}
      accessible={false}
    />
  );
}

/** The final warm wash connects the hold action to the next ritual screen. */
export function AwakeningTransition({
  progress,
  holdProgress,
  motion,
  label,
}: {
  progress: SharedValue<number>;
  holdProgress: SharedValue<number>;
  motion: boolean;
  label: string;
}) {
  const style = useAnimatedStyle(() => {
    // Start the bloom just before confirmation, so a fast native handoff
    // still has a visible warm crossfade without delaying the alarm stop.
    const anticipation = motion
      ? Math.max(0, (holdProgress.value - 0.84) / 0.16)
      : 0;
    const warmWash = 0.2 * anticipation * anticipation * (3 - 2 * anticipation);
    return { opacity: Math.max(progress.value, warmWash) };
  });
  const statusStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, (progress.value - 0.55) / 0.45),
  }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.awakeningWash, style]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient
            id="wakeTransitionWash"
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <Stop stopColor="#FFF2DF" />
            <Stop offset="100%" stopColor="#FFFBF5" />
          </LinearGradient>
          <RadialGradient
            id="wakeTransitionLight"
            cx="50%"
            cy="35%"
            rx="68%"
            ry="45%"
          >
            <Stop stopColor="#FFF5C8" />
            <Stop offset="55%" stopColor="#FFE4B8" stopOpacity={0.7} />
            <Stop offset="100%" stopColor="#FFE4B8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="390" height="844" fill="url(#wakeTransitionWash)" />
        <Rect width="390" height="844" fill="url(#wakeTransitionLight)" />
      </Svg>
      <Animated.View style={[styles.washStatus, statusStyle]}>
        <Svg width={38} height={38} viewBox="0 0 32 32">
          <Path
            d="M16 24C5 24 2 16 3 11c7 1 12 6 13 13Zm0 0c11 0 14-8 13-13-7 1-12 6-13 13Zm0 0C8 18 11 8 16 4c5 4 8 14 0 20ZM9 28h14"
            fill="none"
            stroke="#9D542B"
            strokeWidth={1.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <TextR style={styles.washLabel}>{label}</TextR>
      </Animated.View>
    </Animated.View>
  );
}

const MOTES = [
  { x: 0.09, y: 0.76, offset: 0 },
  { x: 0.19, y: 0.51, offset: 1.19 },
  { x: 0.8, y: 0.74, offset: 2.38 },
  { x: 0.9, y: 0.46, offset: 3.57 },
  { x: 0.15, y: 0.85, offset: 4.76 },
  { x: 0.85, y: 0.88, offset: 5.95 },
  { x: 0.48, y: 0.91, offset: 7.14 },
];

function SunriseMote({
  x,
  y,
  offset,
  clock,
  sunrise,
}: {
  x: number;
  y: number;
  offset: number;
  clock: SharedValue<number>;
  sunrise: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const t = (clock.value + offset) % 1;
    return {
      opacity:
        Math.sin(Math.PI * t) * (0.18 + 0.47 * smoothSunrise(sunrise.value)),
      transform: [
        { translateX: Math.sin(t * Math.PI * 2 + offset) * 7 },
        { translateY: -45 * t },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.mote, { left: `${x * 100}%`, top: `${y * 100}%` }, style]}
    />
  );
}

export const SunriseHero = memo(function SunriseHero({
  width,
  height,
  sunrise,
  holdProgress,
  motion,
  children,
}: {
  width: number;
  height: number;
  sunrise: SharedValue<number>;
  holdProgress: SharedValue<number>;
  motion: boolean;
  children: React.ReactNode;
}) {
  const particles = useSharedValue(0);
  useEffect(() => {
    if (!motion) {
      cancelAnimation(particles);
      return;
    }
    particles.value = 0;
    particles.value = withRepeat(
      withTiming(1, { duration: 8000, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(particles);
  }, [motion, particles]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.45 + 0.55 * sunrise.value,
    transform: [{ scale: 0.94 + 0.13 * sunrise.value }],
  }));
  const aru = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (motion ? holdProgress.value * 0.023 : 0) }],
  }));
  const scale = height / 285;
  return (
    <View pointerEvents="none" style={[styles.auraStage, { width, height }]}>
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 18 * scale,
            width: 263 * scale,
            height: 240 * scale,
          },
          halo,
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 263 240">
          <Defs>
            <RadialGradient id="sunriseAruHalo">
              <Stop stopColor="#FFCC81" stopOpacity={0.43} />
              <Stop offset="36%" stopColor="#EAA361" stopOpacity={0.22} />
              <Stop offset="69%" stopColor="#EAA361" stopOpacity={0} />
              <Stop offset="100%" stopColor="#EAA361" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={131.5}
            cy={120}
            rx={131.5}
            ry={120}
            fill="url(#sunriseAruHalo)"
          />
        </Svg>
      </Animated.View>
      {motion && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
        >
          {MOTES.map((m, index) => (
            <SunriseMote
              key={index}
              {...m}
              clock={particles}
              sunrise={sunrise}
            />
          ))}
        </View>
      )}
      <View
        style={{
          position: "absolute",
          bottom: 18 * scale,
          width: 174 * scale,
          height: 17 * scale,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 174 17">
          <Defs>
            <RadialGradient id="sunriseGround">
              <Stop stopColor="#21130D" stopOpacity={0.7} />
              <Stop offset="69%" stopColor="#21130D" stopOpacity={0} />
              <Stop offset="100%" stopColor="#21130D" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={87}
            cy={8.5}
            rx={87}
            ry={8.5}
            fill="url(#sunriseGround)"
          />
        </Svg>
      </View>
      <Animated.View style={[styles.aruContainer, { bottom: 19 * scale }, aru]}>
        {children}
      </Animated.View>
    </View>
  );
});

// A horizontal alarm slider keeps the snooze action away from the primary button.
export function SnoozeSlider({
  label,
  releaseLabel,
  swipeHint,
  disabled,
  motion,
  onDragStart,
  onSnooze,
}: {
  label: string;
  releaseLabel: string;
  swipeHint: string;
  disabled: boolean;
  motion: boolean;
  onDragStart?: () => void;
  onSnooze: () => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const isSmall = screenWidth < 360;
  const isTablet = screenWidth >= 768;
  const sliderHeight = isSmall ? 52 : isTablet ? 60 : 56;
  const sliderRadius = sliderHeight / 2;
  const thumbInset = 4;
  const thumbSize = sliderHeight - thumbInset * 2;
  const [width, setWidth] = useState(280);
  const travel = Math.max(1, width - thumbSize - thumbInset * 2);
  const drag = useSharedValue(0);
  const crossed = useSharedValue(false);
  const committed = useSharedValue(false);
  const hintNudge = useSharedValue(0);

  useEffect(() => {
    if (!disabled) {
      drag.set(0);
      crossed.set(false);
      committed.set(false);
    }
  }, [disabled, drag, crossed, committed]);

  useEffect(() => {
    if (!motion || disabled) {
      cancelAnimation(hintNudge);
      hintNudge.set(0);
      return;
    }
    hintNudge.set(0);
    // Subtle rightward nudge: pause, glide slightly right, settle softly back.
    hintNudge.set(
      withRepeat(
        withSequence(
          withDelay(
            1400,
            withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }),
          ),
          withTiming(0, { duration: 520, easing: Easing.inOut(Easing.cubic) }),
          withDelay(600, withTiming(0, { duration: 0 })),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(hintNudge);
  }, [disabled, hintNudge, motion]);

  const start = () => {
    onDragStart?.();
  };
  const threshold = (value: boolean) => {
    if (value)
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        () => undefined,
      );
  };
  const commit = () => onSnooze();

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX(8)
    .failOffsetY([-16, 16])
    .onStart(() => {
      "worklet";
      if (committed.value) return;
      crossed.set(false);
      scheduleOnRN(start);
    })
    .onUpdate((event) => {
      "worklet";
      if (committed.value) return;
      drag.set(Math.max(0, Math.min(1, event.translationX / travel)));
      const next = drag.value >= 0.78;
      if (next !== crossed.value) {
        crossed.set(next);
        scheduleOnRN(threshold, next);
      }
    })
    .onEnd(() => {
      "worklet";
      if (committed.value) return;
      if (drag.value >= 0.78) {
        committed.set(true);
        drag.set(withTiming(1, { duration: motion ? 160 : 0 }));
        scheduleOnRN(commit);
      } else {
        drag.set(withTiming(0, { duration: motion ? 200 : 0 }));
      }
    })
    .onFinalize(() => {
      "worklet";
      if (!committed.value) {
        drag.set(withTiming(0, { duration: motion ? 200 : 0 }));
        crossed.set(false);
      }
    });
  const thumb = useAnimatedStyle(() => {
    const idleFactor = Math.max(0, 1 - drag.value / 0.12);
    const nudge = motion ? hintNudge.value * 7 * idleFactor : 0;
    return {
      transform: [{ translateX: drag.value * travel + nudge }],
    };
  });
  const arrowStyle = useAnimatedStyle(() => {
    const idleFactor = Math.max(0, 1 - drag.value / 0.12);
    const nudge = motion ? hintNudge.value * idleFactor : 0;
    return {
      opacity: 0.65 + 0.35 * nudge,
      transform: [{ translateX: nudge * 4 }],
    };
  });
  const labelStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - drag.value / 0.18),
  }));
  const releaseStyle = useAnimatedStyle(() => ({
    opacity: crossed.value ? 1 : 0,
  }));
  const fill = useAnimatedStyle(() => {
    const idleFactor = Math.max(0, 1 - drag.value / 0.12);
    const nudge = motion ? hintNudge.value * 7 * idleFactor : 0;
    return {
      width: thumbSize + thumbInset * 2 + drag.value * travel + nudge,
    };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          styles.snoozeSlider,
          {
            width: isSmall ? "100%" : "92%",
            maxWidth: isTablet ? 400 : 340,
            height: sliderHeight,
            borderRadius: sliderRadius,
          },
          disabled && { opacity: 0.6 },
        ]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={swipeHint}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: "activate", label }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (
            nativeEvent.actionName === "activate" &&
            !disabled &&
            !committed.get()
          ) {
            committed.set(true);
            onDragStart?.();
            onSnooze();
          }
        }}
      >
        <Animated.View
          style={[styles.sliderFill, { borderRadius: sliderRadius }, fill]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sliderLabel,
            { paddingLeft: thumbSize + 8, paddingRight: 26 },
            labelStyle,
          ]}
        >
          <TextR
            textBreakStrategy="simple"
            style={[
              styles.sliderTitle,
              isSmall && { fontSize: 12.5 },
              isTablet && { fontSize: 14 },
            ]}
          >
            {label}
          </TextR>
          <TextR
            textBreakStrategy="simple"
            style={[styles.sliderHint, isSmall && { fontSize: 10 }]}
          >
            {swipeHint}
          </TextR>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.releaseLabel,
            { left: 14, right: thumbSize + 14 },
            releaseStyle,
          ]}
        >
          <TextR
            textBreakStrategy="simple"
            style={[
              styles.sliderTitle,
              isSmall && { fontSize: 12.5 },
              isTablet && { fontSize: 14 },
            ]}
          >
            {releaseLabel}
          </TextR>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.sliderArrow, arrowStyle]}
        >
          <ChevronRight size={isSmall ? 15 : 17} color="#F0D3B5" />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            {
              left: thumbInset,
              top: thumbInset,
              width: thumbSize,
              height: thumbSize,
              borderRadius: thumbSize / 2,
            },
            thumb,
          ]}
        >
          <Clock
            size={isSmall ? 20 : isTablet ? 24 : 22}
            strokeWidth={1.9}
            color="#75492C"
          />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  scene: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  auraStage: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  mote: {
    position: "absolute",
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "#FFCF90",
    shadowColor: "#FFD69C",
    shadowOpacity: 0.7,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  awakeningWash: {
    zIndex: 20,
  },
  washStatus: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 24,
  },
  washLabel: {
    fontSize: 15,
    color: "#A64D24",
    fontWeight: "600",
    textAlign: "center",
  },
  aruContainer: {
    position: "absolute",
    transformOrigin: "center bottom",
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  snoozeSlider: {
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "#F1D0AA55",
    backgroundColor: "#6C493238",
    overflow: "hidden",
    justifyContent: "center",
    position: "relative",
  },
  sliderFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "#E8BC8633",
  },
  sliderThumb: {
    position: "absolute",
    backgroundColor: "#F4DEBD",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1C120D",
    shadowOpacity: 0.17,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  sliderLabel: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  releaseLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  sliderTitle: {
    color: "#FCE4CC",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  sliderHint: {
    color: "#E0BE9D",
    fontSize: 10.5,
    lineHeight: 14,
    textAlign: "center",
  },
  sliderArrow: {
    position: "absolute",
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
});
