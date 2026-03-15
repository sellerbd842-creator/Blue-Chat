import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  FlatList,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger } from "@/context/MessengerContext";
import { useAuth } from "@/context/AuthContext";

interface SearchUser {
  id: string;
  username: string;
  name: string;
  avatar: string;
  online: boolean;
  lastSeen: number;
}

const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
const protocol = domain.startsWith("localhost") ? "http" : "https";
const API_BASE = `${protocol}://${domain}/api`;

function formatLastSeen(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { nearbyUsers } = useMessenger();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/users/search?q=${encodeURIComponent(q.trim())}`
      );
      const data = await res.json();
      // Filter out self
      const filtered = (data.users || []).filter(
        (u: SearchUser) => u.id !== user?.id
      );
      setResults(filtered);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }, [user?.id]);

  const handleChangeText = useCallback(
    (t: string) => {
      setQuery(t);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (!t.trim()) {
        setResults([]);
        setSearched(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      debounceRef.current = setTimeout(() => doSearch(t), 400);
    },
    [doSearch]
  );

  const openChat = (u: SearchUser) => {
    router.push({
      pathname: "/chat/[userId]",
      params: {
        userId: u.id,
        name: u.name,
        avatar: u.avatar,
      },
    });
  };

  const isNearby = (id: string) => nearbyUsers.some((u) => u.id === id);

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>Find People</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={handleChangeText}
          placeholder="Search by name or username..."
          placeholderTextColor={Colors.textMuted}
          style={styles.searchInput}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => doSearch(query)}
          selectionColor={Colors.primary}
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => { setQuery(""); setResults([]); setSearched(false); }}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Results */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(u) => u.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            searched && !loading ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>🔍</Text>
                <Text style={styles.emptyTitle}>No users found</Text>
                <Text style={styles.emptySubtitle}>
                  Try a different name or username
                </Text>
              </View>
            ) : !searched ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>👥</Text>
                <Text style={styles.emptyTitle}>Search for anyone</Text>
                <Text style={styles.emptySubtitle}>
                  Type a name or @username to find people and start chatting
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const nearby = isNearby(item.id);
            return (
              <Pressable
                onPress={() => openChat(item)}
                style={({ pressed }) => [
                  styles.userRow,
                  pressed && styles.userRowPressed,
                ]}
              >
                <View style={styles.avatarBox}>
                  <Text style={styles.avatarEmoji}>{item.avatar}</Text>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: item.online
                          ? Colors.success
                          : Colors.textMuted,
                      },
                    ]}
                  />
                </View>
                <View style={styles.userInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.userName}>{item.name}</Text>
                    {nearby && (
                      <View style={styles.nearbyBadge}>
                        <Ionicons name="radio" size={10} color={Colors.primary} />
                        <Text style={styles.nearbyText}>Nearby</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.userUsername}>@{item.username}</Text>
                  <Text style={styles.userLastSeen}>
                    {item.online ? "Online now" : `Last seen ${formatLastSeen(item.lastSeen)}`}
                  </Text>
                </View>
                <View style={styles.chatBtnBox}>
                  <View style={styles.chatBtn}>
                    <Ionicons name="chatbubble-outline" size={16} color={Colors.primary} />
                  </View>
                </View>
              </Pressable>
            );
          }}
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
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.text,
    fontFamily: "Inter_400Regular",
    padding: 0,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    flexGrow: 1,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 10,
  },
  emptyEmoji: {
    fontSize: 48,
    lineHeight: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 24,
    lineHeight: 20,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  userRowPressed: {
    opacity: 0.75,
  },
  avatarBox: {
    position: "relative",
  },
  avatarEmoji: {
    fontSize: 38,
    width: 52,
    height: 52,
    lineHeight: 52,
    textAlign: "center",
    backgroundColor: Colors.surface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  statusDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  userName: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  nearbyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: Colors.primary + "20",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.primary + "40",
  },
  nearbyText: {
    fontSize: 10,
    fontWeight: "600",
    color: Colors.primary,
    fontFamily: "Inter_600SemiBold",
  },
  userUsername: {
    fontSize: 13,
    color: Colors.primary,
    fontFamily: "Inter_400Regular",
  },
  userLastSeen: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
  },
  chatBtnBox: {
    paddingLeft: 4,
  },
  chatBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary + "18",
    borderWidth: 1,
    borderColor: Colors.primary + "40",
    alignItems: "center",
    justifyContent: "center",
  },
});
