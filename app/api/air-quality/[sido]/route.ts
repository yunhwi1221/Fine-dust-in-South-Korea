import { findSido } from "@/data/sido";
import { latestDataTime, summarize, toStations, type RawStation } from "@/lib/airQuality";
import type { AirQualityErrorBody, AirQualityErrorKind, AirQualityResult } from "@/lib/types";

/**
 * 에어코리아 대기오염정보 프록시 (PRD 6.2).
 *
 * 클라이언트가 외부 API를 직접 부르지 않고 이 핸들러를 거치게 한 이유:
 *  - serviceKey를 브라우저에 노출하지 않는다 (키가 유출되면 일일 한도가 남에게 소진된다)
 *  - 캐싱/타임아웃/에러 분류를 한 곳에 모아 운영 중 원인 추적이 쉬워진다 (PRD 1장 목적)
 *  - 경로 파라미터를 우리 내부 코드로 제한해 임의 값 프록시로 악용될 수 없다
 */

const ENDPOINT =
  "https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty";

/*
 * 에어코리아 게이트웨이는 응답이 둘 중 하나로 갈린다 (같은 시/도로 6회 측정):
 *   - 게이트웨이 캐시 히트 -> 0.13~0.16초 성공
 *   - 캐시 미스 -> 자기 백엔드를 못 붙잡고 약 11초 뒤 504 SERVICETIMEOUT_ERROR
 * 중간이 없다. 그래서 오래 기다리는 건 성공률을 전혀 올리지 못하고, 짧게 끊어
 * 여러 번 두드리는 쪽이 압도적으로 유리하다.
 *
 * 실제 성공 응답이 1.1초를 넘은 적이 없어 2.5초로 끊는다.
 * 최악의 경우 2.5×3 + 0.3×2 = 약 8.1초로 사용자 대기 시간도 묶인다.
 */
const ATTEMPT_TIMEOUT_MS = 2_500;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 300;

/**
 * PRD 7장: 개발계정 한도가 500건/일 수준이다.
 * 10분 캐시면 17개 시/도를 하루 종일 돌려도 17 × 6 × 24 ≒ 245건이라 한도 안에 든다.
 */
const REVALIDATE_SECONDS = 600;

/** 한 시/도의 측정소는 많아야 100개 남짓이라 한 페이지로 모두 받는다 */
const NUM_OF_ROWS = 100;

/** ver=1.0에는 pm25Value가 없다. 초미세먼지를 쓰려면 1.3이어야 한다 */
const API_VERSION = "1.3";

type AirKoreaResponse = {
  response?: {
    header?: { resultCode?: string; resultMsg?: string };
    body?: { items?: RawStation[] };
  };
};

const STATUS_BY_KIND: Record<AirQualityErrorKind, number> = {
  config: 500,
  not_found: 404,
  timeout: 504,
  network: 503,
  upstream: 502,
};

function errorResponse(kind: AirQualityErrorKind, message: string): Response {
  const body: AirQualityErrorBody = { error: { kind, message } };
  return Response.json(body, { status: STATUS_BY_KIND[kind] });
}

