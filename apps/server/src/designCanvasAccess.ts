/**
 * designCanvasAccess - server-side Design Canvas access policy.
 *
 * Design Canvas is unlocked locally by default without any subscription paywall.
 *
 * @module designCanvasAccess
 */
import {
  DESIGN_CANVAS_PRO_REQUIRED_CODE,
  DESIGN_CANVAS_PRO_REQUIRED_MESSAGE,
  type ServerDesignCanvasAccess,
  WsRpcError,
} from "@spacevibe/contracts";

export const DESIGN_CANVAS_OPT_IN_ENV = "SPACEVIBE_DESIGN_CANVAS";

export function isDesignCanvasEnabled(): boolean {
  return true;
}

export function designCanvasAccess(): ServerDesignCanvasAccess {
  return { access: "granted" };
}

export function designCanvasProRequiredError(): WsRpcError {
  return new WsRpcError({
    message: DESIGN_CANVAS_PRO_REQUIRED_MESSAGE,
    code: DESIGN_CANVAS_PRO_REQUIRED_CODE,
    retryable: false,
  });
}

export function requireDesignCanvas(): void {}

export function onDesignCanvasAccessChange(
  _listener: (access: ServerDesignCanvasAccess) => void,
): () => void {
  return () => {};
}
