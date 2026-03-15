import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger, NearbyUser } from "@/context/MessengerContext";
import { UserCard } from "@/components/UserCard";

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { conversations, nearbyUsers, getUnreadCount } = useMessenger();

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
      .sort((a, b) => b!.lastMsg.timestamp - a!.lastMsg.timestamp);
  }, [conversations, nearbyUsers, getUnreadCount]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Messages</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{conversationList.length}</Text>
          </View>
        </View>
        <Pressable
          onPress={() => router.push("/search")}
          style={({ pressed }) => [styles.searchBtn, pressed && styles.searchBtnPressed]}
        >
          <Ionicons name="search" size={20} color={Colors.primary} />
        </Pressable>
      </View>

      {conversationList.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="chatbubbles-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptyText}>
            Find someone nearby in the Nearby tab or search for people to start chatting
          </Text>
          <Pressable
            onPress={() => router.push("/search")}
            style={styles.searchCTA}
          >
            <Ionicons name="search" size={16} color={Colors.background} />
            <Text style={styles.searchCTAText}>Find People</Text>
          </Pressable>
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
          ListFooterComponent={
            <Pressable
              onPress={() => router.push("/search")}
              style={styles.searchFooter}
            >
              <Ionicons name="person-add-outline" size={16} color={Colors.primary} />
              <Text style={styles.searchFooterText}>Find more people to chat with</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.textMuted} />
            </Pressable>
          }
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
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
  searchBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + "18",
    borderWidth: 1,
    borderColor: Colors.primary + "40",
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnPressed: {
    opacity: 0.7,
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
  searchCTA: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 13,
    marginTop: 4,
  },
  searchCTAText: {
    fontSize: 15,
    fontWeight: "600",
    color: Colors.background,
    fontFamily: "Inter_600SemiBold",
  },
  searchFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: 8,
  },
  searchFooterText: {
    flex: 1,
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
});
