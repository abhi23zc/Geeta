import React from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { TextR } from "@/components/ritual-ui";
import {
  BREATHING_PHASE_SECONDS,
  BREATHING_ROUND_SECONDS,
} from "@/services/breathing";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);
const INHALE_END = BREATHING_PHASE_SECONDS[0] / BREATHING_ROUND_SECONDS;
const HOLD_END =
  (BREATHING_PHASE_SECONDS[0] + BREATHING_PHASE_SECONDS[1]) /
  BREATHING_ROUND_SECONDS;

const palette = [
  { accent: "#B84A1B", tint: "#F9E0CA" },
  { accent: "#9D6628", tint: "#F8E9CB" },
  { accent: "#A04B40", tint: "#F4E0D8" },
];

export function phaseAccentColor(index: number) {
  return palette[index].accent;
}

export function breathingAmplitude(progress: number) {
  "worklet";
  if (progress < INHALE_END)
    return (1 - Math.cos((Math.PI * progress) / INHALE_END)) / 2;
  if (progress < HOLD_END) return 1;
  return (1 + Math.cos((Math.PI * (progress - HOLD_END)) / (1 - HOLD_END))) / 2;
}

export function LivingDawnSky() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id="breathingSky" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor="#FFF0E0" />
            <Stop offset="77%" stopColor="#FFFAF3" />
          </LinearGradient>
          <RadialGradient
            id="breathingSkyGlow"
            cx="50%"
            cy="29%"
            rx="62%"
            ry="39%"
          >
            <Stop stopColor="#FFE1C4" />
            <Stop offset="100%" stopColor="#FFE1C4" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="390" height="844" fill="url(#breathingSky)" />
        <Rect width="390" height="844" fill="url(#breathingSkyGlow)" />
      </Svg>
    </View>
  );
}

const PETAL = "M172 158 Q111 105 172 28 Q233 105 172 158Z";
const PETAL_ANGLES = Array.from({ length: 8 }, (_, i) => i * 45);

