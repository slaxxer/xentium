import { lazy, Suspense } from "react";
import type { Props } from "./ArticleContentView";

/**
 * Article text is drawn by the editor's own engine, so its code loads with the first
 * text on screen rather than on every page. Min-height only: the real height is
 * unknown until the text has laid out.
 */
const View = lazy(() => import("./ArticleContentView").then((m) => ({ default: m.ArticleContent })));

export function ArticleContent(props: Props) {
  return (
    <Suspense fallback={<div className="xt-article-loading" aria-busy="true" />}>
      <View {...props} />
    </Suspense>
  );
}
