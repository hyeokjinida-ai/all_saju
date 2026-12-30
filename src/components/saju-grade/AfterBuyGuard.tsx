"use client";

import { Component, Suspense, type ReactNode } from "react";

// 12/30 지니사주 — 산 뒤 카드는 덤이다. 카드를 그리다 오류가 나도 돈 낸 결과지는 그대로 열려야 한다.
// 서버에서 그리다 오류가 나면 Suspense 가 이 칸만 비워 두고(fallback null) 브라우저가 다시 그려 본다.
// 브라우저에서도 오류가 나면 아래 Catch 가 카드 칸만 빈칸으로 둔다. 카드 데이터 만들기 오류는 서버에서 afterBuySafe 가 먼저 막는다.
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    console.error("[after-buy] 카드를 못 그려서 빼고 결과지만 보여 줌:", error instanceof Error ? error.message : String(error));
  }
  render() { return this.state.failed ? null : this.props.children; }
}

export function AfterBuyGuard({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}><Catch>{children}</Catch></Suspense>;
}
