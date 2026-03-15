import { Router, type IRouter } from "express";
import { WebSocketServer, WebSocket } from "ws";
import http from "http";

const router: IRouter = Router();

export interface ConnectedUser {
  id: string;
  name: string;
  avatar: string;
  ws: WebSocket;
  lastSeen: number;
  signalStrength: number;
}

export interface RegisteredUser {
  id: string;
  username: string;
  name: string;
  avatar: string;
  lastSeen: number;
  online: boolean;
}

export interface ChatMessage {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  timestamp: number;
  read: boolean;
}

export interface GlobalMessage {
  id: string;
  fromId: string;
  fromName: string;
  fromAvatar: string;
  text: string;
  timestamp: number;
}

const connectedUsers = new Map<string, ConnectedUser>();
const registeredUsers = new Map<string, RegisteredUser>(); // persists across reconnects, keyed by id
const messageHistory = new Map<string, ChatMessage[]>();
const globalMessages: GlobalMessage[] = [];
const MAX_GLOBAL_HISTORY = 100;

function getConversationKey(id1: string, id2: string): string {
  return [id1, id2].sort().join(":");
}

function broadcastUserList(excludeId?: string) {
  const users = Array.from(connectedUsers.values()).map((u) => ({
    id: u.id,
    name: u.name,
    avatar: u.avatar,
    lastSeen: u.lastSeen,
    signalStrength: u.signalStrength,
  }));

  connectedUsers.forEach((user) => {
    if (user.id === excludeId) return;
    if (user.ws.readyState === WebSocket.OPEN) {
      user.ws.send(
        JSON.stringify({
          type: "users_update",
          users: users.filter((u) => u.id !== user.id),
        })
      );
    }
  });
}

function broadcastGlobalMessage(msg: GlobalMessage, excludeId?: string) {
  connectedUsers.forEach((user) => {
    if (user.id === excludeId) return;
    if (user.ws.readyState === WebSocket.OPEN) {
      user.ws.send(JSON.stringify({ type: "global_message", message: msg }));
    }
  });
}

