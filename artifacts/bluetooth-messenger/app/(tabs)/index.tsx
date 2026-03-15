import React, { useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  Platform,
  Pressable,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger, NearbyUser } from "@/context/MessengerContext";
import { ScanningAnimation } from "@/components/ScanningAnimation";
import { UserCard } from "@/components/UserCard";

function NearbyUserRow({
  user,
  onPress,
}: {
  user: NearbyUser;
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.05,
          duration: 1500,
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [styles.nearbyCard, pressed && styles.cardPressed]}
    >
      <Animated.View style={[styles.avatarRing, { transform: [{ scale: pulse }] }]}>
        <Text style={styles.avatar}>{user.avatar}</Text>
      </Animated.View>
      <Text style={styles.nearbyName} numberOfLines={1}>
        {user.name}
      </Text>
      <View style={styles.signalPill}>
        <View style={styles.signalDot} />
        <Text style={styles.signalText}>{user.signalStrength}%</Text>
      </View>
    </Pressable>
  );
}

export default function NearbyScreen() {
  const insets = useSafeAreaInsets();
  const { nearbyUsers, isConnected, isScanning, reconnect, getUnreadCount, getConversation, myId } =
    useMessenger();

  const handleUserPress = (user: NearbyUser) => {
    router.push({ pathname: "/chat/[userId]", params: { userId: user.id, name: user.name, avatar: user.avatar } });
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Nearby</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: isConnected ? Colors.success : Colors.danger }]} />
            <Text style={styles.statusText}>
              {isConnected ? "Scanning for devices..." : "Connecting..."}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            reconnect();
          }}
          style={styles.refreshBtn}
        >
          <Ionicons name="refresh" size={18} color={Colors.primary} />
        </Pressable>
      </View>

      {nearbyUsers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ScanningAnimation size={160} />
          <Text style={styles.emptyTitle}>Scanning for devices</Text>
          <Text style={styles.emptyText}>
            People using this app nearby will appear here. Share the link!
          </Text>
        </View>
      ) : (
        <View style={styles.devicesSection}>
          <Text style={styles.sectionLabel}>
            {nearbyUsers.length} {nearbyUsers.length === 1 ? "device" : "devices"} found
          </Text>
          <FlatList
            data={nearbyUsers}
            keyExtractor={(u) => u.id}
            renderItem={({ item }) => (
              <UserCard
                user={item}
                unreadCount={getUnreadCount(item.id)}
                lastMessage={
                  getConversation(item.id).slice(-1)[0]?.text
                }
                lastTime={getConversation(item.id).slice(-1)[0]?.timestamp}
                onPress={() => handleUserPress(item)}
              />
            )}
            refreshControl={
              <RefreshControl
                refreshing={isScanning}
                onRefresh={reconnect}
                tintColor={Colors.primary}
                colors={[Colors.primary]}
              />
            }
            contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 84 : insets.bottom + 90 }}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
  },
  devicesSection: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textMuted,
    fontFamily: "Inter_600SemiBold",
    paddingHorizontal: 20,
    paddingVertical: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  nearbyCard: {
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    width: 100,
    margin: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardPressed: {
    backgroundColor: Colors.surfaceAlt,
    opacity: 0.9,
  },
  avatarRing: {
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 32,
    padding: 3,
    marginBottom: 8,
  },
  avatar: {
    fontSize: 36,
    lineHeight: 48,
    width: 48,
    height: 48,
    textAlign: "center",
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 24,
    overflow: "hidden",
  },
  nearbyName: {
    fontSize: 12,
    color: Colors.text,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    marginBottom: 6,
    width: "100%",
  },
  signalPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary + "22",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  signalDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.primary,
  },
  signalText: {
    fontSize: 10,
    color: Colors.primary,
    fontFamily: "Inter_600SemiBold",
  },
});
