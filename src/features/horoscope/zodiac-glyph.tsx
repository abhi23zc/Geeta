import React from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { ZodiacSignId } from './model';

const ORB_PALETTE: Record<ZodiacSignId, { bg: string; rim: string }> = {
  aries: { bg: '#FF3E3E', rim: '#C81E1E' },
  taurus: { bg: '#2E9E5B', rim: '#1D7340' },
  gemini: { bg: '#F59E0B', rim: '#C47805' },
  cancer: { bg: '#0EA5E9', rim: '#0277B3' },
  leo: { bg: '#F97316', rim: '#C95206' },
  virgo: { bg: '#65A30D', rim: '#487606' },
  libra: { bg: '#EC4899', rim: '#BC2672' },
  scorpio: { bg: '#8B5CF6', rim: '#6436D1' },
  sagittarius: { bg: '#E11D48', rim: '#AE1234' },
  capricorn: { bg: '#B45309', rim: '#853B04' },
  aquarius: { bg: '#06B6D4', rim: '#0489A0' },
  pisces: { bg: '#6366F1', rim: '#4346C4' },
};

/** Glossy colorful 3D zodiac orb icons matching the warm devotional badge style. */
export function ZodiacGlyph({
  sign,
  size = 32,
}: {
  sign: ZodiacSignId;
  size?: number;
}) {
  const { bg, rim } = ORB_PALETTE[sign];
  const stroke = 2.4;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Glossy colored orb */}
      <Circle cx="12" cy="12" r="10.8" fill={bg} stroke={rim} strokeWidth="1.2" />
      {/* Subtle top-left glossy highlight */}
      <Path
        d="M5.5 8.5C6.8 5.8 9.4 4.2 12.2 4.2"
        stroke="rgba(255, 255, 255, 0.45)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Crisp white zodiac symbol centered inside */}
      <G transform="translate(4.8, 4.8) scale(0.6)">
        {sign === 'aries' && (
          <Path
            d="M12 20V10C12 6.5 9.5 4 6.5 4C4.5 4 3 5.5 3 7.5C3 9 4 10 5 10.5M12 10C12 6.5 14.5 4 17.5 4C19.5 4 21 5.5 21 7.5C21 9 20 10 19 10.5"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
        )}
        {sign === 'taurus' && (
          <>
            <Circle cx="12" cy="14" r="5.5" stroke="#FFFFFF" strokeWidth={stroke} />
            <Path
              d="M6 4.5C6 7.5 8.5 8.5 12 8.5C15.5 8.5 18 7.5 18 4.5"
              stroke="#FFFFFF"
              strokeWidth={stroke}
              strokeLinecap="round"
            />
          </>
        )}
        {sign === 'gemini' && (
          <Path
            d="M5 4.5C8 6.5 16 6.5 19 4.5M5 19.5C8 17.5 16 17.5 19 19.5M9 6V18M15 6V18"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
        )}
        {sign === 'cancer' && (
          <>
            <Circle cx="7.5" cy="8.5" r="3" stroke="#FFFFFF" strokeWidth={stroke} />
            <Circle cx="16.5" cy="15.5" r="3" stroke="#FFFFFF" strokeWidth={stroke} />
            <Path
              d="M8.5 5.5C13 4.5 17.5 6.5 19.5 9.5M15.5 18.5C11 19.5 6.5 17.5 4.5 14.5"
              stroke="#FFFFFF"
              strokeWidth={stroke}
              strokeLinecap="round"
            />
          </>
        )}
        {sign === 'leo' && (
          <>
            <Circle cx="7" cy="15" r="3" stroke="#FFFFFF" strokeWidth={stroke} />
            <Path
              d="M9.5 13.5C9.5 8.5 12 4.5 15.5 4.5C18 4.5 19.5 6.5 19 9C18.5 11.5 15 14.5 15 17.5C15 19 16.2 20 17.8 20C19.2 20 20 19 20.2 18"
              stroke="#FFFFFF"
              strokeWidth={stroke}
              strokeLinecap="round"
            />
          </>
        )}
        {sign === 'virgo' && (
          <Path
            d="M4.5 6V16.5M4.5 9C4.5 6.5 8.5 6.5 8.5 9V16.5M8.5 9C8.5 6.5 12.5 6.5 12.5 9V17.5C12.5 19.5 14.5 20.5 16.5 19.5M12.5 11C15.5 9 19 10 19 13C19 16.5 14.5 19 10.5 20"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'libra' && (
          <Path
            d="M4 18.5H20M4 14.5H8.2C7.4 13.5 7 12.3 7 11C7 8.2 9.2 6 12 6C14.8 6 17 8.2 17 11C17 12.3 16.6 13.5 15.8 14.5H20"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'scorpio' && (
          <Path
            d="M4.5 6V16.5M4.5 9C4.5 6.5 8.5 6.5 8.5 9V16.5M8.5 9C8.5 6.5 12.5 6.5 12.5 9V16.5C12.5 18.8 14.5 19.8 16.8 19.5L19.5 17M19.5 17V19.8M19.5 17H16.8"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'sagittarius' && (
          <Path
            d="M5 19L19 5M19 5H12.5M19 5V11.5M8 11L13 16"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'capricorn' && (
          <Path
            d="M4.5 7L8.5 17.5L12.5 7.5C13.8 11 15 14.5 16.5 17C17.5 18.5 19.8 18.2 20.2 16C20.6 13.8 18.5 12 16.2 13C14 14 13.5 17.5 11.5 19.5"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'aquarius' && (
          <Path
            d="M3.5 9.5L6.5 6.5L9.5 9.5L12.5 6.5L15.5 9.5L18.5 6.5L20.5 8.5M3.5 16.5L6.5 13.5L9.5 16.5L12.5 13.5L15.5 16.5L18.5 13.5L20.5 15.5"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {sign === 'pisces' && (
          <Path
            d="M6.5 4.5C9.5 8.5 9.5 15.5 6.5 19.5M17.5 4.5C14.5 8.5 14.5 15.5 17.5 19.5M4.5 12H19.5"
            stroke="#FFFFFF"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
        )}
      </G>
    </Svg>
  );
}
