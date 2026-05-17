import React from "react";
import Svg, { Path, Rect, Circle } from "react-native-svg";
import { colors } from "../../tokens/colors";

export type IconName =
  | "home"
  | "dumbbell"
  | "calendar"
  | "chart"
  | "user"
  | "qr"
  | "message"
  | "bell"
  | "play"
  | "pause"
  | "plus"
  | "arrow"
  | "arrowLeft"
  | "check"
  | "close"
  | "flame"
  | "timer"
  | "pin"
  | "settings"
  | "heart"
  | "eye"
  | "search"
  | "star"
  | "trophy"
  | "music"
  | "lightning"
  | "apple"
  | "moon"
  | "forward"
  | "back"
  | "creditCard"
  | "barcode"
  | "target"
  | "activity"
  | "grid"
  | "filter"
  | "sliders"
  | "map"
  | "share";

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  stroke?: number;
}

export function Icon({
  name,
  size = 22,
  color = colors.ink,
  stroke = 1.75,
}: IconProps) {
  const p = {
    fill: "none",
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  const paths: Record<IconName, React.ReactNode> = {
    home: (
      <>
        <Path d="M3 11l9-7 9 7v9a2 2 0 01-2 2h-4v-7h-6v7H5a2 2 0 01-2-2v-9z" {...p} />
      </>
    ),
    dumbbell: (
      <>
        <Path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" {...p} />
      </>
    ),
    calendar: (
      <>
        <Rect x="3" y="5" width="18" height="16" rx="2" {...p} />
        <Path d="M3 10h18M8 3v4M16 3v4" {...p} />
      </>
    ),
    chart: (
      <>
        <Path d="M4 20V10M10 20V4M16 20v-8M22 20H2" {...p} />
      </>
    ),
    user: (
      <>
        <Circle cx="12" cy="8" r="4" {...p} />
        <Path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" {...p} />
      </>
    ),
    qr: (
      <>
        <Rect x="3" y="3" width="7" height="7" {...p} />
        <Rect x="14" y="3" width="7" height="7" {...p} />
        <Rect x="3" y="14" width="7" height="7" {...p} />
        <Path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1" {...p} />
      </>
    ),
    message: (
      <>
        <Path d="M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12z" {...p} />
      </>
    ),
    bell: (
      <>
        <Path d="M6 8a6 6 0 0112 0c0 7 3 7 3 9H3c0-2 3-2 3-9zM9 21a3 3 0 006 0" {...p} />
      </>
    ),
    play: (
      <>
        <Path d="M6 4l14 8-14 8V4z" fill={color} stroke="none" />
      </>
    ),
    pause: (
      <>
        <Rect x="6" y="4" width="4" height="16" fill={color} stroke="none" />
        <Rect x="14" y="4" width="4" height="16" fill={color} stroke="none" />
      </>
    ),
    plus: (
      <>
        <Path d="M12 5v14M5 12h14" {...p} />
      </>
    ),
    arrow: (
      <>
        <Path d="M5 12h14M13 6l6 6-6 6" {...p} />
      </>
    ),
    arrowLeft: (
      <>
        <Path d="M19 12H5M11 18l-6-6 6-6" {...p} />
      </>
    ),
    check: (
      <>
        <Path d="M5 12l5 5L20 7" {...p} />
      </>
    ),
    close: (
      <>
        <Path d="M6 6l12 12M18 6L6 18" {...p} />
      </>
    ),
    flame: (
      <>
        <Path d="M12 22c-4 0-7-3-7-7 0-3 2-5 3-6 0 2 1 3 2 3 0-4 2-7 5-10 0 4 2 4 4 8 1 2 1 4 1 5 0 4-3 7-8 7z" {...p} />
      </>
    ),
    timer: (
      <>
        <Circle cx="12" cy="13" r="8" {...p} />
        <Path d="M12 9v4l3 2M9 3h6M12 1v2" {...p} />
      </>
    ),
    pin: (
      <>
        <Path d="M12 21s-7-6.5-7-12a7 7 0 1114 0c0 5.5-7 12-7 12z" {...p} />
        <Circle cx="12" cy="9" r="2.5" {...p} />
      </>
    ),
    settings: (
      <>
        <Circle cx="12" cy="12" r="3" {...p} />
        <Path d="M19.4 15a1.7 1.7 0 00.4 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.4 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.4l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.4-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.4-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.4H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.4l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.4 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" {...p} />
      </>
    ),
    heart: (
      <>
        <Path d="M12 21s-7-4.5-9-9c-1.5-3.5 1-7 4.5-7C9 5 11 7 12 8c1-1 3-3 4.5-3 3.5 0 6 3.5 4.5 7-2 4.5-9 9-9 9z" {...p} />
      </>
    ),
    eye: (
      <>
        <Path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" {...p} />
        <Circle cx="12" cy="12" r="3" {...p} />
      </>
    ),
    search: (
      <>
        <Circle cx="11" cy="11" r="7" {...p} />
        <Path d="M21 21l-4.5-4.5" {...p} />
      </>
    ),
    star: (
      <>
        <Path d="M12 3l2.7 5.7L21 9.5l-4.5 4.4L17.5 21 12 17.7 6.5 21l1-7.1L3 9.5l6.3-.8L12 3z" {...p} />
      </>
    ),
    trophy: (
      <>
        <Path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 11-10 0V4zM7 8H4V6a2 2 0 012-2h1M17 8h3V6a2 2 0 00-2-2h-1" {...p} />
      </>
    ),
    music: (
      <>
        <Path d="M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM21 16a3 3 0 11-6 0 3 3 0 016 0z" {...p} />
      </>
    ),
    lightning: (
      <>
        <Path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" {...p} />
      </>
    ),
    apple: (
      <>
        <Path d="M12 8a4 4 0 014-4 5 5 0 015 5c0 5-4 11-9 11s-9-6-9-11a5 5 0 015-5 4 4 0 014 4z" {...p} />
      </>
    ),
    moon: (
      <>
        <Path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" {...p} />
      </>
    ),
    forward: (
      <>
        <Path d="M13 5l7 7-7 7M5 5l7 7-7 7" {...p} />
      </>
    ),
    back: (
      <>
        <Path d="M11 5l-7 7 7 7M19 5l-7 7 7 7" {...p} />
      </>
    ),
    creditCard: (
      <>
        <Rect x="2" y="5" width="20" height="14" rx="2" {...p} />
        <Path d="M2 10h20M6 15h4" {...p} />
      </>
    ),
    barcode: (
      <>
        <Path d="M4 6v12M7 6v12M10 6v12M13 6v12M16 6v12M19 6v12" {...p} />
      </>
    ),
    target: (
      <>
        <Circle cx="12" cy="12" r="9" {...p} />
        <Circle cx="12" cy="12" r="5" {...p} />
        <Circle cx="12" cy="12" r="1.5" fill={color} stroke="none" />
      </>
    ),
    activity: (
      <>
        <Path d="M3 12h4l3-9 4 18 3-9h4" {...p} />
      </>
    ),
    grid: (
      <>
        <Rect x="3" y="3" width="7" height="7" {...p} />
        <Rect x="14" y="3" width="7" height="7" {...p} />
        <Rect x="3" y="14" width="7" height="7" {...p} />
        <Rect x="14" y="14" width="7" height="7" {...p} />
      </>
    ),
    filter: (
      <>
        <Path d="M3 5h18l-7 9v6l-4-2v-4L3 5z" {...p} />
      </>
    ),
    sliders: (
      <>
        <Path d="M4 6h10M18 6h2M4 12h6M14 12h6M4 18h12M20 18h0" {...p} />
        <Circle cx="16" cy="6" r="2" {...p} />
        <Circle cx="12" cy="12" r="2" {...p} />
        <Circle cx="18" cy="18" r="2" {...p} />
      </>
    ),
    map: (
      <>
        <Path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14M15 6v14" {...p} />
      </>
    ),
    share: (
      <>
        <Circle cx="6" cy="12" r="3" {...p} />
        <Circle cx="18" cy="5" r="3" {...p} />
        <Circle cx="18" cy="19" r="3" {...p} />
        <Path d="M8.6 10.5L15.4 6.5M8.6 13.5l6.8 4" {...p} />
      </>
    ),
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {paths[name] ?? null}
    </Svg>
  );
}
