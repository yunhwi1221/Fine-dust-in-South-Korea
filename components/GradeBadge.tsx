import { GRADE_COLOR, GRADE_LABEL, type Grade } from "@/lib/grade";

/**
 * 등급 배지. 색과 **텍스트 라벨을 항상 함께** 낸다.
 * 환경부 관례 색(초록/빨강)은 적록색약에서 구분되지 않으므로
 * 색만으로 등급을 전달해서는 안 된다.
 */
export function GradeBadge({
  grade,
  size = "md",
}: {
  grade: Grade;
  size?: "sm" | "md";
}) {
  const color = GRADE_COLOR[grade];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"
      }`}
      style={{
        // 배경은 등급색을 옅게 깔고 테두리로 형태를 잡는다 (텍스트는 흰색 유지)
        backgroundColor: `${color}26`,
        border: `1px solid ${color}80`,
      }}
    >
      <span
        aria-hidden
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      {GRADE_LABEL[grade]}
    </span>
  );
}
