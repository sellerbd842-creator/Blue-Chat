import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";

export interface NearbyUser {
  id: string;
  name: string;
  avatar: string;
  lastSeen: number;
  signalStrength: number;
}

export interface Message {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  timestamp: number;
  read: boolean;
  pending?: boolean;
}

export interface GlobalMessage {
  id: string;
  fromId: string;
  fromName: string;
  fromAvatar: string;
  text: string;
  timestamp: number;
}

export interface Conversation {
  userId: string;
  user: NearbyUser;
  messages: Message[];
  unreadCount: number;
  lastMessage?: Message;
}

interface MessengerContextType {
  myId: string;
  myName: string;
  myAvatar: string;
  isConnected: boolean;
  isScanning: boolean;
  nearbyUsers: NearbyUser[];
  conversations: Map<string, Message[]>;
  typingUsers: Set<string>;
  globalMessages: GlobalMessage[];
  globalTypingUsers: Map<string, string>; // id -> name
  globalUnreadCount: number;
  resetGlobalUnread: () => void;
  sendMessage: (toId: string, text: string) => void;
  sendTyping: (toId: string) => void;
  sendGlobalMessage: (text: string) => void;
  sendGlobalTyping: () => void;
  markRead: (fromId: string) => void;
  getUnreadCount: (userId: string) => number;
  getConversation: (userId: string) => Message[];
  reconnect: () => void;
}

const MessengerContext = createContext<MessengerContextType | null>(null);

const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
const protocol = domain.startsWith("localhost") ? "ws" : "wss";
const WS_URL = `${protocol}://${domain}/api/ws`;

