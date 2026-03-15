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
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useMessenger } from "@/context/MessengerContext";
import { useAuth } from "@/context/AuthContext";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { isConnected, nearbyUsers } = useMessenger();
  const { user, logout, updateDisplayName } = useAuth();
  const [editName, setEditName] = useState(user?.displayName ?? "");
  const [isEditing, setIsEditing] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleSave = async () => {
    const trimmed = editName.trim();
    if (!trimmed) {
      Alert.alert("Name required", "Please enter a display name.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await updateDisplayName(trimmed);
    setIsEditing(false);
  };

  const handleLogout = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            await logout();
            router.replace("/");
          },
        },
      ]
    );
  };

  const stats = [
    { label: "Nearby", value: nearbyUsers.length, icon: "radio-outline" },
    { label: "Status", value: isConnected ? "Live" : "Off", icon: "wifi-outline" },
    { label: "ID", value: user?.id.slice(0, 6).toUpperCase() ?? "——", icon: "key-outline" },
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

      {/* Avatar + name */}
      <View style={styles.avatarSection}>
        <View style={styles.avatarOuter}>
          <View style={styles.avatarRing}>
            <Text style={styles.avatarEmoji}>{user?.avatar ?? "👤"}</Text>
          </View>
          <View
            style={[
              styles.liveIndicator,
              { backgroundColor: isConnected ? Colors.success : Colors.danger },
            ]}
          />
        </View>
        <Text style={styles.myName}>{user?.displayName ?? "Guest"}</Text>
        <Text style={styles.myUsername}>@{user?.username ?? "—"}</Text>
        <Text style={styles.myId}>ID: {user?.id.slice(0, 12).toUpperCase() ?? "—"}</Text>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        {stats.map((s) => (
          <View key={s.label} style={styles.statCard}>
            <Ionicons name={s.icon as any} size={20} color={Colors.primary} style={{ marginBottom: 6 }} />
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Display name edit */}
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
              maxLength={24}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              selectionColor={Colors.primary}
            />
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
            <Pressable
              onPress={() => { setEditName(user?.displayName ?? ""); setIsEditing(false); }}
              style={styles.cancelBtn}
            >
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setIsEditing(true); }}
            style={styles.nameRow}
          >
            <Text style={styles.nameDisplay}>{user?.displayName}</Text>
            <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
          </Pressable>
        )}
        <Text style={styles.hint}>This name is visible to people nearby</Text>
      </View>

      {/* Account info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="at-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoLabel}>Username</Text>
            <Text style={styles.infoValue}>@{user?.username}</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoLabel}>Member since</Text>
            <Text style={styles.infoValue}>
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
                : "—"}
            </Text>
          </View>
        </View>
      </View>

      {/* Connection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Connection</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="wifi" size={16} color={isConnected ? Colors.success : Colors.danger} />
            <Text style={[styles.infoLabel, { color: isConnected ? Colors.success : Colors.danger }]}>
              {isConnected ? "Connected to relay" : "Disconnected"}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Ionicons name="people-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoLabel}>
              {nearbyUsers.length} nearby {nearbyUsers.length === 1 ? "user" : "users"}
            </Text>
          </View>
        </View>
      </View>

      {/* Logout */}
      <Pressable
        onPress={handleLogout}
        style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
      >
        <Ionicons name="log-out-outline" size={20} color={Colors.danger} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </Pressable>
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
    marginBottom: 28,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 28,
  },
  avatarOuter: {
    position: "relative",
    marginBottom: 14,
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
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: Colors.background,
  },
  myName: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.text,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  myUsername: {
    fontSize: 14,
    color: Colors.primary,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
  },
  myId: {
    fontSize: 11,
    color: Colors.textMuted,
    fontFamily: "Inter_400Regular",
    letterSpacing: 0.5,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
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
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textMuted,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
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
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  infoLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    color: Colors.text,
    fontFamily: "Inter_500Medium",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: Colors.danger + "18",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.danger + "40",
    paddingVertical: 16,
    marginTop: 4,
  },
  logoutBtnPressed: {
    opacity: 0.8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.danger,
    fontFamily: "Inter_600SemiBold",
  },
});
