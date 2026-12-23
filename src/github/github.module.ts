import { Module } from "@nestjs/common";
import { AppConfigModule } from "../config.module.js";
import { SchedulerModule } from "../scheduler/scheduler.module.js";
import { GithubController } from "./github.controller.js";
import { OCTOKIT, octokitProvider } from "./octokit.provider.js";
import { REGISTRY_CONFIG, registryConfigProvider } from "./registry.provider.js";
import { SweepService } from "./sweep.service.js";
import { WebhookService } from "./webhook.service.js";

@Module({
  imports: [AppConfigModule, SchedulerModule],
  controllers: [GithubController],
  providers: [octokitProvider, registryConfigProvider, WebhookService, SweepService],
  exports: [OCTOKIT, REGISTRY_CONFIG],
})
export class GithubModule {}
