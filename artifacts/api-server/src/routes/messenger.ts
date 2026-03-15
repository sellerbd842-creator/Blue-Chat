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

export interface ChatMessage {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  timestamp: number;
  read: boolean;
}

const connectedUsers = new Map<string, ConnectedUser>();
const messageHistory = new Map<string, ChatMessage[]>();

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

            // Send current user list to the new user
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

            // Send to recipient
            const recipient = connectedUsers.get(msg.toId);
            if (recipient && recipient.ws.readyState === WebSocket.OPEN) {
              recipient.ws.send(
                JSON.stringify({ type: "message", message: chatMsg })
              );
            }

            // Echo back to sender for confirmation
            ws.send(
              JSON.stringify({
                type: "message_sent",
                message: chatMsg,
              })
            );
            break;
          }

          case "read": {
            if (!userId) break;
            const key = getConversationKey(userId, msg.fromId);
            const msgs = messageHistory.get(key);
            if (msgs) {
              msgs.forEach((m) => {
                if (m.toId === userId) m.read = true;
              });
            }
            break;
          }

          case "typing": {
            if (!userId) break;
            const recipient = connectedUsers.get(msg.toId);
            if (recipient && recipient.ws.readyState === WebSocket.OPEN) {
              recipient.ws.send(
                JSON.stringify({ type: "typing", fromId: userId })
              );
            }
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
        connectedUsers.delete(userId);
        broadcastUserList();
      }
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err);
    });
  });

  // Prune stale connections periodically
  setInterval(() => {
    const now = Date.now();
    connectedUsers.forEach((user, id) => {
      if (user.ws.readyState !== WebSocket.OPEN) {
        connectedUsers.delete(id);
      } else if (now - user.lastSeen > 30000) {
        connectedUsers.delete(id);
        user.ws.close();
      }
    });
    broadcastUserList();
  }, 10000);
}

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

export default router;
