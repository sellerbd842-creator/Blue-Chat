import { Router, type IRouter } from "express";
import healthRouter from "./health";
import messengerRouter from "./messenger.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/messenger", messengerRouter);

export default router;
