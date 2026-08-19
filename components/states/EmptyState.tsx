/**
 * 데이터 없음 상태 (PRD 4.5).
 *
 * 에러와 분리한 이유: 측정소 점검처럼 API는 정상인데 값만 비어 있는 경우가 있다.
 * 이걸 에러로 보여주면 사용자가 원인 없이 재시도만 반복하게 된다.
 */
export function EmptyState({
  sidoLabel,
  onRetry,
}: {
  sidoLabel: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-(--color-ink-700) px-6 py-10 text-center">
      <p className="text-base font-medium">
        {sidoLabel}의 측정값이 지금은 비어 있습니다
      </p>
      <p className="text-sm text-(--color-fg-muted)">
        측정소 점검 등으로 값이 일시적으로 내려오지 않을 수 있습니다.
        <br />
        잠시 후 다시 시도해주세요.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded-lg border border-(--color-ink-600) px-4 py-2 text-sm font-medium text-(--color-fg-muted) transition-colors hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
      >
        다시 시도
      </button>
    </div>
  );
}
