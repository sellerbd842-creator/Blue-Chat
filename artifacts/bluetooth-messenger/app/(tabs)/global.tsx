import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  FlatList,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger, GlobalMessage } from "@/context/MessengerContext";

const SYSTEM_ID = "system";

function formatTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function GlobalBubble({
  msg,
  isMe,
  showHeader,
}: {
  msg: GlobalMessage;
  isMe: boolean;
  showHeader: boolean;
}) {
  const isSystem = msg.fromId === SYSTEM_ID;

  if (isSystem) {
    return (
      <View style={styles.systemRow}>
        <View style={styles.systemPill}>
          <Text style={styles.systemText}>{msg.text}</Text>
        </View>
      </View>
    );
  }

  if (isMe) {
    return (
      <View style={styles.myRow}>
        <View style={styles.myBubble}>
          <Text style={styles.myText}>{msg.text}</Text>
          <Text style={styles.timeText}>{formatTime(msg.timestamp)}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.theirRow}>
      {showHeader ? (
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarEmoji}>{msg.fromAvatar}</Text>
        </View>
      ) : (
        <View style={styles.avatarSpacer} />
      )}
      <View style={styles.theirColumn}>
        {showHeader && (
          <Text style={styles.senderName}>{msg.fromName}</Text>
        )}
        <View style={styles.theirBubble}>
          <Text style={styles.theirText}>{msg.text}</Text>
          <Text style={styles.timeTextTheir}>{formatTime(msg.timestamp)}</Text>
        </View>
      </View>
    </View>
  );
}

export default function GlobalChatScreen() {
  const insets = useSafeAreaInsets();
  const {
    myId,
    myName,
    nearbyUsers,
    globalMessages,
    globalTypingUsers,
    sendGlobalMessage,
    sendGlobalTyping,
    isConnected,
    resetGlobalUnread,
  } = useMessenger();

  useEffect(() => {
    resetGlobalUnread();
    return () => {};
  }, []);

  const [text, setText] = useState("");
  const flatRef = useRef<FlatList>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    if (globalMessages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [globalMessages.length]);

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || !isConnected) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    sendGlobalMessage(trimmed);
    setText("");
  }, [text, isConnected, sendGlobalMessage]);

  const handleChangeText = useCallback(
    (t: string) => {
      setText(t);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      sendGlobalTyping();
      typingTimerRef.current = setTimeout(() => {}, 3000);
    },
    [sendGlobalTyping]
  );

  const onlineCount = nearbyUsers.length + 1; // +1 for self

  const typingNames = Array.from(globalTypingUsers.values())
    .filter((name) => name !== myName)
    .slice(0, 3);

  // Inject date separators
  const enriched: Array<GlobalMessage | { type: "date"; label: string; id: string }> = [];
  let lastDate = "";
  globalMessages.forEach((msg) => {
    const dateLabel = formatDate(msg.timestamp);
    if (dateLabel !== lastDate) {
      enriched.push({ type: "date", label: dateLabel, id: `date-${dateLabel}` });
      lastDate = dateLabel;
    }
    enriched.push(msg);
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <View style={styles.headerLeft}>
          <View style={styles.globeIcon}>
            <Ionicons name="globe-outline" size={24} color={Colors.primary} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Global Chat</Text>
            <View style={styles.onlineRow}>
              <View style={[styles.dot, { backgroundColor: isConnected ? Colors.success : Colors.danger }]} />
              <Text style={styles.onlineText}>
                {isConnected ? `${onlineCount} online` : "Disconnected"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.onlinePill}>
          <Ionicons name="people" size={13} color={Colors.primary} />
          <Text style={styles.onlinePillText}>{onlineCount}</Text>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatRef}
        data={enriched}
        keyExtractor={(item) => ("id" in item ? item.id : (item as any).id)}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 80 },
        ]}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          flatRef.current?.scrollToEnd({ animated: false })
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🌍</Text>
            <Text style={styles.emptyTitle}>Global Chat</Text>
            <Text style={styles.emptySubtitle}>
              Say hello to everyone connected to NearChat right now!
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          if ("type" in item && item.type === "date") {
            return (
              <View style={styles.dateSeparatorRow}>
                <View style={styles.dateLine} />
                <Text style={styles.dateLabel}>{(item as any).label}</Text>
                <View style={styles.dateLine} />
              </View>
            );
          }
          const msg = item as GlobalMessage;
          const isMe = msg.fromId === myId;
          const prevItem = enriched[index - 1];
          const prevMsg = prevItem && !("type" in prevItem) ? (prevItem as GlobalMessage) : null;
          const showHeader = !prevMsg || prevMsg.fromId !== msg.fromId;
          return (
            <GlobalBubble msg={msg} isMe={isMe} showHeader={showHeader} />
          );
        }}
      />

      {/* Typing indicator */}
      {typingNames.length > 0 && (
        <View style={styles.typingBar}>
          <Text style={styles.typingText}>
            {typingNames.join(", ")} {typingNames.length === 1 ? "is" : "are"} typing...
          </Text>
        </View>
      )}

      {/* Input */}
      <View
        style={[
          styles.inputBar,
          { paddingBottom: Platform.OS === "web" ? 20 : insets.bottom + 8 },
        ]}
      >
        <View style={styles.inputWrapper}>
          <TextInput
            value={text}
            onChangeText={handleChangeText}
            placeholder="Message everyone..."
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
            multiline
            maxLength={500}
            returnKeyType="send"
            blurOnSubmit
            onSubmitEditing={handleSend}
            selectionColor={Colors.primary}
            editable={isConnected}
          />
          <Pressable
            onPress={handleSend}
            disabled={!text.trim() || !isConnected}
            style={({ pressed }) => [
              styles.sendBtn,
              (!text.trim() || !isConnected) && styles.sendBtnDisabled,
              pressed && styles.sendBtnPressed,
            ]}
          >
            <Ionicons
              name="arrow-up"
              size={20}
              color={!text.trim() || !isConnected ? Colors.textMuted : Colors.background}
            />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  globeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary + "20",
    borderWidth: 1.5,
    borderColor: Colors.primary + "60",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
  },
  onlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  onlineText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  onlinePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary + "18",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.primary + "40",
  },
  onlinePillText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.primary,
    fontFamily: "Inter_600SemiBold",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 2,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 56,
    lineHeight: 70,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  systemRow: {
    alignItems: "center",
    marginVertical: 6,
  },
  systemPill: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  systemText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
  },
  myRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginVertical: 2,
  },
  myBubble: {
    backgroundColor: Colors.primary,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "75%",
  },
  myText: {
    fontSize: 15,
    color: Colors.background,
    fontFamily: "Inter_400Regular",
    lineHeight: 21,
  },
  timeText: {
    fontSize: 10,
    color: Colors.background + "AA",
    fontFamily: "Inter_400Regular",
    marginTop: 4,
    alignSelf: "flex-end",
  },
  theirRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginVertical: 2,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: {
    fontSize: 18,
    lineHeight: 24,
  },
  avatarSpacer: {
    width: 32,
  },
  theirColumn: {
    maxWidth: "72%",
  },
  senderName: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.primary,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 3,
    marginLeft: 2,
  },
  theirBubble: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  theirText: {
    fontSize: 15,
    color: Colors.text,
    fontFamily: "Inter_400Regular",
    lineHeight: 21,
  },
  timeTextTheir: {
    fontSize: 10,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
    alignSelf: "flex-end",
  },
  dateSeparatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 12,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dateLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
  },
  typingBar: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  typingText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    fontStyle: "italic",
  },
  inputBar: {
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: Colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.text,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sendBtnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
});
