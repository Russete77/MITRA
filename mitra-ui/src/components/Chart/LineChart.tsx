import React from "react";
import Svg, { Path, Circle } from "react-native-svg";
import { colors } from "../../tokens/colors";

export interface LineChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  /** índices que recebem destaque (ex.: PRs) */
  markers?: number[];
}

/** Gráfico de linha minimalista. Sem libs externas além de react-native-svg. */
export function LineChart({
  data,
  width = 300,
  height = 120,
  color = colors.ink,
  markers = [],
}: LineChartProps) {
  if (!data || data.length === 0) {
    return <Svg width={width} height={height} />;
  }
  const pad = 8;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const stepX = data.length > 1 ? w / (data.length - 1) : 0;
  const pt = (v: number, i: number) => {
    const x = pad + i * stepX;
    const y = pad + h - ((v - min) / span) * h;
    return { x, y };
  };

  // Build polyline as SVG path d attribute
  const pathD = data
    .map((v, i) => {
      const p = pt(v, i);
      return `${i === 0 ? "M" : "L"}${p.x},${p.y}`;
    })
    .join(" ");

  // Baseline path
  const baselineD = `M${pad},${pad + h} L${pad + w},${pad + h}`;

  return (
    <Svg width={width} height={height}>
      <Path d={baselineD} stroke={colors.ink10} strokeWidth={1} fill="none" />
      <Path d={pathD} fill="none" stroke={color} strokeWidth={2} />
      {data.map((v, i) => {
        const p = pt(v, i);
        const hit = markers.includes(i);
        return (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hit ? 5 : 3}
            fill={hit ? colors.yellow : color}
          />
        );
      })}
    </Svg>
  );
}