export function MessengerProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const myId = user?.id ?? "guest";
  const myName = user?.displayName ?? "Guest";
  const myAvatar = user?.avatar ?? "👤";

  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [conversations, setConversations] = useState<Map<string, Message[]>>(new Map());
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [globalMessages, setGlobalMessages] = useState<GlobalMessage[]>([]);
  const [globalTypingUsers, setGlobalTypingUsers] = useState<Map<string, string>>(new Map());
  const [globalUnreadCount, setGlobalUnreadCount] = useState(0);
  const globalTabActiveRef = useRef(false);

  const wsRef = useRef<WebSocket | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const userRef = useRef({ myId, myName, myAvatar });

  useEffect(() => {
    userRef.current = { myId, myName, myAvatar };
  }, [myId, myName, myAvatar]);

  const saveConversations = useCallback(async (convs: Map<string, Message[]>) => {
    try {
      const obj: Record<string, Message[]> = {};
      convs.forEach((msgs, key) => { obj[key] = msgs; });
      await AsyncStorage.setItem(`conversations:${myId}`, JSON.stringify(obj));
    } catch (e) {
      console.error("Failed to save conversations", e);
    }
  }, [myId]);

  const connect = useCallback(() => {
    if (!user) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setIsScanning(true);
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setIsScanning(false);
      const { myId: id, myName: name, myAvatar: avatar } = userRef.current;
      ws.send(JSON.stringify({
        type: "join",
        userId: id,
        name,
        avatar,
        username: user?.username || name.toLowerCase().replace(/\s+/g, "_"),
      }));

      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 8000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const { myId: id } = userRef.current;
        switch (msg.type) {
          case "users_update":
            setNearbyUsers(msg.users);
            break;

          case "message":
          case "message_sent": {
            const chatMsg: Message = msg.message;
            const peerId = chatMsg.fromId === id ? chatMsg.toId : chatMsg.fromId;
            setConversations((prev) => {
              const next = new Map(prev);
              const existing = next.get(peerId) || [];
              const isDuplicate = existing.some((m) => m.id === chatMsg.id);
              if (!isDuplicate) {
                next.set(peerId, [...existing, chatMsg]);
                saveConversations(next);
              }
              return next;
            });
            break;
          }

          case "global_history": {
            setGlobalMessages(msg.messages || []);
            break;
          }

          case "global_message": {
            const gMsg: GlobalMessage = msg.message;
            setGlobalMessages((prev) => {
              if (prev.some((m) => m.id === gMsg.id)) return prev;
              return [...prev, gMsg];
            });
            if (!globalTabActiveRef.current && gMsg.fromId !== "system") {
              setGlobalUnreadCount((n) => n + 1);
            }
            break;
          }

          case "typing": {
            setTypingUsers((prev) => {
              const next = new Set(prev);
              next.add(msg.fromId);
              return next;
            });
            setTimeout(() => {
              setTypingUsers((prev) => {
                const next = new Set(prev);
                next.delete(msg.fromId);
                return next;
              });
            }, 3000);
            break;
          }

          case "global_typing": {
            setGlobalTypingUsers((prev) => {
              const next = new Map(prev);
              next.set(msg.fromId, msg.fromName);
              return next;
            });
            setTimeout(() => {
              setGlobalTypingUsers((prev) => {
                const next = new Map(prev);
                next.delete(msg.fromId);
                return next;
              });
            }, 3000);
            break;
          }
        }
      } catch (e) {
        console.error("WS message parse error", e);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      setIsScanning(false);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (userRef.current.myId !== "guest") {
        setTimeout(() => connect(), 3000);
      }
    };

    ws.onerror = () => { setIsScanning(false); };
  }, [user, saveConversations]);

  useEffect(() => {
    if (!user) {
      wsRef.current?.close();
      setConversations(new Map());
      setNearbyUsers([]);
      setGlobalMessages([]);
      return;
    }
    AsyncStorage.getItem(`conversations:${user.id}`).then((stored) => {
      if (stored) {
        const parsed = JSON.parse(stored);
        setConversations(new Map(Object.entries(parsed)));
      } else {
        setConversations(new Map());
      }
    });
    connect();
    return () => {
      wsRef.current?.close();
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    };
  }, [user?.id]);

  const sendMessage = useCallback((toId: string, text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "message", toId, text }));
  }, []);

  const sendTyping = useCallback((toId: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "typing", toId }));
  }, []);

  const resetGlobalUnread = useCallback(() => {
    globalTabActiveRef.current = true;
    setGlobalUnreadCount(0);
  }, []);

  const setGlobalTabInactive = useCallback(() => {
    globalTabActiveRef.current = false;
  }, []);

  const sendGlobalMessage = useCallback((text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "global_message", text }));
  }, []);

  const sendGlobalTyping = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "global_typing" }));
  }, []);

  const markRead = useCallback((fromId: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "read", fromId }));
    setConversations((prev) => {
      const next = new Map(prev);
      const msgs = next.get(fromId) || [];
      next.set(fromId, msgs.map((m) => m.fromId === fromId ? { ...m, read: true } : m));
      saveConversations(next);
      return next;
    });
  }, [saveConversations]);

  const getUnreadCount = useCallback((userId: string) => {
    const msgs = conversations.get(userId) || [];
    return msgs.filter((m) => m.fromId === userId && !m.read).length;
  }, [conversations]);

  const getConversation = useCallback((userId: string) => {
    return conversations.get(userId) || [];
  }, [conversations]);

  return (
    <MessengerContext.Provider
      value={{
        myId,
        myName,
        myAvatar,
        isConnected,
        isScanning,
        nearbyUsers,
        conversations,
        typingUsers,
        globalMessages,
        globalTypingUsers,
        globalUnreadCount,
        resetGlobalUnread,
        sendMessage,
        sendTyping,
        sendGlobalMessage,
        sendGlobalTyping,
        markRead,
        getUnreadCount,
        getConversation,
        reconnect: connect,
      }}
    >
      {children}
    </MessengerContext.Provider>
  );
}

export function useMessenger() {
  const ctx = useContext(MessengerContext);
  if (!ctx) throw new Error("useMessenger must be used within MessengerProvider");
  return ctx;
}
