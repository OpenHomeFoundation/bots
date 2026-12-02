import { Module } from "@nestjs/common";
import { SchedulerService } from "./scheduler.service.js";

/** Import to register a {@link ScheduledJob} with the shared {@link SchedulerService}. */
@Module({
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class SchedulerModule {}
