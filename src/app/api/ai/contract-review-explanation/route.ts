import { requestModel, modelOptions } from "@/lib/ai/deepseek-provider";
import { byokCopy } from "@/content/zh-cn";
import { DEFAULT_DEEPSEEK_MODEL, DEEPSEEK_DISPLAY_NAME, getConfiguredDeepSeekModel } from "@/lib/ai/deepseek-config";
import { checkRateLimit, createRateLimitHeaders, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";
import { zhCN } from "@/content/zh-cn";
import { NextResponse } from "next/server";
import {
  createContractReviewDeepSeekProvider,
  ContractReviewDeepSeekProviderError,
  contractReviewDeepSeekProvider,
  type ContractReviewDeepSeekProvider,
} from "@/lib/ai/contract-review-deepseek-provider";
import { contractReviewMockProvider } from "@/lib/ai/contract-review-mock-provider";
import {
  CONTRACT_REVIEW_AI_INPUT_VERSION,
  CONTRACT_REVIEW_FULL_REDACTED_AI_INPUT_VERSION,
  type ContractReviewAiInput,
  type ContractReviewFullRedactedAiInput,
} from "@/lib/contract/ai-safe-input";
import {
  ContractReviewAiInputRouteGuardError,
  parseAndSanitizeContractReviewAiInput,
  parseAndSanitizeContractReviewFullRedactedAiInput,
} from "@/lib/contract/ai-safe-input-route-guard";
import type {
  ContractReviewExplanationOutput,
  ContractReviewFullRedactedExplanationOutput,
} from "@/types/ai-contract-review-explanation";

const MAX_REQUEST_BODY_CHARS = 350_000;
const MAX_REQUEST_BODY_BYTES = 900_000;

type ContractReviewExplanationRouteOutput =
  | ContractReviewExplanationOutput
  | ContractReviewFullRedactedExplanationOutput;

type ContractReviewExplanationRouteRequest =
  | {
      readonly mode: "matched-findings";
      readonly input: ContractReviewAiInput;
    }
  | {
      readonly mode: "full-redacted-contract";
      readonly input: ContractReviewFullRedactedAiInput;
    };

type ContractReviewExplanationRouteProvider = Pick<
  ContractReviewDeepSeekProvider,
  | "generateContractReviewExplanation"
  | "generateFullRedactedContractReviewExplanation"
>;

export function getServerConfiguredContractReviewProvider():
  ContractReviewExplanationRouteProvider {
  const providerName =
    process.env.CONTRACT_REVIEW_AI_PROVIDER;

  if (providerName === "deepseek") {
    return contractReviewDeepSeekProvider;
  }

  if (providerName === "mock") {
    return contractReviewMockProvider;
  }

  throw new ContractReviewApiRequestError(
    providerName
      ? "invalid_configuration"
      : "missing_configuration",
    503,
    byokCopy.offline,
  );
}

type ContractReviewExplanationApiErrorCode =
  | "unsupported_media_type"
  | "request_too_large"
  | "invalid_request"
  | "missing_configuration"
  | "invalid_configuration"
  | "rate_limited"
  | "request_timeout"
  | "request_failed"
  | "invalid_response"
  | "unknown_failure";

type ContractReviewExplanationApiErrorResponse = {
  readonly error: string;
  readonly code: ContractReviewExplanationApiErrorCode;
};

class ContractReviewApiRequestError extends Error {
  readonly code: ContractReviewExplanationApiErrorCode;
  readonly status: number;
  readonly safeMessage: string;

  constructor(
    code: ContractReviewExplanationApiErrorCode,
    status: number,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "ContractReviewApiRequestError";
    this.code = code;
    this.status = status;
    this.safeMessage = safeMessage;
  }
}

function jsonNoStore<T>(
  body: T,
  status = 200,
): NextResponse<T> {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(status === 429 && { "Retry-After": "60" }),
    },
  });
}

function jsonError(
  code: ContractReviewExplanationApiErrorCode,
  error: string,
  status: number,
): NextResponse<ContractReviewExplanationApiErrorResponse> {
  return jsonNoStore(
    {
      error,
      code,
    },
    status,
  );
}

function getMediaType(request: Request): string {
  return (
    request.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase() ?? ""
  );
}