export function LotusMandala({
  size,
  breathAmp,
  reduceMotion,
}: {
  size: number;
  breathAmp: SharedValue<number>;
  reduceMotion: boolean;
}) {
  const petalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (reduceMotion ? 0 : breathAmp.value * 0.035) }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.2 + (reduceMotion ? 0 : breathAmp.value * 0.65),
    transform: [{ scale: 1 + (reduceMotion ? 0 : breathAmp.value * 0.19) }],
  }));
  return (
    <View
      pointerEvents="none"
      style={[styles.centered, { width: size, height: size }]}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 344 316"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id="heroWash">
            <Stop stopColor="#FFF6DB" />
            <Stop offset="62%" stopColor="#FFE4C6" stopOpacity={0.62} />
            <Stop offset="100%" stopColor="#FBD4B1" stopOpacity={0.04} />
          </RadialGradient>
        </Defs>
        <Circle
          cx={172}
          cy={158}
          r={151}
          stroke="#E9B88F"
          strokeOpacity={0.22}
          fill="none"
        />
        <Circle
          cx={172}
          cy={158}
          r={141}
          stroke="#E9B88F"
          strokeOpacity={0.35}
          strokeDasharray="1 5"
          fill="none"
        />
        <Circle cx={172} cy={158} r={126} fill="url(#heroWash)" />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, glowStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 344 316">
          <Defs>
            <RadialGradient id="aruBreathGlow">
              <Stop stopColor="#FFF5BB" stopOpacity={0.65} />
              <Stop offset="65%" stopColor="#FFC078" stopOpacity={0.3} />
              <Stop offset="100%" stopColor="#FFC078" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={172} cy={158} r={112} fill="url(#aruBreathGlow)" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, petalStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 344 316">
          <Defs>
            <RadialGradient id="mandalaFill">
              <Stop stopColor="#EFC18D" stopOpacity={0.06} />
              <Stop offset="100%" stopColor="#F1B47D" stopOpacity={0.14} />
            </RadialGradient>
          </Defs>
          <G
            stroke="#E3A46E"
            strokeWidth={0.7}
            strokeOpacity={0.33}
            fill="url(#mandalaFill)"
          >
            {PETAL_ANGLES.map((angle) => (
              <Path key={angle} d={PETAL} rotation={angle} origin="172,158" />
            ))}
            <G transform="translate(34.4 31.6) scale(.8) rotate(22.5 172 158)">
              {PETAL_ANGLES.map((angle) => (
                <Path key={angle} d={PETAL} rotation={angle} origin="172,158" />
              ))}
            </G>
          </G>
          {Array.from({ length: 10 }, (_, i) => {
            const angle = (i * Math.PI) / 5 + 0.1;
            const radius = 110 + (i % 3) * 8;
            return (
              <Circle
                key={i}
                cx={172 + radius * Math.cos(angle)}
                cy={158 + radius * Math.sin(angle)}
                r={i % 3 === 0 ? 2 : 1.3}
                fill="#DC965D"
                opacity={0.28}
              />
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}

// Uncropped, transparent 4-4-6 Aru breathing atlas (14 cols x 10 rows = 140 frames @ 10 fps).
const ARU_ATLAS = require("@/assets/aru/video/transparent-optimized/aru_breathing_atlas_v2.webp");
const ARU_ATLAS_COLS = 14;
const ARU_ATLAS_ROWS = 10;
const ARU_ATLAS_LAST_FRAME = ARU_ATLAS_COLS * ARU_ATLAS_ROWS - 1;
const ARU_FRAME_ASPECT = 308 / 220;

export function BreathingAru({
  width,
  roundProgress,
  breathAmp,
  reduceMotion,
}: {
  width: number;
  roundProgress: SharedValue<number>;
  breathAmp?: SharedValue<number>;
  reduceMotion: boolean;
}) {
  const cellWidth = Math.round(width);
  const cellHeight = Math.round(cellWidth * ARU_FRAME_ASPECT);
  const frameStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, roundProgress.value));
    const frame = reduceMotion
      ? 0
      : Math.min(
          ARU_ATLAS_LAST_FRAME,
          Math.max(0, Math.round(progress * ARU_ATLAS_LAST_FRAME)),
        );
    return {
      transform: [
        { translateX: -(frame % ARU_ATLAS_COLS) * cellWidth },
        { translateY: -Math.floor(frame / ARU_ATLAS_COLS) * cellHeight },
      ],
    };
  });
  const breathStyle = useAnimatedStyle(() => {
    const amp = breathAmp && !reduceMotion ? breathAmp.value : 0;
    return {
      transform: [{ scaleX: 1 + amp * 0.026 }, { scaleY: 1 + amp * 0.022 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.aruCrop,
        { width: cellWidth, height: cellHeight },
        breathStyle,
      ]}
    >
      <Animated.View
        style={[
          {
            width: cellWidth * ARU_ATLAS_COLS,
            height: cellHeight * ARU_ATLAS_ROWS,
          },
          frameStyle,
        ]}
      >
        <Image
          source={ARU_ATLAS}
          style={StyleSheet.absoluteFill}
          contentFit="fill"
          cachePolicy="memory"
          accessible={false}
        />
      </Animated.View>
    </Animated.View>
  );
}

const LEFT =
  "M165 56 C135 28 109 15 79 15 C40 15 21 34 21 56 C21 78 40 97 79 97 C109 97 135 84 165 56";
const RIGHT =
  "M165 56 C195 28 221 15 251 15 C290 15 309 34 309 56 C309 78 290 97 251 97 C221 97 195 84 165 56";
type Point = { x: number; y: number };

// Resample the approved cubic curve by distance, so the pearl travels at a steady speed.
function makeLoopSamples() {
  const points = [
    [
      { x: 165, y: 56 },
      { x: 135, y: 28 },
      { x: 109, y: 15 },
      { x: 79, y: 15 },
    ],
    [
      { x: 79, y: 15 },
      { x: 40, y: 15 },
      { x: 21, y: 34 },
      { x: 21, y: 56 },
    ],
    [
      { x: 21, y: 56 },
      { x: 21, y: 78 },
      { x: 40, y: 97 },
      { x: 79, y: 97 },
    ],
    [
      { x: 79, y: 97 },
      { x: 109, y: 97 },
      { x: 135, y: 84 },
      { x: 165, y: 56 },
    ],
  ];
  const samples: Point[] = [];
  const distances: number[] = [];
  let distance = 0;
  for (const [a, b, c, d] of points) {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40,
        u = 1 - t;
      const p = {
        x:
          u * u * u * a.x +
          3 * u * u * t * b.x +
          3 * u * t * t * c.x +
          t * t * t * d.x,
        y:
          u * u * u * a.y +
          3 * u * u * t * b.y +
          3 * u * t * t * c.y +
          t * t * t * d.y,
      };
      const previous = samples[samples.length - 1];
      if (previous) distance += Math.hypot(p.x - previous.x, p.y - previous.y);
      samples.push(p);
      distances.push(distance);
    }
  }
  let segment = 1;
  return Array.from({ length: 129 }, (_, i) => {
    const target = (distance * i) / 128;
    while (segment < distances.length - 1 && distances[segment] < target)
      segment++;
    const previous = distances[segment - 1];
    const amount = (target - previous) / (distances[segment] - previous || 1);
    return {
      x:
        samples[segment - 1].x +
        (samples[segment].x - samples[segment - 1].x) * amount,
      y:
        samples[segment - 1].y +
        (samples[segment].y - samples[segment - 1].y) * amount,
    };
  });
}

const LOOP_SAMPLES = makeLoopSamples();
function sampleLoop(fraction: number, exhale: boolean) {
  "worklet";
  const position = Math.max(0, Math.min(1, fraction)) * 128;
  const index = Math.min(127, Math.floor(position));
  const a = LOOP_SAMPLES[index],
    b = LOOP_SAMPLES[index + 1];
  const x = a.x + (b.x - a.x) * (position - index);
  return { x: exhale ? 330 - x : x, y: a.y + (b.y - a.y) * (position - index) };
}

export function BreathWaveCurve({
  roundProgress,
  breathAmp,
  reduceMotion,
}: {
  roundProgress: SharedValue<number>;
  breathAmp: SharedValue<number>;
  reduceMotion: boolean;
}) {
  const frame = useDerivedValue(() => {
    const progress = roundProgress.value;
    const hold = progress >= INHALE_END && progress < HOLD_END;
    const exhale = progress >= HOLD_END;
    const fraction = hold
      ? 1
      : exhale
        ? (progress - HOLD_END) / (1 - HOLD_END)
        : progress / INHALE_END;
    const point = sampleLoop(fraction, exhale);
    const pulse =
      hold && !reduceMotion
        ? (1 +
            Math.sin(
              ((progress - INHALE_END) / (HOLD_END - INHALE_END)) *
                4 *
                Math.PI -
                Math.PI / 2,
            )) /
          2
        : 0;
    const tailStart = Math.max(0, fraction - (0.18 + 0.09 * breathAmp.value));
    return { point, hold, exhale, fraction, pulse, tailStart };
  });
  const expansion = useAnimatedStyle(() => ({
    transform: [
      { scaleX: 1 + (reduceMotion ? 0 : breathAmp.value * 0.034) },
      { scaleY: 1 + (reduceMotion ? 0 : breathAmp.value * 0.045) },
    ],
  }));
  const inhaleRibbon = useAnimatedProps(() => ({
    opacity: frame.value.exhale
      ? 0
      : frame.value.hold
        ? 0.12
        : 0.5 + 0.2 * breathAmp.value,
  }));
  const exhaleRibbon = useAnimatedProps(() => ({
    opacity: frame.value.exhale ? 0.5 + 0.2 * breathAmp.value : 0,
  }));
  const trail = useAnimatedProps(() => {
    const { hold, exhale, fraction, tailStart } = frame.value;
    if (hold || reduceMotion || fraction <= 0)
      return { d: "M165 56", opacity: 0 };
    let d = "";
    for (let i = 0; i <= 18; i++) {
      const point = sampleLoop(
        tailStart + ((fraction - tailStart) * i) / 18,
        exhale,
      );
      d += (i === 0 ? "M" : "L") + point.x + " " + point.y + " ";
    }
    return { d, opacity: 1 };
  });
  const gradient = useAnimatedProps(() => {
    const { point, tailStart, exhale } = frame.value;
    const start = sampleLoop(tailStart, exhale);
    return { x1: start.x, y1: start.y, x2: point.x, y2: point.y };
  });
  const aura = useAnimatedProps(() => ({
    r: 21 + 8 * frame.value.pulse,
    opacity: frame.value.hold ? 0.4 + 0.28 * frame.value.pulse : 0.13,
  }));
  const halo = useAnimatedProps(() => ({
    cx: frame.value.point.x,
    cy: frame.value.point.y,
    r: 15 + 12 * breathAmp.value + 8 * frame.value.pulse,
    opacity: 0.62 + breathAmp.value * 0.22,
  }));
  const pearl = useAnimatedProps(() => ({
    cx: frame.value.point.x,
    cy: frame.value.point.y,
    r: 5.3 + 3.1 * breathAmp.value + 0.5 * frame.value.pulse,
  }));
  const highlight = useAnimatedProps(() => {
    const radius = 5.3 + 3.1 * breathAmp.value + 0.5 * frame.value.pulse;
    return {
      cx: frame.value.point.x - radius * 0.23,
      cy: frame.value.point.y - radius * 0.27,
      r: radius * 0.3,
    };
  });
  return (
    <Animated.View style={[styles.wave, expansion]} pointerEvents="none">
      <Svg width="100%" height="112" viewBox="0 0 330 112">
        <Defs>
          <LinearGradient
            id="infinityRibbon"
            x1="0%"
            y1="25%"
            x2="100%"
            y2="75%"
          >
            <Stop stopColor="#D27838" />
            <Stop offset="35%" stopColor="#EFAC60" />
            <Stop offset="52%" stopColor="#E9B16D" />
            <Stop offset="100%" stopColor="#B97661" />
          </LinearGradient>
          <LinearGradient id="ribbonEdge" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop stopColor="#FFFEF5" />
            <Stop offset="100%" stopColor="#FFF7E5" stopOpacity={0.05} />
          </LinearGradient>
          <AnimatedGradient
            id="cometGradient"
            gradientUnits="userSpaceOnUse"
            animatedProps={gradient}
          >
            <Stop stopColor="#F3AE53" stopOpacity={0} />
            <Stop offset="45%" stopColor="#F6B75D" stopOpacity={0.65} />
            <Stop offset="100%" stopColor="#FFF1A9" />
          </AnimatedGradient>
          <RadialGradient id="orbGlow">
            <Stop stopColor="#FFF4B7" />
            <Stop offset="27%" stopColor="#FFC452" stopOpacity={0.85} />
            <Stop offset="100%" stopColor="#E79A4E" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="pearlFill" cx="37%" cy="28%" r="75%">
            <Stop stopColor="#FFFEF3" />
            <Stop offset="36%" stopColor="#FFF5BF" />
            <Stop offset="75%" stopColor="#FFC157" />
            <Stop offset="100%" stopColor="#DB7932" />
          </RadialGradient>
          <RadialGradient id="centerGlow">
            <Stop stopColor="#FFD27D" stopOpacity={0.7} />
            <Stop offset="100%" stopColor="#FFC576" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[LEFT, RIGHT].map((d) => (
            <G key={d}>
              <Path d={d} stroke="#EDC6A3" strokeWidth={15} opacity={0.23} />
              <Path
                d={d}
                stroke="#D8AA86"
                strokeWidth={9}
                opacity={0.24}
                transform="translate(0 1.6)"
              />
              <Path d={d} stroke="#F1D9BF" strokeWidth={8} opacity={0.9} />
              <Path
                d={d}
                stroke="url(#infinityRibbon)"
                strokeWidth={4.5}
                opacity={0.78}
              />
              <Path
                d={d}
                stroke="url(#ribbonEdge)"
                strokeWidth={0.9}
                transform="translate(0 -.8)"
              />
            </G>
          ))}
          <AnimatedPath
            d={LEFT}
            animatedProps={inhaleRibbon}
            stroke="#E99A43"
            strokeWidth={5.5}
          />
          <AnimatedPath
            d={RIGHT}
            animatedProps={exhaleRibbon}
            stroke="#BD795D"
            strokeWidth={5.5}
          />
          <AnimatedPath
            animatedProps={trail}
            stroke="#F6AE4D"
            strokeWidth={13}
            strokeOpacity={0.2}
          />
          <AnimatedPath
            animatedProps={trail}
            stroke="url(#cometGradient)"
            strokeWidth={6.5}
          />
        </G>
        <AnimatedCircle
          cx={165}
          cy={56}
          fill="url(#centerGlow)"
          animatedProps={aura}
        />
        <Circle
          cx={165}
          cy={56}
          r={3.2}
          fill="#FFF7E9"
          stroke="#CA8C4E"
          strokeWidth={1.1}
        />
        <AnimatedCircle fill="url(#orbGlow)" animatedProps={halo} />
        <AnimatedCircle
          fill="url(#pearlFill)"
          stroke="#CA7636"
          strokeWidth={0.7}
          animatedProps={pearl}
        />
        <AnimatedCircle
          fill="#FFFFF5"
          opacity={0.93}
          animatedProps={highlight}
        />
      </Svg>
    </Animated.View>
  );
}

