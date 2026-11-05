/**
 * The composer, loaded the first time one is on screen.
 *
 * ⚠ The editor is the heaviest thing in the app and most visitors never type. This is
 * what everything outside a page already in its own chunk imports, and what the host
 * hands to plugins as `webComposer`, so shipped plugins get it with no rebuild.
 * A ref set on it reaches the real composer once that has loaded.
 */
import { forwardRef, lazy, Suspense } from "react";
import type { ComposerHandle, ComposerProps } from "./Composer";
import "./LazyComposer.scss";

export type { ComposerHandle, ComposerProps, ComposerVariant } from "./Composer";

const Real = lazy(() => import("./Composer").then((m) => ({ default: m.Composer })));

export const Composer = forwardRef<ComposerHandle, ComposerProps>(function LazyComposer(props, ref) {
  return (
    <Suspense fallback={<div className="xt-composer-loading" aria-busy="true" />}>
      <Real ref={ref} {...props} />
    </Suspense>
  );
});
