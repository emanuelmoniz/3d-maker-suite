import { aiProvider } from "@3d-maker-suite/adapter-ai";
import {
  bambuCloudAdapter,
  bambuLanAdapter,
  bambuStudioAdapter,
  bambuStudioServerAdapter,
  bambuStudioWorkerAdapter,
} from "@3d-maker-suite/adapter-bambu";
import { makerworld } from "@3d-maker-suite/adapter-makerworld";
import {
  mockAdapter,
  mockHostAdapter,
  mockLiveAdapter,
  mockLoginAdapter,
} from "@3d-maker-suite/adapter-mock";
import { moonrakerAdapter } from "@3d-maker-suite/adapter-moonraker";
import { octoprintAdapter } from "@3d-maker-suite/adapter-octoprint";
import { ofdAdapter } from "@3d-maker-suite/adapter-ofd";
import {
  orcaSlicerAdapter,
  orcaSlicerServerAdapter,
  orcaSlicerWorkerAdapter,
} from "@3d-maker-suite/adapter-orca";
import { prusalinkAdapter } from "@3d-maker-suite/adapter-prusalink";
import { spoolmanAdapter } from "@3d-maker-suite/adapter-spoolman";
import type { IntegrationAdapter, PublishPlatform } from "@3d-maker-suite/core";

// Publishing platforms (ADR-0032): plain data, no upload. Step 7 serves them from `GET /platforms`.
export const publishPlatforms = (): PublishPlatform[] => [makerworld];

// The AI connection (ADR-0031) is not an integration adapter: Step 1b calls `aiProvider` directly.
export { aiProvider };

// Composition root: with the connector's apps/connector/src/sources/registry.ts, the only
// non-test files that may import an adapter package (ADR-0003). Adding a vendor = add its package
// to apps/server/package.json and one entry here; a printer on the network goes in the connector's
// registry too, so a hub can reach it through a connector (ADR-0015).
export const adapters = (opts: { mock: boolean }): IntegrationAdapter[] => [
  bambuCloudAdapter(),
  bambuLanAdapter(),
  moonrakerAdapter(),
  octoprintAdapter(),
  prusalinkAdapter(),
  spoolmanAdapter(),
  ofdAdapter(),
  bambuStudioAdapter(),
  orcaSlicerAdapter(),
  bambuStudioServerAdapter(),
  orcaSlicerServerAdapter(),
  bambuStudioWorkerAdapter(),
  orcaSlicerWorkerAdapter(),
  ...(opts.mock ? [mockAdapter(), mockHostAdapter(), mockLiveAdapter(), mockLoginAdapter()] : []),
];
