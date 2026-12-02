import { useId } from 'react';

export type MascotPose = 'default' | 'waving' | 'thinking' | 'happy';

interface MascotProps {
  pose?: MascotPose;
  size?: number | string;
  className?: string;
  animated?: boolean;
  blink?: boolean;
  label?: string;
  compact?: boolean;
}

/**
 * CliniKinetics friendly blue pharmacy helper mascot (inline SVG).
 * Layered radial gradients and specular highlights provide soft 3D depth.
 * Purely educational helper persona — never depicts a licensed prescriber or medical advice.
 */
export function Mascot({
  pose = 'default',
  size = 48,
  className = '',
  animated = true,
  blink = false,
  label,
  compact,
}: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `ck-body-${uid}`;
  const bodyRimId = `ck-rim-${uid}`;
  const earGradId = `ck-ear-${uid}`;
  const faceGradId = `ck-face-${uid}`;
  const eyeGradId = `ck-eye-${uid}`;
  const shadowGradId = `ck-shadow-${uid}`;
  const coatGradId = `ck-coat-${uid}`;
  const capGradId = `ck-cap-${uid}`;

  const isCompact = compact ?? (typeof size === 'number' && size < 90);

  const floatClass =
    animated && (pose === 'waving' || pose === 'thinking' || pose === 'happy')
      ? 'ck-mascot-float'
      : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block shrink-0 select-none ${floatClass} ${className}`}
    >
      <defs>
        {/* 3D spherical body gradient */}
        <radialGradient id={bodyGradId} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#94C0FF" />
          <stop offset="28%" stopColor="#5897FF" />
          <stop offset="68%" stopColor="#2875FB" />
          <stop offset="100%" stopColor="#132D8F" />
        </radialGradient>

        {/* Bottom ambient occlusion / rim shadow */}
        <linearGradient id={bodyRimId} x1="60" y1="22" x2="60" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="52%" stopColor="#2875FB" stopOpacity="0" />
          <stop offset="100%" stopColor="#030E50" stopOpacity="0.45" />
        </linearGradient>

        <linearGradient id={earGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9CC4FF" />
          <stop offset="55%" stopColor="#2875FB" />
          <stop offset="100%" stopColor="#132D8F" />
        </linearGradient>

        <radialGradient id={faceGradId} cx="48%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#F5F9FF" />
          <stop offset="58%" stopColor="#D7E5FE" />
          <stop offset="100%" stopColor="#9EBEF9" />
        </radialGradient>

        <radialGradient id={eyeGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#1E3FB2" />
          <stop offset="50%" stopColor="#030E50" />
          <stop offset="100%" stopColor="#010626" />
        </radialGradient>

        <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#030E50" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#030E50" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={coatGradId} x1="25" y1="74" x2="95" y2="101" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F4F8FF" />
          <stop offset="100%" stopColor="#DCE8FF" />
        </linearGradient>

        <linearGradient id={capGradId} x1="47" y1="8" x2="73" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#EFF5FF" />
          <stop offset="100%" stopColor="#CFE0FE" />
        </linearGradient>
      </defs>

      {/* Soft layered 3D ground shadow */}
      <ellipse cx="60" cy="111" rx="34" ry="6" fill={`url(#${shadowGradId})`} />

      {/* Stubby 3D feet */}
      <rect x="39" y="94" width="15" height="13" rx="6.5" fill="#132D8F" />
      <ellipse cx="46.5" cy="96.5" rx="5" ry="2.2" fill="#2875FB" fillOpacity="0.45" />
      <rect x="66" y="94" width="15" height="13" rx="6.5" fill="#132D8F" />
      <ellipse cx="73.5" cy="96.5" rx="5" ry="2.2" fill="#2875FB" fillOpacity="0.45" />

      {/* Small pointed tufted ears */}
      <path
        d="M27 36 C21 20, 27 11, 39 17 C44 20, 47 26, 48 31 Z"
        fill={`url(#${earGradId})`}
      />
      <path
        d="M29 31 C26 23, 30 18, 37 21 C40 23, 42 26, 42 29 Z"
        fill="#E4EEFF"
        fillOpacity="0.65"
      />
      <path
        d="M93 36 C99 20, 93 11, 81 17 C76 20, 73 26, 72 31 Z"
        fill={`url(#${earGradId})`}
      />
      <path
        d="M91 31 C94 23, 90 18, 83 21 C80 23, 78 26, 78 29 Z"
        fill="#E4EEFF"
        fillOpacity="0.65"
      />

      {/* Fluffy scalloped round body */}
      <path
        d="
          M60 20
          C68 20, 73 22, 78 24
          C85 25, 91 30, 94 37
          C99 42, 102 49, 101 57
          C103 65, 100 73, 95 79
          C93 87, 86 94, 77 96
          C71 100, 65 101, 60 100
          C55 101, 49 100, 43 96
          C34 94, 27 87, 25 79
          C20 73, 17 65, 19 57
          C18 49, 21 42, 26 37
          C29 30, 35 25, 42 24
          C47 22, 52 20, 60 20 Z
        "
        fill={`url(#${bodyGradId})`}
      />

      {/* 3D shading overlay */}
      <path
        d="
          M60 20
          C68 20, 73 22, 78 24
          C85 25, 91 30, 94 37
          C99 42, 102 49, 101 57
          C103 65, 100 73, 95 79
          C93 87, 86 94, 77 96
          C71 100, 65 101, 60 100
          C55 101, 49 100, 43 96
          C34 94, 27 87, 25 79
          C20 73, 17 65, 19 57
          C18 49, 21 42, 26 37
          C29 30, 35 25, 42 24
          C47 22, 52 20, 60 20 Z
        "
        fill={`url(#${bodyRimId})`}
      />

      {/* Top glossy 3D rim highlight */}
      <path
        d="M39 27.5 C48 22.5, 69 22.5, 78 26.5"
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Small white pharmacist cap with mint-green cross (fits cleanly between ears) */}
      <g>
        <ellipse cx="60" cy="22.8" rx="13.2" ry="2.2" fill="#030E50" fillOpacity="0.2" />
        <path
          d="M47.6 19.6 C48.2 11.4, 53.5 8.6, 60 8.6 C66.5 8.6, 71.8 11.4, 72.4 19.6 Z"
          fill={`url(#${capGradId})`}
          stroke="#1E3FB2"
          strokeOpacity="0.22"
          strokeWidth="0.9"
        />
        <path
          d="M51 13 C54.5 10.2, 62 9.8, 66.5 11.5"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M46.6 18.8 Q60 16.8 73.4 18.8 L72.4 23.2 Q60 21.4 47.6 23.2 Z"
          fill="#FFFFFF"
          stroke="#2875FB"
          strokeOpacity="0.28"
          strokeWidth="0.85"
        />
        <path
          d="M48.5 19.8 Q60 18.2 71.5 19.8"
          stroke="#5EEAD4"
          strokeOpacity="0.85"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <rect x="58.7" y="11.6" width="2.6" height="6.2" rx="0.9" fill="#0D9488" />
        <rect x="56.9" y="13.4" width="6.2" height="2.6" rx="0.9" fill="#0D9488" />
        <circle cx="60" cy="14.7" r="0.8" fill="#5EEAD4" fillOpacity="0.7" />
      </g>

      {/* Soft light-blue face patch (scalloped heart/cloud curve) */}
      <path
        d="
          M60 40
          C54 34, 34 35, 31 53
          C29 68, 41 79, 60 79
          C79 79, 91 68, 89 53
          C86 35, 66 34, 60 40 Z
        "
        fill={`url(#${faceGradId})`}
        stroke="#FFFFFF"
        strokeOpacity="0.5"
        strokeWidth="0.9"
      />

      {/* Cheek blushes */}
      <ellipse cx="37" cy="67" rx="4.6" ry="2.6" fill="#2875FB" fillOpacity="0.22" />
      <ellipse cx="83" cy="67" rx="4.6" ry="2.6" fill="#2875FB" fillOpacity="0.22" />

      {/* Eyes */}
      {pose === 'happy' ? (
        <>
          <path
            d="M38 56 Q46 47 54 56"
            stroke="#030E50"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M66 56 Q74 47 82 56"
            stroke="#030E50"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <g className={animated && blink ? 'ck-mascot-blink' : ''}>
          {/* Big glossy eyes */}
          <ellipse cx="46" cy="55.5" rx="9.8" ry="10.8" fill="#FFFFFF" />
          <ellipse cx="74" cy="55.5" rx="9.8" ry="10.8" fill="#FFFFFF" />

          <circle
            cx={pose === 'thinking' ? 47.5 : 46.8}
            cy={pose === 'thinking' ? 54 : 56}
            r="7.4"
            fill={`url(#${eyeGradId})`}
          />
          <circle
            cx={pose === 'thinking' ? 75.5 : 73.2}
            cy={pose === 'thinking' ? 54 : 56}
            r="7.4"
            fill={`url(#${eyeGradId})`}
          />

          {/* Glossy catchlights */}
          <circle
            cx={pose === 'thinking' ? 45 : 44}
            cy={pose === 'thinking' ? 51 : 52.8}
            r="2.6"
            fill="#FFFFFF"
          />
          <circle
            cx={pose === 'thinking' ? 73 : 70.5}
            cy={pose === 'thinking' ? 51 : 52.8}
            r="2.6"
            fill="#FFFFFF"
          />
          <circle cx="49.5" cy="58.5" r="1.15" fill="#C3D7FC" />
          <circle cx="76.5" cy="58.5" r="1.15" fill="#C3D7FC" />
        </g>
      )}

      {/* Tiny nose & expression */}
      <ellipse cx="60" cy="62.5" rx="2.3" ry="1.6" fill="#030E50" />
      {pose === 'thinking' ? (
        <path
          d="M57 68 Q60 66.8 63 68"
          stroke="#030E50"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : pose === 'happy' || pose === 'waving' ? (
        <path
          d="M54.5 66 Q60 72.5 65.5 66"
          stroke="#030E50"
          strokeWidth="2.3"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d="M55.5 66.2 Q58 69 60 66.8 Q62 69 64.5 66.2"
          stroke="#030E50"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Small white lab coat (collar, lapels, buttons; badge hidden at compact sizes) */}
      <g>
        <path
          d="M25.5 76.2 C32 78.2, 42 79, 53 79 L60 88.5 L67 79 C78 79, 88 78.2, 94.5 76.2"
          stroke="#030E50"
          strokeOpacity="0.18"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="
            M25.2 76.4
            C31.5 78.2, 42 79, 53 79
            L60 88.4
            L67 79
            C78 79, 88.5 78.2, 94.8 76.4
            C94.6 85.2, 87 94.2, 77.2 96.6
            C71.2 100, 65.2 101, 60 100.2
            C54.8 101, 48.8 100, 42.8 96.6
            C33 94.2, 25.4 85.2, 25.2 76.4 Z
          "
          fill={`url(#${coatGradId})`}
          stroke="#1E3FB2"
          strokeOpacity="0.22"
          strokeWidth="0.9"
        />
        <path
          d="M47 78.6 L53 78.4 L59.6 88.4 L51.4 89 L53.4 85.4 L47.6 82.8 Z"
          fill="#FFFFFF"
          stroke="#C3D7FC"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <path
          d="M73 78.6 L67 78.4 L60.4 88.4 L68.6 89 L66.6 85.4 L72.4 82.8 Z"
          fill="#FFFFFF"
          stroke="#C3D7FC"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <line x1="60" y1="88.4" x2="60" y2="100" stroke="#C3D7FC" strokeWidth="0.9" />
        <circle cx="60" cy="92.2" r="1.45" fill="#2875FB" />
        <circle cx="59.5" cy="91.7" r="0.45" fill="#FFFFFF" />
        <circle cx="60" cy="96.6" r="1.45" fill="#2875FB" />
        <circle cx="59.5" cy="96.1" r="0.45" fill="#FFFFFF" />
        <path
          d="M36 90.2 Q41.5 92.2 47 90.8"
          stroke="#C3D7FC"
          strokeWidth="1"
          strokeLinecap="round"
          fill="none"
        />
        {!isCompact && (
          <g>
            <rect
              x="65"
              y="81.4"
              width="23.2"
              height="9.4"
              rx="2.3"
              fill="#FFFFFF"
              stroke="#2875FB"
              strokeOpacity="0.4"
              strokeWidth="0.75"
            />
            <rect x="66.2" y="82.6" width="4.2" height="7" rx="1.2" fill="#0D9488" />
            <rect x="67.8" y="84.2" width="1" height="3.8" rx="0.4" fill="#FFFFFF" />
            <rect x="66.4" y="85.6" width="3.8" height="1" rx="0.4" fill="#FFFFFF" />
            <text
              x="79.2"
              y="85.5"
              textAnchor="middle"
              fill="#030E50"
              fontSize="3.05"
              fontWeight="800"
              fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
            >
              Pharma
            </text>
            <text
              x="79.2"
              y="89"
              textAnchor="middle"
              fill="#0D9488"
              fontSize="3.05"
              fontWeight="800"
              fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
            >
              Buddy
            </text>
          </g>
        )}
      </g>

      {/* Arms / Paws per pose */}
      {pose === 'default' && (
        <>
          <ellipse
            cx="17"
            cy="68"
            rx="6"
            ry="9"
            transform="rotate(18 17 68)"
            fill="#2875FB"
          />
          <ellipse
            cx="103"
            cy="68"
            rx="6"
            ry="9"
            transform="rotate(-18 103 68)"
            fill="#2875FB"
          />
        </>
      )}

      {pose === 'waving' && (
        <>
          <ellipse
            cx="16"
            cy="70"
            rx="6.2"
            ry="9.2"
            transform="rotate(20 16 70)"
            fill="url(#${bodyGradId})"
          />
          <g className={animated ? 'ck-mascot-wave' : ''}>
            {!isCompact && (
              <g transform="translate(107, 36) rotate(-14)">
                <rect
                  x="-6.2"
                  y="-5.5"
                  width="12.4"
                  height="15.2"
                  rx="3.2"
                  fill={`url(#${coatGradId})`}
                  stroke="#1E3FB2"
                  strokeOpacity="0.3"
                  strokeWidth="0.9"
                />
                <rect x="-4.8" y="-3.8" width="9.6" height="11.8" rx="2.2" fill="#D7E5FE" fillOpacity="0.45" />
                <rect x="-5.9" y="-1.2" width="11.8" height="6.4" rx="1.1" fill="#0D9488" />
                <rect x="-0.85" y="0.4" width="1.7" height="3.2" rx="0.6" fill="#FFFFFF" />
                <rect x="-1.6" y="1.15" width="3.2" height="1.7" rx="0.6" fill="#FFFFFF" />
                <rect x="-4.5" y="-7.4" width="9" height="2.2" rx="0.9" fill="#C3D7FC" />
                <rect
                  x="-5.4"
                  y="-11"
                  width="10.8"
                  height="4.2"
                  rx="1.6"
                  fill="#FFFFFF"
                  stroke="#2875FB"
                  strokeOpacity="0.35"
                  strokeWidth="0.8"
                />
                <line x1="-2.3" y1="-10.2" x2="-2.3" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
                <line x1="0" y1="-10.2" x2="0" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
                <line x1="2.3" y1="-10.2" x2="2.3" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
                <line x1="-4" y1="-3.6" x2="-4" y2="6.8" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.1" strokeLinecap="round" />
              </g>
            )}
            <ellipse
              cx="104"
              cy="46"
              rx="6.4"
              ry="10.2"
              transform="rotate(38 104 46)"
              fill="#468CFF"
              stroke="#C3D7FC"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
          </g>
        </>
      )}

      {pose === 'thinking' && (
        <>
          <ellipse
            cx="18"
            cy="69"
            rx="5.8"
            ry="8.8"
            transform="rotate(18 18 69)"
            fill="#2875FB"
          />
          <ellipse
            cx="84"
            cy="73"
            rx="6.2"
            ry="8.8"
            transform="rotate(-38 84 73)"
            fill="#2875FB"
            stroke="#C3D7FC"
            strokeOpacity="0.6"
            strokeWidth="1.2"
          />
          <g className={animated ? 'ck-mascot-dots' : ''}>
            <circle cx="96" cy="24" r="2.6" fill="#C3D7FC" />
            <circle cx="104" cy="17" r="3.4" fill="#6EA5FF" />
            <circle cx="112" cy="10" r="4.2" fill="#2875FB" fillOpacity="0.85" />
          </g>
        </>
      )}

      {pose === 'happy' && (
        <>
          <ellipse
            cx="17"
            cy="52"
            rx="6"
            ry="9.5"
            transform="rotate(-34 17 52)"
            fill="#2875FB"
          />
          {!isCompact && (
            <g transform="translate(107, 42) rotate(-12)">
              <rect
                x="-6.2"
                y="-5.5"
                width="12.4"
                height="15.2"
                rx="3.2"
                fill={`url(#${coatGradId})`}
                stroke="#1E3FB2"
                strokeOpacity="0.3"
                strokeWidth="0.9"
              />
              <rect x="-4.8" y="-3.8" width="9.6" height="11.8" rx="2.2" fill="#D7E5FE" fillOpacity="0.45" />
              <rect x="-5.9" y="-1.2" width="11.8" height="6.4" rx="1.1" fill="#0D9488" />
              <rect x="-0.85" y="0.4" width="1.7" height="3.2" rx="0.6" fill="#FFFFFF" />
              <rect x="-1.6" y="1.15" width="3.2" height="1.7" rx="0.6" fill="#FFFFFF" />
              <rect x="-4.5" y="-7.4" width="9" height="2.2" rx="0.9" fill="#C3D7FC" />
              <rect
                x="-5.4"
                y="-11"
                width="10.8"
                height="4.2"
                rx="1.6"
                fill="#FFFFFF"
                stroke="#2875FB"
                strokeOpacity="0.35"
                strokeWidth="0.8"
              />
              <line x1="-2.3" y1="-10.2" x2="-2.3" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
              <line x1="0" y1="-10.2" x2="0" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
              <line x1="2.3" y1="-10.2" x2="2.3" y2="-7.6" stroke="#C3D7FC" strokeWidth="0.85" strokeLinecap="round" />
              <line x1="-4" y1="-3.6" x2="-4" y2="6.8" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.1" strokeLinecap="round" />
            </g>
          )}
          <ellipse
            cx="103"
            cy="52"
            rx="6"
            ry="9.5"
            transform="rotate(34 103 52)"
            fill="#2875FB"
          />
          <path
            d="M15 24 L17 19 L19 24 L24 26 L19 28 L17 33 L15 28 L10 26 Z"
            fill="#2875FB"
            fillOpacity="0.7"
          />
          <path
            d="M103 22 L104.5 18 L106 22 L110 23.5 L106 25 L104.5 29 L103 25 L99 23.5 Z"
            fill="#0D9488"
            fillOpacity="0.75"
          />
        </>
      )}
    </svg>
  );
}
