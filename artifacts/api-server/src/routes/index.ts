import { Router, type IRouter } from "express";
import healthRouter from "./health";
import templatesRouter from "./templates";
import projectsRouter from "./projects";
import certificatesRouter from "./certificates";

const router: IRouter = Router();

router.use(healthRouter);
router.use(templatesRouter);
router.use(projectsRouter);
router.use(certificatesRouter);

export default router;
