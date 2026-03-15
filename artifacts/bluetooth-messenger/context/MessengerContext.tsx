import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
  setMyName: (name: string) => void;
  isConnected: boolean;
  isScanning: boolean;
  nearbyUsers: NearbyUser[];
  conversations: Map<string, Message[]>;
  typingUsers: Set<string>;
  sendMessage: (toId: string, text: string) => void;
  sendTyping: (toId: string) => void;
  markRead: (fromId: string) => void;
  getUnreadCount: (userId: string) => number;
  getConversation: (userId: string) => Message[];
  reconnect: () => void;
}

const MessengerContext = createContext<MessengerContextType | null>(null);

const AVATARS = [
  "😎", "🦊", "🐼", "🦁", "🐯", "🦄", "🐸", "🦅", "🦋", "🐺",
  "🦝", "🦉", "🐻", "🐮", "🦈", "🦊", "🐨", "🦩", "🦚", "🦜",
];

function randomAvatar() {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)];
}

function randomId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
const protocol = domain.startsWith("localhost") ? "ws" : "wss";
const WS_URL = `${protocol}://${domain}/api/ws`;

export function MessengerProvider({ children }: { children: React.ReactNode }) {
  const [myId] = useState(() => randomId());
  const [myName, setMyNameState] = useState("Anonymous");
  const [myAvatar] = useState(() => randomAvatar());
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [conversations, setConversations] = useState<Map<string, Message[]>>(
    new Map()
  );
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nameRef = useRef(myName);

  useEffect(() => {
    nameRef.current = myName;
  }, [myName]);

  const loadConversations = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem("conversations");
      if (stored) {
        const parsed = JSON.parse(stored);
        const map = new Map<string, Message[]>(Object.entries(parsed));
        setConversations(map);
      }
    } catch (e) {
      console.error("Failed to load conversations", e);
    }
  }, []);

  const saveConversations = useCallback(async (convs: Map<string, Message[]>) => {
    try {
      const obj: Record<string, Message[]> = {};
      convs.forEach((msgs, key) => {
        obj[key] = msgs;
      });
      await AsyncStorage.setItem("conversations", JSON.stringify(obj));
    } catch (e) {
      console.error("Failed to save conversations", e);
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setIsScanning(true);
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setIsScanning(false);
      ws.send(
        JSON.stringify({
          type: "join",
          userId: myId,
          name: nameRef.current,
          avatar: myAvatar,
        })
      );

      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 8000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        switch (msg.type) {
          case "users_update":
            setNearbyUsers(msg.users);
            break;
          case "message":
          case "message_sent": {
            const chatMsg: Message = msg.message;
            const peerId =
              chatMsg.fromId === myId ? chatMsg.toId : chatMsg.fromId;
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
        }
      } catch (e) {
        console.error("WS message parse error", e);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      setIsScanning(false);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      // Auto-reconnect after 3s
      setTimeout(() => connect(), 3000);
    };

    ws.onerror = () => {
      setIsScanning(false);
    };
  }, [myId, myAvatar, saveConversations]);

  useEffect(() => {
    loadConversations();
    connect();
    return () => {
      wsRef.current?.close();
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    };
  }, []);

  const setMyName = useCallback((name: string) => {
    setMyNameState(name);
    nameRef.current = name;
    AsyncStorage.setItem("myName", name);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem("myName").then((stored) => {
      if (stored) setMyNameState(stored);
    });
  }, []);

  const sendMessage = useCallback(
    (toId: string, text: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(JSON.stringify({ type: "message", toId, text }));
    },
    []
  );

  const sendTyping = useCallback((toId: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "typing", toId }));
  }, []);

  const markRead = useCallback(
    (fromId: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(JSON.stringify({ type: "read", fromId }));
      setConversations((prev) => {
        const next = new Map(prev);
        const msgs = next.get(fromId) || [];
        next.set(
          fromId,
          msgs.map((m) =>
            m.fromId === fromId ? { ...m, read: true } : m
          )
        );
        saveConversations(next);
        return next;
      });
    },
    [saveConversations]
  );

  const getUnreadCount = useCallback(
    (userId: string) => {
      const msgs = conversations.get(userId) || [];
      return msgs.filter((m) => m.fromId === userId && !m.read).length;
    },
    [conversations]
  );

  const getConversation = useCallback(
    (userId: string) => {
      return conversations.get(userId) || [];
    },
    [conversations]
  );

  return (
    <MessengerContext.Provider
      value={{
        myId,
        myName,
        myAvatar,
        setMyName,
        isConnected,
        isScanning,
        nearbyUsers,
        conversations,
        typingUsers,
        sendMessage,
        sendTyping,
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