export function setupWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ server, path: "/api/ws" });

  wss.on("connection", (ws: WebSocket) => {
    let userId: string | null = null;

    ws.on("message", (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString());

        switch (msg.type) {
          case "join": {
            userId = msg.userId;
            const user: ConnectedUser = {
              id: msg.userId,
              name: msg.name,
              avatar: msg.avatar || "",
              ws,
              lastSeen: Date.now(),
              signalStrength: Math.floor(Math.random() * 30) + 70,
            };
            connectedUsers.set(msg.userId, user);

            // Register/update in registry
            registeredUsers.set(msg.userId, {
              id: msg.userId,
              username: msg.username || msg.name.toLowerCase().replace(/\s+/g, "_"),
              name: msg.name,
              avatar: msg.avatar || "👤",
              lastSeen: Date.now(),
              online: true,
            });

            // Send current user list + global history to new user
            const users = Array.from(connectedUsers.values())
              .filter((u) => u.id !== msg.userId)
              .map((u) => ({
                id: u.id,
                name: u.name,
                avatar: u.avatar,
                lastSeen: u.lastSeen,
                signalStrength: u.signalStrength,
              }));

            ws.send(JSON.stringify({ type: "users_update", users }));
            ws.send(
              JSON.stringify({
                type: "global_history",
                messages: globalMessages.slice(-MAX_GLOBAL_HISTORY),
              })
            );

            // Notify channel someone joined
            const joinMsg: GlobalMessage = {
              id: `sys-${Date.now()}-join`,
              fromId: "system",
              fromName: "System",
              fromAvatar: "🌐",
              text: `${msg.name} joined the chat`,
              timestamp: Date.now(),
            };
            globalMessages.push(joinMsg);
            broadcastGlobalMessage(joinMsg, msg.userId);

            broadcastUserList();
            break;
          }

          case "message": {
            if (!userId) break;
            const chatMsg: ChatMessage = {
              id: `${Date.now()}-${Math.random()}`,
              fromId: userId,
              toId: msg.toId,
              text: msg.text,
              timestamp: Date.now(),
              read: false,
            };

            const key = getConversationKey(userId, msg.toId);
            if (!messageHistory.has(key)) messageHistory.set(key, []);
            messageHistory.get(key)!.push(chatMsg);

            const recipient = connectedUsers.get(msg.toId);
            if (recipient && recipient.ws.readyState === WebSocket.OPEN) {
              recipient.ws.send(JSON.stringify({ type: "message", message: chatMsg }));
            }
            ws.send(JSON.stringify({ type: "message_sent", message: chatMsg }));
            break;
          }

          case "global_message": {
            if (!userId) break;
            const sender = connectedUsers.get(userId);
            if (!sender) break;

            const globalMsg: GlobalMessage = {
              id: `${Date.now()}-${Math.random()}`,
              fromId: userId,
              fromName: sender.name,
              fromAvatar: sender.avatar,
              text: msg.text,
              timestamp: Date.now(),
            };

            globalMessages.push(globalMsg);
            if (globalMessages.length > MAX_GLOBAL_HISTORY) {
              globalMessages.splice(0, globalMessages.length - MAX_GLOBAL_HISTORY);
            }

            ws.send(JSON.stringify({ type: "global_message", message: globalMsg }));
            broadcastGlobalMessage(globalMsg, userId);
            break;
          }

          case "read": {
            if (!userId) break;
            const key = getConversationKey(userId, msg.fromId);
            const msgs = messageHistory.get(key);
            if (msgs) {
              msgs.forEach((m) => { if (m.toId === userId) m.read = true; });
            }
            break;
          }

          case "typing": {
            if (!userId) break;
            const recipient = connectedUsers.get(msg.toId);
            if (recipient && recipient.ws.readyState === WebSocket.OPEN) {
              recipient.ws.send(JSON.stringify({ type: "typing", fromId: userId }));
            }
            break;
          }

          case "global_typing": {
            if (!userId) break;
            const sender = connectedUsers.get(userId);
            if (!sender) break;
            connectedUsers.forEach((user) => {
              if (user.id === userId) return;
              if (user.ws.readyState === WebSocket.OPEN) {
                user.ws.send(
                  JSON.stringify({ type: "global_typing", fromId: userId, fromName: sender.name })
                );
              }
            });
            break;
          }

          case "ping": {
            if (userId && connectedUsers.has(userId)) {
              const user = connectedUsers.get(userId)!;
              user.lastSeen = Date.now();
              user.signalStrength = Math.min(
                100,
                Math.max(40, user.signalStrength + (Math.random() * 10 - 5))
              );
              connectedUsers.set(userId, user);
              if (registeredUsers.has(userId)) {
                registeredUsers.get(userId)!.lastSeen = Date.now();
              }
              broadcastUserList();
            }
            break;
          }
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    });

    ws.on("close", () => {
      if (userId) {
        const user = connectedUsers.get(userId);
        if (user) {
          const leaveMsg: GlobalMessage = {
            id: `sys-${Date.now()}-leave`,
            fromId: "system",
            fromName: "System",
            fromAvatar: "🌐",
            text: `${user.name} left the chat`,
            timestamp: Date.now(),
          };
          globalMessages.push(leaveMsg);
          broadcastGlobalMessage(leaveMsg);
        }
        connectedUsers.delete(userId);
        if (registeredUsers.has(userId)) {
          const reg = registeredUsers.get(userId)!;
          reg.online = false;
          reg.lastSeen = Date.now();
        }
        broadcastUserList();
      }
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err);
    });
  });

  setInterval(() => {
    const now = Date.now();
    connectedUsers.forEach((user, id) => {
      if (user.ws.readyState !== WebSocket.OPEN) {
        connectedUsers.delete(id);
        if (registeredUsers.has(id)) {
          const reg = registeredUsers.get(id)!;
          reg.online = false;
        }
      } else if (now - user.lastSeen > 30000) {
        connectedUsers.delete(id);
        user.ws.close();
        if (registeredUsers.has(id)) {
          const reg = registeredUsers.get(id)!;
          reg.online = false;
        }
      }
    });
    broadcastUserList();
  }, 10000);
}

// Search users
router.get("/users/search", (req, res) => {
  const q = ((req.query.q as string) || "").toLowerCase().trim();
  if (!q) {
    const all = Array.from(registeredUsers.values()).map((u) => ({
      ...u,
      online: connectedUsers.has(u.id),
    }));
    return res.json({ users: all });
  }

  const results = Array.from(registeredUsers.values())
    .filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    )
    .map((u) => ({ ...u, online: connectedUsers.has(u.id) }))
    .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0));

  res.json({ users: results });
});

router.post("/users/register", (req, res) => {
  const { id, username, name, avatar } = req.body;
  if (!id || !username || !name) {
    return res.status(400).json({ error: "Missing fields" });
  }
  const existing = registeredUsers.get(id);
  registeredUsers.set(id, {
    id,
    username,
    name,
    avatar: avatar || "👤",
    lastSeen: existing?.lastSeen || Date.now(),
    online: connectedUsers.has(id),
  });
  res.json({ ok: true });
});

router.get("/users", (_req, res) => {
  const users = Array.from(connectedUsers.values()).map((u) => ({
    id: u.id,
    name: u.name,
    avatar: u.avatar,
    lastSeen: u.lastSeen,
    signalStrength: u.signalStrength,
  }));
  res.json({ users });
});

router.get("/global-history", (_req, res) => {
  res.json({ messages: globalMessages.slice(-MAX_GLOBAL_HISTORY) });
});

export default router;