function PhaseChip({
  label,
  seconds,
  index,
  active,
  progress,
}: {
  label: string;
  seconds: number;
  index: number;
  active: boolean;
  progress: SharedValue<number>;
}) {
  const fill = useAnimatedStyle(() => {
    const start = index === 0 ? 0 : index === 1 ? INHALE_END : HOLD_END;
    const end = index === 0 ? INHALE_END : index === 1 ? HOLD_END : 1;
    return {
      width:
        `${Math.max(0, Math.min(1, (progress.value - start) / (end - start))) * 100}%` as const,
    };
  });
  const color = active ? palette[index].accent : "#8A6B57";
  return (
    <View style={styles.chip}>
      <TextR style={[styles.chipLabel, { color }]}>{label}</TextR>
      <TextR style={[styles.chipSeconds, { color }]}>{seconds}s</TextR>
      <View style={styles.miniTrack}>
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: palette[index].accent },
            fill,
          ]}
        />
      </View>
    </View>
  );
}

export function BreathPhaseTrack({
  labels,
  phaseIndex,
  preparing,
  roundProgress,
  reduceMotion,
}: {
  labels: string[];
  phaseIndex: number;
  preparing: boolean;
  roundProgress: SharedValue<number>;
  reduceMotion: boolean;
}) {
  const highlight = useAnimatedStyle(() => ({
    left: withTiming(`${(phaseIndex * 100) / 3}%` as const, {
      duration: reduceMotion ? 0 : 450,
    }),
    opacity: preparing ? 0 : 1,
    backgroundColor: withTiming(palette[phaseIndex].tint, {
      duration: reduceMotion ? 0 : 400,
    }),
  }));
  return (
    <View style={styles.chips}>
      <Animated.View style={[styles.highlight, highlight]} />
      {labels.map((label, index) => (
        <PhaseChip
          key={index}
          label={label}
          seconds={BREATHING_PHASE_SECONDS[index]}
          index={index}
          active={!preparing && index === phaseIndex}
          progress={roundProgress}
        />
      ))}
    </View>
  );
}

