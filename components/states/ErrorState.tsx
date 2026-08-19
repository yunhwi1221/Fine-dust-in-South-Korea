import type { AirQualityErrorKind } from "@/lib/types";

/**
 * 에러 상태 (PRD 4.4). 지도는 그대로 두고 이 패널만 교체된다.
 *
 * config(서버 키 누락)와 not_found(잘못된 지역)는 사용자가 다시 눌러도 결과가
 * 같으므로 재시도 버튼을 감춘다. 눌러도 소용없는 버튼을 주는 게 더 나쁘다.
 */
const RETRYABLE: readonly AirQualityErrorKind[] = ["timeout", "network", "upstream"];

export function ErrorState({
  kind,
  message,
  onRetry,
}: {
  kind: AirQualityErrorKind;
  message: string;
  onRetry: () => void;
}) {
  const canRetry = RETRYABLE.includes(kind);

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-(--color-ink-700) px-6 py-10 text-center"
    >
      <p className="text-base font-medium">대기질 정보를 불러오지 못했습니다</p>
      <p className="text-sm text-(--color-fg-muted)">{message}</p>

      {canRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 rounded-lg bg-(--color-fg) px-4 py-2 text-sm font-medium text-(--color-ink-900) transition-opacity hover:opacity-90"
        >
          다시 시도
        </button>
      ) : (
        <p className="mt-1 text-xs text-(--color-fg-subtle)">
          {kind === "config"
            ? "서버 설정 문제라 잠시 후에도 동일합니다. 관리자에게 문의해주세요."
            : "다른 지역을 선택해주세요."}
        </p>
      )}
    </div>
  );
}
