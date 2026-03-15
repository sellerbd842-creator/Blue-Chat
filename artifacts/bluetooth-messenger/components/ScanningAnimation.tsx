import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated } from "react-native";
import Colors from "@/constants/colors";

interface ScanningAnimationProps {
  size?: number;
}

export function ScanningAnimation({ size = 120 }: ScanningAnimationProps) {
  const rings = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];

  useEffect(() => {
    const animations = rings.map((ring, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 500),
          Animated.timing(ring, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: false,
          }),
          Animated.timing(ring, {
            toValue: 0,
            duration: 0,
            useNativeDriver: false,
          }),
        ])
      )
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, []);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {rings.map((ring, i) => (
        <Animated.View
          key={i}
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: Colors.primary,
              opacity: ring.interpolate({
                inputRange: [0, 0.3, 1],
                outputRange: [0, 0.6, 0],
              }),
              transform: [
                {
                  scale: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1.2],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
      <View style={[styles.center, { borderRadius: size / 4 }]}>
        <View style={styles.dot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 1.5,
  },
  center: {
    width: 40,
    height: 40,
    backgroundColor: Colors.primary + "22",
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
});
