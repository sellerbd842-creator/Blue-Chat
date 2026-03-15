import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from "react-native";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { SignalBar } from "./SignalBar";
import type { NearbyUser } from "@/context/MessengerContext";

interface UserCardProps {
  user: NearbyUser;
  unreadCount: number;
  lastMessage?: string;
  lastTime?: number;
  onPress: () => void;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  return `${Math.floor(diff / 3600000)}h`;
}

export function UserCard({
  user,
  unreadCount,
  lastMessage,
  lastTime,
  onPress,
}: UserCardProps) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <View style={styles.avatarWrapper}>
        <Text style={styles.avatar}>{user.avatar}</Text>
        <View style={styles.onlineDot} />
      </View>

      <View style={styles.info}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>
            {user.name}
          </Text>
          <View style={styles.rightMeta}>
            {lastTime && (
              <Text style={styles.time}>{timeAgo(lastTime)}</Text>
            )}
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.bottomRow}>
          {lastMessage ? (
            <Text style={styles.preview} numberOfLines={1}>
              {lastMessage}
            </Text>
          ) : (
            <Text style={styles.previewEmpty}>Tap to start chatting</Text>
          )}
          <SignalBar strength={user.signalStrength} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pressed: {
    backgroundColor: Colors.surfaceAlt,
  },
  avatarWrapper: {
    position: "relative",
    marginRight: 14,
  },
  avatar: {
    fontSize: 36,
    width: 52,
    height: 52,
    textAlign: "center",
    lineHeight: 52,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 26,
    overflow: "hidden",
  },
  onlineDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.success,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  info: {
    flex: 1,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    marginRight: 8,
  },
  rightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  time: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  badge: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.background,
    fontFamily: "Inter_700Bold",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  preview: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    flex: 1,
    marginRight: 8,
  },
  previewEmpty: {
    fontSize: 13,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
    flex: 1,
    fontStyle: "italic",
  },
});
