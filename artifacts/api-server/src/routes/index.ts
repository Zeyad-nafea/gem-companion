import { Router, type IRouter } from "express";
import healthRouter from "./health";
import voiceFillRouter from "./voiceFill";

const router: IRouter = Router();

router.use(healthRouter);
router.use(voiceFillRouter);

export default router;
