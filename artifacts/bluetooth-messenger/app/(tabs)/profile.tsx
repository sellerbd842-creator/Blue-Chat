import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger } from "@/context/MessengerContext";
import { SignalBar } from "@/components/SignalBar";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { myName, myAvatar, myId, setMyName, isConnected, nearbyUsers } = useMessenger();
  const [editName, setEditName] = useState(myName);
  const [isEditing, setIsEditing] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleSave = () => {
    const trimmed = editName.trim();
    if (!trimmed) {
      Alert.alert("Name required", "Please enter a display name.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMyName(trimmed);
    setIsEditing(false);
  };

  const stats = [
    { label: "Nearby", value: nearbyUsers.length, icon: "radio-outline" },
    { label: "Status", value: isConnected ? "Live" : "Off", icon: "wifi-outline" },
    { label: "ID", value: myId.slice(0, 6).toUpperCase(), icon: "key-outline" },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: botPad + 90 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.headerTitle}>Profile</Text>

      <View style={styles.avatarSection}>
        <View style={styles.avatarOuter}>
          <View style={styles.avatarRing}>
            <Text style={styles.avatarEmoji}>{myAvatar}</Text>
          </View>
          <View style={[styles.liveIndicator, { backgroundColor: isConnected ? Colors.success : Colors.danger }]}>
            <View style={styles.liveDot} />
          </View>
        </View>
        <Text style={styles.myName}>{myName}</Text>
        <Text style={styles.myId}>ID: {myId.slice(0, 12).toUpperCase()}</Text>
      </View>

      <View style={styles.statsRow}>
        {stats.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <Ionicons name={s.icon as any} size={20} color={Colors.primary} style={{ marginBottom: 6 }} />
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Display Name</Text>
        {isEditing ? (
          <View style={styles.editRow}>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.nameInput}
              placeholderTextColor={Colors.textMuted}
              autoFocus
              maxLength={20}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              selectionColor={Colors.primary}
            />
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setEditName(myName);
                setIsEditing(false);
              }}
              style={styles.cancelBtn}
            >
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsEditing(true);
            }}
            style={styles.nameRow}
          >
            <Text style={styles.nameDisplay}>{myName}</Text>
            <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
          </Pressable>
        )}
        <Text style={styles.hint}>This name is visible to people nearby</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Connection</Text>
        <View style={styles.infoRow}>
          <Ionicons name="wifi" size={16} color={isConnected ? Colors.success : Colors.danger} />
          <Text style={[styles.infoText, { color: isConnected ? Colors.success : Colors.danger }]}>
            {isConnected ? "Connected to relay" : "Disconnected"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="people-outline" size={16} color={Colors.textSecondary} />
          <Text style={styles.infoText}>
            {nearbyUsers.length} nearby {nearbyUsers.length === 1 ? "user" : "users"}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.aboutText}>
          NearChat uses a relay server to connect you with people in the same session,
          simulating Bluetooth-style local messaging. All connections are real-time and
          ephemeral — users disappear when they disconnect.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
    marginBottom: 32,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  avatarOuter: {
    position: "relative",
    marginBottom: 16,
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: {
    fontSize: 52,
    lineHeight: 68,
  },
  liveIndicator: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#fff",
  },
  myName: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  myId: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
    letterSpacing: 0.5,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 32,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    alignItems: "center",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textMuted,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameInput: {
    flex: 1,
    height: 48,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: 16,
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  saveBtnText: {
    color: Colors.background,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  cancelBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  nameDisplay: {
    fontSize: 16,
    color: Colors.text,
    fontFamily: "Inter_400Regular",
  },
  hint: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  infoText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  aboutText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
});
