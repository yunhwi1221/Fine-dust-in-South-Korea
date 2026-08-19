"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { SidoCode } from "@/data/sido";
import type {
  AirQualityErrorBody,
  AirQualityErrorKind,
  AirQualityResult,
} from "./types";

/**
 * 선택한 시/도의 대기질을 가져온다.
 *
 * 서버 라우트가 이미 10분 캐시를 걸지만 클라이언트에도 5분 캐시를 둔다.
 * 지도에서 지역을 왔다 갔다 누르는 게 기본 인터랙션이라, 이게 없으면
 * 클릭할 때마다 왕복이 생겨 화면이 계속 스켈레톤으로 깜빡인다.
 */
const CACHE_TTL_MS = 5 * 60 * 1000;

/** 모듈 스코프라 컴포넌트가 언마운트돼도 유지된다 */
const cache = new Map<SidoCode, { data: AirQualityResult; storedAt: number }>();

export type AirQualityState =
  | { status: "idle" }
  | { status: "loading" }
  /** 성공했지만 유효 측정값이 하나도 없는 경우 (PRD 4.5) */
  | { status: "empty"; data: AirQualityResult }
  | { status: "success"; data: AirQualityResult }
  | { status: "error"; kind: AirQualityErrorKind; message: string };

function toState(data: AirQualityResult): AirQualityState {
  const hasValue = data.pm10.value !== null || data.pm25.value !== null;
  return hasValue ? { status: "success", data } : { status: "empty", data };
}

function readFreshCache(sidoCode: SidoCode): AirQualityResult | null {
  const hit = cache.get(sidoCode);
  return hit && Date.now() - hit.storedAt < CACHE_TTL_MS ? hit.data : null;
}

export function useAirQuality(sidoCode: SidoCode | null) {
  /*
   * 네트워크 결과만 state에 담고, "무엇을 보여줄지"는 렌더 중에 파생한다.
   * 캐시 히트나 idle까지 effect에서 setState로 처리하면 렌더가 한 번 더 도는
   * 데다(react-hooks/set-state-in-effect) 캐시가 있는데도 화면이 깜빡인다.
   */
  const [entry, setEntry] = useState<{ key: string; state: AirQualityState } | null>(
    null,
  );
  // 재시도 때마다 key가 바뀌어야 같은 지역이라도 effect가 다시 돈다
  const [reloadToken, setReloadToken] = useState(0);
  const key = sidoCode ? `${sidoCode}:${reloadToken}` : "";

  /** 재시도로 눌린 지역. 이 지역의 다음 1회만 브라우저 캐시까지 건너뛴다 */
  const retryTarget = useRef<SidoCode | null>(null);

  useEffect(() => {
    if (!sidoCode) return;
    // 신선한 캐시가 있으면 렌더 단계에서 이미 보여주고 있다
    if (readFreshCache(sidoCode)) return;

    // 한 번 소비하고 비운다. 안 그러면 이후 모든 조회가 영원히 캐시를 무시한다
    const isRetry = retryTarget.current === sidoCode;
    if (isRetry) retryTarget.current = null;

    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(`/api/air-quality/${sidoCode}`, {
          signal: controller.signal,
          cache: isRetry ? "reload" : "default",
        });

        if (!response.ok) {
          const body = (await response
            .json()
            .catch(() => null)) as AirQualityErrorBody | null;
          setEntry({
            key,
            state: {
              status: "error",
              kind: body?.error.kind ?? "upstream",
              message: body?.error.message ?? "대기질 정보를 가져오지 못했습니다.",
            },
          });
          return;
        }

        const data = (await response.json()) as AirQualityResult;
        cache.set(sidoCode, { data, storedAt: Date.now() });
        setEntry({ key, state: toState(data) });
      } catch (error) {
        // 지역을 바꿔서 취소된 요청은 에러 화면을 띄울 일이 아니다
        if (error instanceof DOMException && error.name === "AbortError") return;
        setEntry({
          key,
          state: {
            status: "error",
            kind: "network",
            message: "네트워크에 연결하지 못했습니다.",
          },
        });
      }
    })();

    return () => controller.abort();
  }, [sidoCode, key]);

  const retry = useCallback(() => {
    if (!sidoCode) return;
    cache.delete(sidoCode);
    retryTarget.current = sidoCode;
    setReloadToken((n) => n + 1);
  }, [sidoCode]);

  /*
   * 응답이 늦게 도착한 이전 지역의 결과는 key가 달라 자연히 무시된다
   * (요청 자체는 effect cleanup의 abort로 이미 끊긴다).
   */
  let state: AirQualityState;
  if (!sidoCode) {
    state = { status: "idle" };
  } else if (entry?.key === key) {
    state = entry.state;
  } else {
    const cached = readFreshCache(sidoCode);
    state = cached ? toState(cached) : { status: "loading" };
  }

  return { state, retry };
}
