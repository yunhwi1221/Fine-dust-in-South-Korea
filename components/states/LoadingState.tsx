/**
 * 로딩 상태 (PRD 4.2).
 * 스피너 대신 스켈레톤을 쓰는 이유: 결과 패널의 레이아웃(요약 카드 2개 + 차트)을
 * 미리 잡아두면 데이터가 도착할 때 화면이 튀지 않는다.
 */
export function LoadingState({ sidoLabel }: { sidoLabel: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <span className="sr-only">{sidoLabel} 대기질 정보를 불러오는 중입니다.</span>

      <div className="aq-skeleton h-6 w-40" />
      <div className="grid grid-cols-2 gap-3">
        <div className="aq-skeleton h-28" />
        <div className="aq-skeleton h-28" />
      </div>
      <div className="aq-skeleton h-72" />
    </div>
  );
}