export function SessionProgress({
  progress,
  total,
}: {
  progress: SharedValue<number>;
  total: number;
}) {
  const fill = useAnimatedStyle(() => ({
    width: `${Math.min(1, progress.value / total) * 100}%` as const,
  }));
  return (
    <View style={styles.sessionTrack}>
      <Animated.View
        style={[styles.fill, { backgroundColor: "#D78E55" }, fill]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  aruCrop: { overflow: "hidden", transformOrigin: "center 89%" },
  wave: {
    width: "100%",
    height: 112,
    marginTop: 6,
    marginBottom: 1,
    justifyContent: "center",
  },
  chips: { flexDirection: "row", position: "relative", marginTop: 1 },
  highlight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "33.3333%",
    borderRadius: 14,
  },
  chip: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    paddingVertical: 8,
  },
  chipLabel: {
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  chipSeconds: { fontSize: 12, fontWeight: "500", lineHeight: 17 },
  miniTrack: {
    width: 34,
    height: 2,
    borderRadius: 8,
    backgroundColor: "#EAD9CB",
    overflow: "hidden",
    marginTop: 5,
  },
  fill: { height: "100%", borderRadius: 8 },
  sessionTrack: {
    height: 3,
    flex: 1,
    maxWidth: 105,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#E9D8C7",
    marginHorizontal: 5,
  },
});