export async function GET(
  _request: Request,
  context: RouteContext<"/api/air-quality/[sido]">,
) {
  const { sido: sidoParam } = await context.params;
  const sido = findSido(sidoParam);

  if (!sido) {
    return errorResponse("not_found", "알 수 없는 지역입니다.");
  }

  const serviceKey = process.env.AIRKOREA_SERVICE_KEY;
  if (!serviceKey) {
    console.error("[air-quality] AIRKOREA_SERVICE_KEY 미설정");
    return errorResponse("config", "서버에 API 키가 설정되지 않았습니다.");
  }

  const url = new URL(ENDPOINT);
  url.searchParams.set("sidoName", sido.apiName);
  url.searchParams.set("returnType", "json");
  url.searchParams.set("numOfRows", String(NUM_OF_ROWS));
  url.searchParams.set("pageNo", "1");
  url.searchParams.set("ver", API_VERSION);
  /*
   * 공공데이터포털은 인코딩키와 디코딩키 두 벌을 발급한다.
   * URLSearchParams가 값을 한 번 인코딩하므로 여기에는 "디코딩키"를 넣어야 한다.
   * 인코딩키를 넣으면 "%2B"가 "%252B"로 이중 인코딩되어
   * SERVICE_KEY_IS_NOT_REGISTERED_ERROR가 난다.
   */
  url.searchParams.set("serviceKey", serviceKey);

  const startedAt = Date.now();
  const logContext = { sido: sido.code, endpoint: ENDPOINT };

  let response: Response | null = null;
  let rawBody = "";
  let lastFailure: "timeout" | "network" | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }

    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        headers: { Accept: "application/json" },
        // Next 16은 캐싱이 opt-in이라 force-cache를 명시해야 revalidate가 적용된다
        cache: "force-cache",
        next: { revalidate: REVALIDATE_SECONDS },
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      lastFailure = isTimeout ? "timeout" : "network";
      response = null;

      // 사용자 응답에는 상세를 담지 않고 서버 로그에만 남긴다
      console.error("[air-quality] fetch 실패", {
        ...logContext,
        attempt,
        kind: lastFailure,
        elapsedMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : String(error),
      });
      continue;
    }

    /*
     * 에어코리아는 키 오류나 트래픽 초과를 HTTP 200 + XML 에러 문서로 내려주기도 하고,
     * 403/504 + JSON으로 내려주기도 한다. 어느 쪽이든 본문에 원인이 들어 있으므로
     * 상태 코드로 갈라지기 전에 본문을 먼저 확보한다.
     */
    rawBody = await response.text();

    // 게이트웨이가 자기 백엔드를 못 붙잡은 경우도 다시 시도할 가치가 있다
    if (!response.ok && /SERVICETIMEOUT_ERROR/.test(rawBody)) {
      lastFailure = "timeout";
      console.error("[air-quality] upstream 연결 실패", {
        ...logContext,
        attempt,
        status: response.status,
        elapsedMs: Date.now() - startedAt,
      });
      response = null;
      continue;
    }

    break;
  }

  const elapsedMs = Date.now() - startedAt;

  if (!response) {
    return lastFailure === "timeout"
      ? errorResponse("timeout", "대기질 정보를 가져오는 데 너무 오래 걸렸습니다.")
      : errorResponse("network", "대기질 서버에 연결하지 못했습니다.");
  }

  if (!response.ok) {
    /*
     * 키가 게이트웨이에 등록되지 않은 상태(활용신청 미승인/반영 대기)는
     * 사용자가 다시 눌러도 결과가 같다. upstream(일시 장애)으로 분류하면
     * 쓸모없는 "다시 시도" 버튼을 주게 되므로 config로 갈라낸다.
     */
    const isKeyProblem =
      /SERVICE_KEY_IS_NOT_REGISTERED|SERVICE_ACCESS_DENIED|LIMITED_NUMBER_OF_SERVICE_REQUESTS/.test(
        rawBody,
      ) || response.status === 401;

    console.error("[air-quality] upstream 오류 응답", {
      ...logContext,
      status: response.status,
      statusText: response.statusText,
      elapsedMs,
      kind: isKeyProblem ? "config" : "upstream",
      bodyPreview: rawBody.slice(0, 300),
    });

    return isKeyProblem
      ? errorResponse(
          "config",
          "서버의 API 키가 아직 사용할 수 없는 상태입니다.",
        )
      : errorResponse("upstream", "대기질 서버가 일시적으로 응답하지 못했습니다.");
  }

  let payload: AirKoreaResponse;
  try {
    payload = JSON.parse(rawBody) as AirKoreaResponse;
  } catch {
    console.error("[air-quality] JSON이 아닌 응답", {
      ...logContext,
      elapsedMs,
      contentType: response.headers.get("content-type"),
      bodyPreview: rawBody.slice(0, 300),
    });
    return errorResponse("upstream", "대기질 데이터를 해석하지 못했습니다.");
  }

  const resultCode = payload.response?.header?.resultCode;
  if (resultCode !== undefined && resultCode !== "00") {
    console.error("[air-quality] upstream resultCode 오류", {
      ...logContext,
      elapsedMs,
      resultCode,
      resultMsg: payload.response?.header?.resultMsg,
    });
    return errorResponse("upstream", "대기질 서버가 오류를 반환했습니다.");
  }

  const stations = toStations(payload.response?.body?.items ?? []);

  /*
   * 측정소 점검 등으로 유효값이 하나도 없는 경우는 "실패"가 아니라 "데이터 없음"이다
   * (PRD 4.5). 에러로 내리면 사용자가 재시도만 반복하게 되므로 200으로 구분해 준다.
   */
  const result: AirQualityResult = {
    sidoCode: sido.code,
    sidoLabel: sido.label,
    dataTime: latestDataTime(stations),
    pm10: summarize(stations, "pm10"),
    pm25: summarize(stations, "pm25"),
    stations,
    fetchedAt: new Date().toISOString(),
  };

  console.log("[air-quality] 응답 성공", {
    ...logContext,
    elapsedMs,
    stationCount: stations.length,
    pm10: result.pm10.value,
    pm25: result.pm25.value,
  });

  return Response.json(result);
}