function getContentLength(request: Request): number | undefined {
  const headerValue = request.headers.get("content-length");

  if (headerValue === null) {
    return undefined;
  }

  const parsed = Number(headerValue);

  if (
    !Number.isInteger(parsed) ||
    parsed < 0
  ) {
    return undefined;
  }

  return parsed;
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function invalidRouteRequest(): never {
  throw new ContractReviewAiInputRouteGuardError(
    "invalid_request",
    "请求内容未通过安全校验，请返回检查后重试。",
  );
}

async function readJsonBody(request: Request): Promise<unknown> {
  if (getMediaType(request) !== "application/json") {
    throw new ContractReviewApiRequestError(
      "unsupported_media_type",
      415,
      "请求格式不受支持，请返回检查后重试。",
    );
  }

  const contentLength = getContentLength(request);

  if (
    contentLength !== undefined &&
    contentLength > MAX_REQUEST_BODY_BYTES
  ) {
    throw new ContractReviewApiRequestError(
      "request_too_large",
      413,
      "请求内容过长，请减少内容后重试。",
    );
  }

  let text: string;

  try {
    text = await request.text();
  } catch {
    throw new ContractReviewApiRequestError(
      "invalid_request",
      400,
      "请求内容未通过安全校验，请返回检查后重试。",
    );
  }

  const textBytes =
    new TextEncoder().encode(text).length;
  const requestTooLarge =
    text.length > MAX_REQUEST_BODY_CHARS ||
    textBytes > MAX_REQUEST_BODY_BYTES;

  if (
    text.trim().length === 0 ||
    requestTooLarge
  ) {
    throw new ContractReviewApiRequestError(
      requestTooLarge
        ? "request_too_large"
        : "invalid_request",
      requestTooLarge
        ? 413
        : 400,
      requestTooLarge
        ? "请求内容过长，请减少内容后重试。"
        : "请求内容未通过安全校验，请返回检查后重试。",
    );
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ContractReviewApiRequestError(
      "invalid_request",
      400,
      "请求内容未通过安全校验，请返回检查后重试。",
    );
  }
}

function parseAndSanitizeContractReviewExplanationRequest(
  value: unknown,
): ContractReviewExplanationRouteRequest {
  if (!isRecord(value)) {
    return invalidRouteRequest();
  }

  if (typeof value.payloadVersion !== "string") {
    return invalidRouteRequest();
  }

  if (value.payloadVersion === CONTRACT_REVIEW_AI_INPUT_VERSION) {
    return {
      mode: "matched-findings",
      input: parseAndSanitizeContractReviewAiInput(value),
    };
  }

  if (
    value.payloadVersion ===
      CONTRACT_REVIEW_FULL_REDACTED_AI_INPUT_VERSION
  ) {
    return {
      mode: "full-redacted-contract",
      input:
        parseAndSanitizeContractReviewFullRedactedAiInput(value),
    };
  }

  return invalidRouteRequest();
}

function mapRouteError(
  error: unknown,
): NextResponse<ContractReviewExplanationApiErrorResponse> {
  if (error instanceof ContractReviewApiRequestError) {
    return jsonError(
      error.code,
      error.safeMessage,
      error.status,
    );
  }

  if (error instanceof ContractReviewAiInputRouteGuardError) {
    return jsonError(
      "invalid_request",
      error.safeMessage,
      400,
    );
  }

  if (error instanceof ContractReviewDeepSeekProviderError) {
    switch (error.code) {
      case "missing_configuration":
        return jsonError(
          "missing_configuration",
          error.safeMessage,
          503,
        );

      case "invalid_configuration":
        return jsonError(
          "invalid_configuration",
          error.safeMessage,
          503,
        );

      case "rate_limited":
        return jsonError(
          "rate_limited",
          error.safeMessage,
          429,
        );

      case "request_timeout":
        return jsonError(
          "request_timeout",
          error.safeMessage,
          504,
        );

      case "request_failed":
        return jsonError(
          "request_failed",
          error.safeMessage,
          502,
        );

      case "invalid_response":
        return jsonError(
          "invalid_response",
          error.safeMessage,
          502,
        );

      case "unknown_failure":
        return jsonError(
          "unknown_failure",
          error.safeMessage,
          500,
        );
    }
  }

  return jsonError(
    "unknown_failure",
    "AI 服务暂时不可用，请稍后重试。",
    500,
  );
}

export async function POST(
  request: Request,
): Promise<
  NextResponse<
    | ContractReviewExplanationRouteOutput
    | ContractReviewExplanationApiErrorResponse
  >
> {
  const limit = checkRateLimit(request, RATE_LIMIT_POLICIES.aiContract);
  if (!limit.allowed) {
    return NextResponse.json(
      { code: "rate_limited", error: zhCN.rateLimited } satisfies ContractReviewExplanationApiErrorResponse,
      { status: 429, headers: createRateLimitHeaders(limit) },
    );
  }

  let override;
  try {
    override = await requestModel(request, "text");
  } catch {
    return jsonError("invalid_request", byokCopy.invalid, 400);
  }
  return handleContractReviewExplanationPost(request,
    override ? createContractReviewDeepSeekProvider(modelOptions(override)) : undefined);
}

async function handleContractReviewExplanationPost(
  request: Request,
  provider?: ContractReviewExplanationRouteProvider,
): Promise<
  NextResponse<
    | ContractReviewExplanationRouteOutput
    | ContractReviewExplanationApiErrorResponse
  >
> {
  try {
    const resolvedProvider =
      provider ?? getServerConfiguredContractReviewProvider();

    const body = await readJsonBody(request);
    const requestInput =
      parseAndSanitizeContractReviewExplanationRequest(body);

    const output =
      requestInput.mode === "full-redacted-contract"
        ? await resolvedProvider
            .generateFullRedactedContractReviewExplanation(
              requestInput.input,
            )
        : await resolvedProvider
            .generateContractReviewExplanation(
              requestInput.input,
            );

    const response = jsonNoStore(output);
    if (resolvedProvider === contractReviewMockProvider) {
      response.headers.set("X-HouseFolio-AI", "mock");
    } else if (resolvedProvider === contractReviewDeepSeekProvider) {
      const model = getConfiguredDeepSeekModel("contract");
      response.headers.set("X-HouseFolio-AI", model === DEFAULT_DEEPSEEK_MODEL ? DEEPSEEK_DISPLAY_NAME : model);
    }
    return response;
  } catch (error) {
    return mapRouteError(error);
  }
}
