import React from "react";
import Svg, { Rect } from "react-native-svg";
import { colors } from "../../tokens/colors";

export interface BarChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
}

/** Gráfico de barras minimalista. */
export function BarChart({
  data,
  width = 300,
  height = 120,
  color = colors.ink,
}: BarChartProps) {
  if (!data || data.length === 0) {
    return <Svg width={width} height={height} />;
  }
  const pad = 8;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const max = Math.max(...data) || 1;
  const n = data.length;
  const slot = w / n;
  const barW = Math.max(1, slot * 0.7);

  return (
    <Svg width={width} height={height}>
      {data.map((v, i) => {
        const barH = (v / max) * h;
        const x = pad + i * slot + (slot - barW) / 2;
        const y = pad + h - barH;
        return (
          <Rect key={i} x={x} y={y} width={barW} height={barH} fill={color} rx={2} />
        );
      })}
    </Svg>
  );
}
