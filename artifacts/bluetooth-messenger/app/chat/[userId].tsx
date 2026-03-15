import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Colors from "@/constants/colors";
import { useMessenger, Message } from "@/context/MessengerContext";
import { MessageBubble } from "@/components/MessageBubble";
import { TypingIndicator } from "@/components/TypingIndicator";

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ userId: string; name: string; avatar: string }>();
  const { userId, name, avatar } = params;

  const {
    myId,
    sendMessage,
    sendTyping,
    markRead,
    getConversation,
    typingUsers,
  } = useMessenger();

  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);
  const flatListRef = useRef<FlatList>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const messages = getConversation(userId);

  useEffect(() => {
    markRead(userId);
  }, [userId, messages.length]);

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    sendMessage(userId, trimmed);
    setText("");
    inputRef.current?.focus();
  }, [text, userId, sendMessage]);

  const handleChangeText = (val: string) => {
    setText(val);
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    sendTyping(userId);
    typingTimeout.current = setTimeout(() => {}, 3000);
  };

  const isTyping = typingUsers.has(userId);

  const renderItem = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      const isOwn = item.fromId === myId;
      const isLast = index === messages.length - 1;
      const showTime =
        isLast ||
        (messages[index + 1] &&
          messages[index + 1].timestamp - item.timestamp > 60000);
      return (
        <MessageBubble message={item} isOwn={isOwn} showTime={showTime} />
      );
    },
    [myId, messages]
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerUser}>
          <Text style={styles.headerAvatar}>{avatar || "👤"}</Text>
          <View>
            <Text style={styles.headerName}>{name || "Unknown"}</Text>
            <Text style={styles.headerStatus}>
              {isTyping ? "typing..." : "nearby"}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <View style={styles.onlinePill}>
            <View style={styles.onlineDotHeader} />
            <Text style={styles.onlinePillText}>Online</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderItem}
          keyExtractor={(m) => m.id}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          onLayout={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatAvatar}>{avatar || "👤"}</Text>
              <Text style={styles.emptyChatName}>{name}</Text>
              <Text style={styles.emptyChatHint}>
                Say hello! Messages are real-time and direct.
              </Text>
            </View>
          }
          ListFooterComponent={isTyping ? <TypingIndicator /> : null}
        />

        {/* Input */}
        <View
          style={[
            styles.inputContainer,
            { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 8 },
          ]}
        >
          <View style={styles.inputRow}>
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={handleChangeText}
              placeholder="Message..."
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              multiline
              maxLength={500}
              selectionColor={Colors.primary}
              returnKeyType="default"
            />
            <Pressable
              onPress={handleSend}
              style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
              disabled={!text.trim()}
            >
              <Ionicons
                name="arrow-up"
                size={18}
                color={text.trim() ? Colors.background : Colors.textMuted}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  headerUser: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  headerAvatar: {
    fontSize: 32,
    width: 40,
    height: 40,
    textAlign: "center",
    lineHeight: 40,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    overflow: "hidden",
  },
  headerName: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  headerStatus: {
    fontSize: 12,
    color: Colors.primary,
    fontFamily: "Inter_400Regular",
  },
  headerActions: {
    marginLeft: 8,
  },
  onlinePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.success + "22",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  onlineDotHeader: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  onlinePillText: {
    fontSize: 11,
    color: Colors.success,
    fontFamily: "Inter_500Medium",
  },
  keyboardView: {
    flex: 1,
  },
  messagesList: {
    paddingVertical: 12,
    paddingHorizontal: 4,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  emptyChat: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingTop: 80,
    gap: 12,
  },
  emptyChatAvatar: {
    fontSize: 60,
    lineHeight: 72,
  },
  emptyChatName: {
    fontSize: 20,
    fontWeight: "600",
    color: Colors.text,
    fontFamily: "Inter_600SemiBold",
  },
  emptyChatHint: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
  },
  inputContainer: {
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  inputRow: {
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
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 120,
    paddingTop: 6,
    paddingBottom: 6,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: Colors.surfaceAlt,
  },
});
