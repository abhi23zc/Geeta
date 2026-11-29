import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react-native';
import { AruMascot } from '@/components/aru-mascot';
import { TextR } from '@/components/ritual-ui';
import { C } from '@/constants/ritual-theme';
import { useLanguage } from '@/i18n/provider';
import { formatStepOf, pickTourText, tourStepCopy, tourUiCopy } from './copy';
import type { TourRect } from './model';
import { useScreenTourContext } from './provider';

function roundedRectSubpath(x: number, y: number, w: number, h: number, r: number): string {
  const rx = Math.max(0, Math.min(r, w / 2, h / 2));
  return [
    `M ${x + rx} ${y}`,
    `H ${x + w - rx}`,
    `A ${rx} ${rx} 0 0 1 ${x + w} ${y + rx}`,
    `V ${y + h - rx}`,
    `A ${rx} ${rx} 0 0 1 ${x + w - rx} ${y + h}`,
    `H ${x + rx}`,
    `A ${rx} ${rx} 0 0 1 ${x} ${y + h - rx}`,
    `V ${y + rx}`,
    `A ${rx} ${rx} 0 0 1 ${x + rx} ${y}`,
    'Z',
  ].join(' ');
}

export function ScreenTourOverlay({ scope = 'root' }: { scope?: 'root' | 'player' }) {
  const { activeTour, getTarget, nextStep, prevStep, skipTour } = useScreenTourContext();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();

  const overlayRef = useRef<View>(null);
  const [measured, setMeasured] = useState<{ key: string; rect: TourRect | null } | null>(null);
  const [cardHeight, setCardHeight] = useState(210);
  const measureToken = useRef(0);

  const visibleTour = activeTour && activeTour.scope === scope ? activeTour : null;
  const step = visibleTour ? visibleTour.steps[visibleTour.index] : null;
  const stepKey = visibleTour && step ? `${visibleTour.screenId}:${visibleTour.index}:${step.targetId}` : '';
  const spotlight = measured && measured.key === stepKey ? measured.rect : null;
  const night = visibleTour?.night ?? false;

  useEffect(() => {
    if (!visibleTour || !step || !stepKey) return;

    const token = ++measureToken.current;
    const entry = getTarget(step.targetId);
    if (!entry) return;

    let cancelled = false;

    const measureWithTimeout = (
      fn: (cb: (x: number, y: number) => void) => void,
    ): Promise<{ x: number; y: number }> =>
      new Promise((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve({ x: 0, y: 0 });
          }
        }, 120);
        try {
          fn((ox, oy) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve({
              x: Number.isFinite(ox) ? ox : 0,
              y: Number.isFinite(oy) ? oy : 0,
            });
          });
        } catch {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve({ x: 0, y: 0 });
          }
        }
      });

    const measureRelativeRect = async (): Promise<TourRect | null> => {
      const node = overlayRef.current;
      const [targetRect, origin] = await Promise.all([
        entry.measure(),
        node ? measureWithTimeout((cb) => node.measureInWindow(cb)) : Promise.resolve({ x: 0, y: 0 }),
      ]);

      if (!targetRect) return null;
      return {
        x: targetRect.x - origin.x,
        y: targetRect.y - origin.y,
        width: targetRect.width,
        height: targetRect.height,
      };
    };

    const run = async () => {
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      if (cancelled || token !== measureToken.current) return;
      let rect = await measureRelativeRect();
      if (!rect && !cancelled && token === measureToken.current) {
        await new Promise((r) => setTimeout(r, 150));
        rect = await measureRelativeRect();
      }
      if (cancelled || token !== measureToken.current) return;

      if (rect && entry.scrollBy) {
        const safeTop = insets.top + 16;
        const safeBottom = winH - Math.max(insets.bottom + 100, 120);
        const usableHeight = safeBottom - safeTop;

        let deltaY = 0;
        if (rect.height >= usableHeight * 0.72) {
          if (rect.y < safeTop || rect.y > safeTop + usableHeight * 0.45) {
            deltaY = rect.y - (safeTop + 12);
          }
        } else if (rect.y < safeTop) {
          deltaY = rect.y - (safeTop + 20);
        } else if (rect.y + rect.height > safeBottom) {
          const desiredBottom = safeBottom - 18;
          deltaY = rect.y + rect.height - desiredBottom;
          if (rect.y - deltaY < safeTop + 12) {
            deltaY = rect.y - (safeTop + 12);
          }
        }

        if (Math.abs(deltaY) >= 8) {
          await entry.scrollBy(deltaY);
          if (cancelled || token !== measureToken.current) return;
          const postScroll = await measureRelativeRect();
          if (postScroll) rect = postScroll;
        }
      }

      if (!cancelled && token === measureToken.current) {
        setMeasured({ key: stepKey, rect });
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [visibleTour, step, stepKey, getTarget, insets.top, insets.bottom, winH]);

  useEffect(() => {
    if (!visibleTour) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (visibleTour.index > 0) prevStep();
      else skipTour();
      return true;
    });
    return () => sub.remove();
  }, [visibleTour, prevStep, skipTour]);

  if (!visibleTour || !step) {
    return <View ref={overlayRef} pointerEvents="none" style={[StyleSheet.absoluteFill, s.overlayRoot]} />;
  }

  const isFirst = visibleTour.index === 0;
  const isLast = visibleTour.index === visibleTour.steps.length - 1;
  const pad = step.padding ?? 6;
  const radius = step.radius ?? 20;

  // Clamp spotlight rectangle within screen bounds
  const hole = spotlight
    ? (() => {
        const rawX = Math.max(6, spotlight.x - pad);
        const rawY = Math.max(insets.top + 4, spotlight.y - pad);
        const rawW = Math.min(winW - 12, spotlight.width + pad * 2);
        const maxH = winH - rawY - Math.max(insets.bottom + 8, 12);
        const rawH = Math.max(36, Math.min(maxH, spotlight.height + pad * 2));
        return { x: rawX, y: rawY, width: rawW, height: rawH };
      })()
    : null;

  const outerPath = `M 0 0 H ${winW} V ${winH} H 0 Z`;
  const scrimPath = hole
    ? `${outerPath} ${roundedRectSubpath(hole.x, hole.y, hole.width, hole.height, radius)}`
    : outerPath;

  // Smart card placement: prefer below if enough room, else above, else overlap safely inside screen
  const topBound = insets.top + 14;
  const bottomBound = winH - Math.max(insets.bottom + 14, 20);
  const gap = 14;

  let cardTop: number;
  if (!hole) {
    cardTop = Math.max(topBound, (winH - cardHeight) / 2);
  } else {
    const spaceBelow = bottomBound - (hole.y + hole.height + gap);
    const spaceAbove = hole.y - gap - topBound;

    if (spaceBelow >= cardHeight) {
      cardTop = hole.y + hole.height + gap;
    } else if (spaceAbove >= cardHeight) {
      cardTop = hole.y - gap - cardHeight;
    } else if (spaceBelow >= spaceAbove) {
      cardTop = Math.max(topBound, bottomBound - cardHeight);
    } else {
      cardTop = topBound;
    }
  }

  const cardBg = night ? '#15192E' : '#FFF9F3';
  const cardBorder = night ? 'rgba(255, 179, 109, 0.35)' : 'rgba(229, 107, 39, 0.35)';
  const titleColor = night ? '#FFF5E8' : C.ink;
  const bodyColor = night ? '#CBD2EA' : C.inkSoft;
  const mutedColor = night ? '#9BA3C0' : C.muted;

  return (
    <View
      ref={overlayRef}
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, s.overlayRoot]}
    >
      {/* Dimmed Scrim with Rounded SVG Cutout */}
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(150)}
        style={StyleSheet.absoluteFill}
        pointerEvents="box-none"
      >
        <Svg width={winW} height={winH} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path
            d={scrimPath}
            fill={night ? 'rgba(6, 8, 18, 0.80)' : 'rgba(28, 17, 10, 0.72)'}
            fillRule="evenodd"
          />
          {hole && (
            <Rect
              x={hole.x}
              y={hole.y}
              width={hole.width}
              height={hole.height}
              rx={Math.min(radius, hole.width / 2, hole.height / 2)}
              ry={Math.min(radius, hole.width / 2, hole.height / 2)}
              fill="none"
              stroke={night ? '#FFB36D' : C.gold}
              strokeWidth={2.5}
            />
          )}
        </Svg>

        {/* Absorb taps outside tooltip so user stays in control */}
        <Pressable
          accessibilityLabel={tourUiCopy.skip[language]}
          onPress={() => {}}
          style={StyleSheet.absoluteFill}
        />

        {/* Floating Aru Coach Tooltip Card */}
        <Animated.View
          key={visibleTour.screenId}
          entering={FadeIn.duration(200)}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 80 && Math.abs(h - cardHeight) > 4) setCardHeight(h);
          }}
          style={[
            s.cardPositioner,
            {
              top: cardTop,
              maxWidth: Math.min(winW - 28, 440),
            },
          ]}
        >
          <View
            style={[
              s.card,
              {
                backgroundColor: cardBg,
                borderColor: cardBorder,
              },
            ]}
          >
            {/* Header Row: Aru Avatar + Step Pill + Skip */}
            <View style={s.cardHeader}>
              <View style={s.aruBadgeRow}>
                <View
                  style={[
                    s.aruCircle,
                    night && { backgroundColor: 'rgba(255, 179, 109, 0.14)', borderColor: 'rgba(255, 179, 109, 0.35)' },
                  ]}
                >
                  <AruMascot
                    clip={step.clip ?? 'teaching_guidance'}
                    size={42}
                    glow={false}
                    interactive={false}
                  />
                </View>

                <View
                  style={[
                    s.stepPill,
                    night && { backgroundColor: 'rgba(255, 179, 109, 0.16)' },
                  ]}
                >
                  <TextR
                    style={[
                      s.stepPillText,
                      night && { color: '#FFB36D' },
                    ]}
                  >
                    {formatStepOf(visibleTour.index + 1, visibleTour.steps.length, language)}
                  </TextR>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tourUiCopy.skip[language]}
                hitSlop={10}
                onPress={skipTour}
                style={({ pressed }) => [
                  s.skipBtn,
                  night && { backgroundColor: 'rgba(255,255,255,0.08)' },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <TextR style={[s.skipText, { color: mutedColor }]}>
                  {tourUiCopy.skip[language]}
                </TextR>
                <X size={13} color={mutedColor} strokeWidth={2.4} />
              </Pressable>
            </View>

            {/* Step Progress Dots */}
            {visibleTour.steps.length > 1 && (
              <View style={s.dotsRow}>
                {visibleTour.steps.map((item, idx) => {
                  const active = idx === visibleTour.index;
                  const done = idx < visibleTour.index;
                  return (
                    <View
                      key={item.id}
                      style={[
                        s.dot,
                        active && s.dotActive,
                        done && s.dotDone,
                        night && !active && !done && { backgroundColor: 'rgba(255,255,255,0.18)' },
                      ]}
                    />
                  );
                })}
              </View>
            )}

            {/* Title & Description */}
            <View style={s.copyBlock}>
              <TextR serif style={[s.title, { color: titleColor }]}>
                {pickTourText(tourStepCopy[step.titleKey], language)}
              </TextR>
              <TextR style={[s.body, { color: bodyColor }]}>
                {pickTourText(tourStepCopy[step.bodyKey], language)}
              </TextR>
            </View>

            {/* Footer Navigation Controls */}
            <View style={s.footer}>
              {!isFirst ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tourUiCopy.back[language]}
                  onPress={prevStep}
                  style={({ pressed }) => [
                    s.backBtn,
                    night && { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.16)' },
                    pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
                  ]}
                >
                  <ArrowLeft size={15} color={night ? '#FFF5E8' : C.inkSoft} strokeWidth={2.3} />
                  <TextR style={[s.backText, { color: night ? '#FFF5E8' : C.inkSoft }]}>
                    {tourUiCopy.back[language]}
                  </TextR>
                </Pressable>
              ) : (
                <View />
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isLast ? tourUiCopy.gotIt[language] : tourUiCopy.next[language]}
                onPress={nextStep}
                style={({ pressed }) => [
                  s.nextBtn,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
                ]}
              >
                <TextR style={s.nextText}>
                  {isLast ? tourUiCopy.gotIt[language] : tourUiCopy.next[language]}
                </TextR>
                {isLast ? (
                  <Check size={15} color="#FFFFFF" strokeWidth={2.8} />
                ) : (
                  <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.6} />
                )}
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  overlayRoot: {
    zIndex: 9999,
    elevation: 50,
  },
  cardPositioner: {
    position: 'absolute',
    alignSelf: 'center',
    width: '92%',
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    shadowColor: '#3A1804',
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aruBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aruCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF1E0',
    borderWidth: 1.2,
    borderColor: 'rgba(229, 107, 39, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(229, 107, 39, 0.12)',
  },
  stepPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: C.primary,
    letterSpacing: 0.3,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(140, 64, 16, 0.06)',
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    height: 4,
    flex: 1,
    borderRadius: 2,
    backgroundColor: 'rgba(222, 192, 180, 0.45)',
  },
  dotDone: {
    backgroundColor: 'rgba(229, 107, 39, 0.45)',
  },
  dotActive: {
    backgroundColor: C.saffron,
  },
  copyBlock: {
    gap: 4,
  },
  title: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(254, 236, 220, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(229, 107, 39, 0.2)',
  },
  backText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: C.saffron,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.45)',
    borderBottomWidth: 2.5,
    borderBottomColor: '#A8470C',
    shadowColor: C.saffron,
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  nextText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
