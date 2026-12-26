import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import familyRouter from "./family";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(familyRouter);

export default router;
