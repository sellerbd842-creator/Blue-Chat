import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger, NearbyUser } from "@/context/MessengerContext";
import { UserCard } from "@/components/UserCard";

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { conversations, nearbyUsers, getUnreadCount, getConversation } = useMessenger();

  const conversationList = useMemo(() => {
    const ids = Array.from(conversations.keys());
    return ids
      .map((userId) => {
        const msgs = conversations.get(userId) || [];
        const lastMsg = msgs[msgs.length - 1];
        const user = nearbyUsers.find((u) => u.id === userId);
        if (!lastMsg) return null;
        return { userId, user, lastMsg, unreadCount: getUnreadCount(userId) };
      })
      .filter(Boolean)
      .sort((a, b) => (b!.lastMsg.timestamp) - (a!.lastMsg.timestamp));
  }, [conversations, nearbyUsers, getUnreadCount]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{conversationList.length}</Text>
        </View>
      </View>

      {conversationList.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="chatbubbles-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptyText}>
            Find someone nearby in the Nearby tab and start chatting
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversationList}
          keyExtractor={(item) => item!.userId}
          renderItem={({ item }) => {
            if (!item) return null;
            const fallbackUser: NearbyUser = {
              id: item.userId,
              name: item.userId.slice(0, 8),
              avatar: "👤",
              lastSeen: item.lastMsg.timestamp,
              signalStrength: 0,
            };
            return (
              <UserCard
                user={item.user || fallbackUser}
                unreadCount={item.unreadCount}
                lastMessage={item.lastMsg.text}
                lastTime={item.lastMsg.timestamp}
                onPress={() =>
                  router.push({
                    pathname: "/chat/[userId]",
                    params: {
                      userId: item.userId,
                      name: item.user?.name || item.userId.slice(0, 8),
                      avatar: item.user?.avatar || "👤",
                    },
                  })
                }
              />
            );
          }}
          contentContainerStyle={{
            paddingBottom: Platform.OS === "web" ? 84 : insets.bottom + 90,
          }}
          showsVerticalScrollIndicator={false}
        />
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
    alignItems: "center",
    gap: 10,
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
  countBadge: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontFamily: "Inter_500Medium",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
  },
});
