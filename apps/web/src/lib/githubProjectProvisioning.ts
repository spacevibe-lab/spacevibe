import type {
  GitHubProjectProvisionInput,
  NativeApi,
  OrchestrationShellSnapshot,
  ProjectId,
  SpaceId,
} from "@spacevibe/contracts";
import { getDefaultModel } from "@spacevibe/shared/model";
import { newCommandId, newProjectId } from "./utils";
import { waitForRecoverableProjectInReadModel } from "./projectCreateRecovery";

/** Local and connected computers register the same server-owned operation. */
export function buildGitHubProjectProvisionRequest(
  source: Pick<
    GitHubProjectProvisionInput,
    "operationId" | "repository" | "destinationParent" | "directoryName"
  >,
  spaceId: SpaceId | null,
): GitHubProjectProvisionInput {
  return {
    ...source,
    commandId: newCommandId(),
    projectId: newProjectId(),
    newProjectSpaceId: spaceId,
    defaultModelSelection: { provider: "codex", model: getDefaultModel("codex") },
    createdAt: new Date().toISOString(),
  };
}

/** An occupied destination is not evidence that this operation committed. */
export async function recoverGitHubProjectRegistration(
  projectId: ProjectId,
  loadSnapshot: () => Promise<OrchestrationShellSnapshot | null>,
) {
  const deadline = Date.now() + 5_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      waitForRecoverableProjectInReadModel({
        projectId,
        loadSnapshot: () => (Date.now() < deadline ? loadSnapshot() : Promise.resolve(null)),
        maxAttempts: 8,
        delayMs: 150,
      }),
      new Promise<{ project: null; snapshot: null }>((resolve) => {
        timer = setTimeout(() => resolve({ project: null, snapshot: null }), 5_000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function runProjectProvisionWithCancellationRecovery<T>(input: {
  readonly signal: AbortSignal;
  readonly provision: () => Promise<T>;
  readonly recoverCommittedProject: () => Promise<boolean>;
}): Promise<
  { readonly status: "completed"; readonly result: T } | { readonly status: "recovered" }
> {
  try {
    return { status: "completed", result: await input.provision() };
  } catch (error) {
    if (!input.signal.aborted || !(await input.recoverCommittedProject())) throw error;
    return { status: "recovered" };
  }
}

/**
 * The local clone path shared by the Create project dialog and a draft's pending clone: build the
 * server-owned request, provision it, and when a cancelled request already committed, recover the
 * registered project instead of reporting a failure. `syncSnapshot` receives any fresh snapshot the
 * recovery loaded. A `provisioned` result still needs the caller to wait for the project to reach
 * its read model and open it.
 */
export async function provisionGitHubProjectLocally(input: {
  readonly api: NativeApi;
  readonly source: Pick<
    GitHubProjectProvisionInput,
    "operationId" | "repository" | "destinationParent" | "directoryName"
  >;
  readonly spaceId: SpaceId | null;
  readonly signal: AbortSignal;
  readonly syncSnapshot: (snapshot: OrchestrationShellSnapshot) => void;
}): Promise<
  | { readonly status: "recovered" }
  | { readonly status: "provisioned"; readonly projectId: ProjectId }
> {
  const { api } = input;
  const request = buildGitHubProjectProvisionRequest(input.source, input.spaceId);
  const provision = await runProjectProvisionWithCancellationRecovery({
    signal: input.signal,
    provision: () => api.projects.provisionFromGitHub(request, { signal: input.signal }),
    // Cancellation can race the server's project.create commit. If that
    // commit won, recover the durable project and report success instead
    // of telling the user a registered project was cancelled.
    recoverCommittedProject: async () => {
      const { project, snapshot } = await recoverGitHubProjectRegistration(request.projectId, () =>
        api.orchestration.getShellSnapshot().catch(() => null),
      );
      if (snapshot) input.syncSnapshot(snapshot);
      return Boolean(project);
    },
  });
  if (provision.status === "recovered") return { status: "recovered" };
  return { status: "provisioned", projectId: provision.result.projectId };
}
