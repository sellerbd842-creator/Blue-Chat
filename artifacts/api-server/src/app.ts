import express, { type Express } from "express";
import cors from "cors";
import http from "http";
import router from "./routes";
import { setupWebSocketServer } from "./routes/messenger.js";

const app: Express = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export const server = http.createServer(app);
setupWebSocketServer(server);

export default app;
