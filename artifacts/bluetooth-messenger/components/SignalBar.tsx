import React from "react";
import { View, StyleSheet } from "react-native";
import Colors from "@/constants/colors";

interface SignalBarProps {
  strength: number;
  size?: "sm" | "md";
}

export function SignalBar({ strength, size = "sm" }: SignalBarProps) {
  const bars = 4;
  const filled = Math.ceil((strength / 100) * bars);
  const barWidth = size === "sm" ? 3 : 4;
  const barGap = size === "sm" ? 2 : 3;
  const maxH = size === "sm" ? 12 : 16;

  return (
    <View style={[styles.row, { gap: barGap }]}>
      {Array.from({ length: bars }).map((_, i) => {
        const active = i < filled;
        const h = maxH * ((i + 1) / bars);
        return (
          <View
            key={i}
            style={[
              styles.bar,
              {
                width: barWidth,
                height: h,
                backgroundColor: active ? Colors.primary : Colors.textMuted,
                opacity: active ? 1 : 0.4,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  bar: {
    borderRadius: 1.5,
  },
});
