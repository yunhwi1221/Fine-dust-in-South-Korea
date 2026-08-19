import { AirQualityExplorer } from "@/components/AirQualityExplorer";
import { SITE_NAME } from "@/lib/site";

/**
 * 메인 화면 셸. 인터랙션이 있는 부분만 클라이언트 컴포넌트로 내려보내고
 * 헤더·푸터처럼 고정된 마크업은 서버에서 렌더한다.
 */
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 py-6 tablet:px-6 tablet:py-8 desktop:px-10">
      <header className="mb-6 tablet:mb-8">
        <h1 className="text-2xl font-bold tablet:text-3xl">{SITE_NAME}</h1>
        <p className="mt-1.5 text-sm text-(--color-fg-muted)">
          시/도를 선택하면 실시간 미세먼지(PM10)·초미세먼지(PM2.5) 농도와 등급을
          보여드립니다.
        </p>
      </header>

      <AirQualityExplorer />

      <footer className="mt-10 border-t border-(--color-ink-700) pt-4 text-xs text-(--color-fg-subtle)">
        <p>
          출처: 한국환경공단 에어코리아 대기오염정보 (공공데이터포털). 측정값은
          시/도 내 측정소 평균이며 실제 체감과 다를 수 있습니다.
        </p>
      </footer>
    </main>
  );
}
