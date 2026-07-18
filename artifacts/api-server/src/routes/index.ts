import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import setupRouter from "./setup";
import usersRouter from "./users";
import dashboardRouter from "./dashboard";
import applicantsRouter from "./applicants";
import schedulesRouter from "./schedules";
import aptitudeRouter from "./aptitude";
import scoresRouter from "./scores";
import meritRouter from "./merit";
import reportsRouter from "./reports";
import smsRouter from "./sms";
import auditRouter from "./audit";
import accommodationRouter from "./accommodation";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(setupRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(dashboardRouter);
router.use(applicantsRouter);
router.use(schedulesRouter);
router.use(aptitudeRouter);
router.use(scoresRouter);
router.use(meritRouter);
router.use(reportsRouter);
router.use(smsRouter);
router.use(auditRouter);
router.use(accommodationRouter);
router.use(settingsRouter);

export default router;
